import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { PGlite } from "@electric-sql/pglite";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const origin="https://example.invalid";
const foreground={"user-agent":"Mozilla/5.0 Chrome/131.0 Safari/537.36","sec-fetch-site":"same-origin",
  "sec-fetch-mode":"cors","sec-fetch-dest":"empty","x-apogee-context":"active"};
const key="local-traffic-test-only".repeat(2);
const scenarios={
  human:foreground, bot:{...foreground,"user-agent":"ExampleBot/1.0"}, suspect:{...foreground,"user-agent":"HeadlessChrome/128"},
  unknown:{...foreground,"x-apogee-context":"unknown"}, internal:{...foreground,"x-apogee-test":key},
};
function enable(t){
  for(const name of ["BEHAVIOR","TRAFFIC","CTA","GROK_BEHAVIOR","BEHAVIOR_PILOT","PAGE_JOURNEYS","CONTENT_JOURNEYS"]){
    const k="APOGEE_"+name+"_ENABLED", old=process.env[k];
    process.env[k]="true";t.after(()=>{ if(old===undefined)delete process.env[k];else process.env[k]=old; });
  }
  const value=process.env.APOGEE_TRAFFIC_TEST_KEY;
  process.env.APOGEE_TRAFFIC_TEST_KEY=key;
  t.after(()=>{if(value===undefined)delete process.env.APOGEE_TRAFFIC_TEST_KEY;else process.env.APOGEE_TRAFFIC_TEST_KEY=value;});
}
test("positive browser evidence, declared automation, scripted agents and server-only test markers", t=>{
  enable(t);
  const {classifyTraffic}=opportunityLoader()("lib/traffic-store.ts");
  const of=h=>classifyTraffic(new Headers(h));
  for(const [k,h] of Object.entries(scenarios))assert.equal(of(h),k);
  for(const agent of ["Googlebot/2.1","GPTBot/1.0","bingbot/2.0","facebookexternalhit/1.1","Applebot","Slackbot-LinkExpanding","ClaudeBot"]){
    assert.equal(of({...foreground,"user-agent":agent}),"bot");
  }
  assert.equal(of({...foreground,"x-apogee-context":"webdriver"}),"bot");
  assert.equal(of({...foreground,"x-apogee-context":"human"}),"unknown");
  assert.equal(of({...foreground,"x-apogee-test":"x".repeat(key.length)}),"human");
  assert.equal(of({...scenarios.internal,"x-apogee-context":"webdriver"}),"internal");
  for(const field of Object.keys(foreground))assert.equal(of({...foreground,[field]:""}),"unknown");
  assert.equal(of({}),"unknown");
  assert.equal(of({"user-agent":"curl/8.1"}),"suspect");
  process.env.APOGEE_TRAFFIC_ENABLED="false";
  assert.equal(of(scenarios.internal),undefined);
});

test("access precedes feature flags and queries, invalid filters cannot broaden a scope",async t=>{
  enable(t);
  const {getTrafficOverview}=opportunityLoader({"./access":{requireAdmin:async()=>{throw Error("denied");}},
    "@/lib/members/db":{getSql(){assert.fail("unauthorized database access");}}})("lib/admin/traffic.ts");
  await assert.rejects(getTrafficOverview({}),/denied/);
  const {parseTraffic}=opportunityLoader()("lib/admin/traffic-report.ts");
  for(const invalid of [{pagina:"P007"},{pagina:"P006",item:"K1234"},{item:"K0000"},{item:["K1234","K1256"]},
    {pagina:["P004","P035"]},{metrica:"constructor"},{serie:"all"},{metrica:"registered"},{serie:"anterior",metrica:"goals"},
    {dispositivo:"tablet"},{pagina:"toString"},{busca:"private"},{pagina:"P035",item:"private"}]){
    assert.equal(parseTraffic(invalid),null);
  }
});

test("traffic mirrors, reports and CSV retain consent, attribution, masking and original totals in PostgreSQL",async t=>{
  enable(t);
  const db=new PGlite();
  t.after(()=>db.close());
  const query=client=>async(strings,...args)=>(await client.query(strings.map((s,i)=>i?"$"+i+s:s).join(""),args)).rows;
  const sql=query(db);
  sql.begin=run=>db.transaction(tx=>run(query(tx)));
  const source={getSql:()=>sql};
  const load=opportunityLoader({"@/lib/members/db":source,"./members/db":source,"./access":{requireAdmin:async()=>{}}});
  await db.exec("create table blog_post(id int primary key,slug text,title text,status text,seo_noindex boolean default false,published_at timestamptz default now(),scheduled_at timestamptz);insert into blog_post(id,slug,title,status) values(501,'example','=Post','published'),(502,'other','Outro','published');");
  const migrate=name=>db.exec(readFileSync(new URL("../sql/behavior-"+name+".sql",import.meta.url),"utf8"));
  for(const name of ["daily","annual-funnel","blog-radar","store-drop","calendar","grok-offer","cta","pilot","content","pages","interactions"])await migrate(name);
  await db.exec("insert into apogee_page_daily values ((now() at time zone 'America/Sao_Paulo')::date,'P006','desktop','view','page',17)");
  await migrate("traffic");
  const {handleBehaviorPost,recordFormCompletion,recordDropSignupBehavior}=load("lib/behavior.ts");
  const {getTrafficOverview}=load("lib/admin/traffic.ts");
  const {summarizeTraffic}=load("lib/admin/traffic-report.ts");
  const {TrafficPanel}=load("components/admin/traffic-panel.tsx");
  const {GET}=load("app/api/admin/comportamento/exportar/route.ts");
  const get=q=>GET(new Request(origin+"/exportar?versao=trafego&"+q));
  const read=async params=>{
    const overview=await getTrafficOverview(params);
    assert.equal(overview.state,"ready",JSON.stringify(params));
    return {...overview,...summarizeTraffic(overview.rows,overview.filter)};
  };
  assert.equal((await read({})).rows.length,0);
  const send=async(v,page,h,list,device="desktop",item="K10501")=>{
    const events=list.map(([event,target="page"])=>({event,page,target,device,...(v===3?{item}:{})}));
    const response=await handleBehaviorPost(new Request(origin+"/api/behavior",{method:"POST",
      headers:{origin,"content-type":"application/json","x-apogee-measurement":"allow-v"+v,...h},
      body:JSON.stringify({events})}),{origin,rateLimit:()=>true});
    return response.status;
  };
  const calendar=[["view"],["reading"],["navigation","P063"],["click","list.save"],["repeat","list.save"],
    ["repeat","list.save"],["any_click"],["result","save.ok"],["result","save.ok"]];
  for(const h of Object.values(scenarios)){
    assert.equal(await send(1,"calendar_detail",h,[["page_view","view"],["action","save"],["navigation","calendars"]]),202);
    assert.equal(await send(2,"P001",h,[["view"],["reading"],["click","resources.radar"],["any_click"]]),202);
    assert.equal(await send(4,"P006",h,calendar),202);
    for(let i=0;i<5;i++)assert.equal(await send(3,"P004",h,[["view"],["click","body.read"],["any_click"]]),202);
    for(const v of [1,2,3,4]) for(const header of ["dnt","sec-gpc"]){
      assert.equal(await send(v,"P006",{...h,[header]:"1"},calendar),204);
    }
  }
  assert.equal(await send(4,"P006",foreground,[["view"],["view"]]),400);
  assert.equal(await send(4,"P006",foreground,[["click","personal.address"]]),400);
  assert.equal(await send(3,"P004",foreground,[["view"]],"desktop","K1234"),400);
  assert.equal(await send(3,"P004",foreground,[["view"]],"desktop","K10502"),202);
  assert.equal(await send(3,"P004",foreground,[["view"]],"mobile"),202);
  assert.equal(await send(4,"P052",foreground,[["view"]]),202);
  for(let i=0;i<5;i++)assert.equal(await send(4,"P052",scenarios.bot,[["view"]]),202);
  const macro=await read({});
  assert.ok(macro.masked);
  assert.deepEqual(macro.totals.views,{bot:12,human:7,internal:7,suspect:7,unknown:7});
  assert.equal(macro.totals.clicks.human,9);
  const detail=await read({pagina:"P006"});
  for(const k of Object.keys(scenarios)){
    assert.equal(detail.totals.views[k],1);
    assert.equal(detail.totals.navigation[k],1);
    assert.equal(detail.totals.clicks[k],3);
    assert.equal(detail.totals.actions[k],1);
    assert.equal(detail.totals.answers[k],2);
  }
  const html=renderToStaticMarkup(TrafficPanel({data:detail}));
  assert.match(html,/Humano provável/);assert.match(html,/Pedir salvamento/);assert.match(html,/list.save/);
  const csv=await (await get("pagina=P006")).text();
  assert.match(csv,/Humano provável.*Acionamento repetido.*list.save.*"2"/);
  assert.doesNotMatch(csv,/Chrome|ExampleBot|local-traffic-test|K10501|DADO-PRIVADO/);
  assert.equal((await get("pagina=P006&pagina=P004")).status,400);
  const article=await read({pagina:"P004",item:"K10501"});
  assert.equal(article.totals.views.human,5);
  assert.ok(article.masked);
  assert.match(await (await get("pagina=P004&item=K10501")).text(),/"'=Post"/);
  const protectedPage=await read({pagina:"P052"});
  assert.deepEqual(protectedPage.totals.views,{bot:5});
  assert.doesNotMatch(await (await get("pagina=P052")).text(),/Humano provável/);
  assert.equal((await read({dispositivo:"mobile"})).rows.length,0);
  const v1=await read({serie:"anterior",pagina:"calendar_detail"});
  assert.equal(v1.totals.registered.human,1);
  assert.equal(v1.totals.views.bot,1);
  assert.equal((await sql`select count::int n from apogee_page_daily where page='P006' and event='view'`)[0].n,21);
  for(const [table,num] of [["apogee_behavior_daily",4],["apogee_behavior_pilot_daily",4],["apogee_content_daily",22]]){
    assert.equal((await db.query("select sum(count)::int n from "+table+" where event in ('view','page_view')")).rows[0].n,num);
  }
  await recordFormCompletion("P043",new Headers(scenarios.bot),"v2-mobile","active");
  await recordDropSignupBehavior(new Headers({...scenarios.internal,"x-apogee-measurement":"allow-v1","x-apogee-measurement-device":"mobile"}));
  assert.equal((await sql`select traffic from apogee_traffic_daily where event='signal' and target='confirmed'`)[0].traffic,"bot");
  assert.equal((await sql`select traffic from apogee_traffic_daily where event='drop_signup_completed'`)[0].traffic,"internal");
  await assert.rejects(db.exec("insert into apogee_traffic_v4(day,page,device,event,target,count,traffic) values(current_date,'P050','desktop','click','other.button',1,'human')"));
  await assert.rejects(db.exec("update apogee_traffic_v1 set traffic='made_up'"));
  process.env.APOGEE_TRAFFIC_ENABLED="false";
  assert.equal((await getTrafficOverview({})).state,"disabled");
  assert.equal(await send(4,"P006",foreground,calendar),202);
  assert.equal((await sql`select count::int n from apogee_traffic_v4 where traffic='human' and page='P006' and event='view'`)[0].n,1);
});
test("all 50 direct models route both devices and every permitted target to exactly one segment",async t=>{
  enable(t);
  const load=opportunityLoader();
  const {handleBehaviorPost}=load("lib/behavior.ts");
  const {coverage}=load("lib/admin/page-coverage.ts");
  const {specs,summarizeTraffic,parseTraffic}=load("lib/admin/traffic-report.ts");
  const {createPilotReading}=load("components/analytics/pilot-reading.ts");
  let trials=0;
  for(const {id,version} of coverage){
    if(!version){assert.ok(!specs[id]);continue;}
    for(const device of ["mobile","desktop"]){
      const events=[];
      const reading=createPilotReading(id,device,row=>events.push(version===3?{...row,item:"K10501"}:row));
      reading.open("unknown");reading.tick(0,0,[],null,null);
      const targets=Object.keys(specs[id].actions);
      for(const name of targets){reading.act(name);reading.act(name);}
      if(!specs[id].minimal)reading.navigate("external");
      reading.end();
      for(const [key,h] of Object.entries(scenarios)){
        const received=[];
        const capture=async(batch,traffic)=>{
          assert.equal(traffic,key);
          for(const {page,device:screen,count=1,event,target} of batch){
            assert.equal(page,id);assert.equal(screen,device);
            received.push({version,page,device:screen,event,target,total:String(count),traffic});
          }
          return true;
        };
        for(let start=0;start<events.length;start+=20){
          const req=new Request(origin+"/api/behavior",{method:"POST",headers:{
            origin,"content-type":"application/json","x-apogee-measurement":"allow-v"+version,...h},
            body:JSON.stringify({events:events.slice(start,start+20)})});
          const res=await handleBehaviorPost(req,{origin,rateLimit:()=>true,storePilot:capture,storeContent:capture,storePages:capture});
          assert.equal(res.status,202,id);
        }
        const {totals,available}=summarizeTraffic(received,parseTraffic({pagina:id}));
        assert.deepEqual([...available],[key]);
        assert.equal(totals.views[key],1);
        if(specs[id].minimal)assert.equal(totals.clicks,undefined);
        else {
          assert.equal(totals.clicks[key],targets.length*2);
          assert.equal(totals.actions[key],1);
          assert.equal(totals.navigation[key],1);
        }
        trials++;
      }
    }
  }
  assert.equal(trials,500);
});

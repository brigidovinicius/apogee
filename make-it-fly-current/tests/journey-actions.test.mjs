import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PGlite} from "@electric-sql/pglite";
import {renderToStaticMarkup} from "react-dom/server";
import {opportunityLoader} from "./helpers/load-opportunity-module.mjs";

const load=opportunityLoader();
const {pilotPages,pilotId,isPilotRecord}=load("lib/pilot-contract.ts");
const {contentPages,contentId,isContentSignal}=load("lib/content-contract.ts");
const {pageModels,modelId,isPageEvent}=load("lib/page-contract.ts");
const {coverage}=load("lib/admin/page-coverage.ts");
const {createPilotReading}=load("components/analytics/pilot-reading.ts");
const {otherControls}=load("lib/journey-actions.ts");
const spec={...pilotPages,...contentPages,...pageModels};
const row=(page,event="view",target="page")=>({page,event,target,device:"mobile"});

test("every inventory entry retains its own collection boundaries and every position has a stable code",()=>{
  const direct=coverage.filter(r=>r.version);
  assert.equal(coverage.length,140);
  assert.ok(!coverage.find(entry=>entry.id==="P140").version);
  assert.equal(direct.length,50);
  for(const {id,mode,version} of coverage){
    const page=spec[id];
    if(!version){assert.equal(page,undefined);continue;}
    const path=page.path.replace(/\[[^\]]+\]/g,"example-1");
    assert.deepEqual([modelId(path),pilotId(path),contentId(path)].filter(Boolean),[id]);
    const valid=pageModels[id]?isPageEvent:contentPages[id]?isContentSignal:isPilotRecord;
    for(const device of ["desktop","mobile"]){
      const events=[];
      const r=createPilotReading(id,device,e=>events.push(e));
      r.open("unknown");r.open("unknown");
      r.tick(0,0,[],null,null);
      for(const key of [...Object.keys(page.actions),...Object.keys(otherControls)]){
        assert.match(key,/^[A-Za-z0-9_.]{1,48}$/);
        r.act(key);r.act(key);r.act(key);
        const total=event=>events.filter(e=>e.target===key && e.event===event).length;
        const restricted=mode==="mínima" || (id==="P047" && Object.hasOwn(otherControls,key));
        assert.equal(total("click"),restricted?0:1,id+" "+key);
        assert.equal(total("repeat"),restricted?0:2,id+" "+key);
      }
      r.end();
      assert.equal(events.filter(e=>e.event==="view").length,1);
      assert.equal(events.filter(e=>e.event==="any_click").length,mode==="mínima"?0:1);
      assert.ok(events.every(valid),id);
      assert.equal(valid({...row(id,"repeat","raw-url")}),false);
      if(mode==="mínima")assert.deepEqual(events,[{...row(id),device}]);
    }
  }
});

test("only screens with the async save action can accept closed calendar response codes",()=>{
  for(const id of Object.keys(pageModels)){
    const allowed=["P006","P019","P020","P052","P054","P056"].includes(id);
    for(const op of ["save","remove"])for(const state of ["ok","error","redirect"]){
      assert.equal(isPageEvent(row(id,"result",op+"."+state)),allowed,id);
    }
    assert.equal(isPageEvent(row(id,"result","save.private")),false);
    assert.equal(isPageEvent({...row(id,"result","save.ok"),id:"private"}),false);
  }
  assert.equal(isPilotRecord(row("P026","result","save.ok")),false);
  assert.equal(isContentSignal(row("P004","result","save.ok")),false);
});

test("migration preserves history and repeated activations survive the API, PostgreSQL, detail and CSV",async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  const query=client=>async(strings,...args)=>(await client.query(strings.map((s,i)=>i?"$"+i+s:s).join(""),
    args.map((v,i)=>strings[i+1].startsWith("::jsonb")?JSON.stringify(v):v))).rows;
  const sql=query(db);
  sql.begin=run=>db.transaction(tx=>run(query(tx)));
  const source={getSql:()=>sql};
  const app=opportunityLoader({"@/lib/members/db":source,"./members/db":source,"./access":{requireAdmin:async()=>{}}});
  const {handleBehaviorPost}=app("lib/behavior.ts");
  const {GET}=app("app/api/admin/comportamento/exportar/route.ts");
  const {getPageOverview}=app("lib/admin/pages.ts");
  const {Detail}=app("components/admin/pilot-panel.tsx");
  const origin="https://example.invalid";
  for(const key of ["APOGEE_BEHAVIOR_ENABLED","APOGEE_CTA_ENABLED","APOGEE_CONTENT_JOURNEYS_ENABLED","APOGEE_PAGE_JOURNEYS_ENABLED","APOGEE_BEHAVIOR_PILOT_ENABLED"]){
    const prev=process.env[key];process.env[key]="true";
    t.after(()=>{if(prev===undefined)delete process.env[key];else process.env[key]=prev;});
  }
  await db.exec("create table blog_post(id int primary key,slug text,title text,status text,seo_noindex boolean default false,published_at timestamptz default now(),scheduled_at timestamptz); insert into blog_post(id,slug,title,status) values(501,'example','Post','published');");
  const migrate=name=>db.exec(readFileSync(new URL("../sql/behavior-"+name+".sql",import.meta.url),"utf8"));
  for(const name of ["pilot","content","pages"])await migrate(name);
  await db.exec("insert into apogee_page_daily values ((now() at time zone 'America/Sao_Paulo')::date,'P006','mobile','view','page',1)");
  await migrate("interactions");
  const send=async(v,events)=>handleBehaviorPost(new Request(origin+"/api/behavior",{
    method:"POST",headers:{origin,"content-type":"application/json","x-apogee-measurement":"allow-v"+v},
    body:JSON.stringify({events})}),{origin,rateLimit:()=>true});
  for(const [v,id,key] of [[2,"P001","resources.tools"],[3,"P004","body.read"],[4,"P006","list.save"]]){
    const item=v===3?{item:"K10501"}:{};
    const events=[row(id,"click",key),row(id,"any_click"),row(id,"repeat",key),row(id,"repeat",key)];
    if(v===4)events.push(row(id,"result","save.ok"),row(id,"result","save.ok"),row(id,"result","remove.error"));
    assert.equal((await send(v,events.map(e=>({...e,...item})))).status,202,id);
    assert.equal((await send(v,[events[0],events[0]].map(e=>({...e,...item})))).status,400);
  }
  assert.equal((await sql`select count::int n from apogee_content_daily where event='repeat'`)[0].n,2);
  assert.equal((await sql`select count::int n from apogee_behavior_pilot_daily where event='repeat'`)[0].n,2);
  const page=await getPageOverview({pagina:"P006"},false);
  assert.equal(page.state,"ready");
  for(const [e,n] of [["view",1],["click",1],["repeat",2],["any_click",1],["result",3],["goal",0]]){
    assert.equal(page.report.count(e),n,e);
  }
  const output=renderToStaticMarkup(Detail({report:page.report,models:true}));
  assert.match(output,/Respostas da agenda/);
  assert.match(output,/estado salvo confirmado/);
  assert.match(output,/Repetições/);
  const response=await GET(new Request(origin+"/exportar?versao=4&pagina=P006"));
  const csv=await response.text();
  assert.match(csv,/Acionamento repetido.*list.save.*"2"/);
  assert.match(csv,/Resposta da agenda.*save.ok.*"2"/);
  assert.equal((await send(4,[row("P052"),row("P052","result","save.ok")])).status,202);
  const hidden=await getPageOverview({pagina:"P052"},false);
  assert.deepEqual(hidden.hidden,["P052"]);assert.equal(hidden.report.rows.length,0);
  await assert.rejects(()=>db.exec("insert into apogee_page_daily values(current_date,'P050','desktop','repeat','other.button',1)"));
});

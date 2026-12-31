import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {renderToStaticMarkup} from "react-dom/server";
import {PGlite} from "@electric-sql/pglite";
import {opportunityLoader} from "./helpers/load-opportunity-module.mjs";

const load=opportunityLoader();
const inventory=load("contracts/behavior-inventory.json");
const {pageModels,modelIds,modelId,isPageEvent}=load("lib/page-contract.ts");
const {coverage,coverageLink}=load("lib/admin/page-coverage.ts");
const {parsePageReport}=load("lib/admin/page-report.ts");
const {createPilotReading}=load("components/analytics/pilot-reading.ts");
const origin="https://example.invalid";
const row=(page="P018",event="view",target="page",device="desktop")=>({page,event,target,device});
const migration=readFileSync(new URL("../sql/behavior-pages.sql",import.meta.url),"utf8");

function activate(t){
  for(const name of ["APOGEE_BEHAVIOR_ENABLED","APOGEE_CTA_ENABLED","APOGEE_PAGE_JOURNEYS_ENABLED","APOGEE_PAGE_JOURNEYS_REPORT","APOGEE_PAGE_OPERATIONS_ENABLED"]){
    const prior=process.env[name];
    t.after(()=>{if(prior===undefined)delete process.env[name];else process.env[name]=prior;});
    process.env[name]=String(!name.endsWith("_REPORT") && !name.includes("OPERATIONS"));
  }
}

test("the full inventory has one owner area, test and decision per model and no overlap between versions",()=>{
  const expected=Object.entries(inventory).filter(([id,r])=>[3,4].includes(r.stage) && ["mínima","detalhada"].includes(r.mode)
    && !["P004","P035","P133","P134"].includes(id)).map(([k])=>k);
  assert.deepEqual(modelIds,expected);
  assert.equal(coverage.length,140);
  assert.equal(coverage.find(entry=>entry.path==="/admin/botoes")?.mode,"teste");
  assert.equal(modelIds.length,38);
  assert.equal(modelIds.filter(k=>pageModels[k].minimal).length,9);
  assert.deepEqual(new Set(migration.match(/P\d{3}/g)),new Set(modelIds));
  const selection=parsePageReport({dias:"7c",dispositivo:"mobile"});
  for(const entry of coverage){
    const {id,path,app,mode,owner,check,state}=entry;
    assert.ok(owner && check && state);
    const href=coverageLink(selection,id);
    if(["teste","operacional","atalho"].includes(mode))assert.equal(href,null,id);
    else assert.ok(href.includes("dias=7c") && href.includes("dispositivo=mobile"),id);
    if(app!=="Apogee")continue;
    const route=path.replace(/\[[^\]]+\]/g,"exemplo-123");
    assert.equal(modelId(route),pageModels[id]?id:null,id);
    if(!pageModels[id])continue;
    assert.equal(pageModels[id].path,path);
    assert.equal(!!pageModels[id].minimal,mode==="mínima");
    assert.equal(modelId(route+"/"),id);
    if(path.includes("[")){
      const source=readFileSync(new URL("../app"+path+"/page.tsx",import.meta.url),"utf8");
      assert.ok(source.includes('data-journey-page="'+id+'"'),id);
    }
  }
  for(const path of ["/admin","/membros/perfil/alguem","/colecoes/secret","/oportunidades/avisos",
    "/membros/beneficios/voucher-openai","/membros/colecoes/abc/editar","/blog/post","/loja?email=x",
    "/membros/trilha/implementacao/aula-interativa","/__proto__","/calendarios/%2Fprivate","/oportunidades/a/b"])
    assert.equal(modelId(path),null,path);
  for(const params of [{item:"K0001"},{pagina:"P004"},{pagina:"P133"},{pagina:"P033"},{pagina:["P003"]},{pagina:"constructor"},{evento:"page_view"}])
    assert.equal(parsePageReport(params),null);
});

test("each detailed page has a working objective per position and minimum pages allow exactly one opening",()=>{
  for(const id of modelIds){
    const spec=pageModels[id];
    const rows=[];
    const reading=createPilotReading(id,"mobile",e=>rows.push(e));
    reading.open("unknown");
    reading.open("unknown");
    const zones=Object.keys(spec.sections);
    reading.tick(0,0,zones,zones[0],20);
    reading.tick(520,500,zones,zones[0],75);
    reading.tick(5520,500,zones,zones[0],100);
    for(const [key,action] of Object.entries(spec.actions)){
      assert.ok(action[1] && spec.sections[key.split(".")[0]],id+" "+key);
      reading.act(key);reading.act(key);
    }
    reading.navigate("external");
    reading.end();
    assert.ok(rows.every(isPageEvent),id);
    if(spec.minimal){
      assert.deepEqual(rows,[row(id,"view","page","mobile")]);
      for(const event of ["click","focus","reading","goal","navigation","arrival","section","signal"])
        assert.equal(isPageEvent(row(id,event)),false);
      continue;
    }
    assert.ok(zones.length>0 && Object.values(spec.actions).some(s=>s[2]),id);
    assert.equal(rows.filter(e=>e.event==="click").length,Object.keys(spec.actions).length,id);
    for(const event of ["view","reading","goal_seen","goal","any_click","last","pause"])
      assert.equal(rows.filter(e=>e.event===event).length,1,id+" "+event);
  }
});

test("page intake has its own gate, respects browser refusals and rejects private or mixed dimensions",async t=>{
  activate(t);
  const {handleBehaviorPost}=load("lib/behavior.ts");
  let writes=0;
  const post=async(events,headers={})=>(await handleBehaviorPost(new Request(origin+"/api/behavior",{
    method:"POST",headers:{origin,"content-type":"application/json","x-apogee-measurement":"allow-v4",...headers},
    body:JSON.stringify({events})}),{origin,rateLimit:()=>true,storePages:async()=>{writes++;return true;}})).status;
  for(const events of [[row(),row()],[row(),row("P019")],[row(),row("P018","reading","page","mobile")],
    [row("P033")],[row("P001")],[row("P004")],[row("P038","reading")],[row("P031","click","action.partner")],
    [row("P018","arrival","P038")],[row("P018","click","constructor")],[row("P018","goal","sale")],
    [row("P018","click","/loja")],[{...row(),item:"K0001"}],[{...row(),email:"address"}],[{...row(),device:"tablet"}]])
    assert.equal(await post(events),400,JSON.stringify(events));
  assert.equal(await post([row()],{dnt:"1"}),204);
  assert.equal(await post([row()],{"sec-gpc":"1"}),204);
  assert.equal(await post([row()],{origin:"https://other.invalid"}),403);
  assert.equal(await post([row()],{"x-apogee-measurement":""}),400);
  assert.equal(writes,0);
  assert.equal(await post([row()]),202);
  process.env.APOGEE_PAGE_JOURNEYS_ENABLED="false";
  assert.equal(await post([row()]),204);
  assert.equal(writes,1);
});

test("admin gate precedes all queries and CSV output",async()=>{
  let reads=0;
  const app=opportunityLoader({"./access":{requireAdmin:async()=>{throw Error("access denied");}},
    "@/lib/members/db":{getSql(){reads++;throw Error("no SQL");}}});
  await assert.rejects(app("app/admin/comportamento/page.tsx").default({searchParams:Promise.resolve({versao:"4"})}),/access denied/);
  await assert.rejects(app("app/api/admin/comportamento/exportar/route.ts").GET(new Request(origin+"/exportar?versao=4")),/access denied/);
  assert.equal(reads,0);
});

test("PostgreSQL, reporting, prior windows, protected slices, independent sources and export agree",async t=>{
  activate(t);
  const db=new PGlite();
  t.after(()=>db.close());
  let operationReads=0;
  const query=client=>async(strings,...args)=>{
    const source=strings.map((s,i)=>i?"$"+i+s:s).join("");
    if(source.includes("workshop_voucher_assignment"))operationReads++;
    // postgres.js serializes parameters described as JSONB, including strings already encoded as JSON.
    const params=args.map((arg,i)=>strings[i+1].startsWith("::jsonb") ? JSON.stringify(arg) : arg);
    return (await client.query(source,params)).rows;
  };
  const sql=query(db);
  sql.begin=fn=>db.transaction(tx=>fn(query(tx)));
  const data={getSql:()=>sql};
  const app=opportunityLoader({"./access":{requireAdmin:async()=>{}},"@/lib/members/db":data,"./members/db":data});
  const {storePages}=app("lib/page-store.ts");
  const {getPageOverview:overview}=app("lib/admin/pages.ts");
  const {GET}=app("app/api/admin/comportamento/exportar/route.ts");
  const csv=q=>GET(new Request(origin+"/exportar?versao=4"+q));
  const page=app("app/admin/comportamento/page.tsx").default;
  const render=async pagina=>renderToStaticMarkup(await page({searchParams:Promise.resolve({versao:"4",pagina})}));
  await db.exec(migration);
  const initial=await overview({});
  assert.equal(initial.state,"ready");
  assert.equal(initial.report.rows.length,0);
  assert.match(await render("all"),/Sem registros exibíveis no período/);
  await db.exec(`insert into apogee_page_daily values((now() at time zone 'America/Sao_Paulo')::date-90,'P018','mobile','view','page',111)`);
  await assert.rejects(db.exec("insert into apogee_page_daily values(current_date,'P038','desktop','click','page',1)"),{code:"23514"});
  for(const id of modelIds){
    const spec=pageModels[id], events=[row(id)];
    if(!spec.minimal){
      const target=Object.keys(spec.actions).find(k=>spec.actions[k][2]);
      events.push(row(id,"reading"),row(id,"any_click"),row(id,"exposure",target),row(id,"click",target),
        row(id,"goal_seen"),row(id,"goal"),row(id,"arrival","unknown"));
    }
    assert.ok(await storePages(events));
  }
  await db.exec(`update apogee_page_daily set count=6;
    insert into apogee_page_daily values ((now() at time zone 'America/Sao_Paulo')::date,'P039','mobile','view','page',4);
    insert into apogee_page_daily values ((now() at time zone 'America/Sao_Paulo')::date,'P037','mobile','view','page',7);
    insert into apogee_page_daily values ((now() at time zone 'America/Sao_Paulo')::date,'P018','mobile','view','page',1);
    insert into apogee_page_daily select (now() at time zone 'America/Sao_Paulo')::date-d,'P018','desktop',e,'page',8
      from generate_series(1,14) d cross join unnest(array['view','goal_seen','goal','reading']) e;`);
  assert.equal((await sql`select count(*)::int n from apogee_page_daily where day<(now() at time zone 'America/Sao_Paulo')::date-89`)[0].n,0);
  const all=await overview({});
  assert.equal(all.report.list.length,38);
  assert.equal(all.report.count("view"),38*6+8+14*8);
  assert.equal(all.report.count("view"),all.report.list.reduce((total,r)=>total+r.views,0));
  assert.equal(all.report.count("view"),all.report.dayRows.reduce((total,r)=>total+r.views,0));
  assert.equal(all.report.count("view"),all.report.byDevice.reduce((total,r)=>total+r.views,0));
  assert.deepEqual(all.hidden,["P039"]);
  assert.equal(all.report.count("click"),0);
  assert.equal((await overview({pagina:"P037"})).report.count("view"),13);
  assert.equal((await overview({pagina:"P039"})).report.count("view"),6);
  assert.equal((await overview({pagina:"P039",dispositivo:"mobile"})).report.rows.length,0);
  assert.equal((await overview({pagina:"P018",dias:"7c"})).report.list[0].comparison.goal,56);
  assert.equal((await overview({pagina:"P018"})).report.count("click","products.interest"),6);
  assert.equal((await overview({pagina:"P037"})).report.count("click","products.interest"),0);
  assert.equal((await csv("&pagina=P039&dispositivo=mobile")).status,200);
  assert.equal((await (await csv("&pagina=P039&dispositivo=mobile")).text()).trim().split("\n").length,1);
  assert.equal((await csv("&pagina=P039&pagina=P037")).status,400);
  assert.equal((await csv("&pagina=P033")).status,400);
  assert.equal((await csv("&item=K0001")).status,400);
  const detailCsv=await (await csv("&pagina=P018")).text();
  assert.match(detailCsv,/Abrir produto da coleção/);
  assert.doesNotMatch(detailCsv,/P037|P039/);
  assert.equal(operationReads,0);
  for(const id of modelIds){
    const html=await render(id);
    assert.ok(html.includes(pageModels[id].label),id);
    assert.equal(html.includes("Tempo em foco"),!pageModels[id].minimal,id);
    assert.equal(html.includes("Ações por posição"),!pageModels[id].minimal,id);
  }
  await db.exec(`create table store_drop_signup(consented_at timestamptz);
    create table member_benefit_redemption(started_at timestamptz,status text,reviewed_at timestamptz);
    create table member_benefit_saved(created_at timestamptz);
    create table radar_calendar_collection(created_at timestamptz);
    create table apogee_survey_response(created_at timestamptz,expires_at timestamptz);
    create table workshop_voucher_assignment(linked_at timestamptz);
    insert into store_drop_signup select now() from generate_series(1,12);
    insert into workshop_voucher_assignment select now() from generate_series(1,4);
    insert into apogee_survey_response select now(),now()-interval '1 day' from generate_series(1,6);
    insert into member_benefit_redemption select now(),'confirmed',now() from generate_series(1,5);`);
  process.env.APOGEE_PAGE_OPERATIONS_ENABLED="true";
  const live=await overview({});
  assert.deepEqual(live.operations,{store:12,redeemed:5,verified:5});
  assert.deepEqual((await overview({pagina:"P018"})).operations,{store:12});
  assert.equal((await overview({pagina:"P018",dispositivo:"mobile"})).operations,null);
  await csv("&pagina=P018");
  assert.equal(operationReads,2);
  process.env.APOGEE_PAGE_JOURNEYS_ENABLED="false";
  assert.equal((await overview({})).state,"disabled");
  assert.equal(await storePages([row()]),false);
  process.env.APOGEE_PAGE_JOURNEYS_REPORT="true";
  assert.equal((await overview({})).active,false);
});
test("enabled and consented screens use one observer without grouped or account events",()=>{
  let pathname="/loja",consent="allow";
  const screens=[];
  const {BehaviorTracker}=opportunityLoader({
    react:{useSyncExternalStore:()=>consent,useEffect:fn=>fn()},
    "next/navigation":{usePathname:()=>pathname},
    "./behavior-client":{configureBehavior(){},trackBehavior:()=>assert.fail("grouped tracking")},
    "./pilot-observer":{observeModel:id=>screens.push(id),watchModelEntry(){},forgetTransition(){}},
    "./cta-observer":{observeCallsToAction:()=>assert.fail("account tracking")},
  })("components/analytics/BehaviorTracker.tsx");
  const run=()=>BehaviorTracker({pagesEnabled:true,ctaEnabled:true,grant:"unused"});
  run();pathname="/membros/beneficios/resgates";run();
  pathname="/membros/colecoes/acompanhadas";run();
  pathname="/membros/notificacoes/preferencias";run();
  consent="deny";pathname="/loja";run();
  assert.deepEqual(screens,["P018","P031","P039"]);
});

test("page collection is independent of the pilot, skips staff and fails closed on uncertain roles",async t=>{
  activate(t);
  const old=process.env.APOGEE_BEHAVIOR_PILOT_ENABLED;
  t.after(()=>{if(old===undefined)delete process.env.APOGEE_BEHAVIOR_PILOT_ENABLED;else process.env.APOGEE_BEHAVIOR_PILOT_ENABLED=old;});
  process.env.APOGEE_BEHAVIOR_PILOT_ENABLED="false";
  let cookie=null,role="admin";
  const {JourneyTracker}=opportunityLoader({
    "better-auth/cookies":{getSessionCookie:()=>cookie},"next/headers":{headers:async()=>({})},
    "@/lib/members/dal":{getCurrentMember:async()=>role?{role}:null},
    "@/lib/members/journey":{journeyEnabled:()=>false},"./BehaviorTracker":{BehaviorTracker:()=>null},
  })("components/analytics/JourneyTracker.tsx");
  const enabled=async()=>(await JourneyTracker())?.props.children.props.pagesEnabled??false;
  assert.equal(await enabled(),true);
  cookie="test";assert.equal(await enabled(),false);
  role=null;assert.equal(await enabled(),false);
  role="member";assert.equal(await enabled(),true);
  process.env.APOGEE_PAGE_JOURNEYS_ENABLED="false";
  assert.equal(await enabled(),false);
});
test("reopening a completed activity cannot count as an attempt to finish it",()=>{
  const {FirstDeployProgress}=opportunityLoader({
    react:{useActionState:()=>[{},undefined,false]},"../actions":{},
  })("app/membros/trilha/primeiro-deploy/progress.tsx");
  assert.match(renderToStaticMarkup(FirstDeployProgress({completed:false})),/data-journey-complete=""/);
  assert.doesNotMatch(renderToStaticMarkup(FirstDeployProgress({completed:true})),/data-journey-complete/);
  assert.match(pageModels.P069.actions["end.complete"][1],/data-journey-complete/);
  assert.notEqual(pageModels.P030.actions["action.consult"][1],pageModels.P030.actions["action.request"][1]);
});

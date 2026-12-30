import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { renderToStaticMarkup } from "react-dom/server";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const load = opportunityLoader();
const {pilotIds,pilotPages,pilotId,isPilotEvent} = load("lib/pilot-contract.ts");
const inventory = load("contracts/behavior-inventory.json");
const {createPilotReading} = load("components/analytics/pilot-reading.ts");
const {pilotBatch} = load("lib/pilot-store.ts");
const {parsePilot,buildPilotReport} = load("lib/admin/pilot-report.ts");
const today = "2026-12-30";
const origin = "https://example.test";
const flags = ["APOGEE_BEHAVIOR_ENABLED","APOGEE_CTA_ENABLED","APOGEE_BEHAVIOR_PILOT_ENABLED","APOGEE_GROK_BEHAVIOR_ENABLED","APOGEE_PILOT_OPERATIONS_ENABLED"];
function enable(t) {
  const config={STRIPE_MODE:"test",STRIPE_GROK_PAYMENT_LINK_ID:"plink_Demo",STRIPE_GROK_PRODUCT_ID:"prod_Demo",STRIPE_GROK_PRICE_ID:"price_Demo"};
  for (const key of [...flags,...Object.keys(config)]) {
    const old=process.env[key];
    process.env[key]=config[key] ?? "true";
    t.after(()=>{ if(old===undefined)delete process.env[key];else process.env[key]=old; });
  }
}
const event = (page, name="view",target="page",device="mobile")=>({page,event:name,target,device});
function read(page,device="mobile") {
  const rows = [];
  const reading = createPilotReading(page,device,r=>rows.push(r));
  reading.open("unknown");
  const hits = (e,k)=>rows.filter(r=>r.event===e && (!k||r.target===k)).length;
  return {reading,rows,hits};
}

test("all 32 pilot decisions resolve to 7 detailed, 3 minimal and 22 isolated or operational models",()=>{
  const entries=Object.entries(inventory).filter(([,v])=>v.stage===2);
  assert.equal(entries.length,32);
  assert.equal(pilotIds.length,10);
  assert.equal(pilotIds.filter(k=>pilotPages[k].minimal).length,3);
  for(const [id,meta] of entries){
    if(!["mínima","detalhada"].includes(meta.mode)){
      assert.equal(pilotId(meta.path.replace(/\[.*\]/,"example")),null,id);
      continue;
    }
    const spec=pilotPages[id];
    assert.equal(pilotId(spec.path+"/"),id);
    assert.equal(Boolean(spec.minimal),meta.mode==="mínima");
    assert.equal(spec.legacy,meta.legacy);
    assert.equal(spec.path,meta.path.replace("[slug]","sua-equipe-de-funcionarios-ia"));
    assert.ok(spec.minimal || Object.values(spec.actions).some(([,,goal])=>goal),id);
    for(const [key,[label,selector]] of Object.entries(spec.actions)){
      assert.ok(label && selector && key.includes("."),key);
      assert.ok(isPilotEvent(event(id,"exposure",key)));
      assert.ok(isPilotEvent(event(id,"click",key)));
    }
  }
  for(const path of ["/membros/cursos/test","/produtos/test","/admin","/previa/sales","/membros/perfil","/membros/cadastro?token=test","/internal","/membros/entrar/google/concluir"])
    assert.equal(pilotId(path),null);
});

test("same action in two positions, quick keyboard action and checkout attempts have distinct units",()=>{
  const {reading:r,hits} = read("P026");
  r.expose("menu.tools");r.act("menu.tools");r.act("menu.tools");r.act("card.tools");
  assert.equal(hits("exposure"),2);
  assert.equal(hits("assisted","card.tools"),1);
  for(const metric of ["goal_seen","goal","any_click"])assert.equal(hits(metric),1);
  assert.equal(hits("click"),2);
  for(const id of ["P010","P027"]){
    const checkout=read(id);
    checkout.reading.checkout();
    assert.equal(checkout.hits("attempt"),1);
    checkout.reading.checkout();
    assert.equal(checkout.hits("attempt"),2);
    assert.equal(checkout.hits("click"),1);
    assert.equal(checkout.hits("goal"),1);
    assert.ok(checkout.rows.every(e=>e.page===id && isPilotEvent(e)));
    assert.equal(pilotBatch(checkout.rows).find(e=>e.event==="attempt").count,2);
  }
  const avulso=read("P024");
  avulso.reading.act("offer.buy"); avulso.reading.checkout();
  assert.equal(avulso.hits("goal"),1);assert.equal(avulso.hits("attempt"),0);
  const course=read("P042");
  course.reading.act("player.first"); course.reading.act("program.first");
  assert.equal(course.hits("goal"),1);
});

test("attention, dwell and scroll require eligible readings, deduplicate and close exactly once",()=>{
  const {reading:r,hits} = read("P048");
  const tick = (ms,depth=null)=>r.tick(ms,250,["github"],"github",depth);
  tick(0);tick(250);assert.equal(hits("section"),0);tick(500);assert.equal(hits("section"),1);
  assert.equal(hits("scrollable"),0);
  r.interrupt();tick(20000);assert.equal(hits("pause"),0);
  for(let t=20250;t<=82000;t+=250)tick(t,100);
  assert.equal(hits("focus"),3);assert.equal(hits("depth"),4);assert.equal(hits("pause"),1);
  r.end();r.end();r.act("github.open");
  assert.equal(hits("last","github"),1);assert.equal(hits("quiet"),1);assert.equal(hits("click"),0);
  const short = read("P001");
  short.reading.tick(0,0,["opening"],"opening",null);short.reading.end();
  assert.equal(short.hits("last"),0);
});

test("signup, login, Google redirect, authentication error and recovery accept only their fixed steps",()=>{
  for(const id of ["P036","P043","P045"]){
    const {reading:r,rows,hits} = read(id);
    r.tick(1000,250,["annual"],"annual",80);r.act("annual.pay");
    for(const step of ["available","start","submit","submit","google","paid","error"])r.signal(step);
    r.end();
    assert.equal(hits("goal"),id==="P045" ? 0:1);
    assert.equal(hits("signal","submit"),id==="P045" ? 0:1);
    assert.ok(rows.every(e=>["signal","view","goal","goal_seen"].includes(e.event)));
    assert.equal(hits("signal","paid"),0);
    if(id==="P045")assert.equal(rows.length,1);
  }
});

test("server gates eliminate cookies, unknown dimensions, payment claims, active v1 overlap and refused batches", async t=>{
  enable(t);
  const {handleBehaviorPost}=load("lib/behavior.ts");
  const writes=[],old=[];
  const post=async(events,headers={})=>handleBehaviorPost(new Request(origin+"/api/behavior",{
    method:"POST",headers:{origin,"content-type":"application/json","x-apogee-measurement":"allow-v2",...headers},
    body:JSON.stringify({events}),
  }),{ origin,rateLimit:()=>true,storePilot:async x=>writes.push(x),store:async x=>old.push(x) });
  const view=event("P010");
  assert.equal((await post([view],{dnt:"1"})).status,204);
  assert.equal((await post([view],{"sec-gpc":"1"})).status,204);
  assert.equal((await post([view],{origin:"https://invalid.test"})).status,403);
  for(const item of [{...view,contact:"anything"},event("P007"),event("P036","signal","confirmed"),event("P043","signal","confirmed"),event("P036","depth","25"),
    event("P010","signal","paid"),event("P010","signal","session_created"),event("P042","signal","granted"),
    event("P048","attempt","annual.pay"),event("P027","click","offer.buy"),event("P001","arrival","P045"),
    event("P001","navigation","/secret"),event("P043","signal","anything"),event("P001","view","page","other")]){
    assert.equal((await post([item])).status,400,JSON.stringify(item));
  }
  for(const events of [[view,view],[view,event("P027")],[view,event("P010","reading","page","desktop")]])assert.equal((await post(events)).status,400);
  assert.equal(writes.length,0);
  assert.equal((await post([view],{cookie:"unrelated=synthetic"})).status,202);
  assert.deepEqual(writes[0],[{...view,count:1}]);
  assert.equal((await post([event("annual_offer","page_view","view")],{"x-apogee-measurement":"allow-v1"})).status,204);
  assert.equal(old.length,0);
  process.env.APOGEE_BEHAVIOR_PILOT_ENABLED="false";
  assert.equal((await post([view])).status,204);
  assert.equal((await post([event("annual_offer","page_view","view")],{"x-apogee-measurement":"allow-v1"})).status,202);
  assert.equal(writes.length,1);assert.equal(old.length,1);
});
test("both versions remain separate, with daily, page and device reconciliation",()=>{
  const rows=[];
  for(const page of pilotIds) for(const device of ["mobile","desktop"]) {
    for(const day of ["2026-12-28","2026-12-29",today])rows.push({...event(page,"view","page",device),day,total:"2"});
  }
  const filter = parsePilot({dias:"7c"});
  const all=buildPilotReport(today,rows,filter,[{page:"home",total:"90"}]);
  assert.equal(all.list.find(r=>r.id==="P001").legacy,90);
  assert.equal(all.count("view"),80);
  for(const series of [all.dayRows,all.list,all.byDevice])assert.equal(series.reduce((n,r)=>n+r.views,0),80);
  assert.equal(buildPilotReport(today,rows,parsePilot({pagina:"P042",dispositivo:"mobile",inicio:"2026-12-29",fim:"2026-12-29"})).count("view"),2);
  for(const pagina of ["P020","P099","P028","__proto__",["P026","P010"]])assert.equal(parsePilot({pagina}),null);
  assert.equal(buildPilotReport(today,rows,parsePilot({inicio:today,fim:today})),null);
});

test("an equal prior interval needs closed days with observed openings, and never inflates the current CSV",()=>{
  const rows=[];
  for (const day of ["2026-12-26","2026-12-27","2026-12-28","2026-12-29"]) {
    for(const [e,total] of [["view","20"],["goal_seen","10"],["goal",day<"2026-12-28"?"3":"7"]])
      rows.push({...event("P010",e),day,total});
  }
  const filter=parsePilot({pagina:"P010",inicio:"2026-12-28",fim:"2026-12-29"});
  const result=buildPilotReport(today,rows,filter);
  assert.equal(result.rows.length,6);
  assert.equal(result.list[0].goal,14);
  assert.deepEqual(result.list[0].comparison,{start:"2026-12-26",end:"2026-12-27",goal:6,seen:20});
  const gap=buildPilotReport(today,rows.filter(r=>r.day!=="2026-12-28"),filter);
  assert.equal(gap.list[0].comparison,null);
  assert.equal(gap.dayRows[0].hasData,false);
  assert.equal(gap.byDevice[1].hasData,false);
  assert.equal(buildPilotReport(today,rows,parsePilot({pagina:"P010",dias:"7"})).list[0].comparison,null);
});

test("admin-only report and CSV, including disabled mode, refuse before any SQL",async()=>{
  let connections=0;
  const mocked=opportunityLoader({"./access":{requireAdmin:async()=>{throw Error("denied")}},
    "@/lib/members/db":{getSql:()=>{connections++;throw Error("query")}}});
  await assert.rejects(mocked("app/admin/comportamento/page.tsx").default({searchParams:Promise.resolve({versao:"2"})}),/denied/);
  await assert.rejects(mocked("app/api/admin/comportamento/exportar/route.ts").GET(new Request(origin+"/exportar?versao=2")),/denied/);
  assert.equal(connections,0);
});

test("disposable Postgres covers storage, synthetic signup, payment outcomes, access release and returns", async t=>{
  enable(t);
  const db=new PGlite();
  t.after(()=>db.close());
  await db.exec(readFileSync(new URL("../sql/behavior-pilot.sql",import.meta.url),"utf8"));
  await db.exec(readFileSync(new URL("../sql/behavior-daily.sql",import.meta.url),"utf8"));
  await db.exec(`
    create table "user"(id text primary key,email text,email_verified boolean,blocked boolean);
    create table community_subscription(id text primary key,user_id text,livemode boolean);
    create table community_invoice(id text primary key,subscription_id text,period_start timestamptz,period_end timestamptz,status text,fraud_review_required boolean);
    create table community_guest_checkout(session_id text primary key,status text,claimed_at timestamptz,created_at timestamptz,livemode boolean);
    create table course_purchase(session_id text primary key,course_slug text,livemode boolean,status text,user_id text,email text,recorded_at timestamptz);
    insert into "user" values('demo','demo@example.test',false,false);
    insert into community_subscription values('annual','demo',false);
    insert into community_invoice values('inv','annual',now()-interval '1 day',now()+interval '30 days','unpaid',false);
    insert into community_guest_checkout values ('guest','open',null,now(),false), ('cancel','expired',null,now(),false);
    insert into course_purchase values ('course','sua-equipe-de-funcionarios-ia',false,'paid',null,'demo@example.test',now());
    insert into apogee_behavior_daily values((now() at time zone 'America/Sao_Paulo')::date,'home','page_view','view','mobile',91);
    insert into apogee_behavior_pilot_daily values ((now() at time zone 'America/Sao_Paulo')::date-90,'P001','view','page','mobile',99);
  `);
  const sql = async (strings,...args) => {
    // Match postgres.js encoding when a placeholder is inferred as JSONB.
    const params=args.map((arg,i)=>strings[i+1].startsWith("::jsonb") ? JSON.stringify(arg) : arg);
    return (await db.query(strings.map((s,i)=>i?"$"+i+s:s).join(""),params)).rows;
  };
  sql.begin=async fn=>fn(sql);
  const fake=opportunityLoader({"./access":{requireAdmin:async()=>{}}, "@/lib/members/db":{getSql:()=>sql}});
  const {storePilot}=fake("lib/pilot-store.ts");
  const {getPilotOverview}=fake("lib/admin/pilot.ts");
  const {communityAccess}=fake("lib/billing/community-store.ts");
  const {ownsCourse}=fake("lib/billing/course-store.ts");
  const {GET}=fake("app/api/admin/comportamento/exportar/route.ts");
  const page=fake("app/admin/comportamento/page.tsx").default;
  for(const id of pilotIds) {
    const {reading:r,rows}=read(id);
    r.tick(0,0,[], "",null);
    if(id==="P010" || id==="P027") r.checkout();
    if(id==="P027") r.signal("returned");
    if(id==="P036") r.signal("start");
    await storePilot(pilotBatch(rows));
  }
  const {recordEmailSignup}=fake("lib/behavior.ts");
  await recordEmailSignup(new Headers({"sec-gpc":"1"}),"v2-mobile");
  await recordEmailSignup(new Headers(),"mobile");
  await recordEmailSignup(new Headers(),"v2-mobile");
  const start=await getPilotOverview({});
  assert.equal(start.report.count("signal","confirmed"),1);
  assert.equal((await getPilotOverview({pagina:"P036",dispositivo:"desktop"})).report.count("signal","confirmed"),0);
  assert.equal(start.state,"ready");
  assert.equal(start.report.count("view"),10);
  assert.equal(start.report.count("attempt"),2);
  assert.equal(start.report.list.find(r=>r.id==="P001").legacy,91);
  assert.equal(start.operations.annual,0);
  assert.equal(start.operations.coursePaid,1);
  assert.equal(start.operations.courseAssigned,0);
  assert.equal(start.operations.claimed,0);
  assert.equal((await communityAccess("demo",false,sql)).active,false);
  assert.equal(await ownsCourse("demo",sql),false);
  for(let i=0;i<2;i++)await db.exec(`
    update community_invoice set status='paid' where id='inv';
    update community_guest_checkout set status='complete',claimed_at=now() where session_id='guest';
    update course_purchase set user_id='demo' where session_id='course';
  `);
  assert.equal((await communityAccess("demo",false,sql)).requiresEmailVerification,true);
  assert.equal(await ownsCourse("demo",sql),false);
  await db.exec('update "user" set email_verified=true');
  assert.equal((await communityAccess("demo",false,sql)).active,true);
  assert.equal(await ownsCourse("demo",sql),true);
  const paid=await getPilotOverview({});
  assert.deepEqual(paid.operations,{mode:"test",annual:1,refunded:0,guestSessions:2,claimed:1,coursePaid:1,courseAssigned:1,courseRefunded:0});
  assert.equal((await getPilotOverview({dispositivo:"mobile"})).operations,null);
  assert.equal((await getPilotOverview({pagina:"P048"})).operations,null);
  for(const pagina of ["all",...pilotIds]) {
    const html=renderToStaticMarkup(await page({searchParams:Promise.resolve({versao:"2",pagina})}));
    assert.doesNotMatch(html,/NaN|Infinity|demo@example|Sem dados do piloto/);
    assert.match(html,/Cobertura e versões/);
    if(pilotPages[pagina]?.minimal)assert.doesNotMatch(html,/Botões e links por posição|Tempo em foco/);
    if(["P010","P027"].includes(pagina))assert.match(html,/1 tentativa de checkout/);
    if(pagina==="P010")assert.doesNotMatch(html,/Compras pagas/);
  }
  const response=await GET(new Request(origin+"/exportar?versao=2&pagina=P010"));
  assert.equal(response.status,200);
  assert.match(response.headers.get("cache-control"),/private, no-store/);
  const csv=await response.text();
  assert.doesNotMatch(csv,/P027|session|example|demo@|inv|Faturas pagas/);
  assert.match(csv,/Tentativa de checkout/);
  assert.equal(csv.trim().split("\r\n").length,(await getPilotOverview({pagina:"P010"})).report.rows.length+1);
  assert.equal((await GET(new Request(origin+"/exportar?versao=2&pagina=P036&pagina=P048"))).status,400);
  await db.exec("update course_purchase set status='refunded';update community_invoice set status='refunded'");
  assert.equal((await communityAccess("demo",false,sql)).active,false);
  assert.equal(await ownsCourse("demo",sql),false);
  const after=await getPilotOverview({});
  assert.equal(after.operations.refunded,1);assert.equal(after.operations.courseRefunded,1);
  assert.equal(after.operations.annual,0);assert.equal(after.operations.coursePaid,0);
  assert.equal((await db.query("select count(*) as n from apogee_behavior_pilot_daily where count=99")).rows[0].n,0);
  process.env.APOGEE_BEHAVIOR_PILOT_ENABLED="false";
  const oldReport=process.env.APOGEE_BEHAVIOR_PILOT_REPORT;
  t.after(()=>{ if(oldReport===undefined)delete process.env.APOGEE_BEHAVIOR_PILOT_REPORT;else process.env.APOGEE_BEHAVIOR_PILOT_REPORT=oldReport; });
  process.env.APOGEE_BEHAVIOR_PILOT_REPORT="false";
  assert.equal((await getPilotOverview({})).state,"disabled");
});
test("the real login action only records a server-confirmed member login and keeps the configured redirect",async t=>{
  enable(t);
  const writes=[];
  let role="member", fail=false;
  const sql=async(text,...args)=>{
    if(text.join("").includes("insert into apogee_behavior_pilot_daily")) writes.push(...JSON.parse(args[0]));
    return [];
  };
  sql.begin=fn=>fn(sql);
  const auth=opportunityLoader({
    "next/headers":{headers:async()=>new Headers()},
    "next/navigation":{redirect:path=>{throw Error("redirect "+path);},RedirectType:{replace:"replace"}},
    "next/cache":{},
    "@/lib/members/db":{getSql:()=>sql},
    "@/lib/members/auth":{getAuth:()=>({api:{signInEmail:async()=>{
      if(fail)throw {status:"UNAUTHORIZED",body:{code:"INVALID_EMAIL_OR_PASSWORD"}};
      return {user:{role},token:"synthetic"};
    }}})},
    "@/lib/members/dal":{clientIp:async()=>"127.0.0.1"},
    "@/lib/members/rate-limit":{consumeRateLimit:async()=>true},
    "@/lib/members/forum":{},"@/lib/billing/config":{},"@/lib/billing/store":{},
  })("app/membros/actions.ts").signIn;
  const form=new FormData();
  form.set("email","demo@example.test");form.set("password","local-test-password");form.set("next","/membros");
  await assert.rejects(auth({},form),/redirect \/membros/);
  form.set("measurementDevice","v2-mobile");
  role="admin";await assert.rejects(auth({},form),/redirect \/membros/);
  role="member";fail=true;
  assert.ok((await auth({},form)).message);
  assert.equal(writes.length,0);
  fail=false;await assert.rejects(auth({},form),/redirect \/membros/);
  assert.deepEqual(writes,[{...event("P043","signal","confirmed"),count:1}]);
});

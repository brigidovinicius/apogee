import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const load = opportunityLoader();
const { surfaces, validReading, zoneNames, actionNames } = load("lib/cta-contract.ts");
const { behaviorPage, validBehaviorEvent } = load("lib/behavior-contract.ts");
const { markersFor } = load("components/analytics/cta-markers.ts");
const reading = { grant: randomUUID(), view: randomUUID(), revision:1, page:"home", seconds:6,
  depth:80,path:["opening","events","opening"],pauses:["opening"],impressions:["home_join"],clicks:["home_join"] };
function enable(t) {
  for (const key of ["APOGEE_CTA_ENABLED","APOGEE_BEHAVIOR_ENABLED","APOGEE_MEMBER_JOURNEY_ENABLED"]) {
    const old = process.env[key];
    t.after(()=>{ if(old===undefined) delete process.env[key]; else process.env[key]=old; });
    process.env[key]="true";
  }
}

test("approved pages, markers, actions and boundaries", () => {
  for (const [page, surface] of Object.entries(surfaces)) {
    const markers = markersFor(page, surface.actions);
    assert.deepEqual(markers.zones.map(([k])=>k).sort(),[...surface.zones].sort());
    for (const name of surface.zones) assert.ok(zoneNames[name]);
    for (const name of surface.actions) assert.ok(actionNames[name]);
    for (const [key] of markers.controls) assert.ok(validBehaviorEvent({page,event:"cta_view",target:key,device:"desktop"}));
  }
  assert.equal(behaviorPage("/eventos/out-of-office"),null);
  assert.equal(behaviorPage("/eventos/out-of-office",false,true),"out_of_office");
  for(const path of ["/admin","/membros/perfil/ana","/membros/convite","/membros/notificacoes/preferencias","/colecoes/x","/produtos/outro"])
    assert.equal(behaviorPage(path,true,true),null);
  assert.ok(validReading(reading));
  for(const extra of [{email:"test"},{userId:"42"},{device:"mobile"},{view:"name"},{grant:"old"},{page:"login"},
    {page:"grok_offer"},{depth:101},{seconds:7201},{revision:0},{path:["private"]},{path:Array(41).fill("opening")},
    {impressions:["home_join","home_join"]},{clicks:["home_signup"]},{clicks:["https://example.org/"]}])
    assert.equal(validReading({...reading,...extra}),false,JSON.stringify(extra));
});

test("separate daily counts, no segmentation leakage or inferred purchases", () => {
  const {buildCtaReport} = load("lib/admin/cta-report.ts");
  const row=(event,target,total,changes={})=>({day:"2026-12-19",page:"home",device:"mobile",event,target,total,...changes});
  const report=buildCtaReport("2026-12-19",[
    row("reading_start","view","10"),row("reading_action","view","3"),row("zone_pause","opening","5"),
    row("cta_view","home_join","6"),row("cta_click","home_join","2"),row("last_quiet","opening","2"),
    row("reading_start","view","100",{day:"2026-12-12"}),row("reading_start","view","40",{device:"desktop"}),
    row("reading_start","view","90",{page:"event_page"}),row("page_view","view","400"),
  ],{dias:"7",dispositivo:"mobile",pagina:"__proto__"});
  assert.equal(report.page,"home");assert.equal(report.views,10);assert.equal(report.acted,3);
  assert.deepEqual(report.buttons,[{name:"Criar conta · ver planos",views:6,clicks:2}]);
  assert.equal(report.daily.length,7);assert.equal(report.zones[0].quiet,2);
  assert.equal(report.zones[0].pauses,5);
});

test("private endpoint fails closed for invalid origins, opt-out, disabled features, no session and invalid payloads",async t=>{
  enable(t);
  let approved=false; const writes=[];
  const {POST}=opportunityLoader({
    "@/lib/members/dal":{getMemberFromHeaders:async()=>approved?{id:"one",role:"member"}:null},
    "@/lib/members/mail":{applicationOrigin:()=>"https://example.test"},
    "@/lib/behavior":{consumeMeasurement:()=>true},
    "@/lib/members/journey":{journeyEnabled:load("lib/members/journey.ts").journeyEnabled,
      storeReading:(...args)=>writes.push(args)},
  })("app/api/membros/jornada/route.ts");
  const send=async(headers={},data=reading)=>(await POST(new Request("https://example.test",{
    method:"POST",headers:{origin:"https://example.test","content-type":"application/json","x-apogee-measurement":"member-v1",...headers},body:JSON.stringify(data)
  }))).status;
  assert.equal(await send(),204);approved=true;
  assert.equal(await send({origin:"https://other.test"}),403);
  assert.equal(await send({"x-apogee-measurement":"allow-v1"}),403);
  assert.equal(await send({"sec-gpc":"1"}),204);assert.equal(await send({dnt:"1"}),204);
  assert.equal(await send({}, {...reading,userId:"other"}),400);
  assert.equal(await send({}, "a".repeat(4200)),413);
  process.env.APOGEE_MEMBER_JOURNEY_ENABLED="paused";
  assert.equal(await send(),204);assert.equal(writes.length,0);
  process.env.APOGEE_MEMBER_JOURNEY_ENABLED="true";
  assert.equal(await send(),204);assert.deepEqual(writes,[["one",reading]]);
});

test("private SQL enforces account binding, out-of-order updates, audit, expiry and deletion across tabs",async t=>{
  enable(t);
  const db=new PGlite();
  t.after(()=>db.close());
  await db.exec(`create table "user"(id text primary key,role text,adult_declared boolean default true,created_at timestamptz default now(),
    blocked boolean default false,email_verified boolean default true,can_manage_admins boolean default false,
    name text,username text,email text,bio text,image text);
    insert into "user"(id,role,can_manage_admins) values ('admin','admin',true),('one','member',false),('two','member',false);`);
  const run=file=>db.exec(readFileSync(new URL("../"+file+".sql",import.meta.url),"utf8"));
  await run("drizzle/0032_member_activity");
  await run("sql/member-journey");
  for (const m of ["daily","annual-funnel","blog-radar","store-drop","calendar","grok-offer","cta","cta"]) await run("sql/behavior-"+m);
  await db.exec(`insert into apogee_behavior_daily values(current_date,'event_page','action','event_online_selected','mobile',1)`);
  for (const [page, surface] of Object.entries(surfaces)) {
    await db.query("insert into apogee_behavior_daily values(current_date,$1,'reading_start','view','mobile',1)",[page]);
    for (const [event, targets] of [["zone_view",surface.zones],["cta_click",surface.actions]]) {
      await db.query("insert into apogee_behavior_daily select current_date,$1,$2,unnest($3::text[]),'desktop',1",[page,event,targets]);
    }
  }
  await assert.rejects(db.exec("insert into apogee_behavior_daily values(current_date,'home','cta_click','secret','mobile',1)"));
  const sql=async (parts,...args)=>(await db.query(parts.map((s,i)=>i?"$"+i+s:s).join(""),args)).rows;
  sql.begin=fn=>db.transaction(async session=>{
    const tx=async(parts,...args)=>(await session.query(parts.map((s,i)=>i?"$"+i+s:s).join(""),args)).rows;
    tx.array=values=>values;
    return fn(tx);
  });
  const mock={getSql:()=>sql};
  const dal=opportunityLoader({"./db":mock,"@/lib/members/db":mock,"./access":{requireAdmin:async()=>({id:"admin"})}});
  const {journeyPreference,setJourneyPreference,storeReading}=dal("lib/members/journey.ts");
  const {privateJourney}=dal("lib/admin/member-journey.ts");
  await setJourneyPreference("one",true);
  await setJourneyPreference("two",true);
  const r={...reading,grant:(await journeyPreference("one")).grant_id};
  await storeReading("two",r);
  assert.equal((await privateJourney("two")).rows.length,0);
  await storeReading("one",{...r,revision:2,depth:90});
  await storeReading("one",r);
  assert.equal((await privateJourney("one")).rows[0].depth,90);
  await db.exec(`update "user" set can_manage_admins=false where id='admin'`);
  assert.equal((await privateJourney("one")).rows,null);
  assert.equal((await db.query("select * from member_profile_access where area='journey'")).rows.length,3);
  await db.exec(`update "user" set can_manage_admins=true where id='admin';
    update member_journey_reading set started_at=now()-interval '31 days'`);
  assert.equal((await privateJourney("one")).rows.length,0);
  await storeReading("one",{...r,view:randomUUID()});
  assert.equal((await db.query("select * from member_journey_reading")).rows.length,1);
  await setJourneyPreference("one",false);
  await setJourneyPreference("one",true);
  await storeReading("one",r);
  assert.equal((await db.query("select * from member_journey_reading")).rows.length,0);
  await db.exec(`update "user" set adult_declared=false where id='one'`);
  await assert.rejects(setJourneyPreference("one",true));
});

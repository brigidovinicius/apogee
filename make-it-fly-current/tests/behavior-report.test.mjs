import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { PGlite } from "@electric-sql/pglite";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const load = opportunityLoader();
const { buildBehaviorReport } = load("lib/admin/behavior-report.ts");
const { parseBehaviorParams, reportQuery, pages, eventTable } = load("lib/admin/behavior-scope.ts");
const { shiftBehaviorDay } = load("lib/admin/behavior-insights.ts");
const { BLOG_RADAR_ARTICLES } = load("lib/behavior-contract.ts");
const today = "2026-12-30";
const row = (offset = 0, page = "home", event = "page_view", target = "view", total = 1, device = "mobile") =>
  ({ day: shiftBehaviorDay(today,offset), page, event, target, device, total: String(total) });
const report = (records, params = {}) =>
  buildBehaviorReport(today, records, parseBehaviorParams(params), { grok:true, cta:true });

function harness(records, authorize = async () => {}) {
  return opportunityLoader({
    "./access": { requireAdmin: authorize },
    "@/lib/members/db": { getSql: () => async () => [{ today, records }] },
  });
}

test("all categories, device, date and page share one scope across totals, CTA, Grok, blog and detail", () => {
  const article = BLOG_RADAR_ARTICLES[0].key;
  const data = [
    row(-7,"home"), row(-8,"home","page_view","view",900), row(),
    row(-1,"home","page_view","view",200,"desktop"), row(-1,"home","reading_start"),
    row(-1,"grok_offer","page_view","view",2), row(-1,"grok_offer","grok_view","offer",1),
    row(-1,"grok_offer","page_view","view",8,"desktop"), row(-1,"blog_article","blog_radar_view",article,3),
    row(-1,"blog_article","blog_radar_click",article), row(-9,"blog_article","blog_radar_view",article,20),
    row(-2,"signup","action","signup_confirmed"), row(-1,"annual_summary","action","checkout_start",3),
    row(-1,"radar_list","filter_apply","applied"), row(-1,"home","navigation","community",10),
  ];
  const scope = { dias:"7c", dispositivo:"mobile" };
  const all = report(data,scope);
  assert.equal(all.byPage.length,34);
  assert.deepEqual(all.insights.totals,{views:3, navigation:10,actions:4,filters:1});
  assert.equal(all.insights.daily.length,7);
  assert.equal(all.grok["page_view/view"],2);
  assert.equal(all.blog[0].views,3);
  assert.equal(all.blog[0].firstDay,shiftBehaviorDay(today,-9));
  assert.equal(all.blog[0].clicks,1);
  for(const metric of ["views","navigation","actions","filters"]) {
    const sum=xs=>xs.reduce((s,n)=>s+n,0);
    assert.equal(sum(all.byPage.map(r=>r[metric])), all.insights.totals[metric]);
    assert.equal(sum(all.insights.daily.map(r=>r.counts[metric])), all.insights.totals[metric]);
    assert.equal(sum(["desktop","mobile"].map(device=>report(data,{...scope,dispositivo:device}).insights.totals[metric])),
      report(data,{dias:"7c"}).insights.totals[metric]);
  }
  const home=report(data,{...scope,pagina:"home"});
  assert.equal(home.cta.views,1);
  assert.equal(home.cta.daily.length,7);
  assert.equal(home.cta.daily.at(-1).day,"2026-12-29");
  assert.equal(home.grok,null);
  assert.equal(home.blog,null);
  assert.deepEqual(home.insights.totals,{views:1,navigation:10,actions:0,filters:0});
  assert.equal(report(data,{pagina:"signup"}).cta,null);
  assert.equal(report(data,{pagina:"signup"}).insights.totals.actions,1);
  assert.equal(report(data,{pagina:"grok_offer",dias:"7"}).grok["page_view/view"],10);
  assert.equal(report(data,{dias:"7"}).insights.daily.at(-1).today,true);
});

test("closed intervals include both boundaries, align previous period and reject invalid or duplicated filters", () => {
  const range={inicio:"2026-12-24",fim:"2026-12-26"};
  const result=report([row(-12),row(-9),row(-6),row(-4),row(-3),row(-5,"home","action","x")],range);
  assert.equal(result.insights.daily.length,3);
  assert.equal(result.insights.totals.views,2);
  assert.equal(result.insights.previousWeek.start,"2026-12-21");
  assert.equal(result.insights.variations.views.percent,100);
  assert.equal(result.insights.variations.actions.reason,"history");
  assert.equal(report([row(-1)],{dias:"30c"}).insights.comparisonDays,30);
  for(const values of [{pagina:"__proto__"},{dispositivo:"fone"},{dias:["30","7"]},{evento:"constructor"},{bloco:"0"},{busca:"a".repeat(81)}])
    assert.equal(parseBehaviorParams(values),null);
  for(const inicio of ["2026-12-27","2026-02-31","2025-12-01"])assert.equal(report([],{...range,inicio}),null);
  assert.equal(report([],{...range,fim:today}),null);
  const f=parseBehaviorParams({...range,evento:"action",busca:"ação",bloco:"2",dispositivo:"mobile"});
  assert.deepEqual(parseBehaviorParams(Object.fromEntries(new URLSearchParams(reportQuery(f)))),f);
});

test("1,007 combinations remain searchable and exportable down to the last row with deterministic ties",async t=>{
  const old=process.env.APOGEE_BEHAVIOR_ENABLED;
  process.env.APOGEE_BEHAVIOR_ENABLED="true";
  t.after(()=>{if(old===undefined)delete process.env.APOGEE_BEHAVIOR_ENABLED;else process.env.APOGEE_BEHAVIOR_ENABLED=old;});
  const { BEHAVIOR_TARGETS, validBehaviorEvent } = load("lib/behavior-contract.ts");
  const data=[];
  for(const page of Object.keys(pages)) for(const target of BEHAVIOR_TARGETS.navigation)
    for(const device of ["mobile","desktop"]) {
      if(data.length<1006 && validBehaviorEvent({page,event:"navigation",target,device}))
        data.push(row(-1,page,"navigation",target,2,device));
    }
  assert.equal(data.length,1006);
  data.push(row(-1,"annual_summary","action","checkout_start",1));
  const all=report(data);
  const flat=Array.from({length:all.table.blocks},(_,i)=>eventTable(all.rows,{...all.filter,bloco:i+1}).visible).flat();
  assert.deepEqual(flat,report([...data].reverse()).rows);
  assert.equal(flat.length,1007);
  assert.equal(report(data,{bloco:"999"}).table.visible.length,7);
  assert.equal(report(data,{busca:"acao iniciar"}).table.visible[0].target,"checkout_start");
  assert.equal(report(data,{busca:"inexistente"}).table.matches.length,0);
  let checked=0;
  const mocked=harness(data,async()=>{checked++});
  const {GET}=mocked("app/api/admin/comportamento/exportar/route.ts");
  const url="https://example.test/api/admin/comportamento/exportar?";
  const res=await GET(new Request(url+"bloco=2&dias=7"));
  assert.equal(res.status,200);
  assert.match(res.headers.get("cache-control"),/private, no-store/);
  const csv=(await res.text()).trim().split("\r\n");
  assert.equal(csv.length,1008);
  assert.match(csv.at(-1),/Iniciar checkout/);
  assert.equal(csv.slice(1).reduce((n,line)=>n+Number(line.split(";").at(-1).replaceAll('"',"")),0),2013);
  const filtered=await GET(new Request(url+"evento=action&busca=checkout"));
  assert.equal((await filtered.text()).trim().split("\r\n").length,2);
  assert.equal((await GET(new Request(url+"pagina=home&pagina=store"))).status,400);
  assert.equal(checked,3);
  const last=await mocked("app/admin/comportamento/page.tsx").default({searchParams:Promise.resolve({bloco:"21"})});
  const html=renderToStaticMarkup(last);
  assert.match(html,/Página 21 de 21/);
  assert.match(html.slice(html.indexOf('id="eventos"')),/Iniciar checkout/);
  const invalidTarget=harness([row(-1,"home","action",' =1+2;"')])("app/api/admin/comportamento/exportar/route.ts");
  assert.ok((await (await invalidTarget.GET(new Request(url))).text()).includes("' =1+2;" + '""'));
  const denied=harness([],async()=>{throw Error("denied")})("app/api/admin/comportamento/exportar/route.ts");
  await assert.rejects(denied.GET(new Request(url)),/denied/);
});

test("rendering every page, single day, missing history, no data and last results",async t=>{
  const flags=["APOGEE_BEHAVIOR_ENABLED","APOGEE_GROK_BEHAVIOR_ENABLED","APOGEE_CTA_ENABLED"];
  for(const key of flags) {
    const before=process.env[key]; process.env[key]="true";
    t.after(()=>{if(before===undefined)delete process.env[key];else process.env[key]=before;});
  }
  const data=[row(-1,"grok_offer"),row(-1,"grok_offer","reading_start"),row(-1,"signup","action","signup_confirmed")];
  const page=harness(data)("app/admin/comportamento/page.tsx").default;
  const render=async params=>renderToStaticMarkup(await page({searchParams:Promise.resolve(params)}));
  for(const pagina of ["all",...Object.keys(pages)]) {
    const html=await render({pagina,inicio:"2026-12-29",fim:"2026-12-29"});
    assert.doesNotMatch(html,/NaN|Infinity|Hoje é parcial/);
    assert.match(html,/Seleção do painel/);
    if(pagina==="grok_offer") {
      assert.match(html,/Treinamento Grok Bot/);
      assert.doesNotMatch(html,/Jornada de compra anual|Blog → Radar/);
    }
    if(pagina==="signup")assert.match(html,/medição básica/);
    if(pagina==="radar_detail")assert.match(html,/Histórico compartilhado/);
  }
  assert.match(await render({pagina:"invalida"}),/Confira os filtros/);
  assert.match(await render({busca:"nenhum"}),/Nenhuma combinação/);
});

test("read-only report SQL works against a disposable, in-memory PostgreSQL schema after admin authorization",async t=>{
  const db = new PGlite();
  const old=process.env.APOGEE_BEHAVIOR_ENABLED;
  process.env.APOGEE_BEHAVIOR_ENABLED="true";
  t.after(async()=>{await db.close(); if(old===undefined)delete process.env.APOGEE_BEHAVIOR_ENABLED;else process.env.APOGEE_BEHAVIOR_ENABLED=old;});
  await db.exec(readFileSync(new URL("../sql/behavior-daily.sql",import.meta.url),"utf8"));
  await db.exec("insert into apogee_behavior_daily select (now() at time zone 'America/Sao_Paulo')::date - n, p,'page_view','view',d, 1 from unnest(array['home','store']) p, unnest(array['mobile','desktop']) d, generate_series(-1,90) n");
  let authorized=false;
  const sql=async (strings,...args)=>{
    assert.equal(authorized,true);
    return (await db.query(strings.map((s,i)=>i?"$"+i+s:s).join(""),args)).rows;
  };
  const {getBehaviorOverview}=opportunityLoader({"./access":{requireAdmin:async()=>{authorized=true}},
    "@/lib/members/db":{getSql:()=>sql}})("lib/admin/behavior.ts");
  const all=await getBehaviorOverview();
  assert.equal(all.state,"ready");
  assert.equal(all.insights.totals.views,120);
  const one=await getBehaviorOverview({pagina:"home",dispositivo:"desktop",dias:"7c"});
  assert.equal(one.insights.totals.views,7);
  assert.equal(one.insights.firstDay,shiftBehaviorDay(one.insights.today,-89));
  assert.equal(one.rows.length,1);
});

test("the report and CSV deny signed-out visitors and regular members before connecting", async t => {
  const previous = process.env.APOGEE_BEHAVIOR_ENABLED;
  process.env.APOGEE_BEHAVIOR_ENABLED = "true";
  t.after(() => {
    if (previous === undefined) delete process.env.APOGEE_BEHAVIOR_ENABLED;
    else process.env.APOGEE_BEHAVIOR_ENABLED = previous;
  });
  let member = null;
  let connections = 0;
  const isolated = opportunityLoader({
    "@/lib/members/dal": { getCurrentMember: async () => member },
    "next/navigation": { redirect: path => { throw new Error(path); } },
    "@/lib/members/db": { getSql: () => { connections++; throw new Error("unexpected query"); } },
  });
  const render = isolated("app/admin/comportamento/page.tsx").default;
  const { GET } = isolated("app/api/admin/comportamento/exportar/route.ts");
  for (const role of [null, "member"]) {
    member = role ? { role } : null;
    const target = role ? "/admin/acesso-negado" : "/membros/entrar?next=%2Fadmin%2Fcomportamento";
    await assert.rejects(render({ searchParams: Promise.resolve({}) }), { message: target });
    await assert.rejects(GET(new Request("https://example.test/api/admin/comportamento/exportar")), { message: target });
  }
  assert.equal(connections, 0);
});

test("category totals distinguish missing coverage from zero and combine compatible denominators", () => {
  const data = [
    row(-20), row(-1,"home","reading_start","view",4), row(-1,"home","reading_action","view",1),
    row(-3,"annual_offer","reading_start","view",6), row(-2,"annual_offer","reading_action","view",3),
    row(0,"home","navigation","community",7),
  ];
  const all = report(data,{dias:"7c"});
  const home = all.byPage.find(r=>r.page==="home");
  assert.equal(home.views,0);
  assert.deepEqual(home.recorded,["views"]);
  assert.equal(all.readings,10);
  assert.equal(all.clicked,4);
  assert.equal(all.clicked/all.readings,.4);
  assert.equal(report(data,{pagina:"home"}).cta.first,shiftBehaviorDay(today,-1));
  assert.deepEqual(report(data,{dispositivo:"desktop",pagina:"home"}).byPage[0].recorded,[]);
  assert.throws(()=>report([row(-1,"home","reading_start","view",Number.MAX_SAFE_INTEGER),
    row(-1,"annual_offer","reading_start")]),/Invalid behavior total/);
});

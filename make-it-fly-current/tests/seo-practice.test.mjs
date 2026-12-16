import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";
const load = opportunityLoader();
const { calendarIntro, opportunityIntro, nextRegistrations } = load("lib/opportunities/editorial.ts");
const { calendarEntries, publicOpportunityPath } = load("lib/opportunities/discovery.ts");
const { calendarReturnPath, calendarSavePath } = load("lib/opportunities/calendar-navigation.ts");
const { readCalendarFilters } = load("lib/opportunities/calendar-filters.ts");
const now = Date.parse("2026-12-16T15:00:00Z");
const item = {
  id:"radar-a3471bae-2644-4930-8a2a-cbb85d2019b6", title:"Olimpíada Brasileira de Matemática Financeira",
  opportunityStatus:"open", deadline:"2027-03-31", level:"Público diverso",
  discovery: {subtype:"olimpiada", editions:[{id:"obmf", name:"Edição 2027.1", stages:
    ["2027-01-24","2027-02-24","2027-03-31"].map((start,i)=>({
      id:i<2 ? "price-"+(i+1) : "registration", name:i<2?"Fim da faixa":"Prazo final",
      kind:"registration", start, checkedAt:"2026-12-16T12:00:00Z"
    }))}]}
};
test("title follows confirmed registrations, with no year for failure, distant or past data",()=>{
  const title = (items, clock=now) => calendarIntro("olimpiadas-cientificas",items,clock).title;
  assert.match(title([item]), /2027/);
  for (const other of [null, [], [{...item,opportunityStatus:"closed"}], [{...item,discovery:{subtype:"olimpiada"},deadline:"2031-02-02"}]])
    assert.doesNotMatch(title(other), /20\d\d/);
  assert.doesNotMatch(title([item], Date.parse("2027-04-01T13:00Z")), /2027/);
});
test("one highlight, two price milestones and the actual deadline, including filters",()=>{
  assert.equal(calendarEntries([item],now).length,3);
  const next = (query,clock=now) => nextRegistrations([item],readCalendarFilters(new URLSearchParams(query)),clock).map(e=>e.stage.start);
  assert.deepEqual(next(""),["2027-01-24"]);
  assert.deepEqual(next("periodo=7dias"),[]);
  assert.deepEqual(next("mes=2027-03"),["2027-03-31"]);
  assert.deepEqual(next("",Date.parse("2027-01-25T13:00Z")),["2027-02-24"]);
  assert.deepEqual(next("",Date.parse("2027-02-25T13:00Z")),["2027-03-31"]);
  assert.match(opportunityIntro(item).description,/31\/03\/2027/);
  assert.equal(opportunityIntro({...item,deadline:"2027-01-24"}),undefined);
  assert.equal(opportunityIntro({...item,opportunityStatus:"closed"}),undefined);
  assert.match(publicOpportunityPath(item),/financeira--radar-a3471bae/);
});
test("preview only on exact fellowship and WOA records and current deadlines",()=>{
  const ia = {id:"radar-63261671-f9dc-4e7e-8765-48de1311d46a", title:"IA Brasil Fellowship 2027", verificationMethod:"admin", opportunityStatus:"open", deadlineUnknown:true};
  assert.match(opportunityIntro(ia).description,/responsável.*anunciar/);
  assert.doesNotMatch(opportunityIntro({...ia,deadline:"2027-01-01"}).description,/anunciar/);
  assert.equal(opportunityIntro({...ia,title:"IA Brasil Fellowship 2028"}),undefined);
  const woa = {id:"radar-df3252c8-33e8-42cf-a054-a4319d920eb4", title:"Olimpíada do Oceano 2026 — Desafio WOA", opportunityStatus:"open"};
  assert.equal(opportunityIntro({...woa,deadline:"2026-12-10"}),undefined);
  assert.match(opportunityIntro({...woa,deadline:"2027-02-19"}).title,/19\/02\/2027/);
});
test("preserves the intended save and chosen filters across login",()=>{
  const back = calendarReturnPath("/calendarios/olimpiadas-cientificas?mes=2027-03&etapa=registration&origem=private");
  const intent = calendarSavePath(item.id,back);
  assert.equal(calendarReturnPath(intent),intent);
  assert.equal(calendarSavePath(item.id,intent),intent);
  assert.equal(new URL(intent,"https://apogee.invalid").searchParams.get("voltar"),back);
  assert.match(back,/mes=2027-03/);
  assert.match(back,/etapa=registration/);
  assert.doesNotMatch(back,/private/);
});
test("server markup preserves the CMS, supporting articles link back and original ASD title stays",()=>{
  const {articles, practiceMetadata} = load("lib/blog/practice.ts");
  const {ArticlePractice} = load("components/blog/article-practice.tsx");
  for (const [key,{slug,heading,title,description}] of Object.entries(articles)) {
    const body = renderToStaticMarkup(ArticlePractice({slug,heading,basePath:"/blog"}));
    assert.ok(body.length>90);
    if (["regression","classification"].includes(key)) assert.ok(body.includes(articles.precision.slug));
    if (key === "http") assert.match(body,/DELETE .*projetos/);
    assert.equal(practiceMetadata(slug,heading,"Novo",description).title,"Novo");
    assert.equal(practiceMetadata(slug,heading,title,description).title===title, !["http","precision","build"].includes(key));
    assert.equal(ArticlePractice({slug,heading:"Outro",basePath:"/blog"}),null);
  }
});
test("measurement accepts only bounded combinations, signup completion is server-only",()=>{
  const {validBehaviorEvent, behaviorPage} = load("lib/behavior-contract.ts");
  const valid = (page,target,event="action") => validBehaviorEvent({page,target,event,device:"mobile"});
  assert.equal(behaviorPage("/membros/meu-calendario/salvar/"+item.id),"radar_calendar");
  for (const page of ["radar_calendar","calendar_detail"]) assert.ok(valid(page,"save_confirmed"));
  assert.ok(valid("signup","signup_started"));
  assert.ok(valid("annual_offer","plans_view","section_view"));
  assert.ok(!valid("home","save_confirmed"));
  assert.ok(!valid("signup","signup_confirmed"));
  assert.ok(!valid("signup",item.id));
});

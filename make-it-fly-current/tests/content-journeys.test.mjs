import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PGlite} from "@electric-sql/pglite";
import {renderToStaticMarkup} from "react-dom/server";
import {opportunityLoader} from "./helpers/load-opportunity-module.mjs";
const load=opportunityLoader();
const {contentIds,contentId,contentPages,isContentEvent}=load("lib/content-contract.ts");
test("only individual blog articles have a new journey",()=>{
  assert.deepEqual(contentIds,["P004","P035"]);
  assert.equal(contentId("/blog/teste"),"P004");
  assert.equal(contentId("/membros/blog/teste"),"P035");
  for (const path of ["/blog","/membros/blog","/oportunidades","/membros/oportunidades/para-voce","/guias/testar-agente-ia","/calendarios/eventos","/admin/posts","/blog/teste/mais"])assert.equal(contentId(path),null);
});
const origin="https://test.invalid";
const event={page:"P004",item:"K0001",device:"mobile",event:"view",target:"page"};
function activate(t){
  for(const key of ["APOGEE_BEHAVIOR_ENABLED","APOGEE_CTA_ENABLED","APOGEE_CONTENT_JOURNEYS_ENABLED","APOGEE_CONTENT_JOURNEYS_REPORT"]){
    const before=process.env[key];
    t.after(()=>{if(before===undefined)delete process.env[key];else process.env[key]=before;});
    process.env[key]=String(!key.endsWith("_REPORT"));
  }
}
test("only bounded anonymous signals from a single post, screen and device are accepted",async t=>{
  activate(t);
  assert.ok(isContentEvent(event));
  const {handleBehaviorPost}=load("lib/behavior.ts");
  let writes=0;
  const post=async(events,headers={})=>(await handleBehaviorPost(new Request(origin+"/api/behavior",{
    method:"POST",headers:{origin,"content-type":"application/json","x-apogee-measurement":"allow-v3",...headers},
    body:JSON.stringify({events})}),{origin,rateLimit:()=>true,storeContent:async()=>{writes++;return true;}})).status;
  for(const override of [{item:"none"},{item:"K0000"},{item:"/blog/title"},{device:"other"},{page:"P020"},
    {page:"P003"},{email:"address"},{event:"signal"},{target:"secret"},{target:"constructor",event:"click"}]){
    assert.equal(await post([{...event,...override}]),400);
  }
  for(const override of [{item:"K0002"},{page:"P035"},{device:"desktop"}]){
    assert.equal(await post([event,{...event,event:"reading",...override}]),400);
  }
  assert.equal(await post([event,event]),400);
  assert.equal(await post([event],{"x-apogee-measurement":""}),400);
  assert.equal(await post([event],{origin:"https://wrong.invalid"}),403);
  assert.equal(await post([event],{"sec-gpc":"1"}),204);
  assert.equal(await post([event],{dnt:"1"}),204);
  assert.equal(writes,0);
  assert.equal(await post([event]),202);
  process.env.APOGEE_CONTENT_JOURNEYS_ENABLED="false";
  assert.equal(await post([event]),204);
  assert.equal(writes,1);
});
test("the goal requires continuous visibility, controls and sections count once per reading",()=>{
  const {createPilotReading}=load("components/analytics/pilot-reading.ts");
  for(const page of contentIds){
    const rows=[];
    const r=createPilotReading(page,"desktop",e=>rows.push(e));
    r.open("list");
    r.tick(0,0,["end"],"end",100);
    r.interrupt();
    r.tick(1000,0,["end"],"end",100);
    r.tick(1499,499,["end"],"end",100);
    assert.equal(rows.some(e=>e.event==="goal"),false);
    r.tick(1500,1,["end"],"end",100);
    r.tick(6000,500,["end"],"end",100);
    for(const key of Object.keys(contentPages[page].actions)){r.act(key);r.act(key);}
    r.end();
    assert.ok(rows.every(e=>isContentEvent({...e,item:"K0001"})));
    for(const key of ["goal","goal_seen","reading","any_click","pause","last"])assert.equal(rows.filter(e=>e.event===key).length,1);
    assert.equal(rows.filter(e=>e.event==="click").length,Object.keys(contentPages[page].actions).length);
  }
});
test("admin access precedes database reads, including export and disabled mode",async()=>{
  let calls=0;
  const app=opportunityLoader({"./access":{requireAdmin:async()=>{throw Error("denied");}},
    "@/lib/members/db":{getSql:()=>{calls++;throw Error("unexpected SQL");}}});
  await assert.rejects(app("app/admin/comportamento/page.tsx").default({searchParams:Promise.resolve({versao:"3"})}),/denied/);
  await assert.rejects(app("app/api/admin/comportamento/exportar/route.ts").GET(new Request(origin+"/exportar?versao=3")),/denied/);
  assert.equal(calls,0);
});
test("isolated PostgreSQL checks inventory, publication lifecycle, totals, small samples, detail, CSV and retention",async t=>{
  activate(t);
  const db=new PGlite();
  t.after(()=>db.close());
  const query=client=>async(strings,...args)=>{
    // Match postgres.js encoding when a placeholder is inferred as JSONB.
    const params=args.map((arg,i)=>strings[i+1].startsWith("::jsonb") ? JSON.stringify(arg) : arg);
    return (await client.query(strings.map((s,i)=>i?"$"+i+s:s).join(""),params)).rows;
  };
  const sql=query(db);
  sql.begin=fn=>db.transaction(tx=>fn(query(tx)));
  const data={getSql:()=>sql};
  const app=opportunityLoader({"./access":{requireAdmin:async()=>{}}, "@/lib/members/db":data,"./members/db":data});
  const {storeContent,contentMarker}=app("lib/content-store.ts");
  const {getContentOverview:report}=app("lib/admin/content.ts");
  const {GET}=app("app/api/admin/comportamento/exportar/route.ts");
  const page=app("app/admin/comportamento/page.tsx").default;
  const render=async params=>renderToStaticMarkup(await page({searchParams:Promise.resolve({versao:"3",...params})}));
  const csv=search=>GET(new Request(origin+"/exportar?versao=3"+search));
  const slugs=readFileSync(new URL("../../docs/medicao/catalogo-publico-v1.csv",import.meta.url),"utf8")
    .split(/\r?\n/).filter(r=>r.startsWith("P004;")).map(r=>r.split("/").pop());
  assert.equal(slugs.length,144);
  await db.exec(`create table blog_post(id int primary key,slug text unique,title text,status text,seo_noindex boolean default false,
    published_at timestamptz default now(),scheduled_at timestamptz);`);
  await sql`insert into blog_post(id,slug,title,status) select i,slug,'Post '||i,'published'
    from jsonb_array_elements_text(${JSON.stringify(slugs)}::text::jsonb) with ordinality as s(slug,i)`;
  await db.exec(readFileSync(new URL("../sql/behavior-content.sql",import.meta.url),"utf8"));
  const empty=await report({});
  assert.equal(empty.state,"ready");
  assert.equal(empty.found,144);
  assert.equal(empty.report.rows.length,0);
  assert.deepEqual((await sql`select code from apogee_content_registry order by post_id`).map(r=>r.code),
    slugs.map((_,i)=>"K"+String(i+1).padStart(4,"0")));
  await db.exec(`update blog_post set slug='nova-rota',title='=Teste' where id=1;
    insert into blog_post(id,slug,title,status,seo_noindex,scheduled_at) values
    (145,'rascunho','Privado','draft',false,null),(146,'oculto','Oculto','published',true,null),
    (147,'agendado','Agendado','scheduled',false,now()+interval '2 days'),
    (148,'liberado','Liberado','scheduled',false,now()-interval '1 day');
    insert into apogee_content_daily values ((now() at time zone 'America/Sao_Paulo')::date-90,'P004','K0002','view','page','desktop',24);`);
  await sql`insert into blog_post(id,slug,title,status) values (149,${slugs[0]},'Substituto','published')`;
  assert.equal((await report({})).catalogued,146);
  for(const [id,slug] of [[145,"rascunho"],[146,"oculto"],[147,"agendado"],[1,slugs[0]]])
    assert.deepEqual(await contentMarker("P004",id,"/blog/"+slug),{});
  assert.equal((await contentMarker("P035",1,"/membros/blog/nova-rota"))["data-cj-item"],"K0001");
  assert.equal((await contentMarker("P004",149,"/blog/"+slugs[0]))["data-cj-item"],"K10149");
  assert.equal(await storeContent([{...event,item:"K10145"}]),false);
  const save=async(page,item,device,n)=>{
    for(let i=0;i<n;i++){
      const signals=[["view","page"],["reading","page"],["goal_seen","page"],["arrival","featured"]];
      if(i<2)signals.push(["goal","page"],["section","end"]);
      if(item==="K0001"&&i===0)signals.push(["exposure","body.read"],["click","body.read"],["any_click","page"]);
      assert.ok(await storeContent(signals.map(([event,target])=>({event,target,page,item,device}))));
    }
  };
  await save("P004","K0001","mobile",6);
  await save("P035","K0001","desktop",5);
  await save("P004","K0002","mobile",4);
  await save("P004","K0002","desktop",7);
  assert.equal((await sql`select count(*)::int as n from apogee_content_daily where count=24`)[0].n,0);
  const all=await report({});
  assert.equal(all.report.count("view"),18);
  assert.equal(all.items.reduce((n,r)=>n+r.views,0),18);
  assert.deepEqual(all.report.list.map(r=>r.views),[13,5]);
  assert.deepEqual(all.report.byDevice.map(r=>r.views),[6,12]);
  assert.equal(all.items[1].protected,true);
  const small=await report({item:"K0002",dispositivo:"mobile"});
  assert.equal(small.protected,true);
  assert.equal(small.report.rows.length,0);
  assert.equal((await (await csv("&item=K0002&dispositivo=mobile")).text()).trim().split("\n").length,1);
  const selected=await report({item:"K0001",bloco:"2",busca:"outra"});
  assert.equal(selected.report.count("view"),11);
  assert.equal(selected.report.count("click","body.read"),2);
  assert.equal((await report({item:"K0002"})).report.count("click","body.read"),0);
  assert.equal((await report({item:"K0001",pagina:"P035"})).report.count("view"),5);
  const search=await report({busca:"teste"});
  assert.equal(search.found,1);
  assert.equal(search.report.count("view"),18);
  assert.equal((await report({busca:"%"})).found,0);
  for(const params of [{item:"none"},{item:"K9999"},{pagina:"P020"},{pagina:["P004"]},{bloco:"0"}])assert.equal((await report(params)).state,"invalid");
  assert.equal((await csv("&item=K0001&item=K0002")).status,400);
  const ranking=await (await csv("&formato=posts")).text();
  assert.equal(ranking.trim().split("\n").length,147);
  assert.match(ranking,/"K0001";"'=Teste"/);
  assert.equal((await (await csv("&formato=posts&busca=teste")).text()).trim().split("\n").length,2);
  assert.equal((await csv("&formato=posts&item=K0001")).status,400);
  const exportData=await (await csv("&item=K0001")).text();
  assert.match(exportData,/"'=Teste"/);
  assert.match(exportData,/Destaque do Blog/);
  assert.doesNotMatch(exportData,/K0002|nova-rota/);
  assert.match(await render({}),/Posts por número de aberturas/);
  const detail=await render({item:"K0001"});
  assert.match(detail,/4 chegadas ao final em 11 leituras em foco/);
  assert.match(detail,/Ler outro post/);
  assert.match(detail,/Voltar à lista/);
  await db.exec("update blog_post set status='archived', title='Título privado' where id=1");
  assert.equal(await storeContent([event]),false);
  const past=await report({item:"K0001"});
  assert.equal(past.chosen.active,false);
  assert.equal(past.chosen.canonical,null);
  assert.equal(past.report.count("view"),11);
  assert.doesNotMatch(await render({item:"K0001"}),/Título privado/);
  await db.exec(`insert into apogee_content_daily
    select (now() at time zone 'America/Sao_Paulo')::date-d,'P004',code,'view','page','mobile',6
    from apogee_content_registry cross join generate_series(1,30) as d;
    insert into blog_post(id,slug,title,status)
    select i,'post-'||i,'Novo '||i,'published' from generate_series(300,1739) as i;`);
  const paged=await report({bloco:"2",dias:"30c"});
  assert.equal(paged.items.length,20);
  assert.equal(paged.found,1585);
  assert.equal(paged.report.count("view"),145*30*6);
  assert.equal(paged.report.rows.length,30);
  assert.equal((await report({item:"K0002",dias:"7c"})).report.combinedComparison.goal,0);
  t.diagnostic(paged.found+" posts, 4350 daily cells and "+paged.report.rows.length+" grouped records for a closed month.");
  process.env.APOGEE_CONTENT_JOURNEYS_ENABLED="false";
  assert.equal((await report({})).state,"disabled");
  assert.deepEqual(await contentMarker("P004",2,"/blog/"+slugs[1]),{});
  process.env.APOGEE_CONTENT_JOURNEYS_REPORT="true";
  assert.equal((await report({})).active,false);
});
test("published public and member posts share the item and render independent reading markers",async()=>{
  const post={id:7,slug:"texto",title:"Exemplo de leitura",excerpt:"Resumo.",category:"tecnologia",
    body:"Início.\n\nMeio.\n\nFim.",authorName:"Redação Apogee",publishedAt:new Date(),updatedAt:new Date()};
  const paths=[];
  const app=opportunityLoader({
    "@/components/site/site-header":{SiteHeader:()=>null},"@/components/site/site-footer":{SiteFooter:()=>null},
    "@/components/site/share-button":{ShareButton:()=>null},"@/lib/blog/data":{getPublicPost:async()=>post,listPostMedia:async()=>[]},
    "@/lib/content-store":{contentMarker:async(page,id,path)=>{
      paths.push([page,id,path]);return {"data-cj-page":page,"data-cj-item":"K0007","data-cj-path":path};
    }},
  });
  const render=async member=>renderToStaticMarkup(await app("components/blog/blog-article.tsx").BlogArticle({params:Promise.resolve({slug:"texto"}),member}));
  for(const member of [false,true]){
    const html=await render(member);
    assert.ok(html.includes('data-cj-page="'+(member?"P035":"P004")+'"'));
    assert.match(html,/data-cj-item="K0007"/);
    assert.match(html,/data-cj-middle="">Meio/);
    assert.match(html,/data-cj-last="">Fim/);
    assert.match(html,/data-cj-end/);
  }
  post.seoNoIndex=true;
  assert.doesNotMatch(await render(false),/data-cj-/);
  assert.deepEqual(paths,[["P004",7,"/blog/texto"],["P035",7,"/membros/blog/texto"]]);
});
test("post collection bypasses grouped page views and account tracking, even for an existing conversion",t=>{
  const {BLOG_RADAR_ARTICLES}=load("lib/behavior-contract.ts");
  let pathname="/blog/post",consent="allow";
  const grouped=[],posts=[];
  const before=Object.getOwnPropertyDescriptor(globalThis,"document");
  Object.defineProperty(globalThis,"document",{configurable:true,value:{addEventListener(){}}});
  t.after(()=>{if(before)Object.defineProperty(globalThis,"document",before);else delete globalThis.document;});
  const {BehaviorTracker}=opportunityLoader({
    react:{useSyncExternalStore:()=>consent,useEffect:fn=>fn()},
    "next/navigation":{usePathname:()=>pathname},
    "./behavior-client":{configureBehavior(){},trackBehavior:(...args)=>grouped.push(args)},
    "./pilot-observer":{observeContent:(...args)=>posts.push(args),forgetTransition(){}},
    "./cta-observer":{observeCallsToAction:()=>assert.fail("legacy tracking on post")},
  })("components/analytics/BehaviorTracker.tsx");
  const run=()=>BehaviorTracker({contentEnabled:true,ctaEnabled:true,grant:"unused"});
  run();pathname="/membros/blog/post";run();
  pathname=BLOG_RADAR_ARTICLES[0].path;run();
  consent="deny";run();
  assert.deepEqual(posts.map(r=>r[0]),["P004","P035","P004"]);
  assert.deepEqual(grouped,[["blog_radar_view",BLOG_RADAR_ARTICLES[0].key,"blog_article"]]);
});
test("the Blog switch by itself excludes staff from v3 without changing the other trackers",async t=>{
  activate(t);
  const old=process.env.APOGEE_BEHAVIOR_PILOT_ENABLED;
  t.after(()=>{if(old===undefined)delete process.env.APOGEE_BEHAVIOR_PILOT_ENABLED;else process.env.APOGEE_BEHAVIOR_PILOT_ENABLED=old;});
  process.env.APOGEE_BEHAVIOR_PILOT_ENABLED="false";
  let cookie=null,role="admin";
  const {JourneyTracker}=opportunityLoader({
    "better-auth/cookies":{getSessionCookie:()=>cookie},"next/headers":{headers:async()=>({})},
    "@/lib/members/dal":{getCurrentMember:async()=>({role})},
    "@/lib/members/journey":{journeyEnabled:()=>false},"./BehaviorTracker":{BehaviorTracker:()=>null},
  })("components/analytics/JourneyTracker.tsx");
  assert.equal((await JourneyTracker()).props.children.props.contentEnabled,true);
  cookie="test";
  assert.equal((await JourneyTracker()).props.children.props.contentEnabled,false);
  role="member";
  assert.equal((await JourneyTracker()).props.children.props.contentEnabled,true);
  process.env.APOGEE_CONTENT_JOURNEYS_ENABLED="false";
  assert.equal((await JourneyTracker()).props.children.props.contentEnabled,false);
});

// Offline component regression. Every HTTP request is fulfilled in memory or blocked.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync,existsSync} from "node:fs";
import {resolve,sep} from "node:path";
import {build} from "esbuild";

const {chromium}=createRequire(import.meta.url)(process.env.BEHAVIOR_PLAYWRIGHT_MODULE || "playwright");
const base="https://www.apogee.community";
const path="/produtos/sua-equipe-de-funcionarios-ia";
const tags="?utm_source=ig&utm_medium=paid_social&utm_campaign=120255963219660790&utm_term=120255963219670790&utm_content=120255963219650790&fbclid=TestClickId1234";
const checkout="https://checkout.test/synthetic";
const edition=checkout+"?client_reference_id=apogee_r2_E14";
const ref="grk_"+"a".repeat(32);
const bundle=await build({
  bundle:true,write:false,outdir:"out",jsx:"automatic",platform:"browser",alias:{"@":process.cwd()},
  define:{"process.env.NODE_ENV":'"production"'},external:["/brand/*"],loader:{".module.css":"local-css"},
  plugins:[{name:"isolated-links",setup(ctx){
    ctx.onResolve({filter:/^next\/(image|link)$/},args=>({path:args.path,namespace:"mock"}));
    ctx.onLoad({filter:/.*/,namespace:"mock"},args=>({resolveDir:process.cwd(),loader:"jsx",contents:args.path==="next/link"
      ? "export default function Link({prefetch,...props}){return <a {...props}/>}"
      : "export default function Image({fill,unoptimized,...props}){return <img {...props}/>}" }));
  }}],
  stdin:{resolveDir:process.cwd(),loader:"tsx",contents:`
import {createRoot} from "react-dom/client";
import {GrokSalesPanel} from "./components/admin/grok-sales";
import {ProductSalesPage} from "./components/products/product-sales-page";
import {SiteLegalLinksProvider} from "./components/site/site-legal-links";
import {GrokPreferences} from "./app/privacidade/grok-preferences";
import {configureBehavior,setBehaviorChoice} from "./components/analytics/behavior-client";
import {observePilot} from "./components/analytics/pilot-observer";
import {pilotPages,isPilotEvent} from "./lib/pilot-contract";
import {setGrokPermission} from "./components/products/grok-permission";
import {findProduct} from "./content/products";
import {offerLink} from "./lib/grok-campaign";
import css from "./app/privacidade/privacy.module.css";
import admin from "./components/admin/admin.module.css";
configureBehavior(true,true);
window.withdraw=()=>setGrokPermission(false);
window.measureOffer=()=>{
  setBehaviorChoice("allow");
  const spec=pilotPages.P024;
  const keys=["offer.buy","faq.cost","faq.video","faq.delivery","faq.coding","faq.membership","faq.access",
    "demo.avatar","demo.interval","demo.facebook","demo.agenda","demo.ifood","demo.uber","faq.tool","menu.demo","menu.faq"];
  const missing=keys.filter(k=>!document.querySelector(spec.actions[k][1]));
  for(const k of ["about","demo","contents","offer","faq"])if(!document.querySelector(spec.sections[k][1]))missing.push(k);
  window.stopMeasurement=observePilot("P024");
  return missing;
};
window.validateBatch=rows=>rows.every(isPilotEvent);
const product=findProduct("sua-equipe-de-funcionarios-ia");
const fixture=new URLSearchParams(location.search).get("data");
const n=fixture==="empty"?0:fixture==="one"?1:fixture==="huge"?1000:2;
const data={live:false,days:7,meta:true,recent:[],counts:[],
  sessions:n?{total:n,open:0,expired:0,awaiting:0,paid:n,partial:n>400}:null,
  sales:Array.from({length:n},(_,i)=>({source:"instagram",campaign:"120255963219660790",adset:"120255963219670790",
    ad:i?String(10000000+i).padEnd(24,"1"):"120255963219650790",device:"mobile",
    paid:1,assigned:1,revenue:9700,stripe:1,meta:1,refunded:0,disputed:0,errors:0}))};
createRoot(document.getElementById("root")).render(
  location.pathname==="/privacidade"?<main className={css.page}><GrokPreferences/></main>:
  location.pathname==="/admin"?<main className={admin.shell}><GrokSalesPanel data={data}/></main>:
  <SiteLegalLinksProvider value={{privacy:true,terms:true}}>
    <ProductSalesPage product={{...product,offer:{...product.offer,checkout:{priceInCents:9700,url:offerLink("https://checkout.test/synthetic",Object.fromEntries(new URLSearchParams(location.search)))}}}}
      meta={true} pixelId="1049371631565476"/>
  </SiteLegalLinksProvider>);
`}
});
const css=bundle.outputFiles.find(f=>f.path.endsWith(".css")).text;
const js=bundle.outputFiles.find(f=>f.path.endsWith(".js")).text;
const html='<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;font-family:sans-serif;background:#051237}'+readFileSync("public/design-system/apogee.css","utf8")+css+'</style><div id="root"></div><script src="/test.js"></script></html>';
const browser=await chromium.launch({channel:"chrome",headless:true,args:["--disable-background-networking"]});
try {
  const context=await browser.newContext({serviceWorkers:"block",reducedMotion:"reduce",offline:true});
  const p=await context.newPage();
  p.setDefaultTimeout(6000);
  p.setDefaultNavigationTimeout(20000);
  const errors=[],sent=[],checkouts=[],batches=[];
  let scripts=0,mode="ok";
  p.on("pageerror",err=>{errors.push(err.message);console.error(err.message);});
  await context.route("**/*",async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin==="https://checkout.test"){
      checkouts.push({url:url.href,referrer:req.headers().referer});
      return route.fulfill({contentType:"text/html",body:"Pagamento simulado"});
    }
    if(url.href==="https://connect.facebook.net/en_US/fbevents.js"){
      scripts++;
      return route.fulfill({contentType:"text/javascript",body:"window.logEvents=window.fbq.queue.slice();window.fbq.callMethod=(...a)=>window.logEvents.push(a)"});
    }
    if(url.origin!==base)return route.abort();
    if(url.pathname==="/test.js")return route.fulfill({contentType:"text/javascript",body:js});
    if(url.pathname==="/api/behavior"){
      batches.push({headers:req.headers(),events:req.postDataJSON().events});
      return route.fulfill({status:204});
    }
    if(url.pathname==="/api/grok/atribuicao"){
      sent.push({headers:req.headers(),data:req.postDataJSON()});
      if(mode==="fail")return route.abort();
      if(mode==="withdraw")await p.evaluate(()=>window.withdraw());
      return route.fulfill({json:{reference:mode==="invalid"?"invalid":ref}});
    }
    if([path,"/privacidade","/admin"].includes(url.pathname))return route.fulfill({contentType:"text/html",body:html});
    const asset=resolve("public","."+url.pathname);
    if(asset.startsWith(resolve("public")+sep) && existsSync(asset))return route.fulfill({path:asset});
    return route.abort();
  });
  const button=p.locator('#oferta a[data-ap-button="checkout"]');
  const permission=p.getByRole("checkbox");
  async function fits(){
    const size=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
    assert.ok(size[0]<=size[1]+1,p.url().split("?")[0]+" overflow "+size);
  }
  async function open(){
    await p.goto(base+path+tags);
    await button.waitFor();
    assert.equal(await p.locator('#oferta input[type=checkbox],#oferta [data-ap-consent],#oferta [data-measurement-choice]').count(),0);
    assert.equal(await p.getByText("Privacidade",{exact:true}).getAttribute("href"),"/privacidade#medicao-curso");
    assert.equal(await button.getAttribute("href"),edition);
    await fits();
  }
  async function buy(expected){
    await button.focus();
    await button.press("Enter");
    await p.waitForURL("https://checkout.test/**");
    assert.deepEqual(checkouts.at(-1),{url:expected,referrer:undefined});
  }
  for(const width of [320,390,768,1440]){
    await p.setViewportSize({width,height:800});
    await p.emulateMedia({colorScheme:width===320||width===768?"light":"dark"});
    await open();
    await p.goto(base+"/privacidade#medicao-curso");await permission.waitFor();await fits();
    await p.goto(base+"/admin?data="+({320:"empty",390:"one",768:"huge",1440:"normal"}[width]));
    await p.getByRole("heading",{name:"Comparação dos criativos"}).waitFor();
    assert.equal(await p.getByRole("link",{name:/CSV/}).getAttribute("href"),"/api/admin/comportamento/exportar?versao=grok&periodo=7");
    await fits();
    console.log("PASS offer/privacy/admin width",width);
  }
  await open();await buy(edition);
  assert.equal(sent.length,0);assert.equal(scripts,0);
  await open();
  await p.getByRole("button",{name:"Recusar",exact:true}).click();
  await open();
  assert.equal(await p.locator('[data-ap-consent]').count(),0);
  await buy(edition);
  assert.equal(sent.length,0);assert.equal(scripts,0);
  await p.goto(base+path+tags);
  await p.evaluate(()=>localStorage.clear());
  await open();
  await p.getByRole("button",{name:"Aceitar",exact:true}).click();
  await p.waitForFunction(()=>window.logEvents?.some(a=>a[2]==="ViewContent"));
  await p.goto(base+"/privacidade#medicao-curso");
  await p.getByText("Medição de anúncios permitida.").waitFor();
  await permission.focus();await permission.press("Space");
  await p.getByText("Medição de anúncios desligada.").waitFor();
  await permission.press("Space");
  await p.getByText("Medição de anúncios permitida.").waitFor();
  await open();
  await p.waitForFunction(()=>window.logEvents?.some(a=>a[2]==="ViewContent"));
  const events=await p.evaluate(()=>window.logEvents.filter(a=>a[0]==="trackSingle").map(a=>a[2]));
  assert.deepEqual(events,["PageView","ViewContent"]);
  await buy(checkout+"?client_reference_id="+ref);
  assert.equal(sent.length,1);
  assert.equal(sent[0].headers["x-grok-consent"],"grok-v2");
  assert.equal(sent[0].headers.cookie,undefined);
  assert.equal(sent[0].headers.referer,undefined);
  assert.deepEqual(sent[0].data,{source:"ig",ad:"120255963219650790",campaign:"120255963219660790",adset:"120255963219670790",click:"TestClickId1234",device:"desktop"});
  for(mode of ["fail","invalid","withdraw"]){
    await open();await buy(edition);
  }
  assert.equal(sent.length,4);
  const before=scripts;
  await open();await buy(edition);
  assert.equal(scripts,before);
  assert.equal(sent.length,4);
  await open();
  assert.deepEqual(await p.evaluate(()=>window.measureOffer()),[]);
  await p.locator('#equipe button[data-grok-app="uber"]').first().click();
  await p.locator('#simular button[data-grok-app="facebook"]').first().click();
  const lastBatch=p.waitForRequest(req=>req.url()===base+"/api/behavior" && req.postData()?.includes("faq.cost"));
  await p.locator('#duvidas [data-grok-open=faq_cost] summary').click();
  await p.keyboard.press("Escape");
  await p.evaluate(()=>window.stopMeasurement());
  await lastBatch;
  await p.waitForLoadState("networkidle");
  const rows=batches.flatMap(b=>b.events);
  assert.ok(batches.length && batches.every(b=>b.headers["x-apogee-measurement"]==="allow-v2" && !b.headers.cookie && !b.headers.referer));
  assert.ok(await p.evaluate(rows=>window.validateBatch(rows),rows));
  for (const key of ["demo.uber","demo.facebook","faq.cost"]) {
    assert.equal(rows.filter(r=>r.event==="click"&&r.target===key).length,1,key);
    assert.equal(rows.filter(r=>r.event==="signal"&&r.target==="E14.click."+key).length,1,key);
  }
  assert.equal(rows.filter(r=>r.target==="E14.view.page").length,1);
  assert.doesNotMatch(JSON.stringify(rows),/utm_|fbclid|TestClick|120255963/);
  assert.equal(scripts,before,"allowing usage alone never loads the Pixel");
  console.log("PASS measured app and FAQ clicks, R2 attribution labels and checkout selectors");
  assert.deepEqual(errors,[]);
  console.log("PASS keyboard, optional grant, offline Pixel stub, no referral leakage, failures and withdrawal during checkout");
}finally{await browser.close();}

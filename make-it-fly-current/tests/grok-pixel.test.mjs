import assert from "node:assert/strict";
import test from "node:test";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const id = "1049371631565476";
const offer = "https://www.apogee.community/produtos/sua-equipe-de-funcionarios-ia";
const ad = "?utm_source=ig&utm_medium=paid_social&utm_term=12345&utm_campaign=334455&utm_content=556677&fbclid=TestClickId1234";
const file = "components/products/grok-pixel.ts";
function harness(t) {
  const scripts = [], location = {href: offer + ad};
  let deny = false;
  globalThis.window = {location};
  globalThis.document = {referrer:"",createElement:()=>({remove(){}}),head:{appendChild:s=>scripts.push(s)}};
  t.after(()=>{delete globalThis.window; delete globalThis.document;});
  const load = opportunityLoader({"@/components/analytics/behavior-client":{browserRefusesBehavior:()=>deny}});
  const {createGrokPixel} = load(file);
  return {scripts,location,refuse:()=>{deny=true;},pixel:createGrokPixel(id),createGrokPixel};
}
test("Grok pixel accepts only public offer URLs and rejects unknown or sensitive query data",()=>{
  const {publicOfferUrl} = opportunityLoader()(file);
  for (const suffix of ["","#oferta","?fbclid=TestClickId1234",ad,ad+"#medicao-curso"])
    assert.ok(publicOfferUrl(offer+suffix,"https://l.instagram.com/"),suffix);
  for (const suffix of ["#token","/other","?email=x","?fbclid=short",ad+"&q=other",ad+"&email=a",ad+"&utm_term=12345",ad+"&ad_id=abc",ad+"&utm_campaign=123456"])
    assert.equal(publicOfferUrl(offer+suffix,""),false,suffix);
  assert.equal(publicOfferUrl(offer.replace("www.","preview."),""),false);
  assert.equal(publicOfferUrl(offer,"https://www.apogee.community/minha-conta?token=secret"),false);
});
test("No opt-in, mismatched dataset, preexisting tracker or browser privacy signal never load the SDK",t=>{
  const {pixel,createGrokPixel,scripts,refuse}=harness(t);
  pixel.checkout();
  pixel.choose(false);
  createGrokPixel(undefined).choose(true);
  createGrokPixel("12345123").choose(true);
  window.fbq=()=>assert.fail("foreign pixel called");
  pixel.choose(true);
  delete window.fbq;
  refuse();
  pixel.choose(true);
  assert.equal(scripts.length,0);
});
test("Exactly one view, product and checkout, no client Purchase or personal parameters",t=>{
  const {pixel,scripts}=harness(t);
  pixel.choose(true);pixel.choose(true);pixel.checkout();pixel.checkout();
  assert.equal(scripts.length,1);
  assert.equal(scripts[0].src,"https://connect.facebook.net/en_US/fbevents.js");
  assert.equal(scripts[0].referrerPolicy,"no-referrer");
  assert.equal(window.fbq.disablePushState,true);
  const product={content_ids:["sua-equipe-de-funcionarios-ia"],content_type:"product",currency:"BRL",value:97};
  assert.deepEqual(window.fbq.queue,[
    ["consent","grant"],["set","autoConfig",false,id],["init",id],
    ["trackSingle",id,"PageView"],["trackSingle",id,"ViewContent",product],
    ["trackSingle",id,"InitiateCheckout",product]
  ]);
});
test("Revocation clears pending SDK events, denies checkout after URL change and handles a blocked script",t=>{
  const {pixel,scripts,location}=harness(t);
  pixel.choose(true);pixel.revoke();pixel.checkout();
  assert.deepEqual(window.fbq.queue,[]);
  pixel.choose(true);
  scripts[0].onerror();
  pixel.checkout();
  assert.equal(window.fbq,undefined);
  pixel.choose(false);pixel.choose(true);
  assert.equal(scripts.length,2);
  assert.equal(window.fbq.queue.at(-1)[2],"ViewContent");
  const calls=[];
  window.fbq.callMethod=(...v)=>calls.push(v);
  location.href=offer+"?email=a";
  pixel.checkout();pixel.revoke();
  assert.deepEqual(calls,[["consent","revoke"]]);
});
test("Consent withdrawal and re-grant do not duplicate the product view",t=>{
  const {pixel,refuse}=harness(t);
  pixel.choose(true);
  const calls=[];
  window.fbq.callMethod=(...v)=>calls.push(v);
  pixel.choose(false);pixel.checkout();pixel.choose(true);
  refuse();pixel.checkout();
  assert.deepEqual(calls,[["consent","revoke"],["consent","grant"],["consent","revoke"]]);
});

test("public parameters from both R2 ads resolve to a single variant without conflicting IDs",()=>{
  const load=opportunityLoader();
  const {publicOfferUrl}=load(file);
  const {grokVariant,campaignFrom,metaParams,offerLink,offerFromReference}=load("lib/grok-campaign.ts");
  const payment="https://buy.stripe.com/mock";
  for (const ref of [null,"","E14","apogee_r2_E14x","apogee_r2_R01\n","grk_"+"a".repeat(32)]) assert.equal(offerFromReference(ref),null);
  for(const [adId,name] of [["120255963219650790","E14"],["120255963219640790","R01"]]){
    for(const source of ["fb","ig","an","msg","th","wa","whatsapp"]){
      const url="?"+metaParams.replace("{{site_source_name}}",source).replace("{{campaign.id}}","120255963219660790")
        .replace("{{adset.id}}","120255963219670790").replace("{{ad.id}}",adId)+"&fbclid=TestClickId1234";
      assert.equal(grokVariant(campaignFrom(url)),name);
      const query=Object.fromEntries(new URLSearchParams(url));
      const link=offerLink(payment,query);
      assert.equal(link,payment+"?client_reference_id=apogee_r2_"+name);
      assert.equal(offerFromReference(new URL(link).searchParams.get("client_reference_id")),name);
      assert.equal(offerLink(payment,{...query,utm_content:[adId,adId]}),payment);
      assert.equal(offerLink(payment,{...query,utm_id:"99999"}),payment);
      assert.equal(offerLink(payment,{...query,email:"person@example.test"}),payment);
      assert.equal(offerLink(payment,{client_reference_id:"apogee_r2_E14"}),payment);
      assert.equal(campaignFrom(url).source,["wa","whatsapp"].includes(source)?"meta":source);
      assert.equal(publicOfferUrl(offer+url+"&utm_id=120255963219660790",""),true);
      assert.equal(publicOfferUrl(offer+url+"&utm_id=99999",""),false);
      assert.equal(publicOfferUrl(offer+url,"https://l.instagram.com/"),true);
      for(const extra of ["&ad_id=99999","&utm_term=666666","&campaign_id=123456","&utm_content="+adId]){
        assert.equal(publicOfferUrl(offer+url+extra,""),false);
        assert.equal(campaignFrom(url+extra),null);
      }
      assert.equal(grokVariant(campaignFrom(url.replace("120255963219660790","111111"))),null);
    }
  }
});

test("grant in Privacy expires, stops on browser refusal, fails closed and never stores a query or identifier",t=>{
  const values = new Map();
  let refused = false;
  const localStorage = {getItem:key=>values.get(key),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  globalThis.window=Object.assign(new EventTarget(),{localStorage,setTimeout,clearTimeout});
  const load=opportunityLoader({"@/components/analytics/behavior-client":{browserRefusesBehavior:()=>refused}});
  const {setGrokPermission,permissionExpiry,watchGrokPermission,grokChoice}=load("components/products/grok-permission.ts");
  const states=[];
  const stop=watchGrokPermission(()=>states.push(Boolean(permissionExpiry())));
  t.after(()=>{stop();delete globalThis.window;});
  assert.equal(permissionExpiry(),0);
  assert.equal(grokChoice(),"ask");
  assert.equal(setGrokPermission(true),true);
  assert.equal(grokChoice(),"allow");
  const [[key,expiry]]=[...values];
  assert.equal(values.size,1);
  assert.match(expiry,/^\d{13}$/);
  assert.ok(+expiry > Date.now()+29*86400000 && +expiry <= Date.now()+30*86400000);
  refused=true;
  assert.equal(grokChoice(),"blocked");
  assert.equal(setGrokPermission(true),false);
  assert.equal(permissionExpiry(),0);
  refused=false;
  values.set(key,String(Date.now()-1));
  assert.equal(permissionExpiry(),0);
  values.set(key,String(Date.now()+50*86400000));
  assert.equal(permissionExpiry(),0);
  setGrokPermission(false);
  assert.deepEqual(states,[true,false]);
  assert.equal(values.size,1);
  assert.match(values.get(key),/^-\d{13}$/);
  assert.equal(grokChoice(),"deny");
  assert.equal(permissionExpiry(),0);
  const reload=opportunityLoader({"@/components/analytics/behavior-client":{browserRefusesBehavior:()=>false}})("components/products/grok-permission.ts");
  assert.equal(reload.grokChoice(),"deny");
  values.set(key,String(-(Date.now()-1)));
  assert.equal(grokChoice(),"ask");
  values.set(key,String(Date.now()+5000));
  window.dispatchEvent(Object.assign(new Event("storage"),{key,storageArea:localStorage}));
  assert.equal(grokChoice(),"allow");
  assert.equal(states.at(-1),true);
  values.set(key,String(-(Date.now()+5000)));
  window.dispatchEvent(Object.assign(new Event("storage"),{key,storageArea:localStorage}));
  assert.equal(states.at(-1),false);
  assert.equal(grokChoice(),"deny");
  Object.defineProperty(window,"localStorage",{get(){throw new Error("blocked");}});
  assert.equal(setGrokPermission(true),false);
  assert.equal(grokChoice(),"blocked");
  assert.equal(permissionExpiry(),0);
});

test("only matching live dataset can enable Conversions API",t=>{
  const before={...process.env};
  t.after(()=>{process.env=before;});
  const {metaReady}=opportunityLoader()("lib/billing/grok-attribution.ts");
  Object.assign(process.env,{STRIPE_MODE:"live",GROK_META_DATASET_ID:"99999999",GROK_META_CAPI_TOKEN:"x".repeat(40),BETTER_AUTH_SECRET:"synthetic-only"});
  assert.equal(metaReady(),false);
  process.env.GROK_META_DATASET_ID=id;
  assert.equal(metaReady(),true);
  delete process.env.GROK_META_CAPI_TOKEN;
  assert.equal(metaReady(),false);
});

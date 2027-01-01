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

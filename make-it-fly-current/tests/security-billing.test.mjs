import { test } from "node:test";
import assert from "node:assert/strict";
import { products,reconcile } from "../scripts/security-billing.mjs";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const load=opportunityLoader();
const config=products({
 STRIPE_RADAR_PRICE_ID:"price_r",STRIPE_RADAR_PRODUCT_ID:"prod_r",
 STRIPE_COMMUNITY_ANNUAL_PRICE_ID:"price_a",STRIPE_COMMUNITY_PRODUCT_ID:"prod_a"
});
test("independent review matches the application's catalog",()=>{
 assert.equal(config.radar.amount,load("lib/billing/config.ts").RADAR_AMOUNT);
 assert.equal(config.annual.amount,load("lib/billing/community-config.ts").COMMUNITY_AMOUNT);
});

for(const [kind,item] of Object.entries(config)) test(kind+" review is read-only and compares canonical payment, mode, product and amount",async()=>{
 const annual=kind==="annual";
 const {amount,price,product}=item;
 const base={livemode:false,currency:"brl"};
 const row=Object.freeze({...base,kind,amount,price,product,ref:annual?"in_fake":"cs_test_fake",intent:"pi_fake",charge:"ch_1",
   subscription:"sub_a",customer:"cus_a",period_start:new Date(1000),period_end:new Date(2000)});
 const charge={...base,id:row.charge,amount_captured:amount,paid:true,captured:true,amount_refunded:0};
 const intent={...base,id:row.intent,status:"succeeded",amount,amount_received:amount,latest_charge:charge};
 const single=obj=>({has_more:false,data:[obj]});
 const line={quantity:1,amount,currency:"brl",period:{start:1,end:2},amount_total:amount,
   pricing:{price_details:{price,product}},price:{id:price,product,unit_amount:amount}};
 const sale={...base,id:row.ref,status:annual?"paid":"complete",amount_total:amount,amount_subtotal:amount,
   payment_intent:row.intent,payment_link:item.link,mode:"payment",payment_status:"paid",line_items:single(line),
   lines:single(line),customer:row.customer,parent:{subscription_details:{subscription:row.subscription}},
   total:amount,amount_paid:amount,amount_remaining:0};
 const read=async path=>path==="invoice_payments"?single({...base,amount_paid:amount,payment:{payment_intent:row.intent}}):
   path==="payment_intents/pi_fake"?intent:path==="disputes"?single({status:"lost"}):sale;
 const check=()=>reconcile(row,item,read);
 assert.equal(await check(),"ok");assert.equal(await check(),"ok");
 assert.equal(await reconcile(row,item,async()=>null),"payment_orphan");
 await assert.rejects(reconcile(row,item,async()=>{throw Error("temporary");}));
 for(const [obj,key,value] of [[charge,"captured",false],[charge,"amount_refunded",1],[charge,"disputed",true],
   [sale,"livemode",true],[intent,"amount_received",0],[line,"quantity",-1],[line,"quantity",2],
   annual?[line.pricing.price_details,"product","wrong"]:[line.price,"id","wrong"]]) {
   const prev=obj[key];obj[key]=value;
   assert.equal(await check(),"payment_mismatch");
   obj[key]=prev;
 }
 assert.equal(await check(),"ok");
});

import "server-only";
import { randomUUID } from "node:crypto";
import { symmetricEncrypt, symmetricDecrypt } from "better-auth/crypto";
import type Stripe from "stripe";
import { validAdId, validSource, validClick, grokDataset, offerFromReference } from "@/lib/grok-campaign";
import { getSql } from "@/lib/members/db";
import { readRequestBody } from "@/lib/request-body";
import { applicationOrigin } from "@/lib/members/mail";
import { classifyTraffic } from "@/lib/traffic-store";
import { consumeMeasurement } from "@/lib/behavior";
import { AI_TEAM_PRICE_CENTS, AI_TEAM_SLUG } from "@/content/products";
import { courseConfig } from "./course-store";

export function metaReady(){
  const dataset = process.env.GROK_META_DATASET_ID;
  return (process.env.STRIPE_MODE === "live" ? dataset === grokDataset : /^\d{5,24}$/.test(dataset ?? "")) &&
    (process.env.GROK_META_CAPI_TOKEN?.length??0)>30 && !!process.env.BETTER_AUTH_SECRET;
}

const headers = {"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"};
export async function createReference(req:Request){
  const skip=(status=204)=>new Response(null,{status,headers});
  try {
    const h=req.headers;
    const consent = h.get("x-grok-consent");
    if(h.get("origin")!==applicationOrigin() || h.get("sec-fetch-site")!=="same-origin" ||
        h.has("cookie") || (consent!=="grok-v1" && consent!=="grok-v2") || h.get("content-type")!=="application/json")return skip(403);
    if (h.get("dnt")==="1" || h.get("sec-gpc")==="1" || process.env.APOGEE_GROK_BEHAVIOR_ENABLED!=="true" ||
        process.env.APOGEE_BEHAVIOR_ENABLED!=="true" || process.env.STRIPE_GROK_SALES_ENABLED!=="true")return skip();
    if (!consumeMeasurement(req))return skip(429);
    const config=courseConfig();
    if (!config || ["internal","bot","suspect"].includes(classifyTraffic(h)??""))return skip();
    const input=JSON.parse((await readRequestBody(req,1200)).toString("utf8"));
    if (!input || Object.keys(input).sort().join()!=="ad,adset,campaign,click,device,source")return skip(400);
    const {source,ad,adset,campaign,click,device}=input;
    if (!validSource(source) || !validAdId(ad) || !(adset===null || validAdId(adset)) ||
      !(campaign===null || validAdId(campaign)) || !(click===null || validClick(click)) ||
      !["mobile","desktop"].includes(device))return skip(400);
    const userAgent=h.get("user-agent");
    const payload=click && metaReady() && userAgent && userAgent.length<=512
      ? await symmetricEncrypt({key:process.env.BETTER_AUTH_SECRET!,data:JSON.stringify({
        fbc:"fb.1."+Date.now()+"."+click, client_user_agent:userAgent,
      })}) : null;
    const reference="grk_"+randomUUID().replaceAll("-","");
    await getSql().begin(async tx=>{
      await tx`delete from grok_ad_order where (created_at<now()-interval '7 days' and session_id is null)
        or created_at<now()-interval '90 days'`;
      await tx`update grok_ad_order set meta_payload=null where meta_payload is not null and created_at<now()-interval '7 days'`;
      await tx`insert into grok_ad_order(reference,livemode,source,campaign,adset,ad,device,meta_payload,consent_version)
        values (${reference},${config.livemode},${source},${campaign},${adset},${ad},${device},${payload},${consent})`;
    });
    return Response.json({reference},{headers});
  } catch { return skip(400); }
}

type Order = {reference:string; ad:string; source:string; campaign:string|null;adset:string|null;
  device:string;recorded_at:Date;meta_payload:string|null;stripe_at:Date|null;attempts:number;livemode:boolean};

export async function sendMetaPurchase(order:Order){
  if(!metaReady() || !order.meta_payload || (!order.livemode && !process.env.GROK_META_TEST_CODE))return false;
  const user=JSON.parse(await symmetricDecrypt({key:process.env.BETTER_AUTH_SECRET!,data:order.meta_payload}));
  const response=await fetch("https://graph.facebook.com/v25.0/"+process.env.GROK_META_DATASET_ID+"/events",{
    method:"POST",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(3200),
    headers:{"Content-Type":"application/json",Authorization:"Bearer "+process.env.GROK_META_CAPI_TOKEN},
    body:JSON.stringify({data:[{event_name:"Purchase",event_time:Math.floor(+new Date(order.recorded_at)/1000),
      event_id:order.reference,action_source:"website",event_source_url:"https://www.apogee.community/produtos/"+AI_TEAM_SLUG,
      user_data:{fbc:user.fbc,client_user_agent:user.client_user_agent},
      custom_data:{currency:"BRL",value:AI_TEAM_PRICE_CENTS/100,content_ids:[AI_TEAM_SLUG],content_type:"product"}}],
      ...(!order.livemode?{test_event_code:process.env.GROK_META_TEST_CODE}:{})}),
  });
  return response.ok && (await response.json()).events_received===1;
}

// Runs after fulfillment. Concurrent and delayed webhook retries share one reference.
// Attribution is never an authorization to grant access or a source of the amount.
export async function syncGrokPurchase(stripe:Stripe,session:string,ref:string|null|undefined,live:boolean){
  const edition = offerFromReference(ref);
  if (edition) {
    // Never turn a shared link into a tracking grant. Access is committed already.
    await getSql()`update course_purchase set offer_code=${edition}
      where session_id=${session} and livemode=${live} and course_slug=${AI_TEAM_SLUG}
      and amount=${AI_TEAM_PRICE_CENTS} and currency='brl' and offer_code is null`;
    return;
  }
  if(!ref || !/^grk_[0-9a-f]{32}$/.test(ref))return;
  const sql=getSql();
  const [order]=await sql<Order[]>`update grok_ad_order a set session_id=p.session_id,
    attempts=a.attempts+1,lease_until=now()+interval '30 seconds'
    from course_purchase p where p.session_id=${session} and p.status='paid' and p.livemode=${live}
    and p.course_slug=${AI_TEAM_SLUG} and p.amount=${AI_TEAM_PRICE_CENTS} and p.currency='brl'
    and a.livemode=p.livemode and a.reference=${ref}
    and (a.session_id is null or a.session_id=p.session_id)
    and a.created_at between now()-interval '7 days' and p.recorded_at
    and (a.lease_until is null or a.lease_until < now())
    and (a.stripe_at is null or a.meta_payload is not null) and a.attempts<7
    returning a.*,p.recorded_at`;
  if(!order)return;
  let stripeOk=!!order.stripe_at;
  let metaOk=false;
  if(!stripeOk){
    try{
      const result=await stripe.checkout.sessions.update(session,{metadata:{
        grok_fonte:order.source,grok_anuncio:order.ad,grok_campanha:order.campaign??"indefinida",
        grok_conjunto:order.adset??"indefinido",grok_dispositivo:order.device,grok_referencia:order.reference,
      }},{idempotencyKey:"grok-attribution-"+order.reference,timeout:3000,maxNetworkRetries:0});
      stripeOk=result.id===session && result.metadata?.grok_anuncio===order.ad;
    }catch{/* Only the fixed state below is persisted. */}
  }
  if(order.meta_payload)metaOk=await sendMetaPurchase(order).catch(()=>false);
  const failedMeta=!!order.meta_payload && !metaOk;
  const error=stripeOk?(failedMeta?"meta":null):(failedMeta?"both":"stripe");
  await sql`update grok_ad_order set lease_until=null,last_error=${error},
    stripe_at=case when ${stripeOk} then coalesce(stripe_at,now()) else stripe_at end,
    meta_at=case when ${metaOk} then now() else meta_at end,
    meta_payload=case when ${metaOk} or attempts>=7 then null else meta_payload end
    where reference=${ref} and attempts=${order.attempts}`;
  if(error && order.attempts<7)throw new Error("Sincronização do curso pendente.");
}

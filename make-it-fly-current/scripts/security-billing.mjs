import { createHmac,randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import postgres from "postgres";

const objectId=x=>typeof x==="string"?x:x?.id;
const one=list=>list?.has_more===false && list.data?.length===1 ? list.data[0] : null;
const reference=/^(cs_|in_|pi_)[A-Za-z0-9_]{1,220}$/;

export function products(env) {
  return {
    radar:{amount:4900,price:env.STRIPE_RADAR_PRICE_ID,product:env.STRIPE_RADAR_PRODUCT_ID},
    annual:{amount:143880,price:env.STRIPE_COMMUNITY_ANNUAL_PRICE_ID,product:env.STRIPE_COMMUNITY_PRODUCT_ID}
  };
}

// No mutation, no customer email lookup and no side effects. A transport error must not be read as fraud.
export async function reconcile(row,config,read) {
  const annual=row.kind==="annual", amount=config?.amount, live=row.livemode;
  if (!config?.price || !config.product || !amount || amount!==row.amount || row.currency!=="brl" ||
      !row.intent?.startsWith("pi_") || !reference.test(row.intent) ||
      !row.ref.startsWith(annual?"in_":"cs_") || !reference.test(row.ref)) return "payment_mismatch";
  if (!annual && (config.product!==row.product || config.price!==row.price)) return "payment_mismatch";
  const path=annual?"invoices/":"checkout/sessions/";
  const sale=await read(path+row.ref,annual?{}:{"expand[]":"line_items"});
  if (!sale) return "payment_orphan";
  if (sale.id!==row.ref || sale.livemode!==live || sale.currency!=="brl") return "payment_mismatch";
  if (annual) {
    const line=one(sale.lines);
    if (!line || line.quantity!==1 || line.amount!==amount || line.currency!=="brl" ||
        objectId(line.pricing?.price_details?.price)!==config.price ||
        objectId(line.pricing?.price_details?.product)!==config.product ||
        line.period?.start*1000!==+new Date(row.period_start) || line.period?.end*1000!==+new Date(row.period_end) ||
        objectId(sale.customer)!==row.customer || objectId(sale.parent?.subscription_details?.subscription)!==row.subscription ||
        sale.status!=="paid" || sale.amount_paid!==amount || sale.total!==amount || sale.amount_remaining!==0)
      return "payment_mismatch";
    const payment=one(await read("invoice_payments",{invoice:row.ref,status:"paid",limit:"2"}));
    if (!payment || payment.amount_paid!==amount || payment.currency!=="brl" ||
        payment.livemode!==live || objectId(payment.payment?.payment_intent)!==row.intent) return "payment_mismatch";
  } else {
    const line=one(sale.line_items);
    if (sale.mode!=="payment" || sale.status!=="complete" || sale.payment_status!=="paid" ||
        sale.amount_total!==amount || sale.amount_subtotal!==amount || objectId(sale.payment_intent)!==row.intent ||
        !line || line.quantity!==1 || line.amount_total!==amount || line.price?.unit_amount!==amount ||
        line.price.id!==config.price || objectId(line.price.product)!==config.product) return "payment_mismatch";
  }
  const intent=await read("payment_intents/"+row.intent,{"expand[]":"latest_charge"});
  if (!intent) return "payment_orphan";
  const charge=intent.latest_charge;
  if (intent.id!==row.intent || intent.livemode!==live || intent.amount!==amount || intent.status!=="succeeded" ||
      intent.amount_received!==amount || intent.currency!=="brl" || !charge?.paid || !charge.captured ||
      charge.livemode!==live || charge.currency!=="brl" || charge.amount_captured!==amount ||
      charge.amount_refunded!==0 || charge.refunded || (annual && charge.id!==row.charge)) return "payment_mismatch";
  if (charge.disputed) {
    const disputes=await read("disputes",{payment_intent:row.intent,limit:"100"});
    if (!disputes?.data?.length || disputes.has_more || disputes.data.some(d=>d.status!=="won")) return "payment_mismatch";
  }
  return "ok";
}

async function run(env) {
  const key=env.SECURITY_STRIPE_READ_KEY,secret=env.SECURITY_BILLING_HMAC;
  if (!/^rk_(test|live)_[A-Za-z0-9]+$/.test(key??"") || !secret || secret.length<32 ||
      !env.SECURITY_BILLING_DB_URL) throw Error();
  const live=key.startsWith("rk_live_");
  if (env.STRIPE_MODE!==(live?"live":"test")) throw Error();
  const catalog=products(env);
  const sql=postgres(env.SECURITY_BILLING_DB_URL,{max:1,prepare:false,connect_timeout:5,idle_timeout:10,
    ssl:{ca:readFileSync("/run/apogee/pgbouncer-ca.crt","utf8"),rejectUnauthorized:true}});
  async function read(path,params) {
    await sleep(250);
    const response=await fetch("https://api.stripe.com/v1/"+path+"?"+new URLSearchParams(params),{
      method:"GET",redirect:"error",signal:AbortSignal.timeout(8000),
      headers:{authorization:"Bearer "+key,"Stripe-Version":"2026-09-30.endive"}});
    if (response.status===404) {
      const error=await response.json();
      if (error.error?.code==="resource_missing") return null;
    }
    if (!response.ok) throw Error();
    return response.json();
  }
  let lastFull=-1;
  for (;;) {
    const day=Math.floor(Date.now()/86400000),full=day!==lastFull;
    try {
      const [schema] = await sql`select to_regclass('public.course_purchase') is null as compatible`;
      if (!schema?.compatible) throw Error();
      let kind="",ref="";
      for (;;) {
        const rows=await sql`select * from apogee_security.purchases
          where livemode=${live} and (${full}::boolean or updated_at>=now()-interval '1 hour')
          and (kind,ref)>(${kind},${ref}) order by kind,ref limit 50`;
        for (const row of rows) {
          const signal=await reconcile(row,catalog[row.kind],read);
          if (signal!=="ok") {
            const target=createHmac("sha256",secret).update(row.kind+"|"+row.ref).digest("hex").slice(0,32);
            await sql`insert into apogee_security.outbox(kind,target,correlation)
              values(${signal},${target},${randomUUID()})`;
          }
          kind=row.kind;ref=row.ref;
        }
        if (rows.length<50) break;
      }
      await sql`insert into apogee_security.billing_health(singleton) values(true)
        on conflict(singleton) do update set checked_at=now()`;
      lastFull=day;
      console.log(full?"billing_checked_daily":"billing_checked_recent");
    } catch {
      await sql`insert into apogee_security.outbox(kind) values('payment_error')`.catch(()=>{});
      console.warn("billing_review_pending");
    }
    await sleep(900000);
  }
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  run(process.env).catch(()=>{console.error("billing_monitor_unavailable");process.exitCode=1;});

import "server-only";
import { requireAdmin } from "./access";
import { getSql } from "@/lib/members/db";
import { courseConfig, COURSE_SLUG } from "@/lib/billing/course-store";
import { stripeClient } from "@/lib/billing/stripe";
import { metaReady } from "@/lib/billing/grok-attribution";
import type { GrokVariant } from "@/lib/grok-campaign";

type Counts={day:string|null;device:string;traffic:string;event:string;target:string;total:number};
type Sales={day:string|null;source:string|null;ad:string|null;campaign:string|null;adset:string|null;device:string|null;offer_code:GrokVariant|null;
  paid:number;assigned:number;refunded:number;disputed:number;revenue:number;stripe:number;meta:number;errors:number};
type Recent={payment_intent_id:string;day:string;status:string;source:string|null;campaign:string|null;adset:string|null;offer_code:GrokVariant|null;
  ad:string|null;device:string|null;stripe:boolean;meta:boolean;last_error:string|null};

const localDay = new Intl.DateTimeFormat("sv-SE", {timeZone:"America/Sao_Paulo", year:"numeric",month:"2-digit",day:"2-digit"});
function emptySessions() { return {total:0, open:0, expired:0, awaiting:0, paid:0}; }
async function sessions(link:string,from:number,until:number){
  const stripe=stripeClient();
  const stats = emptySessions();
  const byDay = new Map<string,typeof stats>();
  const snapshot = (partial:boolean) => ({...stats,partial,days:Array.from(byDay,([day,row])=>({day,...row})).sort((a,b)=>a.day.localeCompare(b.day))});
  let after:string|undefined;
  // Bound the API work per admin request. Never persist visitor information from Stripe.
  try{
    for(let n=0;n<4;n++){
      const result=await stripe.checkout.sessions.list({payment_link:link,limit:100,
        created:{gte:from,lte:until},...(after?{starting_after:after}:{})},{maxNetworkRetries:0,timeout:2200});
      for (const session of result.data) {
        const day = localDay.format(session.created*1000);
        const daily = byDay.get(day) ?? emptySessions();
        byDay.set(day,daily);
        for (const row of [stats,daily]) {
          row.total++;
          if (session.status === "open") row.open++;
          if (session.status === "expired") row.expired++;
          if (session.status === "complete" && session.payment_status === "unpaid") row.awaiting++;
          if (session.status === "complete" && session.payment_status === "paid") row.paid++;
        }
      }
      if(!result.has_more)return snapshot(false);
      after=result.data.at(-1)?.id;
      if(!after)break;
    }
    return snapshot(true);
  }catch{return null;}
}

export async function getGrokSales(days:7|30|90, daily = false){
  await requireAdmin("/admin/comportamento");
  const cfg=courseConfig();
  if(!cfg)return null;
  const sql=getSql();
  const [bounds]=await sql<{start:string;from_ts:number;until_ts:number}[]>`
    with d as (select (now() at time zone 'America/Sao_Paulo')::date - ${days-1}::int as day)
    select day::text as start,extract(epoch from day::timestamp at time zone 'America/Sao_Paulo')::int as from_ts,
    floor(extract(epoch from now()))::int as until_ts from d`;
  const counts=await sql<Counts[]>`select case when ${daily}::boolean then day::text end as day,
    device,traffic,event,target,sum(count)::int as total
    from apogee_traffic_v2 where page='P024' and day>=${bounds.start}::date and day<=(now() at time zone 'America/Sao_Paulo')::date
    group by 1,device,traffic,event,target order by 1,event,target,device,traffic`;
  const sales=await sql<Sales[]>`
    select case when ${daily}::boolean then (p.recorded_at at time zone 'America/Sao_Paulo')::date::text end as day,
      a.source,a.ad,a.campaign,a.adset,a.device,p.offer_code,
      count(*) filter(where p.status='paid')::int as paid,
      count(*) filter(where p.status='paid' and p.user_id is not null)::int as assigned,
      count(*) filter(where p.status='refunded')::int as refunded,
      count(*) filter(where p.status='disputed')::int as disputed,
      coalesce(sum(p.amount) filter(where p.status='paid'),0)::bigint::text as revenue,
      count(a.stripe_at) filter(where p.status='paid')::int as stripe,
      count(a.meta_at) filter(where p.status='paid')::int as meta,
      count(a.last_error) filter(where p.status='paid')::int as errors
    from course_purchase p left join grok_ad_order a on p.session_id=a.session_id and a.livemode=p.livemode
    where p.course_slug=${COURSE_SLUG} and p.livemode=${cfg.livemode}
      and p.recorded_at>=to_timestamp(${bounds.from_ts}) and p.recorded_at<to_timestamp(${bounds.until_ts+1})
    group by 1,a.source,a.ad,a.campaign,a.adset,a.device,p.offer_code order by 1,paid desc,a.ad,p.offer_code`;
  const recent=daily ? [] : await sql<Recent[]>`select p.payment_intent_id,
    to_char(p.recorded_at at time zone 'America/Sao_Paulo','DD/MM HH24:MI') as day,
    p.status,p.offer_code,a.source,a.campaign,a.adset,a.ad,a.device,a.stripe_at is not null as stripe,
    a.meta_at is not null as meta,a.last_error
    from course_purchase p left join grok_ad_order a on p.session_id=a.session_id and a.livemode=p.livemode
    where p.course_slug=${COURSE_SLUG} and p.livemode=${cfg.livemode}
      and p.recorded_at>=to_timestamp(${bounds.from_ts}) and p.recorded_at<to_timestamp(${bounds.until_ts+1})
    order by p.recorded_at desc limit 50`;
  return {days,counts,sales,recent,live:cfg.livemode,meta:metaReady(),
    sessions:await sessions(cfg.link,bounds.from_ts,bounds.until_ts)};
}
export type GrokSales=NonNullable<Awaited<ReturnType<typeof getGrokSales>>>;

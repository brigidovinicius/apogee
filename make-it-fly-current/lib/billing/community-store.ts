import "server-only";
import type postgres from "postgres";
import { getSql } from "@/lib/members/db";

export async function communityAccess(userId: string, livemode: boolean, sql: postgres.ISql = getSql()) {
  const [row] = await sql`select max(i.period_end) as paid_until, u.email_verified
    from community_subscription s join community_invoice i on i.subscription_id=s.id
    join "user" u on u.id=s.user_id
    where s.user_id=${userId} and s.livemode=${livemode} and u.blocked=false
      and i.status='paid' and i.fraud_review_required=false and i.period_start<=now() and i.period_end>now()
    group by u.email_verified`;
  // A paid period prevents a second checkout, even before it grants access.
  const paidUntil = row?.paid_until ? new Date(row.paid_until).toISOString() : null;
  const verified = row?.email_verified === true;
  return { active: !!paidUntil && verified, paidUntil, requiresEmailVerification: !!paidUntil && !verified };
}

export async function communityMembership(userId: string, livemode: boolean) {
  const access=await communityAccess(userId,livemode);
  const rows=await getSql()`select id,status,cancel_at_period_end from community_subscription
    where user_id=${userId} and livemode=${livemode} order by updated_at desc limit 1`;
  const [invoice] = rows[0] ? await getSql()`select status,fraud_review_required from community_invoice
    where subscription_id=${String(rows[0].id)}
    order by (period_start<=now()) desc,
      case when period_start<=now() then period_start end desc, period_start asc limit 1` : [];
  const paymentStatus = invoice ? invoice.fraud_review_required ? "fraud" : String(invoice.status) : null;
  return {...access, paymentStatus, subscription:rows[0] ? {id:String(rows[0].id),status:String(rows[0].status),cancelAtPeriodEnd:rows[0].cancel_at_period_end === true}:null};
}

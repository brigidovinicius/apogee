import "server-only";
import type postgres from "postgres";
import { AI_TEAM_PRICE_CENTS, AI_TEAM_SLUG } from "@/content/products";
import { getSql } from "@/lib/members/db";
import { BillingError } from "./config";

export const COURSE_SLUG = AI_TEAM_SLUG;
export const COURSE_PATH = `/membros/cursos/${COURSE_SLUG}`;

// Provisioning a catalog product alone must never enable the integration.
// Keep the IDs when closing a previously open sale so refunds still work.
export function courseConfig() {
  const link = process.env.STRIPE_GROK_PAYMENT_LINK_ID;
  if (!link) return null;
  const mode = process.env.STRIPE_MODE;
  const product = process.env.STRIPE_GROK_PRODUCT_ID ?? "";
  const price = process.env.STRIPE_GROK_PRICE_ID ?? "";
  if (!/^plink_[a-zA-Z0-9]+$/.test(link) || !/^prod_[a-zA-Z0-9]+$/.test(product) ||
      !/^price_[a-zA-Z0-9]+$/.test(price) || (mode !== "live" && mode !== "test")) {
    throw new BillingError(503, "Configuração do curso incompleta.");
  }
  return { link, product, price, livemode: mode === "live" };
}

export type CourseConfig = NonNullable<ReturnType<typeof courseConfig>>;
type CoursePayment = {
  intent: string;
  email: string;
  status: "paid" | "refunded" | "disputed";
};

// Serialize the authoritative Stripe read as well as the write. Redelivery
// and out-of-order events cannot recreate a right revoked by a newer refund.
export async function recordCoursePayment(
  session: string, config: CourseConfig, resolve: () => Promise<CoursePayment | null>,
) {
  return getSql().begin(async tx => {
    await tx`select set_config('lock_timeout', '5s', true)`;
    await tx`select pg_advisory_xact_lock(hashtextextended(${`course:${session}`}, 0))`;
    const payment = await resolve();
    if (!payment) return false;
    const [saved] = await tx`insert into course_purchase
      (session_id, payment_intent_id, course_slug, product_id, price_id, amount, currency, livemode, email, status)
      values (${session}, ${payment.intent}, ${COURSE_SLUG}, ${config.product}, ${config.price},
        ${AI_TEAM_PRICE_CENTS}, 'brl', ${config.livemode}, ${payment.email}, ${payment.status})
      on conflict (session_id) do update set
        status = case when course_purchase.status = 'refunded' then 'refunded' else excluded.status end,
        updated_at = now(),
        pending_receipt_encrypted = case when excluded.status = 'refunded' then null
          else course_purchase.pending_receipt_encrypted end
      where course_purchase.payment_intent_id = excluded.payment_intent_id
        and course_purchase.course_slug = excluded.course_slug and course_purchase.livemode = excluded.livemode
        and course_purchase.product_id = excluded.product_id and course_purchase.price_id = excluded.price_id
        and course_purchase.amount = excluded.amount and course_purchase.currency = excluded.currency
        and course_purchase.email = excluded.email
      returning status, mail_accepted_at`;
    if (!saved) throw new Error("Vínculo de compra divergente.");
    return saved.status === "paid" && !saved.mail_accepted_at;
  });
}

// Run only after the purchase has committed. A provider outage must not
// roll back paid access. A non-2xx webhook response lets Stripe retry.
export type BuyerAccount = "new" | "verify" | "verified" | "blocked";

export async function notifyCourseBuyer(
  session: string,
  prepare: (email: string, account: BuyerAccount) => Promise<string>,
  send: (email: string, encrypted: string) => Promise<void>,
) {
  // Commit the exact message before contacting Resend. A retry must not mint
  // a different verification token under the same idempotency key.
  const pending = await getSql().begin(async tx => {
    await tx`select set_config('lock_timeout', '5s', true)`;
    const [purchase] = await tx`select email, pending_receipt_encrypted from course_purchase where session_id = ${session}
      and status = 'paid' and mail_accepted_at is null for update`;
    if (!purchase) return false;
    if (purchase.pending_receipt_encrypted) return true;
    const [account] = await tx`select email_verified, blocked from "user" where email = ${purchase.email}`;
    const state = !account ? "new" : account.blocked ? "blocked" : account.email_verified ? "verified" : "verify";
    const encrypted = await prepare(purchase.email, state);
    await tx`update course_purchase set pending_receipt_encrypted = ${encrypted} where session_id = ${session}`;
    return true;
  });
  if (!pending) return;
  await getSql().begin(async tx => {
    await tx`select set_config('lock_timeout', '5s', true)`;
    const [purchase] = await tx`select email, pending_receipt_encrypted from course_purchase
      where session_id = ${session} and status = 'paid' and mail_accepted_at is null
        and pending_receipt_encrypted is not null for update`;
    if (!purchase) return;
    await send(purchase.email, purchase.pending_receipt_encrypted);
    await tx`update course_purchase set mail_accepted_at = now(), pending_receipt_encrypted = null
      where session_id = ${session}`;
  });
}

type Access = "inactive" | "missing" | "verify" | "granted";

// For the post-signup hook only. Do not return this information to clients.
export async function courseNeedsVerification(userId: string) {
  const config = courseConfig();
  if (!config) return false;
  const paid = await getSql()`select 1 from "user" u join course_purchase p on p.email = lower(trim(u.email))
    where u.id = ${userId} and not u.blocked and not u.email_verified and p.user_id is null
      and p.course_slug = ${COURSE_SLUG} and p.livemode = ${config.livemode} and p.status = 'paid' limit 1`;
  return paid.length > 0;
}

export async function courseAccess(userId: string): Promise<Access> {
  const config = courseConfig();
  if (!config) return "inactive";
  return getSql().begin(async (tx): Promise<Access> => {
    const [account] = await tx`select role, email_verified, lower(trim(email)) as email from "user"
      where id = ${userId} and blocked = false for share`;
    if (!account) return "missing";
    // Admin review must never claim an unassigned purchase.
    if (account.role === "admin") return "granted";
    // Do not reveal whether an address has a purchase before verification.
    if (!account.email_verified) return "verify";
    await tx`update course_purchase set user_id = ${userId}, updated_at = now()
      where course_slug = ${COURSE_SLUG} and email = ${account.email} and user_id is null
        and livemode = ${config.livemode} and status = 'paid'`;
    return await ownsCourse(userId, tx) ? "granted" : "missing";
  });
}

// Never claim a payment from a background bookmark request. Lock the existing
// entitlement until this transaction finishes so a concurrent refund wins.
export async function ownsCourse(userId: string, tx: postgres.TransactionSql) {
  const config = courseConfig();
  if (!config) return false;
  const rows = await tx`select 1 from course_purchase p join "user" u on u.id = p.user_id
    where p.user_id = ${userId} and p.course_slug = ${COURSE_SLUG} and p.livemode = ${config.livemode}
      and p.email = lower(trim(u.email)) and p.status = 'paid' and u.email_verified and not u.blocked
    limit 1 for share of p`;
  return rows.length > 0;
}

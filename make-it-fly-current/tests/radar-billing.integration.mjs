import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import Stripe from "stripe";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";
import { migrateRadarBilling } from "../scripts/radar-billing-migrate.mjs";
import { migrateStoreDrops } from "../scripts/store-drops-migrate.mjs";
import { migrateRadarFreeOpportunity } from "../scripts/radar-free-opportunity-migrate.mjs";

const url = process.env.RADAR_BILLING_TEST_DATABASE_URL;
const ciDatabase = "postgres://billing_test:synthetic_ci_only@127.0.0.1:5432/apogee_billing_ci";
if (url !== "postgres://apogee_test@127.0.0.1:55441/postgres" && !(process.env.CI === "true" && url === ciDatabase)) throw new Error("Execute pelo runner com cluster novo e descartável.");
const sql = postgres(url, { ssl: false, max: 8, onnotice: () => {} });
const origin = "http://localhost:35441";
Object.assign(process.env, {
  APPLICATION_HOSTING_PROVIDER: "caddy", BETTER_AUTH_URL: origin, BETTER_AUTH_SECRET: "radar-billing-isolated-test-secret-at-least-32-chars",
  RADAR_BILLING_ENABLED: "true", STRIPE_MODE: "test", STRIPE_SECRET_KEY: "sk_test_synthetic",
  STRIPE_WEBHOOK_SECRET: "whsec_synthetic", STRIPE_RADAR_PRICE_ID: "price_radar", STRIPE_RADAR_PRODUCT_ID: "prod_radar",
  MEMBERS_SUPERVISED_REGISTRATION_ENABLED: "true",
  MEMBERS_EMAIL_ENABLED: "true", MEMBERS_RESEND_DOMAIN_VERIFIED: "true",
  MEMBERS_RESEND_API_KEY: "re_isolated_test_key_no_network", MEMBERS_RESEND_FROM: "contato@apogee.community",
});
const mails = [];
const mailKeys = [];
let failMail = false;
const originalFetch = globalThis.fetch;
globalThis.fetch = async (address, options) => {
  assert.equal(address, "https://api.resend.com/emails", "nenhuma rede externa neste teste");
  mails.push(JSON.parse(options.body));
  mailKeys.push(options.headers["Idempotency-Key"]);
  if (failMail) return Response.json({ error: "synthetic mail failure" }, { status: 503 });
  return Response.json({ id: `test-mail-${mails.length}` });
};
const sessions = new Map();
const intents = new Map();
const items = new Map();
const disputes = new Map();
const requests = [];
let failProvider = false;
let createCount = 0;
let holdIntentRead;
const stripe = new Stripe("sk_test_synthetic", { maxNetworkRetries: 0,
  httpClient: Stripe.createFetchHttpClient(async (address, options) => {
    const parsed = new URL(address);
    assert.equal(parsed.hostname, "api.stripe.com");
    requests.push({ path: parsed.pathname, method: options.method, body: options.body });
    if (failProvider) return Response.json({ error: { type: "api_error", message: "synthetic private provider detail" } }, { status: 503 });
    let body;
    const id = parsed.pathname.split("/").at(-1);
    if (parsed.pathname === "/v1/prices/price_radar") body = price();
    else if (parsed.pathname === "/v1/checkout/sessions" && options.method === "POST") {
      const params = new URLSearchParams(options.body);
      assert.equal(params.get("mode"), "payment");
      assert.equal(params.get("line_items[0][price]"), "price_radar");
      assert.equal(params.get("line_items[0][quantity]"), "1");
      assert.equal(params.get("adaptive_pricing[enabled]"), "false", "a compra permanece BRL 49,00");
      assert.equal(params.has("payment_method_types[0]"), false);
      assert.match(params.get("integration_identifier"), /^apogee_radar_[a-z]{8}$/);
      body = fixture(`created${++createCount}`, params.get("client_reference_id"), params.get("customer_email"));
      body.metadata.integration = params.get("metadata[integration]");
      body.metadata.radar_user_id = params.get("metadata[radar_user_id]");
      body.status = "open"; body.payment_status = "unpaid";
      body.url = `https://checkout.stripe.com/c/pay/${body.id}`;
    } else if (parsed.pathname === "/v1/checkout/sessions") body = { object: "list", has_more: false,
      data: [...sessions.values()].filter(session => parsed.searchParams.has("payment_link")
        ? session.payment_link === parsed.searchParams.get("payment_link")
        : session.payment_intent === parsed.searchParams.get("payment_intent")) };
    else if (parsed.pathname.endsWith("/line_items")) body = { object: "list", has_more: false, data: items.get(parsed.pathname.split("/").at(-2)) };
    else if (parsed.pathname.startsWith("/v1/checkout/sessions/")) {
      body = sessions.get(id);
      if(options.method==="POST"){
        const params=new URLSearchParams(options.body);
        body.metadata={...body.metadata,grok_anuncio:params.get("metadata[grok_anuncio]")};
      }
    }
    else if (parsed.pathname.startsWith("/v1/payment_intents/")) body = intents.get(id);
    else if (parsed.pathname === "/v1/disputes") body = { object: "list", has_more: false, data: disputes.get(parsed.searchParams.get("payment_intent")) ?? [] };
    else throw new Error(`Rota Stripe inesperada: ${parsed.pathname}`);
    assert.ok(body, `fixture disponível para ${parsed.pathname}`);
    const snapshot = structuredClone(body);
    if (parsed.pathname.startsWith("/v1/payment_intents/") && holdIntentRead) {
      const hold = holdIntentRead;
      holdIntentRead = null;
      hold.entered();
      await hold.wait;
    }
    return Response.json(snapshot);
  }),
});
function price() { return { id: "price_radar", object: "price", active: true, type: "one_time", product: "prod_radar", currency: "brl", unit_amount: 4900, livemode: false }; }
function fixture(name, userId = null, email = "buyer@example.test", paymentLink = false) {
  const session = { object: "checkout.session", id: `cs_test_${name}`, mode: "payment", status: "complete", payment_status: "paid",
    amount_total: 4900, currency: "brl", livemode: false, payment_intent: `pi_${name}`,
    customer_details: { email }, payment_link: paymentLink ? "plink_radar" : null,
    client_reference_id: userId, metadata: userId ? { integration: "apogee_radar_lifetime_v1", radar_user_id: userId } : {} };
  sessions.set(session.id, session);
  intents.set(session.payment_intent, { id: session.payment_intent, object: "payment_intent", status: "succeeded", livemode: false,
    amount: 4900, amount_received: 4900, currency: "brl", latest_charge: { id: `ch_${name}`, paid: true, captured: true, amount_refunded: 0, disputed: false } });
  items.set(session.id, [{ id: `li_${name}`, quantity: 1, amount_subtotal: 4900, amount_total: 4900, price: price() }]);
  return session;
}
function courseFixture(name, email) {
  const session = fixture(name, null, email, true);
  Object.assign(session, { created: Math.floor(Date.now()/1000), payment_link: "plink_course", amount_total: 9700, amount_subtotal: 9700,
    automatic_tax: { enabled: false } });
  const intent = intents.get(session.payment_intent);
  Object.assign(intent, { amount: 9700, amount_received: 9700 });
  Object.assign(intent.latest_charge, { payment_intent: intent.id, amount: 9700, amount_captured: 9700, livemode: false, currency: "brl" });
  items.set(session.id, [{ quantity: 1, amount_subtotal: 9700, amount_total: 9700,
    price: { ...price(), id: "price_course", product: "prod_course", unit_amount: 9700 } }]);
  return session;
}
function courseEvent(session, type) {
  const input = event(session, type);
  if (input.type.startsWith("checkout.")) input.data.object.payment_link = session.payment_link;
  return input;
}
let db;
const load = opportunityLoader({
  "./db": { getDb: () => db, getSql: () => sql },
  "@/lib/members/db": { getDb: () => db, getSql: () => sql },
  "./stripe": { stripeClient: () => stripe }, "@/lib/billing/stripe": { stripeClient: () => stripe },
  "next/headers": { headers: async () => new Headers() },
  "next/navigation": { redirect: destination => { throw new Error(`REDIRECT:${destination}`); } },
  "better-auth/next-js": { nextCookies: () => ({ id: "test-no-next-cookies" }) },
});
db = drizzle(sql, { schema: load("lib/members/schema.ts") });
const webhook = load("app/api/stripe/webhook/route.ts");
const checkout = load("app/api/radar/checkout/route.ts");
const verification = load("app/api/radar/verify-email/route.ts");
const { radarAccess } = load("lib/billing/store.ts");
const { requireRadarAccess } = load("lib/billing/access.ts");
let auth;
let eventCounter = 0;
const headers = cookie => ({ Origin: origin, "Content-Type": "application/json", "x-apogee-client-ip": "127.0.0.1", ...(cookie ? { cookie } : {}) });
async function signup(email, username) {
  const response = await auth.handler(new Request(`${origin}/api/auth/sign-up/email`, { method: "POST", headers: headers(),
    body: JSON.stringify({ adultDeclared: true, email, username, name: "Pessoa Teste", password: "Synthetic-password-123!", role: "admin", emailVerified: true }) }));
  assert.equal(response.status, 200, await response.clone().text());
  const { user } = await response.json();
  return { id: user.id, email, cookie: response.headers.get("set-cookie").split(";")[0] };
}
function event(session, type = "checkout.session.completed") {
  return { id: `evt_synthetic_${++eventCounter}`, object: "event", type, livemode: false, created: Math.floor(Date.now() / 1000),
    data: { object: type.startsWith("checkout.") ? { id: session.id } : { payment_intent: session.payment_intent } } };
}
async function deliver(input, signatureOverride) {
  const body = JSON.stringify(input);
  const signature = signatureOverride ?? stripe.webhooks.generateTestHeaderString({ payload: body, secret: "whsec_synthetic" });
  return webhook.POST(new Request(`${origin}/api/stripe/webhook`, { method: "POST", headers: { "stripe-signature": signature }, body }));
}
async function buy(member, body = {}) {
  return checkout.POST(new Request(`${origin}/api/radar/checkout`, { method: "POST", headers: headers(member?.cookie), body: JSON.stringify(body) }));
}

test("Radar: autenticação real, webhook assinado, PostgreSQL, concessão e proteção do acesso", async t => {
  try {
    assert.equal((await sql`select to_regclass('public."user"') as name`)[0].name, null, "runner exige banco vazio");
    const journal = JSON.parse(await readFile(new URL("../drizzle/meta/_journal.json", import.meta.url), "utf8"));
    await sql`create schema drizzle`;
    await sql`create table drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)`;
    for (const entry of journal.entries.slice(0, 5)) {
      const source = await readFile(new URL(`../drizzle/${entry.tag}.sql`, import.meta.url), "utf8");
      await sql.unsafe(source);
      await sql`insert into drizzle.__drizzle_migrations (hash, created_at) values (${createHash("sha256").update(source).digest("hex")}, ${entry.when})`;
    }
    await sql`insert into "user" (id, name, username, email) values ('legacy', 'Membro anterior', 'legacy', 'legacy@example.test')`;
    assert.equal((await migrateRadarBilling(sql)).changed, true);
    // Keep the six-entry journal for the historical billing migrator scenarios,
    // while the real current auth adapter needs the additive protection schema.
    // This is the disposable fixture only; operational migrations use the journal.
    await sql.unsafe(await readFile(new URL("../drizzle/0010_supervised_registration.sql", import.meta.url), "utf8"));
    await sql.unsafe(await readFile(new URL("../drizzle/0017_community_annual.sql", import.meta.url), "utf8"));
    auth = load("lib/members/auth.ts").getAuth();
    const buyer = await signup("buyer@example.test", "buyer");
    const other = await signup("other@example.test", "other");
    assert.equal(mails.length, 0, "cadastro sem compra não dispara envio automático");

    await t.test("compra antes do cadastro envia confirmação automaticamente, sem liberar antes do token", async () => {
      const session = fixture("before_signup", null, " BeforeSignup@example.test ", true);
      await deliver(event(session));
      const before = mails.length;
      const owner = await signup("beforesignup@example.test", "beforesignup");
      assert.equal(mails.length, before + 1);
      const mail = mails.at(-1);
      assert.deepEqual(mail.to, [owner.email]);
      assert.match(mail.text, /confirme para liberar automaticamente seu acesso vitalício/);
      assert.equal((await radarAccess(owner.id, false)).active, false);
      assert.equal((await sql`select user_id from radar_purchase where session_id = ${session.id}`)[0].user_id, null);
      const pageLoad = opportunityLoader({
        "@/components/members/member-bar": { MemberBar: () => null },
        "@/lib/members/db": { getSql: () => sql },
        "@/lib/members/dal": { requireSignedInMember: async () => {
          const [member] = await sql`select id,name,username,image,role from "user" where id=${owner.id}`;
          return { ...member, nameNeedsConfirmation: false };
        } },
      });
      const Page = pageLoad("app/membros/radar/acesso/page.tsx").default;
      const beforeHtml = renderToStaticMarkup(await Page({ searchParams: Promise.resolve({}) }));
      assert.match(beforeHtml, /Confirme seu e-mail para liberar o Radar/);
      assert.match(beforeHtml, /Reenviar confirmação/);
      assert.doesNotMatch(beforeHtml, /action="\/api\/radar\/checkout"/);
      const target = new URL(mail.text.match(/http:\/\/localhost:35441\/api\/auth\/verify-email\?\S+/)[0]);
      assert.equal(target.searchParams.get("callbackURL"), `${origin}/membros/radar/acesso`);
      assert.equal((await auth.handler(new Request(target, { headers: { cookie: owner.cookie } }))).status, 302);
      assert.deepEqual(await radarAccess(owner.id, false), { active: true, source: "stripe" });
      assert.match(renderToStaticMarkup(await Page({ searchParams: Promise.resolve({}) })), /Seu acesso ao Radar está preservado/);
      assert.equal((await radarAccess(other.id, false)).active, false);
      const count = mails.length;
      await deliver(event(session));
      assert.equal(mails.length, count, "reentrega não repete e-mail de cadastro");
      const login = await auth.api.signInEmail({ body: { email: owner.email, password: "Synthetic-password-123!" } });
      assert.equal(login.user.id, owner.id);
      assert.equal((await radarAccess(login.user.id, false)).active, true);
    });

    const actionLoad = opportunityLoader({
      "@/lib/members/auth": { getAuth: () => auth },
      "./db": { getDb: () => db, getSql: () => sql },
      "@/lib/members/db": { getDb: () => db, getSql: () => sql },
      "@/lib/members/dal": { clientIp: async () => "isolated-action" },
      "@/lib/members/forum": {},
      "next/headers": { headers: async () => new Headers({ Origin: origin }) },
      "next/cache": { revalidatePath() {} },
      "next/navigation": { RedirectType: { replace: "replace" }, redirect: path => { throw new Error(`REDIRECT:${path}`); } },
    });

    await t.test("Server Action de cadastro também envia e leva o comprador à orientação", async () => {
      await deliver(event(fixture("action_signup", null, "actionbuyer@example.test", true)));
      const form = new FormData();
      for (const [key, value] of Object.entries({ adultDeclared: "on", name: "Comprador Teste", username: "actionbuyer", email: "actionbuyer@example.test", confirmEmail: "actionbuyer@example.test", password: "Synthetic-password-123!", next: "/membros" })) form.set(key, value);
      const before = mails.length;
      await assert.rejects(actionLoad("app/membros/actions.ts").signUp({}, form), /REDIRECT:\/membros\/radar\/acesso\?next=%2Fmembros$/);
      assert.equal(mails.length, before + 1, "mesmo hook cobre API server sem Request");
    });

    await t.test("falha do e-mail preserva cadastro e acesso negado; reenvio permite confirmar", async () => {
      await deliver(event(fixture("mail_retry", null, "mailretry@example.test", true)));
      failMail = true;
      let owner;
      try { owner = await signup("mailretry@example.test", "mailretry"); }
      finally { failMail = false; }
      assert.equal((await radarAccess(owner.id, false)).active, false);
      const before = mails.length;
      assert.equal((await verification.POST(new Request(`${origin}/api/radar/verify-email`, { method: "POST", headers: headers(owner.cookie) }))).status, 303);
      assert.equal(mails.length, before + 1);
      const target = mails.at(-1).text.match(/http:\/\/localhost:35441\/api\/auth\/verify-email\?\S+/)[0];
      assert.equal((await auth.handler(new Request(target, { headers: { cookie: owner.cookie } }))).status, 302);
      assert.equal((await radarAccess(owner.id, false)).active, true);
    });

    await t.test("compra reembolsada ou de outro modo não dispara confirmação no cadastro", async () => {
      const refunded = fixture("refunded_signup", null, "refundednew@example.test", true);
      await deliver(event(refunded));
      await sql`update radar_purchase set status = 'refunded' where session_id = ${refunded.id}`;
      const live = fixture("live_signup", null, "livenew@example.test", true);
      await deliver(event(live));
      await sql`update radar_purchase set livemode = true where session_id = ${live.id}`;
      const before = mails.length;
      await signup("refundednew@example.test", "refundednew");
      await signup("livenew@example.test", "livenew");
      assert.equal(mails.length, before);
    });

    await t.test("migração preserva acessos anteriores e não concede novamente ao repetir", async () => {
      assert.deepEqual(await radarAccess("legacy", false), { active: true, source: "legacy" });
      assert.equal((await migrateRadarBilling(sql)).changed, false);
      assert.equal((await radarAccess(buyer.id, false)).active, false);
      assert.equal((await sql`select role from "user" where id = ${buyer.id}`)[0].role, "member");
    });
    await t.test("venda avulsa encerrada mantém guarda de origem e não cria cobranças",async()=>{
      const before=createCount;
      assert.equal((await buy()).status,410);
      assert.equal((await buy(buyer,{userId:other.id,amount:1,price:"price_wrong"})).status,410);
      assert.equal((await checkout.POST(new Request(`${origin}/api/radar/checkout`,{method:"POST",headers:{...headers(buyer.cookie),Origin:"https://evil.test"}}))).status,403);
      const navigation=await checkout.POST(new Request(`${origin}/api/radar/checkout?next=%2Fmembros%2Foportunidades%2Fradar-second`,{method:"POST",headers:{...headers(),Accept:"text/html"}}));
      assert.equal(navigation.status,303);
      assert.equal(new URL(navigation.headers.get("location")).pathname,"/comunidade");
      assert.equal(createCount,before);
      assert.equal((await radarAccess(buyer.id,false)).active,false);
    });
    await t.test("retorno do checkout e evento sem assinatura não concedem acesso", async () => {
      const session = fixture("unsigned", buyer.id);
      assert.equal((await deliver(event(session), "invalid-signature")).status, 400);
      assert.equal((await webhook.POST(new Request(`${origin}/api/stripe/webhook`, { method: "POST", body: "{}" }))).status, 400);
      assert.equal((await radarAccess(buyer.id, false)).active, false);
    });
    await t.test("pendente, assinatura antiga, ambiente, preço e total incorretos não liberam", async () => {
      const session = fixture("ineligible", buyer.id);
      session.payment_status = "unpaid";
      assert.equal((await deliver(event(session))).status, 200);
      session.payment_status = "paid";
      const stale = event(session);
      const staleSignature = stripe.webhooks.generateTestHeaderString({ payload: JSON.stringify(stale), secret: "whsec_synthetic", timestamp: Math.floor(Date.now() / 1000) - 1000 });
      assert.equal((await deliver(stale, staleSignature)).status, 400);
      const wrongMode = event(session); wrongMode.livemode = true;
      assert.equal((await deliver(wrongMode)).status, 200);
      session.amount_total = 1;
      assert.equal((await deliver(event(session))).status, 200);
      session.amount_total = 4900; items.get(session.id)[0].price.id = "price_wrong";
      assert.equal((await deliver(event(session))).status, 200);
      assert.equal((await radarAccess(buyer.id, false)).active, false);
    });
    await t.test("falha do provedor reverte recibo e permite nova tentativa", async () => {
      const input = event(fixture("retry", buyer.id));
      failProvider = true;
      const response = await deliver(input);
      assert.equal(response.status, 503);
      assert.equal((await response.text()).includes("private provider detail"), false);
      assert.equal((await sql`select event_id from radar_stripe_event where event_id = ${input.id}`).length, 0);
      const recover = await checkout.POST(new Request(`${origin}/api/radar/checkout?next=%2Fmembros%2Foportunidades%2Fradar-second`, {
        method: "POST", headers: { ...headers(buyer.cookie), Accept: "text/html" },
      }));
      assert.equal(recover.status, 303);
      const retry = new URL(recover.headers.get("location"));
      assert.equal(retry.pathname, "/comunidade");
      assert.equal(retry.searchParams.get("next"), "/membros/oportunidades/radar-second");
      assert.equal(retry.searchParams.get("checkout"), null);
      failProvider = false;
      assert.equal((await deliver(input)).status, 200);
      assert.deepEqual(await radarAccess(buyer.id, false), { active: true, source: "stripe" });
      await requireRadarAccess(buyer.id);
      assert.equal((await radarAccess(other.id, false)).active, false);
      const before = createCount;
      assert.equal((await buy(buyer)).status,410);
      assert.equal(createCount, before);
    });
    await t.test("reentrega concorrente gera somente uma compra e um recibo", async () => {
      const session = fixture("duplicate", buyer.id);
      const input = event(session);
      const responses = await Promise.all([deliver(input), deliver(input), deliver(input)]);
      assert.ok(responses.every(response => response.status === 200));
      assert.equal((await sql`select * from radar_purchase where session_id = ${session.id}`).length, 1);
      assert.equal((await sql`select * from radar_stripe_event where event_id = ${input.id}`).length, 1);
    });
    await t.test("Payment Link ignora client_reference_id e exige e-mail verificado de quem reivindica", async () => {
      const owner = await signup("linkbuyer@example.test", "linkbuyer");
      const session = fixture("link", other.id, " LinkBuyer@example.test ", true);
      assert.equal((await deliver(event(session))).status, 200);
      assert.equal((await radarAccess(other.id, false)).active, false);
      assert.equal((await radarAccess(owner.id, false)).active, false);
      const beforeCheckout = createCount;
      const pending = await checkout.POST(new Request(`${origin}/api/radar/checkout?next=%2Fmembros%2Foportunidades%2Fradar-second`, { method: "POST", headers: headers(owner.cookie) }));
      assert.equal(pending.status, 410);
      assert.equal(createCount, beforeCheckout, "an already-paid Payment Link awaits email proof without another checkout");
      const response = await verification.POST(new Request(`${origin}/api/radar/verify-email`, { method: "POST", headers: headers(owner.cookie) }));
      assert.equal(response.status, 303);
      const target = mails.at(-1).text.match(/http:\/\/localhost:35441\/api\/auth\/verify-email\?\S+/)[0];
      assert.equal((await auth.handler(new Request(target, { headers: { cookie: owner.cookie } }))).status, 302);
      assert.deepEqual(await radarAccess(owner.id, false), { active: true, source: "stripe" });
      assert.equal((await radarAccess(owner.id, true)).active, false, "pagamento teste não libera ambiente live");
      assert.equal((await sql`select user_id from radar_purchase where session_id = ${session.id}`)[0].user_id, owner.id);
    });
    await t.test("pagamento assíncrono libera; reembolso e eventos atrasados não restauram o acesso", async () => {
      const owner = await signup("async@example.test", "asyncbuyer");
      const session = fixture("async", owner.id);
      session.payment_status = "unpaid";
      await deliver(event(session));
      assert.equal((await radarAccess(owner.id, false)).active, false);
      session.payment_status = "paid";
      assert.equal((await deliver(event(session, "checkout.session.async_payment_succeeded"))).status, 200);
      assert.equal((await radarAccess(owner.id, false)).active, true);
      intents.get(session.payment_intent).latest_charge.amount_refunded = 4900;
      assert.equal((await deliver(event(session, "charge.refunded"))).status, 200);
      assert.equal((await radarAccess(owner.id, false)).active, false);
      await deliver(event(session));
      assert.equal((await radarAccess(owner.id, false)).active, false);
      assert.equal((await sql`select status from radar_purchase where session_id = ${session.id}`)[0].status, "refunded");
    });
    await t.test("disputa suspende, vitória restaura e bloqueio de conta prevalece", async () => {
      const owner = await signup("dispute@example.test", "disputebuyer");
      const session = fixture("dispute", owner.id);
      await deliver(event(session));
      intents.get(session.payment_intent).latest_charge.disputed = true;
      disputes.set(session.payment_intent, [{ id: "dp_synthetic", status: "needs_response" }]);
      await deliver(event(session, "charge.dispute.created"));
      assert.equal((await radarAccess(owner.id, false)).active, false);
      disputes.set(session.payment_intent, [{ id: "dp_synthetic", status: "won" }]);
      await deliver(event(session, "charge.dispute.closed"));
      assert.equal((await radarAccess(owner.id, false)).active, true);
      await sql`update "user" set blocked = true where id = ${owner.id}`;
      assert.equal((await radarAccess(owner.id, false)).active, false);
      assert.equal((await buy(owner)).status, 410);
    });
    await t.test("reembolso parcial mantém o direito; reembolso concorrente prevalece sobre confirmação antiga", async () => {
      const owner = await signup("race@example.test", "racebuyer");
      const session = fixture("race", owner.id);
      await deliver(event(session));
      intents.get(session.payment_intent).latest_charge.amount_refunded = 1000;
      await deliver(event(session, "charge.refunded"));
      assert.equal((await radarAccess(owner.id, false)).active, true);
      let release;
      let entered;
      const ready = new Promise(resolve => { entered = resolve; });
      const wait = new Promise(resolve => { release = resolve; });
      holdIntentRead = { entered, wait };
      const staleConfirmation = deliver(event(session));
      await ready;
      intents.get(session.payment_intent).latest_charge.amount_refunded = 4900;
      const reversal = deliver(event(session, "charge.refunded"));
      release();
      const responses = await Promise.all([staleConfirmation, reversal]);
      assert.ok(responses.every(response => response.status === 200));
      assert.equal((await radarAccess(owner.id, false)).active, false);
    });
    await t.test("leitura do webhook tem prazo absoluto mesmo quando o remetente não termina o corpo", async () => {
      const { webhookBody } = load("lib/billing/http.ts");
      const stream = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array([123])); } });
      const request = new Request(`${origin}/api/stripe/webhook`, { method: "POST", body: stream, duplex: "half" });
      await assert.rejects(webhookBody(request, 262144, 15), error => error.status === 408);
    });
    await t.test("evento de outra conta, item adicional e corpo acima do limite são recusados", async () => {
      const session = fixture("extra", other.id);
      const input = event(session); input.account = "acct_other";
      await deliver(input);
      items.get(session.id).push(items.get(session.id)[0]);
      await deliver(event(session));
      assert.equal((await radarAccess(other.id, false)).active, false);
      assert.equal((await webhook.POST(new Request(`${origin}/api/stripe/webhook`, { method: "POST", headers: { "stripe-signature": "x" }, body: "x".repeat(262145) }))).status, 413);
    });
    await t.test("migração recusa histórico ou esquema divergente sem conceder novos direitos", async () => {
      await sql`update drizzle.__drizzle_migrations set hash = 'invalid' where id = 6`;
      await assert.rejects(migrateRadarBilling(sql), /Histórico divergente/);
      const source = await readFile(new URL("../drizzle/0005_radar_lifetime.sql", import.meta.url), "utf8");
      await sql`update drizzle.__drizzle_migrations set hash = ${createHash("sha256").update(source).digest("hex")} where id = 6`;
      await sql`alter table radar_purchase rename column price_id to corrupted_price_id`;
      await assert.rejects(migrateRadarBilling(sql), /Esquema divergente/);
      await sql`alter table radar_purchase rename column corrupted_price_id to price_id`;
      assert.equal((await migrateRadarBilling(sql)).changed, false);
      assert.equal((await sql`select * from radar_legacy_access`).length, 1);
    });
    await t.test("uma oportunidade grátis: migração idempotente, concorrência real, reabertura e isolamento por conta", async () => {
      await migrateStoreDrops(sql);
      assert.equal((await migrateRadarFreeOpportunity(sql)).changed, true);
      assert.equal((await migrateRadarFreeOpportunity(sql)).changed, false);
      const { freeRadarOpportunity, claimFreeRadarOpportunity } = load("lib/opportunities/detail-store.ts");
      const owner = await signup("free@example.test", "freeradar");
      const another = await signup("anotherfree@example.test", "anotherfree");
      assert.equal(await freeRadarOpportunity(owner.id), null);
      const attempts = await Promise.all([claimFreeRadarOpportunity(owner.id, "radar-first"), claimFreeRadarOpportunity(owner.id, "radar-second")]);
      assert.equal(attempts.filter(Boolean).length, 1);
      const chosen = await freeRadarOpportunity(owner.id);
      const otherId = chosen === "radar-first" ? "radar-second" : "radar-first";
      assert.equal(await claimFreeRadarOpportunity(owner.id, chosen), true);
      assert.equal(await claimFreeRadarOpportunity(owner.id, otherId), false);
      assert.equal(await freeRadarOpportunity(owner.id), chosen);
      assert.equal(await claimFreeRadarOpportunity(another.id, otherId), true);
      assert.equal(await claimFreeRadarOpportunity("missing-user", "radar-first"), false);
      await sql`update "user" set blocked = true where id = ${another.id}`;
      assert.equal(await claimFreeRadarOpportunity(another.id, otherId), false);
      const [count] = await sql`select count(*)::int as total from radar_free_opportunity where user_id = ${owner.id}`;
      assert.equal(count.total, 1);
      // The free slot is distinct from an unlimited paid/legacy/admin right.
      assert.equal((await radarAccess(owner.id, false)).active, false);
      const pendingCheckout = await checkout.POST(new Request(`${origin}/api/radar/checkout?next=%2Fmembros%2Foportunidades%2Fradar-second`, { method: "POST", headers: headers(owner.cookie) }));
      assert.equal(pendingCheckout.status, 410);
      const purchase = fixture("free_upgrade", owner.id);
      await deliver(event(purchase));
      assert.equal((await radarAccess(owner.id, false)).active, true);
      assert.equal(await freeRadarOpportunity(owner.id), chosen);
      // A returning paid user is not charged again and retains the selected detail.
      const paidResponse = await checkout.POST(new Request(`${origin}/api/radar/checkout?next=%2Fmembros%2Foportunidades%2Fradar-second`, { method: "POST", headers: headers(owner.cookie) }));
      assert.equal(paidResponse.status,410);
      await sql`update drizzle.__drizzle_migrations set hash = 'invalid' where id = 8`;
      await assert.rejects(migrateRadarFreeOpportunity(sql), /Histórico divergente/);
      const source = await readFile(new URL("../drizzle/0007_radar_free_opportunity.sql", import.meta.url), "utf8");
      await sql`update drizzle.__drizzle_migrations set hash = ${createHash("sha256").update(source).digest("hex")} where id = 8`;
      await sql`alter table radar_free_opportunity drop constraint radar_free_opportunity_id_check`;
      await assert.rejects(migrateRadarFreeOpportunity(sql), /Esquema divergente/);
      // Restore only the fixtures created by this subtest. CI's next store
      // migration test deliberately starts from the six-migration baseline.
      await sql`drop table radar_free_opportunity`;
      await sql`drop table store_drop_signup`;
      await sql`delete from drizzle.__drizzle_migrations where created_at in (${journal.entries[6].when}, ${journal.entries[7].when})`;
    });
    const { courseAccess, COURSE_PATH } = load("lib/billing/course-store.ts");
    await t.test("curso fechado ignora eventos sem depender da nova tabela", async () => {
      const count = mails.length;
      const session = courseFixture("closed", "closed@example.test");
      assert.equal((await deliver(courseEvent(session))).status, 200);
      assert.equal(await courseAccess(buyer.id), "inactive");
      assert.equal(mails.length, count);
    });

    await sql.unsafe(await readFile(new URL("../drizzle/0033_course_purchase.sql", import.meta.url), "utf8"));
    await sql.unsafe(await readFile(new URL("../drizzle/0037_course_offer_code.sql", import.meta.url), "utf8"));
    Object.assign(process.env, { STRIPE_GROK_PAYMENT_LINK_ID: "plink_course", STRIPE_GROK_PRODUCT_ID: "prod_course",
      STRIPE_GROK_PRICE_ID: "price_course" });

    await t.test("curso exige assinatura, conta, link, moeda, quantidade, preço, produto e captura corretos", async () => {
      const count = mails.length;
      const session = courseFixture("invalid", "invalid@example.test");
      assert.equal((await deliver(courseEvent(session), "invalid")).status, 400);
      await deliver({ ...courseEvent(session), account: "acct_other" });
      await deliver({ ...courseEvent(session), livemode: true });
      const item = items.get(session.id)[0];
      const charge = intents.get(session.payment_intent).latest_charge;
      for (const [target, key, value] of [
        [session, "payment_link", "plink_other"], [session, "payment_status", "unpaid"],
        [session, "currency", "usd"], [session, "amount_total", 13700], [session.automatic_tax, "enabled", true],
        [session, "total_details", { amount_discount: 100, amount_shipping: 100 }],
        [session, "automatic_tax", null], [charge, "amount", 9600], [charge, "payment_intent", "pi_other"],
        [item.price, "id", "price_other"], [item.price, "product", "prod_other"], [item, "quantity", 2],
        [item.price, "type", "recurring"], [charge, "captured", false], [charge, "amount_captured", 9600],
      ]) {
        const before = target[key];
        target[key] = value;
        assert.equal((await deliver(courseEvent(session))).status, 200, key);
        target[key] = before;
      }
      assert.equal((await sql`select * from course_purchase`).length, 0);
      assert.equal(mails.length, count);
    });

    await t.test("curso pago antes do cadastro envia um aviso e exige a conta com e-mail confirmado", async () => {
      const session = courseFixture("async", " Student@example.test ");
      const count = mails.length;
      session.payment_status = "unpaid";
      await deliver(courseEvent(session));
      assert.equal(mails.length, count);
      session.payment_status = "paid";
      const input = courseEvent(session, "checkout.session.async_payment_succeeded");
      const results = await Promise.all([deliver(input), deliver(input), deliver(courseEvent(session))]);
      assert.ok(results.every(response => response.status === 200));
      assert.equal(mails.length, count + 1);
      const message = mails.at(-1);
      assert.deepEqual(message.to, ["student@example.test"]);
      assert.match(message.text, /R\$ 97,00/);
      assert.ok(message.text.includes(origin + COURSE_PATH));
      assert.ok(message.text.includes(`/membros/cadastro?next=${encodeURIComponent(COURSE_PATH)}`));
      assert.ok(!message.text.includes(session.id));
      assert.equal((await sql`select * from course_purchase where mail_accepted_at is not null`).length, 1);
      await sql`update "user" set role = 'admin' where id = ${other.id}`;
      assert.equal(await courseAccess(other.id), "granted");
      assert.equal((await sql`select user_id from course_purchase`)[0].user_id, null);
      await sql`update "user" set role = 'member' where id = ${other.id}`;
      const owner = await signup("student@example.test", "coursebuyer");
      assert.equal(await courseAccess(owner.id), "verify");
      assert.equal((await sql`select user_id from course_purchase`)[0].user_id, null);
      assert.equal(mails.length, count + 2);
      const confirmation = mails.at(-1);
      assert.match(confirmation.subject, /Confirme seu e-mail para acessar o curso/);
      const url = new URL(confirmation.text.match(/http:\/\/localhost:35441\/api\/auth\/verify-email\?\S+/)[0]);
      assert.equal(url.searchParams.get("callbackURL"), origin + COURSE_PATH);
      assert.equal((await auth.handler(new Request(url, { headers: { cookie: owner.cookie } }))).status, 302);
      assert.equal(await courseAccess(owner.id), "granted");
      assert.equal((await radarAccess(owner.id, false)).active, false);
      await sql`update "user" set email_verified = true where id = ${other.id}`;
      assert.equal(await courseAccess(other.id), "missing");
      await sql`update "user" set blocked = true where id = ${owner.id}`;
      assert.equal(await courseAccess(owner.id), "missing");
      await sql`update "user" set blocked = false where id = ${owner.id}`;
      const charge = intents.get(session.payment_intent).latest_charge;
      charge.disputed = true;
      disputes.set(session.payment_intent, [{ status: "under_review" }]);
      await deliver(courseEvent(session, "charge.dispute.created"));
      assert.equal(await courseAccess(owner.id), "missing");
      disputes.set(session.payment_intent, [{ status: "won" }]);
      await deliver(courseEvent(session, "charge.dispute.closed"));
      assert.equal(await courseAccess(owner.id), "granted");
      charge.amount_refunded = 9700;
      await deliver(courseEvent(session, "charge.refunded"));
      charge.amount_refunded = 0; // A stale paid snapshot must not restore a full refund.
      await deliver(input);
      assert.equal(await courseAccess(owner.id), "missing");
      assert.equal(mails.length, count + 2);
    });

    await t.test("conta já criada recebe confirmação da compra e link de verificação no mesmo e-mail", async () => {
      const owner = await signup("existingcourse@example.test", "existingcourse");
      const input = courseEvent(courseFixture("existingcourse", owner.email));
      const count = mails.length;
      assert.equal((await deliver(input)).status, 200);
      assert.equal((await deliver(input)).status, 200);
      assert.equal(mails.length, count + 1);
      const message = mails.at(-1);
      assert.deepEqual(message.to, [owner.email]);
      assert.match(message.subject, /Compra confirmada/);
      assert.doesNotMatch(message.text, /membros\/cadastro/);
      const link = new URL(message.text.match(/http:\/\/localhost:35441\/api\/auth\/verify-email\?\S+/)[0]);
      assert.equal(link.searchParams.get("callbackURL"), origin + COURSE_PATH);
      assert.equal(await courseAccess(owner.id), "verify");
      const result = await auth.handler(new Request(link, { headers: { cookie: owner.cookie } }));
      assert.equal(result.status, 302);
      assert.equal(result.headers.get("location"), origin + COURSE_PATH);
      assert.equal(await courseAccess(owner.id), "granted");
      assert.equal((await radarAccess(owner.id, false)).active, false);
    });

    await t.test("resposta perdida do provedor preserva o comprovante mesmo após o aluno validar o link", async () => {
      const owner = await signup("receiptlost@example.test", "receiptlost");
      const session = courseFixture("receiptlost", owner.email);
      const input = courseEvent(session);
      const receipt = async () => (await sql`select pending_receipt_encrypted, mail_accepted_at
        from course_purchase where session_id = ${session.id}`)[0];
      failMail = true;
      try { assert.equal((await deliver(input)).status, 503); }
      finally { failMail = false; }
      const first = mails.at(-1);
      const key = mailKeys.at(-1);
      const before = await receipt();
      assert.ok(before.pending_receipt_encrypted);
      assert.equal(before.mail_accepted_at, null);
      assert.doesNotMatch(before.pending_receipt_encrypted, /token=|verify-email|receiptlost|Compra confirmada/);
      const link = first.text.split("\n").find(line => line.startsWith(origin + "/api/auth/verify-email"));
      assert.ok(link);
      assert.equal((await auth.handler(new Request(link, { headers: { cookie: owner.cookie } }))).status, 302);
      assert.equal(await courseAccess(owner.id), "granted");
      const count = mails.length;
      const responses = await Promise.all([deliver(input), deliver(input)]);
      assert.ok(responses.every(result => result.status === 200));
      assert.equal(mails.length, count + 1);
      assert.equal(mailKeys.at(-1), key);
      assert.deepEqual(mails.at(-1), first);
      const after = await receipt();
      assert.ok(after.mail_accepted_at);
      assert.equal(after.pending_receipt_encrypted, null);
    });

    await t.test("estorno antes da confirmação do envio cancela o comprovante pendente", async () => {
      const session = courseFixture("refundpending", "refundpending@example.test");
      const input = courseEvent(session);
      failMail = true;
      try { assert.equal((await deliver(input)).status, 503); }
      finally { failMail = false; }
      const sent = mails.length;
      intents.get(session.payment_intent).latest_charge.amount_refunded = 9700;
      assert.equal((await deliver(courseEvent(session, "charge.refunded"))).status, 200);
      assert.equal((await deliver(input)).status, 200);
      const [row] = await sql`select status, pending_receipt_encrypted, mail_accepted_at
        from course_purchase where session_id = ${session.id}`;
      assert.equal(row.status, "refunded");
      assert.equal(row.pending_receipt_encrypted, null);
      assert.equal(row.mail_accepted_at, null);
      assert.equal(mails.length, sent);
    });

    await t.test("cadastro pelo curso mantém o destino se o aluno também comprou o Radar", async () => {
      const email = "bothcourses@example.test";
      await deliver(event(fixture("bothradar", null, email, true)));
      await deliver(courseEvent(courseFixture("bothcourses", email)));
      const form = new FormData();
      for (const [key, value] of Object.entries({ adultDeclared: "on", name: "Pessoa Teste", username: "bothcourses",
        email, confirmEmail: email, password: "Synthetic-password-123!", next: COURSE_PATH })) form.set(key, value);
      const before = mails.length;
      const cutoff = process.env.APOGEE_RADAR_PROFILE_REQUIRED_FROM;
      process.env.APOGEE_RADAR_PROFILE_REQUIRED_FROM = "2026-01-01T00:00:00Z";
      try {
        await assert.rejects(actionLoad("app/membros/actions.ts").signUp({}, form), error => error.message === `REDIRECT:${COURSE_PATH}`);
      } finally {
        if (cutoff === undefined) delete process.env.APOGEE_RADAR_PROFILE_REQUIRED_FROM;
        else process.env.APOGEE_RADAR_PROFILE_REQUIRED_FROM = cutoff;
      }
      assert.equal(mails.length, before + 1);
      const link = new URL(mails.at(-1).text.match(/http:\/\/localhost:35441\/api\/auth\/verify-email\?\S+/)[0]);
      assert.equal(link.searchParams.get("callbackURL"), origin + COURSE_PATH);
      assert.equal((await auth.handler(new Request(link))).status, 302);
      const [owner] = await sql`select id from "user" where email = ${email}`;
      assert.equal(await courseAccess(owner.id), "granted");
      assert.equal((await radarAccess(owner.id, false)).active, true);
    });

    await t.test("falha no e-mail do curso preserva o direito e permite reentrega com a mesma chave", async () => {
      const input = courseEvent(courseFixture("sendfail", other.email));
      failMail = true;
      try { assert.equal((await deliver(input)).status, 503); }
      finally { failMail = false; }
      assert.equal(await courseAccess(other.id), "granted");
      const key = mailKeys.at(-1);
      assert.match(key, /^members-course-cs_test_sendfail$/);
      assert.equal((await deliver(input)).status, 200);
      assert.equal(mailKeys.at(-1), key);
      assert.doesNotMatch(mails.at(-1).text, /verify-email|membros\/cadastro/);
      assert.ok(mails.at(-1).text.includes(origin + COURSE_PATH));
      const count = mails.length;
      await deliver(input);
      assert.equal(mails.length, count);
    });
    await t.test("Grok • da autorização da campanha até a Stripe, Meta e painel, com reentrega e estorno", async () => {
      const beforeEnv={...process.env};
      Object.assign(process.env,{APOGEE_BEHAVIOR_ENABLED:"true",APOGEE_GROK_BEHAVIOR_ENABLED:"true",STRIPE_GROK_SALES_ENABLED:"true",
        APOGEE_TRAFFIC_ENABLED:"true",GROK_META_DATASET_ID:"123456789",GROK_META_CAPI_TOKEN:"fake".repeat(12),GROK_META_TEST_CODE:"TEST9900"});
      const schema=await readFile(new URL("../drizzle/0036_grok_ad_order.sql",import.meta.url),"utf8");
      await sql.unsafe(schema);
      await sql.unsafe(schema);
      const {createReference}=load("lib/billing/grok-attribution.ts");
      const {campaignFrom}=load("lib/grok-campaign.ts");
      const tags="?utm_medium=paid_social&utm_source=ig&utm_campaign=41001234&utm_term=51001234&utm_content=61001234&fbclid=testing_abcdefghi";
      const details={...campaignFrom(tags),device:"mobile"};
      assert.equal(campaignFrom(tags+"&utm_content=611111"),null);
      assert.equal(campaignFrom(tags+"&email=abc"),null);
      assert.equal(campaignFrom(tags.replace("61001234","{{ad.id}}")),null);
      const create=(extra={},payload=details)=>createReference(new Request(origin+"/api/grok/atribuicao",{
        method:"POST",body:JSON.stringify(payload),headers:{origin,"content-type":"application/json","sec-fetch-site":"same-origin",
          "x-apogee-client-ip":"127.0.0.1","user-agent":"Chrome/125","x-grok-consent":"grok-v1",...extra}}));
      for(const h of [{dnt:"1"},{"sec-gpc":"1"},{"x-apogee-context":"webdriver"}])assert.equal((await create(h)).status,204);
      for(const h of [{origin:"https://other.test"},{"x-grok-consent":""},{cookie:"x=1"}])assert.equal((await create(h)).status,403);
      assert.equal((await create({}, {...details,email:"person@example.test"})).status,400);
      assert.equal((await sql`select * from grok_ad_order`).length,0);
      const res=await create();
      assert.equal(res.status,200);
      const {reference}=await res.json();
      assert.match(reference,/^grk_[0-9a-f]{32}$/);
      const session=courseFixture("attribution","courseattribution@example.test");
      session.client_reference_id=reference;
      session.payment_status="unpaid";
      assert.equal((await deliver(courseEvent(session))).status,200);
      const state=async()=> (await sql`select * from grok_ad_order where reference=${reference}`)[0];
      assert.equal((await state()).session_id,null);
      assert.ok(!(await state()).meta_payload.includes("testing_abcdefghi"));
      const confirmed=courseEvent(session,"checkout.session.async_payment_succeeded");
      session.payment_status="paid";
      const mailFetch=globalThis.fetch;
      const conversions=[];
      globalThis.fetch=async(address,options)=>{
        if(!String(address).startsWith("https://graph.facebook.com/"))return mailFetch(address,options);
        conversions.push(JSON.parse(options.body));
        return Response.json({events_received:conversions.length===1?0:1});
      };
      try{
        assert.equal((await deliver(confirmed)).status,503);
        assert.equal((await state()).last_error,"meta");
        assert.ok((await state()).stripe_at);
        const deliveries=await Promise.all([deliver(confirmed),deliver(confirmed),deliver(courseEvent(session))]);
        assert.ok(deliveries.every(d=>d.status===200));
        assert.equal(conversions.length,2);
        assert.deepEqual(conversions[0],conversions[1]);
        const [body]=conversions;
        assert.equal(body.test_event_code,"TEST9900");
        assert.equal(body.data[0].event_name,"Purchase");
        assert.equal(body.data[0].event_id,reference);
        assert.equal(body.data[0].custom_data.value,97);
        assert.equal(body.data[0].custom_data.currency,"BRL");
        assert.doesNotMatch(JSON.stringify(body),/example.test|cs_test_|pi_attribution/);
        assert.equal((await state()).meta_payload,null);
        assert.ok((await state()).meta_at);
        assert.equal((await state()).ad,"61001234");
        assert.equal(sessions.get(session.id).metadata.grok_anuncio,"61001234");
        assert.equal(requests.filter(r=>r.path==="/v1/checkout/sessions/"+session.id && r.method==="POST").length,1);
        const reportLoad=opportunityLoader({"./access":{requireAdmin:async()=>true},"@/lib/members/db":{getSql:()=>sql},
          "@/lib/billing/stripe":{stripeClient:()=>stripe}});
        await sql`create table apogee_traffic_v2(day date,page text,event text,target text,traffic text,count bigint,device text default 'mobile')`;
        await sql`insert into apogee_traffic_v2 values((now() at time zone 'America/Sao_Paulo')::date,'P024','click','offer.buy','bot',3),((now() at time zone 'America/Sao_Paulo')::date,'P024','click','offer.buy','human',1)`;
        const {getGrokSales}=reportLoad("lib/admin/grok-sales.ts");
        const report=await getGrokSales(30);
        assert.equal(report.sales.find(r=>r.ad==="61001234").paid,1);
        assert.equal(Number(report.sales.find(r=>r.ad==="61001234").revenue),9700);
        assert.equal(report.recent.find(r=>r.ad==="61001234").stripe,true);
        assert.equal(report.counts.length,2);
        assert.doesNotMatch(JSON.stringify(report),/testing_abcdefghi|example.test/);
        intents.get(session.payment_intent).latest_charge.amount_refunded=9700;
        assert.equal((await deliver(courseEvent(session,"charge.refunded"))).status,200);
        await deliver(confirmed);
        const after=(await getGrokSales(7)).sales.find(r=>r.ad==="61001234");
        assert.equal(after.paid,0);
        assert.equal(after.refunded,1);
        assert.equal(conversions.length,2);

        const r2 = campaignFrom("?utm_source=ig&utm_medium=paid_social&utm_campaign=120255963219660790&utm_term=120255963219670790&utm_content=120255963219650790&fbclid=testClickR2_abc");
        const v2 = async payload => {
          const result = await create({"x-grok-consent":"grok-v2"},{...payload,device:"desktop"});
          assert.equal(result.status,200);
          return (await result.json()).reference;
        };
        const card = courseFixture("r2card","r2card@example.test");
        card.client_reference_id = await v2(r2);
        const receipt = courseEvent(card);
        failMail = true;
        try { assert.equal((await deliver(receipt)).status,503); }
        finally { failMail = false; }
        assert.equal(conversions.length,3,"email failure must not suppress the paid conversion");
        assert.equal(conversions[2].data[0].event_id,card.client_reference_id);
        assert.match(conversions[2].data[0].user_data.fbc,/\.testClickR2_abc$/);
        assert.equal((await deliver(receipt)).status,200);
        assert.equal((await sql`select consent_version from grok_ad_order where session_id=${card.id}`)[0].consent_version,"grok-v2");

        const noClick = courseFixture("r2noclick","r2noclick@example.test");
        noClick.client_reference_id = await v2({...r2,ad:"120255963219640790",click:null});
        assert.equal((await deliver(courseEvent(noClick))).status,200);
        const direct = courseFixture("r2direct","r2direct@example.test");
        assert.equal((await deliver(courseEvent(direct))).status,200);
        assert.equal(conversions.length,3,"neither retry nor missing click or grant creates a Purchase");
        assert.equal((await sql`select * from grok_ad_order where session_id=${direct.id}`).length,0);

        for(const status of ["open","expired","complete"]) {
          const target=courseFixture("funnel"+status,"funnel@example.test");
          target.status=status;
          target.payment_status="unpaid";
        }
        await sql`insert into apogee_traffic_v2 values
          ((now() at time zone 'America/Sao_Paulo')::date,'P024','section','demo','human',5,'desktop'),
          ((now() at time zone 'America/Sao_Paulo')::date,'P024','signal','E14.view.page','human',7,'mobile'),
          ((now() at time zone 'America/Sao_Paulo')::date,'P024','click','faq.cost','human',2,'mobile'),
          (current_date-100,'P024','click','faq.cost','human',999,'desktop')`;
        const all = await getGrokSales(30);
        assert.equal(all.sales.find(r=>!r.ad).paid,1+(report.sales.find(r=>!r.ad)?.paid??0));
        assert.equal(all.sales.find(r=>r.ad===r2.ad).meta,1);
        assert.equal(all.sales.find(r=>r.ad==="120255963219640790").meta,0);
        assert.equal(all.sales.find(r=>r.ad==="120255963219640790").paid,1);
        assert.equal(all.counts.find(r=>r.target==="demo").device,"desktop");
        assert.equal(all.counts.find(r=>r.target==="E14.view.page").total,7);
        assert.equal(all.counts.filter(r=>r.target==="faq.cost").length,1);
        assert.ok(all.sessions.open && all.sessions.expired && all.sessions.awaiting && all.sessions.paid);
        assert.doesNotMatch(JSON.stringify(all),/testClickR2|example.test|grk_/);
        const daily = await getGrokSales(30,true);
        assert.equal(daily.recent.length,0);
        assert.equal(daily.sessions.days.reduce((n,day)=>n+day.total,0),all.sessions.total);
        assert.ok(daily.sessions.days.every(row=>/^\d{4}-\d{2}-\d{2}$/.test(row.day)));
        assert.ok([...daily.sales,...daily.counts].every(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.day)));
        const {GET} = reportLoad("app/api/admin/comportamento/exportar/route.ts");
        const download = period => GET(new Request(origin+"/api/admin/comportamento/exportar?versao=grok&periodo="+period));
        assert.equal((await download("60")).status,400);
        const csv = await download("30");
        assert.equal(csv.status,200);
        assert.equal(csv.headers.get("cache-control"),"private, no-store");
        const entries = await csv.text();
        assert.ok(entries.trim().split("\r\n").every(line=>line.split(";").length===19));
        assert.match(entries,/Checkout.*expired.*"1".*Completa/);
        assert.match(entries,/Recorte de anúncio.*E14.view.page/);
        assert.match(entries,/Vendas.*E14.*9700/);
        assert.match(entries,/Vendas.*R01.*9700/);
        assert.match(entries,/Vendas.*Sem atribuição/);
        assert.doesNotMatch(entries,/testClickR2|example.test|grk_|cs_test|pi_|120255963/);
        const oldOrders = (await sql`select count(*) as n from grok_ad_order`)[0].n;
        const editions = [];
        for (const code of ["E14","R01","invalid"]) {
          const linked=courseFixture("link"+code,"link"+code.toLowerCase()+"@example.test");
          editions.push(linked);
          linked.client_reference_id="apogee_r2_"+code;
          linked.payment_status="unpaid";
          assert.equal((await deliver(courseEvent(linked))).status,200);
          assert.equal((await sql`select 1 from course_purchase where session_id=${linked.id}`).length,0);
          linked.payment_status="paid";
          const completed=courseEvent(linked,"checkout.session.async_payment_succeeded");
          assert.equal((await deliver(completed)).status,200);
          assert.equal((await deliver(completed)).status,200);
          const rows=await sql`select offer_code from course_purchase where session_id=${linked.id}`;
          assert.equal(rows.length,1);
          assert.equal(rows[0].offer_code,code==="invalid"?null:code);
          assert.ok(!requests.some(r=>r.path==="/v1/checkout/sessions/"+linked.id && r.method==="POST"));
        }
        assert.equal(conversions.length,3);
        assert.equal((await sql`select count(*) as n from grok_ad_order`)[0].n,oldOrders);
        const byLink=await getGrokSales(7);
        const {saleVariant}=load("lib/grok-campaign.ts");
        for (const code of ["E14","R01"]) {
          const rows=byLink.sales.filter(r=>saleVariant(r)===code);
          assert.equal(rows.reduce((n,r)=>n+r.paid,0),2);
          assert.equal(rows.find(r=>!r.ad).meta,0);
          assert.equal(rows.find(r=>!r.ad).source,null);
          assert.equal(byLink.recent.find(r=>r.offer_code===code).meta,false);
        }
        const [refunded]=editions;
        intents.get(refunded.payment_intent).latest_charge.amount_refunded=9700;
        assert.equal((await deliver(courseEvent(refunded,"charge.refunded"))).status,200);
        const reversed=(await getGrokSales(7)).sales.find(r=>r.offer_code==="E14");
        assert.equal(reversed.paid,0);
        assert.equal(reversed.refunded,1);
        assert.equal(Number(reversed.revenue),0);
        failProvider = true;
        try {
          const offline = await (await download("7")).text();
          assert.match(offline,/Checkout.*total.*Indisponível/);
          assert.match(offline,/Vendas.*E14.*9700/);
          assert.match(offline,/Vendas.*"R01";"Link da oferta";"";"1";"9700"/);
          assert.doesNotMatch(offline,/example.test|grk_|apogee_r2|120255963/);
          assert.ok(offline.trim().split("\r\n").every(line=>line.split(";").length===19));
        } finally { failProvider = false; }
      }finally{globalThis.fetch=mailFetch;process.env=beforeEnv;}
    });
  } finally {
    globalThis.fetch = originalFetch;
    await sql.end();
  }
});

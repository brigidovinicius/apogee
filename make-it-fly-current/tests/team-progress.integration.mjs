import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import { readFile } from "node:fs/promises";
import { drizzle } from "drizzle-orm/postgres-js";
import { nativeCommunityDatabase } from "./helpers/community-native-db.mjs";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";
import { migrateCommunityAccess } from "../scripts/community-access-migrate.mjs";

const origin = "https://members.example.test";
let db, sql, session, post, read, readSetup, readPresentation, claim, limited = false;
before(async () => {
  process.env.STRIPE_MODE = "test";
  db = await nativeCommunityDatabase();
  sql = db.sql;
  await migrateCommunityAccess(sql, { apply: true, expectedRole: "apogee_local" });
  const migration = await readFile(new URL("../drizzle/0035_member_team_progress.sql", import.meta.url), "utf8");
  await sql.begin(tx => tx.unsafe(migration));
  for (const id of ["admin", "paid", "blocked", "free"]) {
    await sql`insert into "user"(id,name,email,email_verified,role,adult_declared,blocked)
      values(${id},'Pessoa Sintética',${id+"@example.test"},true,${id === "admin" ? "admin" : "member"},true,${id === "blocked"})`;
  }
  await sql`insert into community_subscription(id,user_id,customer_id,livemode,status,cancel_at_period_end)
    values('sub_Progress','paid','cus_Progress',false,'active',false)`;
  await sql`insert into community_invoice(id,subscription_id,amount,currency,period_start,period_end,status)
    values('in_Progress','sub_Progress',143880,'brl',now()-interval '1 day',now()+interval '1 year'-interval '1 day','paid')`;
  // Match the site client, including Drizzle’s transparent JSON serializers.
  drizzle(sql);
  const load = opportunityLoader({
    "@/lib/members/db": { getSql: () => sql },
    "@/lib/members/mail": { applicationOrigin: () => origin },
    "@/lib/members/rate-limit": { consumeRateLimit: async () => !limited },
    "@/lib/members/dal": { getMemberFromHeaders: async () => session ? { id: session } : null },
  });
  post = load("app/api/membros/trilha/equipe/route.ts").POST;
  claim = load("lib/billing/course-store.ts").courseAccess;
  read = load("lib/deliverables/team-progress-store.ts").readTeamProgress;
  readSetup = load("lib/deliverables/team-progress-store.ts").readSetupProgress;
  readPresentation = load("lib/deliverables/team-progress-store.ts").readPresentationProgress;
});
after(async () => { await db?.close(); });

async function send(data = {}, headers = {}) {
  const response = await post(new Request(origin + "/api/membros/trilha/equipe", {
    method: "POST", headers: { "Content-Type": "application/json", "X-Apogee-Member": session, origin, ...headers },
    body: JSON.stringify({ module: 1, reached: 25, position: 120, touched: 1, exercises: {}, ...data }),
  }));
  assert.match(response.headers.get("Cache-Control"), /no-store/);
  return response.status;
}

test("rejects signed-out, locked, blocked, stale tabs, cross-site, malformed and unbounded writes", async () => {
  assert.equal(await send(), 401);
  for (session of ["free", "blocked"]) assert.equal(await send(), 403);
  session = "paid";
  assert.equal(await send({}, { origin: "https://outside.test" }), 403);
  assert.equal(await send({}, { "X-Apogee-Member": "admin" }), 403);
  for (const bad of [{ user_id: "admin" }, { module: 4 }, { position: -1 }, { reached: 100 }, { touched: Date.now()+120000 },
    { exercises: { search: "private" } }, { exercises: { review: "1" } }, { module: 2, exercises: { "review:practice": "I16" } },
    { module: 3, exercises: { "catalogue:selected": "arbitrary" } }]) assert.equal(await send(bad), 400);
  assert.equal(await send({ junk: "0".repeat(3000) }), 413);
  limited = true;
  assert.equal(await send(), 429);
  limited = false;
  assert.equal((await read(session)).length, 0);
});

test("persists across sessions, merges exercises, preserves high water and rejects stale bookmarks", async () => {
  session = "paid";
  assert.equal(await send({ exercises: { demo: "1:ready" }, completed: true }), 204);
  assert.equal(await send({ module: 2, position: 410, reached: 50, touched: 4, exercises: { review: "02", "review:practice": "A8" } }), 204);
  assert.equal(await send({ module: 2, position: 40, touched: 8, exercises: { review: "012" } }), 204);
  assert.equal(await send({ module: 2, position: 75, touched: 6, completed: true }), 204);
  session = "admin";
  assert.equal(await send({ module: 3, exercises: { "catalogue:selected": "Gmail" } }), 204);
  assert.equal((await read(session)).length, 1);
  session = "paid";
  assert.deepEqual([...(await read(session))], [
    { module: 2, position: 40, reached: 50, completed: false, exercises: { review: "012", "review:practice": "A8" } },
    { module: 1, position: 120, reached: 25, completed: true, exercises: { demo: "1:ready" } },
  ]);
  assert.equal(await send({ completed: false, touched: 10 }), 204);
  assert.equal((await read(session))[0].completed, false);
  await sql`update community_invoice set status='refunded' where id='in_Progress'`;
  assert.equal(await send({ touched: 11, completed: true }), 403);
  assert.equal((await read(session))[0].completed, false);
});

test("a compra avulsa salva apenas depois do vínculo e deixa de gravar após estorno na mesma sessão", async () => {
  await sql.unsafe(await readFile(new URL("../drizzle/0033_course_purchase.sql", import.meta.url), "utf8"));
  Object.assign(process.env, { STRIPE_GROK_PRODUCT_ID: "prod_local", STRIPE_GROK_PRICE_ID: "price_local", STRIPE_GROK_PAYMENT_LINK_ID: "plink_local" });
  await sql`insert into course_purchase(session_id,payment_intent_id,course_slug,product_id,price_id,amount,currency,livemode,email,status)
    values ('session','payment','sua-equipe-de-funcionarios-ia','prod_local','price_local',9700,'brl',false,'free@example.test','paid')`;
  session = "free";
  assert.equal(await send(), 403);
  assert.equal(await claim(session), "granted");
  for (const moduleNumber of [1, 2, 3]) assert.equal(await send({ module: moduleNumber }), 204);
  assert.equal((await read(session)).length, 3);
  await sql`update "user" set email_verified = false where id = 'free'`;
  assert.equal(await send({ touched: 2 }), 403);
  await sql`update "user" set email_verified = true where id = 'free'`;
  await sql`update course_purchase set status = 'refunded'`;
  assert.equal(await send({ touched: 3, completed: true }), 403);
  assert.equal(await claim(session), "missing");
  assert.ok((await read(session)).every(row => !row.completed));
});

test("o marcador da apresentação não altera os módulos, bloqueia estornos e ignora gravações atrasadas", async () => {
  const save = async (position, completed, touched) => (await post(new Request(origin + "/api/membros/trilha/equipe", {
    method: "POST", headers: { "Content-Type": "application/json", "X-Apogee-Member": session, origin },
    body: JSON.stringify({ presentation: { position, completed }, touched }),
  }))).status;
  session = "admin";
  const before = [...await read(session)];
  assert.equal(await save(1001, true, 1), 400);
  assert.equal(await save(714, false, 5), 204);
  assert.deepEqual([...await read(session)], before);
  assert.equal(await send({ touched: 8, exercises: { demo: "1:ready" } }), 204);
  const after = [...await read(session)];
  assert.deepEqual(await readPresentation(session), { position: 714, completed: false });
  assert.equal(await save(982, true, 12), 204);
  assert.equal(await save(123, false, 10), 204);
  assert.deepEqual(await readPresentation(session), { position: 982, completed: true });
  assert.deepEqual([...await read(session)], after);
  for (session of ["blocked", "paid", "free"]) {
    assert.equal(await save(200, false, 13), 403);
    assert.deepEqual(await readPresentation(session), { position: 0, completed: false });
  }
});

test("setup saves only step and checks, independently from workbook, event, and other accounts", async () => {
  const save = async (module, step, checks, touched) => (await post(new Request(origin + "/api/membros/trilha/equipe", {
    method: "POST", headers: { "Content-Type": "application/json", "X-Apogee-Member": session, origin },
    body: JSON.stringify({ module, setup: { step, checks }, touched }),
  }))).status;
  session = "admin";
  const before = [...await read(session)], event = await readPresentation(session);
  const checks = [true, true, false];
  assert.equal(await save(1, 3, checks, 14), 400);
  assert.equal(await save(1, 2, [true], 15), 400);
  assert.equal(await save(1, 2, ["yes", false, false], 15), 400);
  assert.equal(await save(1, 2, checks, 16), 204);
  assert.equal(await save(1, 0, [false, false, false], 14), 204);
  assert.equal(await save(2, 0, checks, 20), 204);
  assert.deepEqual((await readSetup(session)).map(r => r.module).join(","), "2,1");
  assert.deepEqual((await readSetup(session))[1].setup, { step: 2, checks });
  assert.deepEqual([...await read(session)], before);
  assert.deepEqual(await readPresentation(session), event);
  for (session of ["blocked", "paid", "free"]) {
    assert.equal(await save(2, 1, checks, 19), 403);
    assert.equal((await readSetup(session)).length, 0);
  }
});

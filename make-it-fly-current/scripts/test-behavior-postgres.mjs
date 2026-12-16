// Self-contained local PostgreSQL only: never reads DATABASE_URL or .env.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import postgres from "postgres";
import { opportunityLoader } from "../tests/helpers/load-opportunity-module.mjs";
const directory = mkdtempSync(path.join(tmpdir(), "apogee-behavior-test-"));
const data = path.join(directory, "data");
const port = 48967; // Unix socket only; no TCP listener.
function run(command, args) {
  const result = spawnSync(command, args, { encoding: "utf8", env: { PATH: process.env.PATH, LC_ALL: "C" } });
  if (result.status !== 0) throw Error(`${command} failed: ${result.stderr || result.stdout}`);
}
let started = false;
let sql;
try {
  run("initdb", ["-D", data, "-A", "trust", "-U", "behavior_test", "--no-locale", "--encoding=UTF8"]);
  run("pg_ctl", ["-D", data, "-l", path.join(directory, "postgres.log"), "-o", `-k ${directory} -p ${port} -c listen_addresses='' -c max_connections=12 -c shared_buffers=16MB`, "-w", "start"]);
  started = true;
  sql = postgres({ host: directory, port, username: "behavior_test", database: "postgres", ssl: false, max: 3, prepare: false, onnotice() {} });
  const [connection] = await sql`select current_user as role, current_database() as db, current_setting('listen_addresses') as listeners`;
  assert.deepEqual({ ...connection }, { role: "behavior_test", db: "postgres", listeners: "" });
  const connectionForSchema = await sql.reserve();
  try { await connectionForSchema.unsafe(readFileSync(new URL("../sql/behavior-daily.sql", import.meta.url), "utf8")); }
  finally { connectionForSchema.release(); }
  const load = opportunityLoader({ "./members/db": { getSql: () => sql } });
  const { storeBehavior } = load("lib/behavior.ts");
  const count = { page: "radar_list", event: "page_view", target: "view", device: "desktop", count: 2 };
  await storeBehavior([count]);
  await Promise.all(Array.from({ length: 6 }, () => storeBehavior([count])));
  const [saved] = await sql`select count::text as count, day::text as day from apogee_behavior_daily`;
  assert.equal(saved.count, "14");
  const [today] = await sql`select (now() at time zone 'America/Sao_Paulo')::date::text as day`;
  assert.equal(saved.day, today.day);
  console.log("PASS atomic aggregate upserts and concurrent increments, Brazil day");
  for (const changes of [{ target: "maria_silva" }, { page: "private_profile" }, { device: "private_user_agent" }, { event: "form_progress", target: "started" }]) {
    await assert.rejects(storeBehavior([{ ...count, ...changes }]), error => error.code === "23514");
  }
  await assert.rejects(storeBehavior([count, { ...count, target: "private_answer" }]), error => error.code === "23514");
  assert.equal((await sql`select count::text from apogee_behavior_daily`)[0].count, "14");
  console.log("PASS database constraints reject private values; failed batches roll back");
  await sql`insert into apogee_behavior_daily (day,page,event,target,device,count) values ((now() at time zone 'America/Sao_Paulo')::date-90,'home','page_view','view','desktop',1), ((now() at time zone 'America/Sao_Paulo')::date-89,'home','page_view','view','desktop',1)`;
  await storeBehavior([count]);
  assert.equal((await sql`select count(*)::int as count from apogee_behavior_daily where day < (now() at time zone 'America/Sao_Paulo')::date-89`)[0].count, 0);
  assert.equal((await sql`select count(*)::int as count from apogee_behavior_daily`)[0].count, 2);
  const columns = await sql`select column_name from information_schema.columns where table_name='apogee_behavior_daily' order by ordinal_position`;
  assert.deepEqual(columns.map(row => row.column_name), ["day", "page", "event", "target", "device", "count"]);
  console.log("PASS 90-day retention boundary and schema with no individual identifiers");
  await storeBehavior([{ ...count, page: "makeitfly_application", event: "action", target: "application_open" }]);
  assert.equal((await sql`select count(*)::int as count from apogee_behavior_daily where target='application_open'`)[0].count, 1);
  console.log("PASS external application opening uses the same closed SQL contract");
  await sql`create role behavior_public_test`;
  assert.equal((await sql`select has_table_privilege('behavior_public_test','apogee_behavior_daily','SELECT') as readable`)[0].readable, false);
  console.log("PASS no public table access");
  await sql`insert into apogee_behavior_daily (day,page,event,target,device,count) values
    ((now() at time zone 'America/Sao_Paulo')::date-7,'home','page_view','view','mobile',3),
    ((now() at time zone 'America/Sao_Paulo')::date-1,'home','page_view','view','mobile',5),
    ((now() at time zone 'America/Sao_Paulo')::date-8,'home','page_view','view','desktop',4),
    ((now() at time zone 'America/Sao_Paulo')::date+1,'home','page_view','view','desktop',99)`;
  let authorized = false;
  const overview = opportunityLoader({ "./access": { requireAdmin: async () => { authorized = true; } },
    "@/lib/members/db": { getSql: () => { assert.equal(authorized, true); return sql; } } })("lib/admin/behavior.ts");
  const previousFlag = process.env.APOGEE_BEHAVIOR_ENABLED;
  process.env.APOGEE_BEHAVIOR_ENABLED = "true";
  try {
    const report = await overview.getBehaviorOverview();
    assert.equal(report.state, "ready");
    assert.equal(report.insights.today, today.day);
    assert.equal(report.insights.daily.length, 30);
    assert.equal(report.insights.currentWeek.counts.views, 8);
    assert.equal(report.insights.previousWeek.counts.views, 4);
    assert.equal(report.insights.variations.views.percent, 100);
    assert.equal(report.insights.totals.views, 28);
    assert.equal(report.rows.some(row => row.total === "99"), false);
    console.log("PASS authorized daily snapshot, closed-week comparison and future-date exclusion");
    for (const migration of ["annual-funnel", "blog-radar", "store-drop", "calendar", "calendar", "grok-offer", "grok-offer"]) {
      const migrationConnection = await sql.reserve();
      try { await migrationConnection.unsafe(readFileSync(new URL(`../sql/behavior-${migration}.sql`, import.meta.url), "utf8")); }
      finally { migrationConnection.release(); }
    }
    const { BEHAVIOR_TARGETS, validBehaviorEvent } = load("lib/behavior-contract.ts");
    let tested = 0;
    for (const [event, targets] of Object.entries(BEHAVIOR_TARGETS)) {
      for (const target of targets) {
        const sample = { page: "grok_offer", event, target, device: "mobile" };
        if (validBehaviorEvent(sample)) {
          await storeBehavior([{ ...sample, count: 1 }]);
          tested++;
        } else {
          await assert.rejects(storeBehavior([{ ...sample, count: 1 }]), error => error.code === "23514");
        }
      }
    }
    const [course] = await sql`select sum(count)::int as total from apogee_behavior_daily where page='grok_offer'`;
    assert.equal(course.total, tested);
    assert.ok(tested >= 50);
    for (const invalid of [
      { page: "grok_offer", event: "grok_view", target: "user@example.test" },
      { page: "home", event: "grok_click", target: "buy_card" },
    ]) await assert.rejects(storeBehavior([{ ...count, ...invalid }]), error => error.code === "23514");
    console.log("PASS Grok Bot constraints applied twice, all", tested, "valid dimensions and rejected cross-page events");
    const { recordEmailSignup } = load("lib/behavior.ts");
    await recordEmailSignup(new Headers({dnt: "1"}), "mobile");
    await recordEmailSignup(new Headers({"sec-gpc": "1"}), "mobile");
    await recordEmailSignup(new Headers(), null);
    await recordEmailSignup(new Headers(), "mobile");
    for (const [page, event, target] of [
      ["signup", "action", "signup_started"], ["radar_calendar", "action", "save_confirmed"],
      ["annual_offer", "section_view", "guide_sample"], ["annual_offer", "section_view", "plans_view"]
    ]) await storeBehavior([{page, event, target, device: "mobile", count: 1}]);
    const [signup] = await sql`select sum(count)::int as total from apogee_behavior_daily where target='signup_confirmed'`;
    assert.equal(signup.total, 1);
    await assert.rejects(storeBehavior([{...count, event: "action", target: "signup_confirmed"}]), error => error.code === "23514");
    console.log("PASS calendar migration twice, closed dimensions, consent and one email confirmation");
  } finally {
    if (previousFlag === undefined) delete process.env.APOGEE_BEHAVIOR_ENABLED;
    else process.env.APOGEE_BEHAVIOR_ENABLED = previousFlag;
  }
} finally {
  if (sql) await sql.end();
  if (started) run("pg_ctl", ["-D", data, "-m", "fast", "-w", "stop"]);
  // Preserve the isolated test directory for inspection; no project cleanup.
  console.log(`Local test artifact: ${directory}`);
}

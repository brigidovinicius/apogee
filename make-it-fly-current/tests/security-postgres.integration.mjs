import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import postgres from "postgres";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

// This test owns a fresh cluster. Do not accept a database URL or use the host's cluster.
function fixture(t) {
  const dir = mkdtempSync("/tmp/apogee-security-");
  const data = join(dir, "data");
  const bin = process.env.PG_BIN || "/opt/homebrew/bin";
  const bootstrap = "apogee_fixture";
  const run = (name, ...args) => execFileSync(join(bin, name), args, {
    env: { PATH: process.env.PATH, LC_ALL: "C", PGHOST: dir, PGUSER: bootstrap, PGPORT: "5432" },
    stdio: ["ignore", "ignore", "pipe"],
  });
  const clients = [];
  let started = false;
  t.after(async () => {
    try {
      for (const sql of clients) await sql.end({ timeout: 2 });
    } finally {
      if (started) run("pg_ctl", "-D", data, "-m", "fast", "-w", "stop");
      rmSync(dir, { recursive: true });
    }
  });
  run("initdb", "-D", data, "-U", bootstrap, "--no-locale", "-E", "UTF8", "--no-sync",
    "--auth-local=trust", "--auth-host=reject");
  run("pg_ctl", "-D", data, "-l", join(dir, "postgres.log"), "-o",
    `-F -p 5432 -c listen_addresses='' -k ${dir} -c unix_socket_permissions=0700`, "-w", "start");
  started = true;
  const connect = (user, database = "security_test") => {
    const sql = postgres({ host: dir, path: join(dir, ".s.PGSQL.5432"), port: 5432, database,
      user, ssl: false, max: user === "apogee_web_runtime" ? 2 : 1, prepare: false,
      connect_timeout: 4, onnotice: () => {} });
    clients.push(sql);
    return sql;
  };
  return { connect, run, dir, admin: connect(bootstrap, "postgres") };
}

const source = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const forbidden = query => assert.rejects(query, { code: "42501" });

test("real migrations, least-privilege clients, audit and isolated restore", async t => {
  const { connect, run, dir, admin } = fixture(t);
  assert.equal((await admin`select inet_server_addr() as address`)[0].address, null);
  await admin.unsafe(`
    create role apogee_app login;
    create role apogee_web_runtime login noinherit;
    create role apogee_forwarder login noinherit;
    create role apogee_billing_monitor login noinherit;
  `);
  await admin`create database security_test owner apogee_app`;
  const owner = connect("apogee_app");
  const files = readdirSync(new URL("../drizzle/", import.meta.url)).filter(f => /^\d{4}_.*\.sql$/.test(f)).sort();
  for (const file of files) {
    try { await owner.unsafe(source("drizzle/" + file)); }
    catch (error) { throw new Error("Migration " + file + " failed", { cause: error }); }
  }
  t.diagnostic(files.length + " application migrations");
  await owner`insert into "user" (id,name,email,email_verified,role,can_manage_admins)
    values ('manager','Manager','manager@example.test',true,'admin',true),
           ('member','Member','member@example.test',true,'member',false)`;
  for (let pass = 0; pass < 2; pass++) {
    for (const file of ["security", "security-runtime", "security-grants", "security-billing"]) {
      await owner.unsafe(source("sql/" + file + ".sql"));
    }
  }
  const web = connect("apogee_web_runtime");
  const forwarder = connect("apogee_forwarder");
  const billing = connect("apogee_billing_monitor");

  await t.test("no administrative registration, unauthorised promotion, evidence removal or raw customer access", async () => {
    await web`insert into "user" (id,name,email) values ('signup','Sign Up','signup@example.test')`;
    await assert.rejects(web`insert into "user" (id,name,email,role)
      values ('rejected','Rejected','rejected@example.test','admin')`, /Privileged self-registration denied/);
    await assert.rejects(web`update "user" set role='admin' where id='member'`, /Privileged role change denied/);
    await forbidden(web`update "user" set can_manage_admins=true where id='member'`);
    await forbidden(web`delete from apogee_security.outbox`);
    await forbidden(web`update apogee_security.outbox set delivered_at=now()`);
    await forbidden(web`select actor from apogee_security.outbox`);
    await forbidden(web`insert into apogee_security.enrollment default values`);
    await forbidden(web`create table public.denied (id integer)`);
    await forbidden(forwarder`select email from "user"`);
    await forbidden(billing`select email from radar_purchase`);
    await forbidden(billing`update radar_purchase set status='paid'`);
    assert.equal((await owner`select count(*)::int n from "user" where role='admin'`)[0].n, 1);
  });

  await t.test("approved invitation uses application code, audit and a single transaction", async () => {
    const load = opportunityLoader({
      "./db": { getSql: () => web }, "./mail": {},
      "./rate-limit": { consumeRateLimit: async () => true },
    });
    const { acceptInvitation, hashInvitationToken } = load("lib/members/invitations.ts");
    const token = "a".repeat(64);
    await web`insert into member_invitation (id,email,role,issuer_id,token_hash,expires_at,delivery)
      values ('invite','member@example.test','admin','manager',${hashInvitationToken(token)},now()+interval '1 day','provider_accepted')`;
    await assert.rejects(acceptInvitation("signup", token, "Wrong Recipient"));
    const accepted = await acceptInvitation("member", token, "Member Test");
    assert.equal(accepted.role, "admin");
    assert.equal((await acceptInvitation("member", token, "Member Test")).alreadyAccepted, true);
    const [{ n }] = await forwarder`select count(*)::int n from apogee_security.outbox where kind='role_changed'`;
    assert.equal(n, 1);
    await assert.rejects(web.begin(async tx => {
      await tx`insert into member_profile_access(actor_id,member_id,area) values('manager','member','profile')`;
      throw new Error("cancel profile");
    }), /cancel profile/);
    assert.equal((await forwarder`select count(*)::int n from apogee_security.outbox where kind='profile_read'`)[0].n, 0);
  });

  await t.test("billing sees only paid records without email or internal user id", async () => {
    await web`insert into radar_purchase (session_id,payment_intent_id,price_id,product_id,
      amount,currency,livemode,status,provider_event_at,email) values
      ('cs_1','pi_1','price_1','prod_1',4900,'brl',false,'paid',now(),'member@example.test'),
      ('cs_2','pi_2','price_1','prod_1',4900,'brl',false,'refunded',now(),'other@example.test')`;
    await web`insert into community_subscription(id,user_id,customer_id,livemode,status)
      values ('sub_1','member','cus_1',false,'active')`;
    await web`insert into community_invoice(id,subscription_id,amount,currency,period_start,period_end,status)
      values ('in_1','sub_1',143880,'brl',now(),now()+interval '1 year','paid')`;
    const expected = ["annual", "radar"];
    const rows = await billing`select * from apogee_security.purchases order by kind`;
    assert.deepEqual(rows.map(row => row.kind), expected);
    for (const row of rows) assert.ok(!("email" in row) && !("user_id" in row));
    await billing`insert into apogee_security.billing_health(singleton) values(true)
      on conflict(singleton) do update set checked_at=now()`;
    await billing`insert into apogee_security.outbox(kind) values('payment_error')`;
    assert.ok((await forwarder`select checked_at from apogee_security.billing_health`)[0].checked_at);
  });

  await t.test("concurrent writes preserve the pending count and immutable delivery", async () => {
    const jobs = Array.from({ length: 8 }, () => web`insert into apogee_security.outbox(kind) values('trap_hit')`);
    await Promise.all(jobs);
    const [{ pending }] = await forwarder`select pending::int from apogee_security.queue_size`;
    const rows = await forwarder`select id from apogee_security.outbox where delivered_at is null`;
    assert.equal(pending, rows.length);
    assert.ok(rows.length >= jobs.length);
    await forwarder`update apogee_security.outbox set delivered_at=now() where delivered_at is null`;
    await assert.rejects(forwarder`update apogee_security.outbox set delivered_at=null`, /Delivery already confirmed/);
    assert.equal((await web`select pending::int from apogee_security.queue_size`)[0].pending, 0);
  });

  const { alertDelivery } = await import("./helpers/security-alert-delivery.mjs");
  await t.test("trap and host signals reach TLS receiver, primary SMTP and critical backup",
    sub => alertDelivery(sub, dir, web, forwarder));

  if (process.env.APOGEE_BROWSER_TEST_MODULE) {
    const { adminBrowser } = await import("./helpers/security-admin-browser.mjs");
    await t.test("standalone account, passkey, authorization and revocation", sub => adminBrowser(sub, dir, owner));
  }

  await t.test("restore keeps role boundaries and audit triggers in a different database", async () => {
    const archive = join(dir, "example.dump");
    run("pg_dump", "--format=custom", "--file", archive, "security_test");
    await admin`create database security_restore owner apogee_app`;
    run("pg_restore", "--exit-on-error", "--dbname=security_restore", archive);
    const restored = connect("apogee_web_runtime", "security_restore");
    await forbidden(restored`delete from apogee_security.outbox`);
    await restored`insert into member_profile_access(actor_id,member_id,area) values('manager','member','profile')`;
    const reader = connect("apogee_forwarder", "security_restore");
    assert.equal((await reader`select count(*)::int n from apogee_security.outbox
      where kind='profile_read' and delivered_at is null`)[0].n, 1);
  });

  await t.test("review-only migrations refuse a newer catalogue before changing its schema", async () => {
    await admin`create database security_newer owner apogee_app`;
    const newer = connect("apogee_app", "security_newer");
    await newer`create table public.course_purchase (id integer)`;
    for (const file of ["security", "security-runtime", "security-billing"]) {
      await assert.rejects(newer.unsafe(source("sql/" + file + ".sql")), /Review schema mismatch/);
      await newer`rollback`;
    }
    assert.equal((await newer`select to_regnamespace('apogee_security') as id`)[0].id, null);
  });
});

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import postgres from "postgres";
import { cp } from "node:fs/promises";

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
  return { bootstrap, connect, run, dir, admin: connect(bootstrap, "postgres") };
}

const source = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const forbidden = query => assert.rejects(query, { code: "42501" });

test("isolated administrative key setup preserves existing access", async t => {
  const { bootstrap, connect, run, dir, admin } = fixture(t);
  assert.equal((await admin`select inet_server_addr() as address`)[0].address, null);
  await admin.unsafe(`
    create role apogee_app login;

  `);
  await admin`create database security_test owner apogee_app`;
  const owner = connect("apogee_app");
  const files = readdirSync(new URL("../drizzle/", import.meta.url)).filter(f => /^\d{4}_.*\.sql$/.test(f)).sort();
  for (const file of files) {
    try { await owner.unsafe(source("drizzle/" + file)); }
    catch (error) { throw new Error("Migration " + file + " failed", { cause: error }); }
  }
  t.diagnostic(files.length + " application migrations");
  const maintenance = connect(bootstrap);
  await maintenance.unsafe(source("sql/admin-key-setup.sql"));
  await owner`insert into "user"(id,email,name,role,email_verified)
    values('m','m@example.test','Teste','admin',true)`;
  await forbidden(owner`insert into apogee_security.enrollment(member_id,digest,expires_at) values ('m',repeat('a',64),now())`);
  await forbidden(owner`update apogee_security.admin_key set revoked_at=null`);
  await forbidden(owner`delete from apogee_security.key_audit`);
  await maintenance`insert into apogee_security.enrollment(member_id,digest,expires_at)
    values ('m',repeat('a',64),now()+interval '10 minutes')`;
  await owner`update "user" set blocked=true where id='m'`;
  assert.equal((await owner`select count(*)::int n from apogee_security.enrollment`)[0].n,0);
  await owner`insert into "user"(id,email,name,role,email_verified) values
    ('seed1','seed1@example.test','Primeiro','admin',true),('seed2','seed2@example.test','Segundo','admin',true)`;
  await maintenance.unsafe(source("sql/admin-key-recovery.sql"));
  await forbidden(owner`select active from apogee_security.key_recovery`);
  await forbidden(owner`update apogee_security.key_recovery set active='{}'`);
  await forbidden(owner`delete from apogee_security.recovery_event`);
  assert.equal((await owner`select count(*)::int n from apogee_security.recovery_status where remaining=0`)[0].n,2);
  if (process.env.APOGEE_BROWSER_TEST_MODULE) {
    await cp("public", ".next/standalone/public", { recursive:true });
    await cp(".next/static", ".next/standalone/.next/static", { recursive:true });
    const { adminBrowser } = await import("./helpers/key-setup-browser.mjs");
    await adminBrowser(t,dir,maintenance);
  }
  run("pg_dump", "--format=custom", "--file", join(dir, "example.dump"), "security_test");
  await admin`create database key_restore owner apogee_app`;
  run("pg_restore", "--exit-on-error", "--dbname=key_restore", join(dir,"example.dump"));
  const restored = connect("apogee_app","key_restore");
  await forbidden(restored`select staged from apogee_security.key_recovery`);
  await forbidden(restored`delete from apogee_security.key_audit`);
  assert.equal((await restored`select count(*)::int n from apogee_security.admin_key where revoked_at is null`)[0].n,0);
});

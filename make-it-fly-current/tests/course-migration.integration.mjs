import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { nativeCommunityDatabase } from "./helpers/community-native-db.mjs";
import { courseMigration } from "../scripts/course-purchase-migrate.mjs";

test("0033 e 0037 em PostgreSQL descartável, falha fechada, repetição e restauração", async t => {
  const { sql, url, dir, close } = await nativeCommunityDatabase();
  t.after(close);
  assert.equal(new URL(url).hostname,"127.0.0.1");
  const settings = { expectedDb: "postgres", expectedRole: "apogee_local" };
  const migrate = (apply = false) => courseMigration(sql,{...settings,apply});
  const read = name => readFile(new URL("../drizzle/" + name,import.meta.url),"utf8");
  const absent = async () => assert.equal((await sql`select to_regclass('public.course_purchase') as name`)[0].name,null);
  await assert.rejects(courseMigration(sql),/Destino/);
  await assert.rejects(migrate(true),/Histórico/);
  for (const e of JSON.parse(await read("meta/_journal.json")).entries.slice(17)) {
    const src = await read(e.tag + ".sql");
    await sql.unsafe(src);
    await sql`insert into drizzle.__drizzle_migrations(hash,created_at) values(${createHash("sha256").update(src).digest("hex")},${e.when})`;
  }
  await assert.rejects(migrate(true),/0032/);
  await sql.unsafe(await read("0032_member_activity.sql"));
  // The deployed notification schema predates the course migration.
  await sql.begin(async tx => { await tx.unsafe(await read("0034_member_notifications.sql")); });
  await sql`insert into "user"(id,name,email,email_verified,username,adult_declared,role)
    values ('member_qa','Conta Fictícia','qa@example.test',true,'member_qa',true,'member')`;
  await sql`insert into radar_preference(user_id,settings) values ('member_qa','{}')`;
  await sql`insert into member_notification(user_id,source,item_id) values ('member_qa','tool','qa')`;
  const notifications = async () => (await sql`select md5(row(p,n)::text) as digest from radar_preference p
    join member_notification n using (user_id) where p.user_id='member_qa'`)[0].digest;
  const before = await notifications();
  await sql`update drizzle.__drizzle_migrations set hash='drift' where id=1`;
  await assert.rejects(migrate(true),/Histórico/);
  const [first] = JSON.parse(await read("meta/_journal.json")).entries;
  await sql`update drizzle.__drizzle_migrations set hash=${createHash("sha256").update(await read(first.tag+".sql")).digest("hex")} where id=1`;
  assert.deepEqual(await migrate(), { pending:true, changed:false });
  await absent();
  const bin=process.env.PG_BIN ?? "/opt/homebrew/bin";
  const dump = join(dir,"before.dump");
  execFileSync(join(bin,"pg_dump"),["--format=custom","--file",dump,"--dbname",url]);
  await sql`create table course_purchase(session_id text)`;
  await assert.rejects(migrate(true),/Colunas/);
  await sql`drop table course_purchase`;
  await sql`create table course_purchase_owner_idx(id int)`;
  await assert.rejects(migrate(true),/Índice/);
  await absent();
  await sql`drop table course_purchase_owner_idx`;
  assert.deepEqual(await migrate(true),{pending:false,changed:true});
  // Rehearse the upgrade from an existing 0033 with a real row shape.
  await sql`alter table course_purchase drop column offer_code`;
  await sql`insert into course_purchase(session_id,payment_intent_id,course_slug,product_id,price_id,amount,currency,livemode,email,status)
    values ('fixture','p','example','test','price',13700,'brl',false,'student@example.test','paid')`;
  assert.deepEqual(await migrate(),{pending:true,changed:false});
  assert.deepEqual(await migrate(true),{pending:false,changed:true});
  assert.equal((await sql`select offer_code from course_purchase`)[0].offer_code,null);
  await assert.rejects(sql`update course_purchase set offer_code='untrusted'`, /course_purchase_offer_code_check/);
  assert.deepEqual(await migrate(),{pending:false,changed:false});
  assert.deepEqual(await migrate(true),{pending:false,changed:false});
  assert.equal((await sql`select * from course_purchase`).length,1);
  assert.equal(await notifications(),before);
  assert.equal((await sql`select * from drizzle.__drizzle_migrations`).length,32);
  await sql`alter table course_purchase drop constraint course_purchase_status_check`;
  await assert.rejects(migrate(true),/Restrições/);
  await sql`create database restored`;
  const target = new URL(url); target.pathname="/restored";
  execFileSync(join(bin,"pg_restore"),["--exit-on-error","--single-transaction","--dbname",target.href,dump]);
  const verify=execFileSync(join(bin,"psql"),["-XAt","--dbname",target.href,"-c",
    "select count(*), to_regclass('public.course_purchase') is null, (select count(*) from member_notification) from drizzle.__drizzle_migrations"],{encoding:"utf8"});
  assert.equal(verify.trim(),"32|t|1");
});

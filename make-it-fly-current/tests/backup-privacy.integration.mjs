import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import test from "node:test";
import { nativeCommunityDatabase } from "./helpers/community-native-db.mjs";

const config = readFileSync(new URL("../infra/membros/docker-compose.yml", import.meta.url), "utf8");
const command = config.split("\n  backup:\n")[1].split("      - |\n")[1].split("\n    networks:")[0]
  .replaceAll("$$", () => "$").replaceAll("/backups", '"$FIXTURE"');
assert.match(command, /sleep 86400/);
const once = command.replace("sleep 86400", "break");

test("private daily backup, isolated restore, failed dump and retention", async () => {
  const db = await nativeCommunityDatabase();
  try {
    const url = new URL(db.url);
    assert.equal(url.hostname, "127.0.0.1");
    const folder = join(db.dir, "daily");
    mkdirSync(folder, { mode: 0o755 });
    const env = {
      PATH: (process.env.PG_BIN ?? "/opt/homebrew/bin") + ":/usr/bin:/bin",
      PGHOST: url.hostname, PGPORT: url.port, PGUSER: url.username, PGDATABASE: "postgres",
      FIXTURE: folder, BACKUP_RETENTION_DAYS: "7",
    };
    const run = (override = {}, prefix = "") => spawnSync("/bin/sh", ["-c", prefix + once], {
      env: { ...env, ...override }, encoding: "utf8", timeout: 30000,
    });
    const old = join(folder, "apogee_membros-20000101-000000.sql.gz");
    const prior = "previous fixture";
    writeFileSync(old, prior);
    utimesSync(old, 1, 1);
    for (const result of [run({ PGDATABASE: "missing_fixture" }), run({}, "pg_dump() { echo damaged; }\n")]) {
      assert.match(result.stderr, /backup FALHOU/);
      assert.equal(readFileSync(old, "utf8"), prior);
      assert.deepEqual(readdirSync(folder), [old.split("/").at(-1)]);
    }
    assert.equal(run({ BACKUP_RETENTION_DAYS: "-1" }).status, 1);
    await db.sql`create table recovery_fixture (id int primary key, label text not null)`;
    await db.sql`insert into recovery_fixture values (1,'synthetic')`;
    const result = run();
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /backup ok/);
    assert.equal(statSync(folder).mode & 0o777, 0o700);
    const files = readdirSync(folder);
    assert.equal(files.length, 1);
    assert.match(files[0], /^apogee_membros-\d{8}-\d{6}\.sql\.gz$/);
    const file = join(folder, files[0]);
    assert.equal(statSync(file).mode & 0o777, 0o600);
    await db.sql`create database restored_fixture`;
    const restore = { ...env, PGDATABASE: "restored_fixture" };
    execFileSync("psql", ["-X", "-v", "ON_ERROR_STOP=1", "-q"], {
      env: restore, input: gunzipSync(readFileSync(file)), stdio: ["pipe", "ignore", "pipe"],
    });
    const restored = execFileSync("psql", ["-XAtc", "select label from recovery_fixture where id=1"],
      { env: restore, encoding: "utf8" });
    assert.equal(restored.trim(), "synthetic");
  } finally {
    await db.close();
  }
});

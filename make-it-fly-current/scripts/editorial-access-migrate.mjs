import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import postgres from "postgres";
import { databaseOptions } from "./members-grant-admin.mjs";

const migration = readFileSync(new URL("../sql/editorial-access.sql", import.meta.url), "utf8");

export async function migrateEditorialAccess(sql) {
  return sql.begin(async (tx) => {
    await tx`set local lock_timeout = '5s'`;
    await tx`select pg_advisory_xact_lock(hashtext('apogee:editorial-access'))`;
    await tx.unsafe(migration);
  });
}

async function main() {
  if (!process.argv.includes("--execute")) throw new Error("Execução explícita exigida.");
  const { url, options } = databaseOptions();
  const sql = postgres(url, { ...options, connect_timeout: 10 });
  try {
    await migrateEditorialAccess(sql);
    console.log("Tabelas editoriais verificadas.");
  } finally {
    await sql.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(() => {
    console.error("A migração editorial falhou. Confira a conexão e as permissões.");
    process.exitCode = 1;
  });
}

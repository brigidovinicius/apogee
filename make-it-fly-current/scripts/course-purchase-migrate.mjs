// 0032, 0033 and 0037 are standalone SQL files. Never fill gaps in Drizzle's history.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import postgres from "postgres";
import { databaseOptions } from "./members-grant-admin.mjs";

const read = name => readFileSync(new URL("../drizzle/" + name, import.meta.url), "utf8");
const hash = source => createHash("sha256").update(source).digest("hex");
const history = JSON.parse(read("meta/_journal.json")).entries;
const ddl = read("0033_course_purchase.sql");
const offerDdl = read("0037_course_offer_code.sql");
const offerPin = "ed003ca02bdf5a7abc309598890b07ba8b9e40453ae658fb7377555a5b37e78b";
const pin = "bb7a6bb4b4b646ed7fdc7fcc70df486c70f8ee78066b96d7ca92dfca42ac701d";
const fail = message => { throw new Error(message); };

async function verify(tx, role, requireOffer = false) {
  const [table] = await tx`select tableowner from pg_tables where schemaname='public' and tablename='course_purchase'`;
  if (table?.tableowner !== role) fail("Dono da tabela divergente.");
  const columns = await tx`select column_name, udt_name, is_nullable, column_default
    from information_schema.columns where table_schema='public' and table_name='course_purchase'
    order by ordinal_position`;
  const expected = [
    "session_id:text", "payment_intent_id:text", "course_slug:text", "product_id:text", "price_id:text",
    "amount:int4", "currency:text", "livemode:bool", "email:text", "user_id:text?", "status:text",
    "recorded_at:timestamptz=now()", "updated_at:timestamptz=now()", "pending_receipt_encrypted:text?",
    "mail_accepted_at:timestamptz?",
  ];
  const actual = columns.map(c => c.column_name + ":" + c.udt_name + (c.is_nullable === "YES" ? "?" : "") +
    (c.column_default ? "=" + c.column_default : ""));
  const hasOffer = columns.some(c=>c.column_name==="offer_code");
  if (hasOffer || requireOffer) expected.push("offer_code:text?");
  if (actual.join() !== expected.join()) fail("Colunas divergentes.");
  const constraints = await tx`select pg_get_constraintdef(oid) as def from pg_constraint
    where conrelid='public.course_purchase'::regclass and contype in ('p','u','f','c') and convalidated`;
  const required = [
    "PRIMARY KEY (session_id)", "UNIQUE (payment_intent_id)",
    'FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE SET NULL',
    "CHECK ((status = ANY (ARRAY['paid'::text, 'refunded'::text, 'disputed'::text])))",
    "CHECK (((amount > 0) AND (currency = 'brl'::text)))",
  ];
  if (hasOffer) required.push("CHECK ((offer_code = ANY (ARRAY['E14'::text, 'R01'::text])))");
  if (constraints.length !== required.length || required.some(def => !constraints.some(c => c.def === def))) {
    fail("Restrições divergentes.");
  }
  const [index] = await tx`select pg_get_indexdef(indexrelid) as def from pg_index
    where indrelid='public.course_purchase'::regclass and indexrelid=to_regclass('public.course_purchase_owner_idx')
      and indisvalid and indisready`;
  if (!index?.def.endsWith(" USING btree (course_slug, livemode, email, status)")) fail("Índice divergente.");
  return hasOffer;
}

export async function courseMigration(sql, { apply = false, expectedRole = "apogee_app", expectedDb = "apogee_membros" } = {}) {
  if (hash(ddl) !== pin || hash(offerDdl) !== offerPin || history.length !== 32 || history.at(-1).tag !== "0031_radar_preferences") {
    fail("Revisão da migração divergente.");
  }
  return sql.begin(apply ? "read write" : "read only", async tx => {
    await tx`set local lock_timeout = '4s'`;
    await tx`set local statement_timeout = '30s'`;
    await tx`set local search_path = public, pg_temp`;
    const [who] = await tx`select current_user as role, current_database() as db,
      has_schema_privilege(current_user,'public','CREATE') as allowed`;
    if (who.role !== expectedRole || who.db !== expectedDb || !who.allowed) fail("Destino ou papel divergente.");
    if (apply) {
      await tx`select pg_advisory_xact_lock(hashtextextended('apogee:0033_course_purchase',0))`;
      await tx`lock table drizzle.__drizzle_migrations in share mode`;
    }
    const rows = await tx`select hash,created_at from drizzle.__drizzle_migrations order by created_at`;
    if (rows.length !== history.length || history.some((e,i) =>
      e.idx !== i || Number(rows[i].created_at) !== e.when || rows[i].hash !== hash(read(e.tag + ".sql")))) {
      fail("Histórico Drizzle divergente.");
    }
    const base = await tx`select tablename from pg_tables where schemaname='public' and tableowner=current_user
      and tablename in ('user','member_favorite','member_participation','member_profile_access')`;
    if (base.length !== 4 || !(await tx`select to_regclass('public.member_profile_access_member') as idx`)[0].idx) {
      fail("Pré-requisitos de 0032 ausentes.");
    }
    const [state] = await tx`select to_regclass('public.course_purchase') as purchases,
      to_regclass('public.course_purchase_owner_idx') as idx`;
    if (!state.purchases && state.idx) fail("Índice preexistente.");
    if (!state.purchases && !apply) return { pending: true, changed: false };
    if (!state.purchases) await tx.unsafe(ddl);
    if (await verify(tx,expectedRole)) return { pending:false, changed:false };
    if (!apply) return { pending:true, changed:false };
    await tx.unsafe(offerDdl);
    await verify(tx,expectedRole,true);
    return { pending:false, changed:true };
  });
}

async function main() {
  const args = process.argv.slice(2);
  const apply = args.length === 2 && args[0] === "--apply" && args[1] === "--backup-verified";
  if (!apply && args.length && args.join(" ") !== "--check") fail("Argumentos inválidos.");
  if (process.env.DATABASE_SSL_MODE !== "require") fail("TLS obrigatório.");
  const {url,options} = databaseOptions();
  const sql = postgres(url,{...options,connect_timeout:10,onnotice:()=>{}});
  try { console.log(JSON.stringify(await courseMigration(sql,{ apply }))); }
  finally { await sql.end(); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(() => {
    console.error("Verificação ou migração interrompida. Confira destino, TLS, papel, histórico, 0032, estrutura de 0033 e 0037 e backup.");
    process.exitCode = 1;
  });
}

import { createHmac, randomUUID } from "node:crypto";
import { createSocket } from "node:dgram";
import { readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import postgres from "postgres";

// A single worker awaits each flush before starting the next one.
export function createForwarder({ sql, url, key, watchBilling = false, request = fetch, now = Date.now }) {
  const target = new URL(url);
  if (target.protocol !== "https:" || target.username || target.password || target.search ||
      target.hash || target.pathname !== "/v1/events" || !key || key.length < 32 || !sql) {
    throw Error("Configuração de segurança incompleta");
  }
  let dropped = 0;
  let redirectId = null;
  let lastCheck = -Infinity;
  let health = {};
  let pending = null;
  const seconds = () => Math.floor(now() / 1000);

  function record(message) {
    if (message.length > 128) return;
    const line = message.toString().trim();
    if (line.endsWith("adminredirect: 1")) redirectId = randomUUID();
    if (line.endsWith("throttle: 1")) dropped = Math.min(1000000, dropped + 1);
  }

  async function checkHealth() {
    if (now() - lastCheck < 30000) return;
    const app = await request("http://web:3000/", { method: "HEAD", redirect: "error",
      signal: AbortSignal.timeout(4500) }).then(r => r.ok).catch(() => false);
    const [queue] = await sql`select pending<95000 and (last_drop is null or last_drop<now()-interval '10 minutes')
      as healthy from apogee_security.queue_size`;
    health = { app, queue: !!queue?.healthy };
    if (watchBilling) {
      const [status] = await sql`select exists(select 1 from apogee_security.billing_health
        where checked_at>now()-interval '40 minutes') as healthy`;
      health.billing = !!status.healthy;
    }
    lastCheck = now();
  }

  async function prepare() {
    const rows = await sql`select id, extract(epoch from occurred_at)::bigint::int as ts,
      kind, actor, account, source, target, correlation from apogee_security.outbox
      where delivered_at is null order by occurred_at,id limit 100`;
    const redirect = rows.length < 100 ? redirectId : null;
    const events = redirect ? [...rows, { id: redirect, ts: seconds(), kind: "admin_denied",
      actor: null, account: null, source: null, target: null, correlation: randomUUID() }] : rows;
    return { rows, events, blocked: dropped, redirect, batch: randomUUID() };
  }

  async function flush() {
    await checkHealth();
    pending ??= await prepare();
    const { rows, events, blocked, redirect, batch } = pending;
    // Preserve the batch identity on timeout and DB retry, including ephemeral UDP counters.
    const body = JSON.stringify({ service: "web", batch, at: seconds(), blocked, events, health });
    const signature = createHmac("sha256", key).update(body).digest("hex");
    const response = await request(target.href, { method: "POST", redirect: "error",
      signal: AbortSignal.timeout(5000), headers: {
        "Content-Type": "application/json", "X-Security-Signature": signature,
      }, body });
    if (response.status !== 204) throw Error("Entrega pendente");
    if (rows.length) await sql`update apogee_security.outbox set delivered_at=now()
      where id in ${sql(rows.map(row => row.id))} and delivered_at is null`;
    if (redirect && redirectId === redirect) redirectId = null;
    dropped = Math.max(0, dropped - blocked);
    pending = null;
    return rows.length;
  }

  return { record, flush };
}

async function main(env) {
  if (!env.SECURITY_DB_URL) throw Error("Configuração de segurança incompleta");
  const sql = postgres(env.SECURITY_DB_URL, { max: 1, prepare: false, connect_timeout: 5, idle_timeout: 10,
    ssl: { ca: readFileSync("/run/apogee/pgbouncer-ca.crt", "utf8"), rejectUnauthorized: true } });
  const worker = createForwarder({ sql, url: env.SECURITY_COLLECTOR_URL, key: env.SECURITY_FORWARD_KEY,
    watchBilling: env.SECURITY_WATCH_BILLING === "1" });
  const meter = createSocket("udp4");
  meter.on("message", worker.record);
  meter.on("error", () => console.warn("security_meter_failure"));
  meter.bind(5514);
  let failures = 0;
  for (;;) {
    try {
      const count = await worker.flush();
      failures = 0;
      await sleep(count === 100 ? 200 : 15000);
    } catch {
      if (!failures) console.warn("security_delivery_unavailable");
      await sleep(Math.min(60000, 1000 * 2 ** Math.min(6, failures++)));
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.env).catch(() => { console.error("security_forwarder_unavailable"); process.exitCode = 1; });
}

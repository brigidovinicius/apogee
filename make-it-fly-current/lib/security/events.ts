import "server-only";
import { createHmac, randomUUID } from "node:crypto";
import { memberClientIp } from "@/lib/members/client-ip";
import { getSql } from "@/lib/members/db";

export type Signal = "trap_hit" | "config_denied" | "admin_denied" | "admin_verified"
  | "login_failed" | "login_ok" | "factor_failed" | "object_denied" | "scope_denied"
  | "upload_denied" | "stripe_invalid" | "payment_mismatch" | "payment_error"
  | "export_started" | "export_ready" | "export_failed" | "csp_violation" | "traffic_limited"
  | "session_revoked" | "admin_risk" | "checkout_invalid" | "role_input";

export function securityRequired() {
  return process.env.NODE_ENV === "production" || process.env.APOGEE_SECURITY_MODE === "enforce";
}

type Context = { actor?: string; target?: string; account?: string; headers?: Headers; correlation?: string };
const windows = new Map<string, { at: number; used: number }>();
// A fixed number of buckets, including during distributed traffic.
export function admit(kind: Signal, limit: number, now = Date.now()) {
  const current = windows.get(kind);
  if (!current || now >= current.at + 60_000) {
    windows.set(kind, { at: now, used: 1 });
    return true;
  }
  if (current.used >= limit) return false;
  current.used++;
  return true;
}

export function pseudonym(domain: string, value?: string | null, now = Date.now()) {
  if (!value) return null;
  const secret = process.env.APOGEE_SECURITY_HMAC;
  if (!secret || secret.length < 32) throw Error("Chave de auditoria indisponível");
  return createHmac("sha256", secret).update([Math.floor(now / 86400000),domain,value].join("\0")).digest("hex").slice(0,32);
}

export async function audit(signal: Signal, context: Context = {}) {
  if (!securityRequired()) return;
  const actor = pseudonym("member", context.actor);
  const account = pseudonym("login", context.account?.trim().toLowerCase());
  const source = pseudonym("source", context.headers && memberClientIp(context.headers));
  const target = pseudonym("resource", context.target);
  const correlation = context.correlation ?? randomUUID();
  await getSql()`insert into apogee_security.outbox (kind,actor,account,source,target,correlation)
    values (${signal},${actor},${account},${source},${target},${correlation})`;
}

// Non-critical signals never change the access decision. No logging of request or exception data.
export async function observe(signal: Signal, context: Context = {}) {
  if (!securityRequired() || !admit(signal, signal === "trap_hit" ? 10 : 120)) return;
  try { await audit(signal, context); }
  catch { console.warn(JSON.stringify({event:"security_sink_unavailable",kind:signal})); }
}

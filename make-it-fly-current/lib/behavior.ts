import "server-only";
import type { Traffic } from "./traffic";
import { classifyTraffic, recordTraffic } from "./traffic-store";
import { pageBatch, pagesActive, storePages } from "./page-store";
import { contentActive,contentBatch,storeContent } from "./content-store";
import { pilotAccepts, pilotActive, pilotBatch, replacedLegacyPage, storePilot } from "./pilot-store";
import { ctaEvents, extraPages } from "./cta-contract";
import { createHmac, randomBytes } from "node:crypto";
import { validBehaviorEvent, type BehaviorEvent } from "./behavior-contract";
import { readRequestBody, RequestBodyError } from "./request-body";
import { applicationOrigin } from "./members/mail";
import { memberClientIp } from "./members/client-ip";
import { getSql } from "./members/db";
const headers = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff" };
const rateSecret = randomBytes(32);
const buckets = new Map<string, { count: number; expires: number }>();
export function consumeMeasurement(request: Request) {
  const now = Date.now();
  for (const [key, bucket] of buckets) if (bucket.expires <= now) buckets.delete(key);
  // Trusted edge header only. This short-lived keyed digest stays in memory.
  const ip = memberClientIp(request.headers);
  if (!ip) return false;
  const key = createHmac("sha256", rateSecret).update(ip).digest("hex");
  const bucket = buckets.get(key);
  if (bucket) { if (bucket.count >= 120) return false; bucket.count++; return true; }
  if (buckets.size >= 5000) return false;
  buckets.set(key, { count: 1, expires: now + 600_000 });
  return true;
}
type DropSignupCompletion = { page: "store"; event: "drop_signup_completed"; target: "waitlist"; device: BehaviorEvent["device"] };
type EmailSignupCompletion = { page: "signup"; event: "action"; target: "signup_confirmed"; device: BehaviorEvent["device"] };
export type BehaviorCount = (BehaviorEvent | DropSignupCompletion | EmailSignupCompletion) & { count: number };
export function aggregateBehavior(events: BehaviorEvent[]): BehaviorCount[] {
  const counts = new Map<string, BehaviorCount>();
  for (const event of events) {
    const key = JSON.stringify([event.page, event.event, event.target, event.device]);
    const existing = counts.get(key);
    if (existing) existing.count++;
    else counts.set(key, { ...event, count: 1 });
  }
  return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, item]) => item);
}
export async function storeBehavior(counts: BehaviorCount[], traffic?: Traffic) {
  await getSql().begin(async tx => {
    await tx`set local statement_timeout = '3s'`;
    await recordTraffic(tx,1,counts,traffic);
    if (traffic === "internal") return;
    await tx`delete from apogee_behavior_daily where day < (now() at time zone 'America/Sao_Paulo')::date - 89`;
    for (const item of counts) await tx`insert into apogee_behavior_daily (day, page, event, target, device, count)
      values ((now() at time zone 'America/Sao_Paulo')::date, ${item.page}, ${item.event}, ${item.target}, ${item.device}, ${item.count})
      on conflict (day, page, event, target, device) do update set count = apogee_behavior_daily.count + excluded.count`;
  });
}
// Only invoked after server-side authentication. Never send an address, user or session ID.
export async function recordFormCompletion(page: "P036" | "P043", requestHeaders: Headers, device: FormDataEntryValue | null, signal?: FormDataEntryValue | null) {
  if (!pilotAccepts(page) || (device !== "v2-mobile" && device !== "v2-desktop")) return;
  if (requestHeaders.get("dnt") === "1" || requestHeaders.get("sec-gpc") === "1") return;
  try {
    await storePilot([{page, event:"signal", target:"confirmed",
      device:device === "v2-mobile" ? "mobile" : "desktop", count:1}], classifyTraffic(requestHeaders,signal));
  } catch { /* A metric failure must not change the authentication result. */ }
}

export async function recordEmailSignup(requestHeaders: Headers, device: FormDataEntryValue | null, signal?: FormDataEntryValue | null) {
  if (process.env.APOGEE_BEHAVIOR_ENABLED !== "true") return;
  if (requestHeaders.get("dnt") === "1" || requestHeaders.get("sec-gpc") === "1") return;
  try {
    if (replacedLegacyPage("signup")) return recordFormCompletion("P036", requestHeaders, device,signal);
    if (device !== "mobile" && device !== "desktop") return;
    await storeBehavior([{page: "signup", event: "action", target: "signup_confirmed", device, count: 1}], classifyTraffic(requestHeaders,signal));
  } catch { /* Measurement must never block account creation or redirect. */ }
}
export async function recordDropSignupBehavior(requestHeaders: Headers) {
  if (process.env.APOGEE_BEHAVIOR_ENABLED !== "true" || requestHeaders.get("x-apogee-measurement") !== "allow-v1") return;
  if (requestHeaders.get("dnt") === "1" || requestHeaders.get("sec-gpc") === "1") return;
  const device = requestHeaders.get("x-apogee-measurement-device");
  if (device !== "mobile" && device !== "desktop") return;
  try {
    await storeBehavior([{ page: "store", event: "drop_signup_completed", target: "waitlist", device, count: 1 }], classifyTraffic(requestHeaders));
  } catch {
    // The registration is already saved. An unavailable metric must not turn it into a failed signup.
  }
}
type Options = { enabled?: boolean; origin?: string; rateLimit?: (request: Request) => boolean; store?: typeof storeBehavior; storePilot?: typeof storePilot; storeContent?: typeof storeContent; storePages?: typeof storePages };
export async function handleBehaviorPost(request: Request, options: Options = {}) {
  try {
    if (!(options.enabled ?? process.env.APOGEE_BEHAVIOR_ENABLED === "true")) return new Response(null, { status: 204, headers });
    if (request.headers.get("dnt") === "1" || request.headers.get("sec-gpc") === "1") return new Response(null, { status: 204, headers });
    if (request.headers.get("origin") !== (options.origin ?? applicationOrigin()) || request.headers.get("sec-fetch-site") === "cross-site") return Response.json({ error: "Origem inválida." }, { status: 403, headers });
    const pages = request.headers.get("x-apogee-measurement") === "allow-v4";
    if (pages && !pagesActive()) return new Response(null,{status:204,headers});
    const content = request.headers.get("x-apogee-measurement") === "allow-v3";
    if (content && !contentActive()) return new Response(null,{status:204,headers});
    const pilot = request.headers.get("x-apogee-measurement") === "allow-v2";
    if (pilot && !pilotActive()) return new Response(null, { status: 204, headers });
    if (!pages && !pilot && !content && request.headers.get("x-apogee-measurement") !== "allow-v1") return Response.json({ error: "Escolha de medição ausente." }, { status: 400, headers });
    if (!(options.rateLimit ?? consumeMeasurement)(request)) return Response.json({ error: "Limite de medição atingido." }, { status: 429, headers });
    if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return Response.json({ error: "Formato inválido." }, { status: 415, headers });
    const parsed: unknown = JSON.parse((await readRequestBody(request, 8192)).toString("utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || Object.keys(parsed).length !== 1 || !("events" in parsed) || !Array.isArray(parsed.events) || parsed.events.length < 1 || parsed.events.length > 20) return Response.json({ error: "Eventos inválidos." }, { status: 400, headers });
    if (pages) {
      const batch=pageBatch(parsed.events);
      if (!batch || !await (options.storePages ?? storePages)(batch, classifyTraffic(request.headers))) return new Response(null,{status:400,headers});
      return Response.json({received:true},{status:202,headers});
    }
    if (content) {
      const rows=contentBatch(parsed.events);
      if (!rows || !await (options.storeContent ?? storeContent)(rows, classifyTraffic(request.headers))) return new Response(null,{status:400,headers});
      return Response.json({received:true},{status:202,headers});
    }
    if (pilot) {
      const counts = pilotBatch(parsed.events);
      if (!counts) return Response.json({ error: "Eventos inválidos." }, { status: 400, headers });
      if (!pilotAccepts(counts[0].page)) return new Response(null, { status: 204, headers });
      await (options.storePilot ?? storePilot)(counts, classifyTraffic(request.headers));
      return Response.json({ received: true }, { status: 202, headers });
    }
    if (!parsed.events.every(validBehaviorEvent)) return Response.json({ error: "Eventos inválidos." }, { status: 400, headers });
    // A delayed batch from an older tab must respect a runtime shutdown.
    const ctaEnabled = process.env.APOGEE_CTA_ENABLED === "true";
    const events = parsed.events.filter((event: BehaviorEvent) =>
      !replacedLegacyPage(event.page) && (event.page !== "grok_offer" || process.env.APOGEE_GROK_BEHAVIOR_ENABLED === "true") &&
      (ctaEnabled || (!Object.hasOwn(ctaEvents, event.event) && !Object.values(extraPages).includes(event.page))));
    if (!events.length) return new Response(null, { status: 204, headers });
    await (options.store ?? storeBehavior)(aggregateBehavior(events), classifyTraffic(request.headers));
    return Response.json({ received: true }, { status: 202, headers });
  } catch (error) {
    const status = error instanceof RequestBodyError ? error.status : error instanceof SyntaxError ? 400 : 503;
    return Response.json({ error: status === 503 ? "Medição indisponível." : "Eventos inválidos." }, { status, headers });
  }
}

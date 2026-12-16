import crypto from "node:crypto";
import { seletaCanonicalRedirect } from "./seleta-source";
import robotsParser from "robots-parser";
import type { OfficialSource } from "./types";
import { isOfficialSourceUrl } from "./validate-url";
import { safeRequest } from "./safe-request";
import { BoundedCache } from "./bounded-cache";
import { waitForOfficialRequest } from "./request-budget";
import { jobBoard, jobFeedUrl, jobPostingUrl } from "./job-sources";
import { UFSC_DAC_PERFORMANCE_URL, UFSC_ENSUS_URL, UFSC_SECARTE_PERFORMANCE_URL, ufscDiscoveryGzip } from './ufsc-discovery-policy';
import { renderIncompleteOfficialHtml } from "./firecrawl-fallback";

// Only the individually audited EV.G host reuses robots for at most five minutes (RFC9309 section2.4).
const evgRobotsCache = new BoundedCache<ReturnType<typeof robotsParser>>(8, 1024 * 1024, 5 * 60_000);
const lastRequestByDomain = new BoundedCache<number>(256, 256, 60_000);
const responseCache = new BoundedCache<{ etag?: string; modified?: string; contentType: string; body: Buffer }>(32, 32 * 1024 * 1024, 15 * 60_000);
export const MAX_REDIRECTS = 5;
// These exact discovery homepages were audited on 30/10/2026: they send gzip
// despite Accept-Encoding: identity. Encoded AND decoded byte limits still apply.
const expansionGzipHosts: Record<string, string> = {
  "exp-olimpiada-brasileira-de-fisiologia": "obfis.cienciasecognicao.org",
  "exp-olimpiada-brasileira-de-neurociencia-brazilian-brain-bee": "brazilianbrainbee.org",
  "exp-olimpiada-brasileira-de-neurociencias-para-graduandos": "obng.cienciasecognicao.org",
};

export function boundedInteger(value: string | undefined, fallback: number, min: number, max: number) {
  if (value === undefined) return fallback;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= min && parsed <= max ? parsed : fallback;
}

export async function rateLimit(host: string) {
  const delay = boundedInteger(process.env.INGESTION_REQUEST_DELAY_MS, 2000, 100, 60_000);
  const wait = Math.max(0, delay - (Date.now() - (lastRequestByDomain.get(host) ?? 0)));
  if (wait) await waitForOfficialRequest(wait);
  lastRequestByDomain.set(host, Date.now(), 1);
}

// One retry for transient gateway failures only. Never retry a denial, rate
// limit, TLS/DNS error, or a response asking us to wait via Retry-After.
async function requestOfficialUrl(url: string, headers: Record<string, string>, maxBytes: number,
  allowMalformedHeaders: boolean, allowGzip: boolean, requestGzip: boolean): Promise<Response> {
  for (let attempt = 0; ; attempt += 1) {
    await rateLimit(new URL(url).hostname);
    const response = await safeRequest(url, headers, maxBytes, "GET", allowMalformedHeaders, allowGzip, requestGzip);
    if (attempt === 1 || ![502, 503, 504].includes(response.status) || response.headers.has("retry-after")) return response;
    await waitForOfficialRequest(2000);
  }
}


export type OfficialResource = { body: Buffer; contentType: string; hash: string; cached: boolean; finalUrl?: string; discoverySitemaps?: string[] };
export async function fetchOfficialResource(initialUrl: string, source: OfficialSource, maxBytesCap?: number): Promise<OfficialResource> {
  const configuredMaxBytes = boundedInteger(process.env.INGESTION_MAX_FILE_SIZE_MB, 15, 1, 15) * 1024 * 1024;
  const maxBytes = maxBytesCap ? Math.min(configuredMaxBytes, maxBytesCap) : configuredMaxBytes;
  const agent = process.env.INGESTION_USER_AGENT ?? `RadarAcademicoBot/1.0 (+${process.env.INGESTION_CONTACT_EMAIL ?? "contato@radar-academico.local"})`;
  let url = initialUrl;
  const visited = new Set<string>();
  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
    if (jobBoard(source.id) && url !== jobFeedUrl(source.id) && !jobPostingUrl(source.id, url)) throw new Error("URL fora do quadro de vagas auditado");
    const seletaAlias = redirects === 1 && initialUrl === source.baseUrl && source.id.startsWith("auto-page-") &&
      seletaCanonicalRedirect(source.baseUrl, url);
    if (!isOfficialSourceUrl(url, [seletaAlias ? { ...source, baseUrl: url } : source])) throw new Error("URL fora do registro oficial");
    if (visited.has(url)) throw new Error("Ciclo de redirecionamento");
    visited.add(url);
    const parsed = new URL(url);
    const seaOfficialHeaderCompatibility = source.id === "sed-novos-valores-2026" && parsed.hostname === "www.sea.sc.gov.br";
    // Both exact evidence pages for this call ignore Accept-Encoding: identity.
    const ufscGzipCompatibility = source.id === "ufsc-transfers-2027-1" && (
      parsed.hostname === "dae.ufsc.br" && parsed.pathname === "/admissao-por-transferencias-e-retornos-edital/" ||
      parsed.hostname === "noticias.ufsc.br" && parsed.pathname === "/2026/10/ufsc-lanca-edital-de-transferencias-e-retornos-com-5-139-vagas/"
    );
    // The audited UFSC news gateway serves negotiated gzip quickly; identity
    // took up to 16 seconds for the same page, beyond the per-request budget.
    const auditedDiscoveryPage = ufscDiscoveryGzip(source, url);
    const requestGzip = parsed.hostname === "noticias.ufsc.br" && auditedDiscoveryPage ||
      url === UFSC_ENSUS_URL || url === UFSC_SECARTE_PERFORMANCE_URL || url === UFSC_DAC_PERFORMANCE_URL;
    const allowGzip = requestGzip || ufscGzipCompatibility || auditedDiscoveryPage ||
      expansionGzipHosts[source.id] === parsed.hostname && parsed.pathname === "/";
    const robotsUrl = `${parsed.origin}/robots.txt`;
    const robotsKey = source.id === "evg-enap-open-courses" && parsed.hostname === "www.escolavirtual.gov.br" ? `${robotsUrl}|${agent}` : null;
    let robots = robotsKey ? evgRobotsCache.get(robotsKey) : undefined;
    if (!robots) {
      const robotsResponse = await requestOfficialUrl(robotsUrl, { "User-Agent": agent }, 128 * 1024, seaOfficialHeaderCompatibility, allowGzip, requestGzip);
      // Only a real 404 permits absence; errors are never cached or reused after expiry.
      if (!robotsResponse.ok && robotsResponse.status !== 404) throw new Error("robots.txt indisponível para revisão");
      const body = robotsResponse.ok ? await robotsResponse.text() : "";
      robots = robotsParser(robotsUrl, body);
      const control = robotsResponse.headers.get("cache-control") ?? "";
      const maxAge = /\bmax-age=(\d+)/i.exec(control);
      if (robotsKey && !robotsResponse.headers.has("expires") && !robotsResponse.headers.has("age") && !/no-store|no-cache|must-revalidate/i.test(control) && (!maxAge || Number(maxAge[1]) >= 300)) {
        evgRobotsCache.set(robotsKey, robots, Math.max(1, Buffer.byteLength(body)));
      }
    }
    if (robots.isAllowed(url, agent) === false) throw new Error("Acesso bloqueado por robots.txt");

    const cached = responseCache.get(url);
    const headers: Record<string, string> = { "User-Agent": agent, Accept: "application/json,text/html,application/rss+xml,application/pdf;q=0.9" };
    if (cached?.etag) headers["If-None-Match"] = cached.etag;
    if (cached?.modified) headers["If-Modified-Since"] = cached.modified;
    const response = await requestOfficialUrl(url, headers, maxBytes, seaOfficialHeaderCompatibility, allowGzip, requestGzip);
    const reused = response.status === 304 ? cached : undefined;
    if (!reused && response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location || redirects === MAX_REDIRECTS) throw new Error("Limite de redirecionamentos ou destino inválido");
      url = new URL(location, url).toString();
      continue;
    }
    if (!reused && !response.ok) throw new Error(`Fonte oficial indisponível (HTTP ${response.status})`);
    // safeRequest enforces this cap while bytes arrive, before buffering.
    const directBody = reused?.body ?? Buffer.from(await response.arrayBuffer());
    const contentType = reused?.contentType ?? response.headers.get("content-type") ?? "";
    const rendered = await renderIncompleteOfficialHtml({
      sourceId: source.id, url, contentType, body: directBody, maxBytes,
      robotsAllows: (candidate) => robots.isAllowed(candidate, agent) !== false,
      waitForRateLimit: () => rateLimit(parsed.hostname),
    });
    const body = rendered ?? directBody;
    // Validators must never attach the upstream ETag to a browser-rendered body.
    if (!rendered && !reused) {
      responseCache.set(url, { etag: response.headers.get("etag") ?? undefined, modified: response.headers.get("last-modified") ?? undefined, contentType, body }, body.byteLength);
    }
    return { body, contentType, hash: crypto.createHash("sha256").update(body).digest("hex"), cached: Boolean(reused && !rendered), finalUrl: url, discoverySitemaps: robots.getSitemaps() };
  }
  throw new Error("Limite de redirecionamentos");
}

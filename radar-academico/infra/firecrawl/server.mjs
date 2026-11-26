import { spawn } from "node:child_process";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { once } from "node:events";
import { readFileSync, writeFileSync } from "node:fs";
import http from "node:http";

const token = process.env.RADAR_FIRECRAWL_TOKEN;
if (!/^[a-f0-9]{64}$/.test(token ?? "")) throw new Error("Missing private Firecrawl token");
const authorized = Buffer.from(`Bearer ${token}`);
const sources = JSON.parse(readFileSync(new URL("./sources.json", import.meta.url), "utf8"));
const approved = new Set(Object.values(sources).flat().map((url) => new URL(url).href));
const scopeFile = "/tmp/radar-firecrawl-scope";
const local = "http://127.0.0.1:33020";
const localToken = randomBytes(32).toString("hex");
const localHeaders = { authorization: `Bearer ${localToken}` };
writeFileSync(scopeFile, "", { mode: 0o600 });
const child = spawn("/usr/local/bin/firecrawl-local", [
  "--browser", "always", "serve", "--host", "127.0.0.1", "--port", "33020",
], {
  stdio: ["ignore", "inherit", "inherit"],
  env: {
    PATH: process.env.PATH, HOME: "/tmp", XDG_CONFIG_HOME: "/tmp",
    FIRECRAWL_CHROME_PATH: "/usr/bin/chromium",
    FIRECRAWL_CLOUD: "off", FIRECRAWL_LOCAL_TOKEN: localToken,
    FIRECRAWL_LOCAL_USER_AGENT: process.env.INGESTION_USER_AGENT || "RadarAcademicoBot/1.0",
    RADAR_PILOT_SCOPE_FILE: scopeFile,
  },
});
child.on("error", (error) => { console.error(error.message); process.exit(1); });
child.on("exit", () => process.exit(1));
process.on("SIGTERM", () => child.kill("SIGTERM"));
await once(child, "spawn");

let rendering = false;
let lastStarted = 0;
const budgets = new Map();
const htmlType = /^(?:text\/html|application\/xhtml\+xml)(?:\s*;|$)/i;

function reply(response, status, result = {}) {
  response.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  response.end(JSON.stringify(result));
}

async function resourceScope(request) {
  let input = "";
  for await (const chunk of request) {
    input += chunk.toString("utf8");
    if (Buffer.byteLength(input) > 24 * 1024) throw new Error("Oversized input");
  }
  const { url, resources } = JSON.parse(input);
  if (!approved.has(url) || !Array.isArray(resources) || resources.length > 24) throw new Error("Unapproved page");
  const origin = new URL(url).origin;
  const scope = resources.map((item) => {
    const resource = new URL(item);
    if (resource.origin !== origin || resource.username || resource.password || resource.hash || resource.href.length > 2048) {
      throw new Error("Unapproved resource");
    }
    return resource.href;
  });
  return { url, scope };
}

async function handle(request, response) {
  const received = Buffer.from(request.headers.authorization ?? "");
  if (received.length !== authorized.length || !timingSafeEqual(authorized, received)) return reply(response, 401);
  if (request.method === "GET" && request.url === "/health") {
    const healthy = await fetch(local + "/health", { headers: localHeaders, signal: AbortSignal.timeout(1000) });
    return reply(response, healthy.ok ? 200 : 503);
  }
  if (request.method !== "POST" || request.url !== "/render") return reply(response, 404);
  let input;
  try { input = await resourceScope(request); } catch { return reply(response, 400); }
  const start = Date.now();
  const lastForUrl = budgets.get(input.url) ?? 0;
  if (rendering || start - lastStarted < 15_000 || start - lastForUrl < 3_600_000) return reply(response, 429);
  rendering = true;
  lastStarted = start;
  budgets.set(input.url, start);
  try {
    writeFileSync(scopeFile, [input.url, ...input.scope].join("\n") + "\n");
    const raw = await fetch(local + "/v2/scrape", {
      method: "POST", headers: { ...localHeaders, "content-type": "application/json" },
      body: JSON.stringify({ url: input.url, formats: ["rawHtml"], onlyMainContent: false, maxAge: 0, timeout: 20_000 }),
      signal: AbortSignal.timeout(24_000),
    });
    const result = await raw.json();
    const meta = result.data?.metadata;
    const html = result.data?.rawHtml;
    if (!raw.ok || !result.success || meta?.engine !== "local-browser" || meta.creditsUsed !== 0 ||
        meta.sourceURL !== input.url || meta.url !== input.url || !htmlType.test(meta.contentType ?? "") ||
        !Number.isInteger(meta.statusCode) || meta.statusCode < 200 || meta.statusCode >= 300 ||
        typeof html !== "string" || Buffer.byteLength(html) > 2 * 1024 * 1024) {
      console.warn("Firecrawl rejected the result", raw.status, String(result.code ?? "invalid_content").slice(0, 120));
      return reply(response, 502);
    }
    reply(response, 200, { url: input.url, engine: meta.engine, html });
  } catch (error) {
    if (error.name === "TimeoutError") child.kill("SIGTERM");
    reply(response, 502);
  } finally {
    writeFileSync(scopeFile, "");
    rendering = false;
  }
}

const server = http.createServer({ requestTimeout: 30_000, headersTimeout: 5_000 }, (request, response) => {
  handle(request, response).catch(() => { if (!response.headersSent) reply(response, 503); });
});
server.listen(3002, "0.0.0.0");

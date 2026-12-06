import { load } from "cheerio";
import sources from "../../../infra/firecrawl/sources.json";

const htmlType = /^(?:text\/html|application\/xhtml\+xml)(?:\s*;|$)/i;
const blockedText = /just a moment|attention required|access denied|acesso negado|verif(?:y|ying) (?:you are human|your browser)|captcha|acesso restrito|autentica[cç][aã]o necess[aá]ria/i;
const responseLimit = 2 * 1024 * 1024;
const jsonLimit = responseLimit * 3;
const localRenderApi = "http://radar-firecrawl:3002/render";

function renderApiEndpoint() {
  const configured = process.env.RADAR_RENDER_API_URL ?? localRenderApi;
  if (configured === "off") return null;
  if (configured === localRenderApi) return localRenderApi;
  try {
    const url = new URL(configured);
    return url.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash ? url.href : null;
  } catch {
    return null;
  }
}
const approved: Readonly<Record<string, readonly string[]>> = sources;

function htmlSignals(html: string) {
  const $ = load(html);
  const mount = $("#root,#app,#__next,app-root").first();
  const page = $("body").clone();
  page.find("script,style,noscript,template,header,footer,nav").remove();
  const visibleText = page.text().trim();
  const requiresJs = /(?:enable|habilit[ea]|ativ[ea]).{0,40}javascript|javascript.{0,40}(?:required|necess[aá]ri)/i.test($("noscript").text());
  const emptyMount = mount.length === 1 && !mount.text().trim() && $("script[src]").length > 0;
  const needsBrowser = emptyMount || (requiresJs && !visibleText);
  const blocked = blockedText.test($("title,h1,form").text().slice(0, 3000))
    || $('form input[type="password"]').length > 0;
  return { $, needsBrowser, blocked, visibleText };
}

type BrowserFallbackInput = {
  sourceId: string;
  url: string;
  contentType: string;
  body: Buffer;
  maxBytes: number;
  robotsAllows: (url: string) => boolean;
  waitForRateLimit: () => Promise<void>;
};

export async function renderIncompleteOfficialHtml(input: BrowserFallbackInput): Promise<Buffer | null> {
  const endpoint = renderApiEndpoint();
  const token = endpoint === localRenderApi ? process.env.RADAR_FIRECRAWL_TOKEN : process.env.RADAR_RENDER_API_TOKEN;
  const approvedUrls = Object.hasOwn(approved, input.sourceId) ? approved[input.sourceId] : [];
  const url = new URL(input.url);
  if (!endpoint || !token || !approvedUrls.includes(input.url) || !htmlType.test(input.contentType)
      || input.body.byteLength > responseLimit || !input.robotsAllows(url.href)) return null;

  const { $, needsBrowser, blocked } = htmlSignals(input.body.toString("utf8"));
  if (!needsBrowser || blocked) return null;
  const resources = new Set<string>();
  $("script[src],link[rel=stylesheet][href]").each((_, element) => {
    const value = $(element).attr("src") ?? $(element).attr("href");
    if (!value || resources.size >= 24) return;
    try {
      const resource = new URL(value, url);
      resource.hash = "";
      if (resource.origin === url.origin && !resource.username && !resource.password
          && input.robotsAllows(resource.href) && resource.href !== url.href) resources.add(resource.href);
    } catch { /* Invalid resource URLs are ignored. */ }
  });
  let body: Buffer | null = null;
  let result = "unavailable";
  try {
    await input.waitForRateLimit();
    const response = await fetch(endpoint, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(27_000),
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ url: url.href, resources: [...resources] }),
    });
    if (!response.ok || !response.body) return null;
    const chunks: Buffer[] = [];
    const reader = response.body.getReader();
    let total = 0;
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      total += chunk.value.byteLength;
      if (total > jsonLimit) {
        await reader.cancel();
        return null;
      }
      chunks.push(Buffer.from(chunk.value));
    }
    const data = JSON.parse(Buffer.concat(chunks, total).toString("utf8"));
    if (data.url !== url.href || data.engine !== "local-browser" || typeof data.html !== "string"
        || Buffer.byteLength(data.html) > Math.min(input.maxBytes, responseLimit)) return null;
    const rendered = htmlSignals(data.html);
    if (rendered.needsBrowser || rendered.blocked || !rendered.visibleText) {
      result = "incomplete";
      return null;
    }
    body = Buffer.from(data.html);
    result = "rendered";
    return body;
  } catch {
    return null;
  } finally {
    console.info(JSON.stringify({ component: "radar-firecrawl", source: input.sourceId, result }));
  }
}

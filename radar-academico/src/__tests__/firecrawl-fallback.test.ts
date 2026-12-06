import { afterEach, describe, expect, it, vi } from "vitest";
import { renderIncompleteOfficialHtml } from "@/lib/ingestion/firecrawl-fallback";

const url = "https://www.acate.com.br/agenda-de-eventos/";
const shell = '<div id="app"></div><script src="/js/events.js"></script><script src="https://cdn.example.com/events.js"></script>';
const rendered = "<html><body><article>Agenda oficial de eventos</article></body></html>";
const input = () => ({
  sourceId: "acate-audited-events", url, contentType: "text/html; charset=utf-8",
  body: Buffer.from(shell), maxBytes: 2 * 1024 * 1024,
  robotsAllows: (candidate: string) => candidate !== url + "blocked",
  waitForRateLimit: vi.fn(async () => {}),
});

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("Firecrawl for an incomplete official HTML page", () => {
  it("renders the exact verified URL and grants only allowed, same-origin assets", async () => {
    vi.stubEnv("RADAR_FIRECRAWL_TOKEN", "a".repeat(64));
    const endpoint = vi.fn(async () => Response.json({ engine: "local-browser", url, html: rendered }));
    vi.stubGlobal("fetch", endpoint);
    const request = input();
    request.body = Buffer.from(shell + '<script src="./blocked"></script>');

    expect((await renderIncompleteOfficialHtml(request))?.toString()).toBe(rendered);
    expect(request.waitForRateLimit).toHaveBeenCalledOnce();
    expect(endpoint).toHaveBeenCalledWith("http://radar-firecrawl:3002/render", expect.objectContaining({
      body: JSON.stringify({ url, resources: ["https://www.acate.com.br/js/events.js"] }),
      redirect: "error",
    }));
  });

  it("skips complete HTML, robots denials, an access challenge and unknown sources", async () => {
    vi.stubEnv("RADAR_FIRECRAWL_TOKEN", "a".repeat(64));
    const endpoint = vi.fn();
    vi.stubGlobal("fetch", endpoint);
    for (const request of [
      { ...input(), body: Buffer.from(rendered) },
      { ...input(), robotsAllows: () => false },
      { ...input(), body: Buffer.from("<title>Verifying you are human</title>" + shell) },
      { ...input(), sourceId: "another-source" },
    ]) expect(await renderIncompleteOfficialHtml(request)).toBeNull();
    expect(endpoint).not.toHaveBeenCalled();
  });

  it("retains the direct response when the worker is unavailable or returns another URL", async () => {
    vi.stubEnv("RADAR_FIRECRAWL_TOKEN", "a".repeat(64));
    const endpoint = vi.fn()
      .mockRejectedValueOnce(new Error("unavailable"))
      .mockResolvedValueOnce(Response.json({ engine: "local-browser", url: "https://www.acate.com.br/", html: rendered }));
    vi.stubGlobal("fetch", endpoint);
    expect(await renderIncompleteOfficialHtml(input())).toBeNull();
    expect(await renderIncompleteOfficialHtml(input())).toBeNull();
  });

  it("keeps rendered content when a noscript instruction remains in the HTML", async () => {
    vi.stubEnv("RADAR_FIRECRAWL_TOKEN", "a".repeat(64));
    const notice = "<noscript>Please enable JavaScript.</noscript>";
    const html = '<body><div id="app">Agenda oficial de eventos</div>' + notice + "</body>";
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ engine: "local-browser", url, html })));
    expect((await renderIncompleteOfficialHtml({ ...input(), body: Buffer.from(shell + notice) }))?.toString()).toBe(html);
  });
});

it("can switch to a compatible HTTPS rendering API without sending the local service credential", async () => {
  const alternate = "https://render.example.org/render";
  vi.stubEnv("RADAR_FIRECRAWL_TOKEN", "local-only");
  vi.stubEnv("RADAR_RENDER_API_URL", alternate);
  vi.stubEnv("RADAR_RENDER_API_TOKEN", "alternate-only");
  const endpoint = vi.fn(async () => Response.json({ engine: "local-browser", url, html: rendered }));
  vi.stubGlobal("fetch", endpoint);
  expect((await renderIncompleteOfficialHtml(input()))?.toString()).toBe(rendered);
  expect(endpoint).toHaveBeenCalledExactlyOnceWith(alternate, expect.objectContaining({
    headers: expect.objectContaining({ authorization: "Bearer alternate-only" }),
  }));
  vi.stubEnv("RADAR_RENDER_API_URL", "off");
  expect(await renderIncompleteOfficialHtml(input())).toBeNull();
  expect(endpoint).toHaveBeenCalledOnce();
});

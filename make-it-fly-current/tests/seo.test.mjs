import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";
import { interfaceText } from "../lib/presentation-text.mjs";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import ts from "typescript";

const require = createRequire(import.meta.url);
const source = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
async function load(path, mocks = {}) {
  const output = ts.transpileModule(await source(path), {
    fileName: path,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const loadedModule = { exports: {} };
  new Function("require", "module", "exports", output)((specifier) => {
    if (specifier === "@/lib/presentation-text.mjs") return { interfaceText };
    if (specifier === "@/components/ui/brand-mark") return opportunityLoader()("components/ui/brand-mark.tsx");
    if (specifier === "@/lib/security/json-ld") return opportunityLoader()("lib/security/json-ld.ts");
    if (specifier in mocks) return mocks[specifier];
    return require(specifier);
  }, loadedModule, loadedModule.exports);
  return loadedModule.exports;
}
const notFound = () => { throw new Error("NOT_FOUND"); };
async function galleryRoute(listCommunityPhotos) {
  return load("app/galeria/page.tsx", {
    "next/navigation": { notFound },
    "@/components/gallery/gallery-experience": { GalleryExperience: () => null },
    "@/lib/gallery": { listCommunityPhotos },
    "@/lib/gallery-pagination": await load("lib/gallery-pagination.ts"),
  });
}

test("gallery pages have their own canonical URL and server-rendered public data", async () => {
  const calls = [];
  const route = await galleryRoute(async (request, options) => {
    calls.push({ offset: new URL(request.url).searchParams.get("offset"), options });
    return Response.json({ photos: [{ id: "public-photo" }], nextOffset: 48 });
  });
  const params = { searchParams: Promise.resolve({ pagina: "2" }) };
  const metadata = await route.generateMetadata(params);
  assert.equal(metadata.alternates.canonical, "/galeria?pagina=2");
  assert.equal(metadata.openGraph.url, "/galeria?pagina=2");
  assert.match(metadata.title, /página 2/);
  const result = await route.default(params);
  assert.deepEqual(result.props.initialPage, { photos: [{ id: "public-photo" }], nextOffset: 48 });
  assert.equal(result.props.initialOffset, 24);
  assert.equal(result.key, "2");
  assert.deepEqual(calls, [{ offset: "24", options: undefined }]);
  const first = await route.generateMetadata({ searchParams: Promise.resolve({}) });
  assert.equal(first.alternates.canonical, "/galeria");
});

test("invalid and empty gallery pages return notFound without reading invalid offsets", async () => {
  let calls = 0;
  const route = await galleryRoute(async () => { calls++; return Response.json({ photos: [], nextOffset: null }); });
  for (const pagina of ["0", "-1", "1.5", "418", "01", "1<script>", ["1", "2"]]) {
    await assert.rejects(route.default({ searchParams: Promise.resolve({ pagina }) }), /NOT_FOUND/);
  }
  assert.equal(calls, 0);
  await assert.rejects(route.default({ searchParams: Promise.resolve({ pagina: "2" }) }), /NOT_FOUND/);
  assert.equal(calls, 1);
});

test("a storage outage keeps the real gallery introduction available with a client retry", async () => {
  const route = await galleryRoute(async () => Response.json({ error: "unavailable" }, { status: 503 }));
  const result = await route.default({ searchParams: Promise.resolve({}) });
  assert.equal(result.props.initialPage, undefined);
  assert.equal(result.props.initialOffset, 0);
});

test("gallery HTML contains real image dimensions, alt text and crawlable next/previous links", async () => {
  const { PhotoGrid } = await load("components/gallery/photo-grid.tsx", {
    "next/link": { __esModule: true, default: ({ children, ...props }) => createElement("a", props, children) },
    "./gallery.module.css": { __esModule: true, default: new Proxy({}, { get: (_, key) => key }) },
  });
  const html = renderToStaticMarkup(createElement(PhotoGrid, {
    photos: [{ id: "one", src: "/public-photo.webp", author: "Crédito fictício", anonymous: false, instagram: "creditoteste", width: 900, height: 1600 }],
    photoOffset: 24,
    loading: false, error: false, hasMore: true, loadingMore: false, onLoadMore: () => {},
    previousPageHref: "/galeria", nextPageHref: "/galeria?pagina=3",
  }));
  assert.match(html, /width="900" height="1600"/);
  assert.match(html, /alt="Foto 25 do Make It Fly"/);
  assert.match(html, /<figcaption>.*Crédito fictício.*<\/figcaption>/);
  assert.doesNotMatch(html, /alt="[^"]*Crédito fictício/);
  assert.match(html, /href="\/galeria\?pagina=3"/);
  assert.match(html, /href="\/galeria"/);
  assert.doesNotMatch(html, /<button/);
});

test("gallery keeps its visible photos and offers one retry when an update fails", async () => {
  const { PhotoGrid } = opportunityLoader({
    "next/link": { __esModule: true, default: ({ children, ...props }) => createElement("a", props, children) },
  })("components/gallery/photo-grid.tsx");
  const props = {
    photos: [{ id: "one", src: "/public-photo.webp", author: "Anônimo", anonymous: true, instagram: "", width: 900, height: 1600 }],
    error: true, hasMore: true, loading: false, onLoadMore: () => {}, onRetry: async () => true,
  };
  const failed = renderToStaticMarkup(createElement(PhotoGrid, { ...props, loadingMore: false }));
  const retrying = renderToStaticMarkup(createElement(PhotoGrid, { ...props, loadingMore: true }));
  assert.match(failed, /<img /);
  assert.match(failed, /role="status">Não foi possível atualizar a galeria/);
  assert.match(failed, /<button[^>]*>Tentar novamente<\/button>/);
  assert.doesNotMatch(failed, /Ver mais fotos/);
  assert.match(retrying, /aria-disabled="true">Tentando novamente…/);
});

test("home structured data identifies the actual website and organization without invented offers", async () => {
  const home = await load("app/page.tsx", { "@/components/home/editorial-home": { EditorialHome: () => createElement("main", {}, "Apogee") } });
  const html = renderToStaticMarkup(createElement(home.default));
  const data = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  assert.equal(data["@context"], "https://schema.org");
  assert.deepEqual(data["@graph"].map(item => item["@type"]), ["WebSite", "Organization"]);
  assert.equal(data["@graph"][0].url, "https://www.apogee.community/");
  assert.equal(data["@graph"][0].name, "Apogee");
  assert.equal(data["@graph"][1].name, "Apogee");
  assert.doesNotMatch(JSON.stringify(data), /Product|Offer|Event|rating|review|price|startDate/);
});

test("API responses are noindex while robots and sitemap remain crawlable", async () => {
  const config = opportunityLoader()("next.config.ts").default;
  const rules = await config.headers();
  assert.deepEqual(rules.find(rule => rule.source === "/api/:path*").headers,
    [{ key: "X-Robots-Tag", value: "noindex, nofollow" }]);
  const robots = (await load("app/robots.ts")).default();
  const publishedAt = new Date("2026-10-11T12:00:00.000Z");
  const sitemap = await (await load("app/sitemap.ts", {
    "@/lib/blog/guides": opportunityLoader()("lib/blog/guides.ts"),
    "@/lib/privacy-policy": {privacyPolicyReady:()=>false},
    "@/lib/terms-of-use": {termsOfUseReady:()=>false},
    "@/lib/opportunities/radar-client": { listRadarOpportunities: async()=>[] },
    "@/lib/opportunities/discovery": opportunityLoader()("lib/opportunities/discovery.ts"),
    "@/lib/blog/data": { listPublicPostUrls: async () => [{ slug: "ideias-apogee", updatedAt: publishedAt }] },
  })).default();
  assert.equal(robots.rules.allow, "/");
  assert.equal(robots.sitemap, "https://www.apogee.community/sitemap.xml");
  assert.deepEqual(sitemap.map(entry => new URL(entry.url).pathname), ["/", "/oportunidades", "/beneficios", "/competicoes", "/galeria", "/loja", "/comunidade", "/evento-openai", "/eventos/out-of-office", "/blog", "/guias/prototipo-hackathon-ia", "/guias/testar-agente-ia", "/calendarios/olimpiadas-cientificas", "/calendarios/vestibulares", "/calendarios/eventos", "/calendarios/hackathons", "/calendarios", "/blog/ideias-apogee"]);
  assert.equal(sitemap.at(-1).lastModified, publishedAt);
});

test("JSON-LD round-trips as data and cannot close its element",()=>{
  const {safeJsonLd}=opportunityLoader()("lib/security/json-ld.ts");
  const input={title:"Arquivo </script> & Texto > Á"};
  const text=safeJsonLd(input);
  assert.doesNotMatch(text,/[<>&]/);
  assert.deepEqual(JSON.parse(text),input);
});

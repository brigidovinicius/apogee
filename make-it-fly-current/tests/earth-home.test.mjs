import assert from "node:assert/strict";
import test from "node:test";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const load = opportunityLoader({
  "next/link": { __esModule: true, default: ({ children, prefetch, ...props }) => { void prefetch; return createElement("a", props, children); } },
});
const { opportunityDetailPath } = load("lib/opportunities/detail-path.ts");
const { EarthRadarList } = load("components/home/earth-radar/earth-radar-list.tsx");
const { HomeRadarList } = load("components/home/home-radar-list.tsx");
const { HomeRadarCarousel } = load("components/home/home-radar-carousel.tsx");

test("homepage displays confirmed prize conditions without treating attendance or unverified prose as a prize", () => {
  const prize = { ...item, financials: { benefits: [{ label: "PREMIAÇÃO TOTAL", text: "R$ 5000 distribuídos entre as equipes vencedoras" }], costs: [], notes: [] } };
  const html = renderToStaticMarkup(createElement(EarthRadarList, { capturedAt, opportunities: [prize] }));
  assert.match(html, /PREMIAÇÃO TOTAL/);
  assert.match(html, /5\.000,00/);
  assert.match(html, /equipes vencedoras/);
  const attendance = renderToStaticMarkup(createElement(EarthRadarList, { capturedAt, opportunities: [{ ...item, benefit: "Cerimônia de premiação" }] }));
  assert.doesNotMatch(attendance, /PREMIAÇÃO/);
});
const capturedAt = "2026-10-24T15:00:00.000Z";
const item = { id: "verified-fixture", title: "Oportunidade da fonte", organization: "Organização", kind: "Programa", location: "Brasil", deadline: "2026-10-25", deadlineLabel: "25 de outubro", categories: ["eventos"] };

for (const [View, limit] of [[EarthRadarList, 6], [HomeRadarList, 4], [HomeRadarCarousel, 6]]) {
  test(`${View.name} uses the captured time, original category order and preview limit`, () => {
    const opportunities = Array.from({ length: 8 }, (_, i) => ({
      ...item, id: `radar-item-${i}`, title: `Destaque ${i}`, benefit: "Participação gratuita",
      deadlineAt: i === 0 ? capturedAt : "2026-10-24T15:00:01.000Z",
    }));
    const html = renderToStaticMarkup(createElement(View, { capturedAt, opportunities }));
    assert.match(html, />Em destaque<.*>Competições e hackathons<.*>Eventos e comunidades</);
    assert.deepEqual([...html.matchAll(/>Destaque (\d+)</g)].map(match => Number(match[1])),
      Array.from({ length: limit }, (_, i) => i + 1));
    if (View === HomeRadarList) {
      assert.match(html, /href="\/oportunidades\?categoria=competicoes"/);
      assert.match(html, /href="\/oportunidades\?categoria=eventos"/);
    }
  });
}

test("Earth homepage renders real catalogue fields, excludes expired items and links through existing access routes", () => {
  const html = renderToStaticMarkup(createElement(EarthRadarList, { capturedAt, opportunities: [item, { ...item, id: "expired", title: "Expired fixture", deadline: "2026-10-23" }] }));
  assert.match(html, /Oportunidade da fonte/);
  assert.match(html, /25 de outubro/);
  assert.ok(html.includes(`href="${opportunityDetailPath(item.id)}"`));
  assert.match(html, /name="busca"/);
  assert.match(html, /action="\/oportunidades"/);
  assert.doesNotMatch(html, /Expired fixture|Conteúdo de demonstração|Salvar:/);
});

test("Earth homepage has an honest empty state instead of demonstration opportunities", () => {
  const html = renderToStaticMarkup(createElement(EarthRadarList, { capturedAt, opportunities: [] }));
  assert.match(html, /Nenhuma oportunidade em destaque/);
  assert.match(html, /Ver o Radar completo/);
  assert.doesNotMatch(html, /Oportunidade da fonte|exemplos do protótipo/);
});

test("public catalogue outages keep the catalogue link without inventing entries", async () => {
  const { HomeRadar } = opportunityLoader({
    "@/lib/offer-preview": { localStaticOfferPreview:()=>false },
    "next/link": { __esModule: true, default: ({ children, prefetch, ...props }) => { void prefetch; return createElement("a", props, children); } },
    "@/lib/opportunities/access": { listPublicOpportunities: async () => { throw new Error("offline"); } },
    "@/components/opportunities/live-refresh": opportunityLoader({ "next/navigation": { useRouter: () => ({ refresh() {} }) } })("components/opportunities/live-refresh.tsx"),
    "./earth-radar/earth-radar-list": { EarthRadarList },
    "./home-radar-list": { HomeRadarList: () => null },
    "./editorial-home.module.css": { __esModule: true, default: {} },
  })("components/home/home-radar.tsx");
  const html = renderToStaticMarkup(await HomeRadar({ presentation: "earth" }));
  assert.match(html, /temporariamente indisponível/);
  assert.match(html, /href="\/oportunidades"/);
});


test("both opening Radar calls to action navigate to the opportunities catalogue", () => {
  const { SiteHeader } = opportunityLoader({
    "@/components/members/account-menu": { AccountMenu: ({ fallback }) => fallback, CommunityEntryLink: () => createElement("a", { href: "/comunidade#planos" }, "Entrar") },
    "./site-mobile-navigation": { SiteMobileNavigation: () => null },
    "./mcp-connect-link": { McpConnectLink: () => null },
    "./site-shell.module.css": { __esModule: true, default: {} },
  })("components/site/site-header.tsx");
  const { EarthRadarPreview } = opportunityLoader({
    "next/link": { __esModule: true, default: ({ children, prefetch, ...props }) => { void prefetch; return createElement("a", props, children); } },
    "@/components/site/site-header": { SiteHeader },
    "@/components/site/site-footer": { SiteFooter: () => null },
    "./earth-radar-scene": { EarthRadarScene: () => null },
    "./earth-signature": { EarthSignature: () => null },
    "./earth-radar.module.css": { __esModule: true, default: {} },
  })("components/home/earth-radar/earth-radar-preview.tsx");
  const html = renderToStaticMarkup(createElement(EarthRadarPreview, { radar: null }));
  assert.match(html, /href="\/oportunidades"><span [^>]*data-ap-art="radar"[^>]*><\/span>Radar<\/a>/);
  assert.match(html, /href="\/oportunidades">Explorar o Radar<\/a>/);
  assert.doesNotMatch(html, /href="#radar"/);
});

test("mobile signature and video failures keep an animated fallback covering both the lettering and star", () => {
  for (const [mode, failed, state, expected, video] of [
    ["lightweight", false, "loading", "shimmer", false],
    ["video", false, "blocked", "shimmer", true],
    ["video", true, "loading", "shimmer", false],
    ["static", false, "loading", "static", false],
    ["video", false, "playing", "playing", true],
  ]) {
    const { EarthSignature } = opportunityLoader({
      react: { ...React, useSyncExternalStore: () => mode,
        useState: (initial) => [typeof initial === "boolean" ? failed : state, () => {}] },
      "./media-playback": {},
    })("components/home/earth-radar/earth-signature.tsx");
    const html = renderToStaticMarkup(createElement(EarthSignature));
    assert.ok(html.includes(`data-signature-state="${expected}"`));
    assert.equal(html.includes("<video"), video);
    assert.match(html, /<mask[^>]*height="940"[^>]*mask-type:luminance/);
    assert.match(html, /<image href="[^"]*signature-gpt.webp" width="1672" height="940"/);
    assert.match(html, /<g mask="url\(#[^"]+\)"><rect[^>]+height="940"/);
  }
});

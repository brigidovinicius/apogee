import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const photoLink = /href="\/membros\/eventos\/out-of-office">Ver fotos do evento<\/a>/;
const folder="lib/eventos/out-of-office/";
test("Out of Office • official ticket, backup link and São Paulo time boundaries", t => {
  const load = opportunityLoader({
    "@/components/site/editorial-page-shell": { EditorialPageShell: ({children}) => children },
    "next/image": { __esModule: true, default: () => null },
  });
  const { SCHEDULE } = load(folder + "event.ts");
  const route = load("app/eventos/out-of-office/page.tsx");
  const clock = t.mock.method(Date, "now", () => Date.parse("2026-12-18T12:59:59Z"));
  const render = () => renderToStaticMarkup(route.default());
  const page = render();
  assert.match(page, /<iframe src="https:\/\/luma\.com\/embed\/event\/evt-GkylbW6hhUb6EF1\/simple"/);
  assert.match(page, /allow="fullscreen; payment"/);
  assert.match(page, /href="https:\/\/luma\.com\/nxiqtlnj"/);
  assert.doesNotMatch(page, /<form|<input|pré-inscrição|17\/12|100 vagas|R\$/i);
  assert.deepEqual(SCHEDULE.map(x => x[0]), ["10h","10h20","11h10","11h40","13h45","16h","16h30"]);
  assert.match(page, /Pix ou cartão/);
  assert.match(page, /Grok Bot &amp; Cowork/);
  assert.match(page, /20% de desconto/);
  clock.mock.mockImplementation(() => Date.parse("2026-12-18T13:00:00Z"));
  const underway = render();
  assert.doesNotMatch(underway, /<iframe|Pix ou cartão/);
  assert.match(underway, /Vendas do workshop encerradas/);
  assert.match(underway, /href="#programacao"/);
  clock.mock.mockImplementation(() => Date.parse("2026-12-19T01:00:00Z"));
  const closed = render();
  assert.match(closed, /Evento encerrado/);
  assert.match(closed, photoLink);
  assert.match(closed, /href="#programacao">Programação/);
  assert.doesNotMatch(closed, /Ver programação|<iframe/);
});

test("Out of Office • home links to the private album after closing and preserves Codex", t => {
  const load = opportunityLoader({
    "@/lib/deliverables/education-tracks": { educationTracks: { implementacao: {} } },
    "better-auth/cookies": {}, "next/headers": {},
    "next/link": { __esModule: true, default: ({href, children}) => {
      assert.notEqual(href, "/membros/eventos/out-of-office", "the album needs a new document for its camera policy");
      return createElement("a", { href }, children);
    } },
    "next/image": { __esModule: true, default: () => null },
    "@/components/site/site-header": {}, "@/components/site/site-footer": {},
    "@/components/site/mcp-connect-link": {}, "@/components/site/red-bull-support": {},
    "@/lib/store/products": {}, "@/lib/members/dal": {},
    "./collection-carousel": {}, "./creation/creation-scene": {},
  });
  const { HomeEvents } = load("components/home/editorial-home.tsx");
  const clock = t.mock.method(Date, "now", () => Date.parse("2026-12-15T15:00:00Z"));
  const render = () => renderToStaticMarkup(HomeEvents());
  assert.match(render(), /href="\/eventos\/out-of-office">Ver programação e ingresso/);
  assert.match(render(), /href="\/evento-openai">Acessar gravação/);
  assert.equal(render().match(/<article/g).length, 2);
  clock.mock.mockImplementation(() => Date.parse("2026-12-18T13:00:00Z"));
  assert.doesNotMatch(render(), /e ingresso|Evento encerrado/);
  assert.match(render(), /href="\/eventos\/out-of-office">Ver programação</);
  for (const instant of ["2026-12-19T01:00:00Z", "2027-01-01T12:00:00Z"]) {
    clock.mock.mockImplementation(() => Date.parse(instant));
    const html = render();
    assert.equal(html.match(/<article/g).length, 2);
    assert.match(html, /Evento encerrado.*<h2>Out of Office<\/h2>/);
    assert.match(html, photoLink);
    assert.doesNotMatch(html, /Ver programação/);
    assert.match(html, /href="\/evento-openai">Acessar gravação/);
    assert.doesNotMatch(html, /ingresso/i);
  }
});

test("Out of Office • member card switches from tickets to its own media and keeps Codex separate", async t => {
  const load = opportunityLoader({
    "@/components/members/member-page-hero": { MemberPageHero: () => null },
    "@/components/members/member-workspace": { MemberWorkspace: ({ children }) => children },
    "@/lib/members/dal": { requireSignedInMember: async path => {
      assert.equal(path, "/membros/eventos");
      return { id: "test-member" };
    } },
  });
  const route = load("app/membros/eventos/page.tsx");
  const clock = t.mock.method(Date, "now", () => Date.parse("2026-12-15T15:00:00Z"));
  const render = async () => renderToStaticMarkup(await route.default());
  const before = await render();
  assert.match(before, /href="\/eventos\/out-of-office"[^>]*>Ver ingresso/);
  assert.doesNotMatch(before, /href="\/membros\/eventos\/out-of-office"/);
  for (const instant of ["2026-12-18T13:00:00Z", "2026-12-19T00:59:59Z", "2026-12-19T01:00:00Z"]) {
    clock.mock.mockImplementation(() => Date.parse(instant));
    const html = await render();
    const cards = html.match(/<article\b[^>]*>.*?<\/article>/gs);
    assert.equal(cards.filter(card => card.includes("Out of Office")).length, 1);
    for (const name of ["Out of Office", "Codex Community Workshop"]) {
      assert.ok(cards.find(card => card.includes("<h3>" + name + "</h3>")).includes('aria-label="Abrir mídias do evento · ' + name + '"'));
    }
    const mediaButton = slug => `href="/membros/eventos/${slug}" data-ap-button="primary">Abrir mídias do evento</a>`;
    assert.ok(cards.find(card => card.includes("Out of Office")).includes(mediaButton("out-of-office")));
    assert.ok(cards.find(card => card.includes("Codex Community Workshop")).includes(mediaButton("workshop-codex-community-florianopolis")));
    if (instant === "2026-12-19T01:00:00Z") {
      assert.match(html, /href="\/membros\/eventos\/out-of-office#minhas-fotos"[^>]*>Minhas fotos e andamento/);
      assert.equal(html.match(/#minhas-fotos/g).length, 1);
    }
    assert.doesNotMatch(html, /Ver programação|Ver fotos do evento|href="\/eventos\/out-of-office"/);
  }
});

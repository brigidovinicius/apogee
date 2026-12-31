import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const noop = () => null;
const member = async () => ({id: "membro-local"});
const failure = async () => { throw new Error("Catálogo offline"); };
const base = {
  "next/link": {__esModule: true, default: ({children, href}) => React.createElement("a", {"data-next-link": "", href}, children)},
  "next/headers": {headers: async () => new Headers()},
  "better-auth/cookies": {getSessionCookie: noop},
  "@/components/site/site-header": {SiteHeader: noop},
  "@/components/site/site-footer": {SiteFooter: noop},
  "@/components/community/radar-offer-intro": {RadarOfferIntro: noop},
  "@/components/community/radar-quota": {MonthlyQuota: noop},
  "@/components/members/member-workspace": {MemberWorkspace: ({children}) => children},
  "@/components/members/member-page-hero": {MemberPageHero: noop},
  "@/components/analytics/radar-amplitude": {RadarAmplitude: noop},
  "@/components/opportunities/radar-tabs": {RadarTabs: noop},
  "@/components/opportunities/opportunities-board": {OpportunitiesBoard: noop},
  "@/lib/billing/store": {radarAccess: async () => ({active: true})},
  "@/lib/members/dal": {getCurrentMember: noop, requireSignedInMember: member},
  "@/lib/opportunities/access": {listPublicOpportunityPage: failure, listMemberOpportunityPage: failure},
  "@/lib/opportunities/detail-store": {},
  "@/lib/opportunities/personal-calendar": {calendarSaveState: async () => ({kind: "disabled"})},
};

for (const path of ["/oportunidades", "/membros/oportunidades"]) {
  test(path + " oferece uma nova tentativa com a busca, filtros e página válidos", async () => {
    const load = opportunityLoader(base);
    const page = load("app" + path + "/page.tsx").default;
    const keep = {uf: "SC", cidade: "Gaspar", busca: "ciência & arte", area: "artes", prazo: "7dias", pagina: "2", localizacao: "off"};
    const searchParams = Promise.resolve({...keep, outra: "descartar", next: "//example.org"});
    const html = renderToStaticMarkup(await page({searchParams}));
    const href = html.match(/href="([^"]+)"[^>]*>Tentar novamente<\/a>/)?.[1];
    assert.ok(href);
    const url = new URL(href.replaceAll("&amp;", "&"), "https://example.test");
    assert.equal(url.origin, "https://example.test");
    assert.equal(url.pathname, path);
    // A fragment alone performs same-document navigation, leaving the stale error visible.
    assert.equal(url.hash, "");
    assert.doesNotMatch(html, /<a[^>]*data-next-link[^>]*>Tentar novamente/);
    assert.deepEqual(Object.fromEntries(url.searchParams), keep);
  });
}

test("duas mudanças antes da resposta preservam UF, área e prazo e reiniciam a paginação", () => {
  // Leave the server props frozen and exercise the actual handlers across pending renders.
  const controls = new Map();
  const navigations = [];
  let pending;
  const capture = create => (type, props, ...rest) => {
    if (type === "select") controls.set(props.id, props.onChange);
    return create(type, props, ...rest);
  };
  const load = opportunityLoader({
    react: {...React,
      useTransition: () => [Boolean(pending), callback => callback()],
      useOptimistic: applied => [pending ?? applied, next => { pending = next; }],
    },
    "react/jsx-runtime": {...jsxRuntime, jsx: capture(jsxRuntime.jsx), jsxs: capture(jsxRuntime.jsxs)},
    "@/components/analytics/behavior-client": {trackBehavior: noop},
    "next/navigation": {
      useRouter: () => ({replace: href => navigations.push(new URL(href, "https://example.test"))}),
      usePathname: () => "/oportunidades",
      useSearchParams: () => new URLSearchParams("uf=PR&pagina=2"),
    },
  });
  const {OpportunitiesBoard} = load("components/opportunities/opportunities-board.tsx");
  const {buildOpportunityPage} = load("lib/opportunities/catalogue.ts");
  const catalogue = buildOpportunityPage([], new URLSearchParams(), new Date("2026-10-16T15:00:00Z"));
  catalogue.filters = {...catalogue.filters, stateCode: "PR"};
  const change = (id, value) => {
    renderToStaticMarkup(React.createElement(OpportunitiesBoard, {opportunities: [], catalogue, publicCatalogue: true}));
    controls.get("opportunity-" + id)({target: {value}});
  };
  change("area", "artes");
  change("deadline", "7dias");
  assert.deepEqual(Object.fromEntries(navigations[1].searchParams), {uf: "PR", area: "artes", prazo: "7dias"});
  change("area", "");
  assert.deepEqual(Object.fromEntries(navigations[2].searchParams), {uf: "PR", prazo: "7dias"});
});

test("agenda e coleção preservam o rótulo visível e distinguem os eventos", () => {
  const load = opportunityLoader({
    "next/navigation": {useRouter: () => ({})},
    "@/app/membros/colecoes/actions": {collectionItemAction: noop, saveCollectionAction: noop},
    "@/app/membros/meu-calendario/actions": {saveOpportunityFromCard: noop},
  });
  const {CalendarSaveProvider, SaveOpportunityButton} = load("components/opportunities/save-opportunity.tsx");
  const {CollectionMutationForm} = load("components/opportunities/collection-form.tsx");
  const state = {kind: "ready", savedIds: ["a"], collections: [{id: "c", name: "Minha coleção"}]};
  const html = renderToStaticMarkup(React.createElement(CalendarSaveProvider, {state, returnTo: "/membros/oportunidades"},
    React.createElement(SaveOpportunityButton, {id: "a", title: "Seminário"}),
    React.createElement(SaveOpportunityButton, {id: "b", title: "Oficina", compact: true}),
    React.createElement(CollectionMutationForm, {action: noop, label: "Remover da coleção", itemTitle: "Oficina"}),
    React.createElement(CollectionMutationForm, {action: noop, label: "Arquivar coleção"})));
  for (const title of ["Seminário", "Oficina"]) {
    for (const action of ["Adicionar à coleção", "Coleção", "Adicionar"]) {
      assert.ok(html.includes('aria-label="' + action + " · " + title + '"'));
    }
  }
  assert.match(html, /aria-label="Na agenda · Remover da agenda · Seminário"/);
  assert.match(html, /aria-label="Salvar na agenda · Oficina"/);
  assert.match(html, /<summary[^>]*data-ap-icon-only=""[^>]*aria-label="Adicionar à coleção · Oficina"/);
  assert.match(html, /aria-label="Remover da coleção · Oficina"/);
  assert.match(html, />Arquivar coleção<\/button>/);
});

test("coleção preserva a seção de busca e oferece recuperação só quando aplicável", () => {
  const load = opportunityLoader({"@/app/membros/colecoes/actions": {saveCollectionAction: noop}});
  const {CollectionSearch} = load("components/opportunities/collection-form.tsx");
  const path = "/membros/colecoes/exemplo";
  const render = (search, empty) => renderToStaticMarkup(React.createElement(CollectionSearch, {path, search, empty}));
  const html = render("inexistente", true);
  assert.ok(html.includes('action="' + path + '#adicionar-eventos"'));
  assert.ok(html.includes('href="' + path + '#adicionar-eventos">Limpar busca'));
  assert.match(html, /id="adicionar-eventos"[^>]*tabindex="-1"/i);
  assert.match(html, /role="status">Nenhum evento/);
  assert.doesNotMatch(render("", true), /Limpar busca/);
  assert.doesNotMatch(render("oficina", false), /Limpar busca|Nenhum evento/);
});

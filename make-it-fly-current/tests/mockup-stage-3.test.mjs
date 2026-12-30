import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const source = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("a prévia pública filtra somente a DTO segura e anuncia resultados recuperáveis", async () => {
  const [preview, filters, access] = await Promise.all([
    source("components/opportunities/opportunities-preview.tsx"),
    source("components/opportunities/public-opportunities-preview.tsx"),
    source("lib/opportunities/access.ts"),
  ]);

  assert.match(preview, /<PublicOpportunitiesPreview opportunities=\{opportunities\} memberNext=\{memberNext\} \/>/);
  assert.match(filters, /^"use client";/m);
  assert.match(filters, /aria-pressed=\{value === option\}/);
  assert.match(filters, /aria-controls="public-opportunity-results"/);
  assert.match(filters, /aria-live="polite"/);
  assert.match(filters, /actionLabels\.clearFilters/);
  assert.match(await source("lib/action-labels.ts"), /clearFilters: "Limpar filtros"/);
  assert.match(access, /^import "server-only";/m);

  for (const privateField of ["summary", "eligibility", "benefit", "deadline", "officialUrl", "verifiedAt"]) {
    assert.doesNotMatch(filters, new RegExp(`opportunity\\.${privateField}`), privateField);
  }
});

test("a navegação responsiva do membro só expõe os destinos já implementados", async () => {
  const [bar, account, styles, memberPage, forumPage, radarPage, profilePage, editPage] = await Promise.all([
    source("components/members/member-bar.tsx"),
    source("components/members/account-menu.tsx"),
    source("components/members/member-navigation.module.css"),
    source("app/membros/page.tsx"),
    source("app/membros/forum/page.tsx"),
    source("app/membros/oportunidades/page.tsx"),
    source("app/membros/perfil/[username]/page.tsx"),
    source("app/membros/perfil/editar/page.tsx"),
  ]);

  assert.match(bar, /href: "\/membros"/);
  assert.match(bar, /href: "\/membros\/oportunidades"/);
  assert.match(bar, /id="member-account-nav">Minha conta/);
  assert.match(bar, /href: "\/membros\/assinatura"/);
  assert.doesNotMatch(bar, /Meu perfil/);
  assert.match(account, /Meu perfil/);
  assert.doesNotMatch(bar, /\/membros\/(?:salvos|alertas|onboarding)/);
  assert.match(styles, /@media \(max-width: 900px\)/);

  assert.match(radarPage, /await requireSignedInMember\(/);
  assert.match(memberPage, /await requireSignedInMember\(/);
  assert.doesNotMatch(memberPage, /await listCategories\(\)/);
  assert.match(forumPage, /await requireSignedInMember\("\/membros\/forum"\)/);
  assert.match(forumPage, /await listCategories\(\)/);
  for (const page of [profilePage, editPage]) {
    assert.match(page, /await requireMember\(/);
  }
});

test("o menu abre pelo HTML antes do JavaScript e mantém uma única navegação no desktop", async () => {
  const { MemberNavigation } = opportunityLoader()("components/members/member-navigation.tsx");
  const link = createElement("a", { href: "/membros/ferramentas" }, "Caixa de Ferramentas");
  const html = renderToStaticMarkup(createElement(MemberNavigation, null, link));
  const styles = await source("components/members/member-navigation.module.css");
  assert.match(html, /<details class="disclosure"><summary[^>]*aria-controls="navegacao-membro"/);
  assert.match(html, /Menu de membros<\/summary><\/details><div id="navegacao-membro"/);
  assert.equal(html.split('href="/membros/ferramentas"').length - 1, 1);
  assert.match(styles, /\.disclosure\[open\] \+ \.navigation\s*\{\s*display: block/);
});

test("o título da categoria herda a cor do expansor nos estados aberto e fechado", async () => {
  const styles = await source("app/membros/ferramentas/toolbox.module.css");
  assert.match(styles, /\.group > summary h2\s*\{[^}]*color:\s*inherit/);
  assert.doesNotMatch(styles, /\.group > summary h2[^{]*\{[^}]*color:\s*var\(--ap-text\)/);
});

test("a shell integrada usa a API de imagem atual do Next 16", async () => {
  const header = await source("components/site/site-header.tsx");
  assert.match(header, /\bpreload\b/);
  assert.doesNotMatch(header, /\bpriority\b/);
});

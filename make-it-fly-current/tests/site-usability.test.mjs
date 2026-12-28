import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const link = { __esModule: true, default: ({ href, children, "aria-current": current }) =>
  React.createElement("a", { href, "aria-current": current }, children) };

function search(query, items) {
  const load = opportunityLoader({
    "next/link": link,
    react: { ...React, useState: () => [query, () => {}] },
  });
  const { MenuSearch } = load("components/site/menu-search.tsx");
  return renderToStaticMarkup(React.createElement(MenuSearch, { items }, "Menu completo"));
}

test("menu searches only the given destinations, ignoring case, accents and word order", () => {
  const items = [
    { href: "/membros/beneficios", label: "Benefícios", current: true },
    { href: "/membros/trilha/implementacao", label: "Trilha de Implementação" },
  ];
  assert.match(search("  ", items), /Menu completo/);
  assert.match(search("BENEFICIOS", items), /href="\/membros\/beneficios" aria-current="page"/);
  const filtered = search("implementacao  tri", items);
  assert.match(filtered, /1 seção encontrada/);
  assert.doesNotMatch(filtered, /Menu completo|beneficios/);
  assert.match(filtered, /Trilha de Implementação/);
  const denied = search("ferramentas", items);
  assert.match(denied, /Nenhuma seção encontrada/);
  assert.doesNotMatch(denied, /<a\b/);
});

test("sinônimos respeitam a lista de seções visíveis e mantêm o indicador de página", () => {
  const items = [
    { href: "/membros/assinatura", label: "Minha assinatura", current: true },
    { href: "/membros/suporte", label: "Ajuda e suporte" },
    { href: "/membros/trilha/implementacao", label: "Trilha de Implementação" },
  ];
  assert.match(search("FATURA", items), /href="\/membros\/assinatura" aria-current="page"/);
  assert.match(search("senha", items), /href="\/membros\/suporte"/);
  assert.match(search("aulas IA", items), /href="\/membros\/trilha\/implementacao"/);
  assert.doesNotMatch(search("fatura", items.slice(1)), /<a\b|admin/);
  assert.doesNotMatch(search("álbuns", items), /\/admin\/eventos\/fotos/);
});

test("password starts concealed, preserves validation and never submits from its visibility button", () => {
  const { PasswordInput } = opportunityLoader()("components/members/password-input.tsx");
  const html = renderToStaticMarkup(React.createElement(PasswordInput, {
    id: "confirm", name: "confirmPassword", autoComplete: "new-password", required: true, "aria-describedby": "hint",
  }));
  assert.match(html, /type="password"/);
  assert.match(html, /aria-describedby="hint"/);
  assert.match(html, /auto[Cc]omplete="new-password"/);
  assert.match(html, /<button type="button" aria-controls="confirm" aria-label="Mostrar confirmação de senha"/);
});

test("long articles get a linked index with unique IDs, and raw headings remain escaped", async () => {
  const empty = () => null;
  const load = opportunityLoader({
    "next/link": link,
    "@/components/site/share-button": { ShareButton: empty },
    "@/components/site/site-footer": { SiteFooter: empty },
    "@/components/site/site-header": { SiteHeader: empty },
    "@/lib/blog/data": { getPublicPost: async () => ({
      id: 1, slug: "teste", title: "Tópicos", excerpt: "Índice", category: "tecnologia",
      body: "## Primeiro\nTexto\n\n## Primeiro\nOutro texto\n\n## <teste>\nFim",
      authorName: "Revisão", publishedAt: new Date(), updatedAt: new Date(),
    }), listPostMedia: async () => [] },
  });
  const { BlogArticle } = load("components/blog/blog-article.tsx");
  for (const member of [false, true]) {
    const html = renderToStaticMarkup(await BlogArticle({ params: Promise.resolve({ slug: "teste" }), member }));
    const links = [...html.matchAll(/href="#(secao-\d+)"/g)].map(match => match[1]);
    assert.equal(new Set(links).size, 3);
    for (const id of links) assert.ok(html.includes('<h2 id="' + id + '">'));
    assert.doesNotMatch(html, /<teste>/);
  }
});

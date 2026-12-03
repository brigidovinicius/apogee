import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const nasa = "https://www.nasa.gov/science/";
const frame = {
  "@/components/site/site-header": { SiteHeader: () => null }, "@/components/site/site-footer": { SiteFooter: () => null },
  "@/components/site/share-button": { ShareButton: () => null }, "@/components/ui/brand-mark": { BrandMark: () => null },
  "next/link": { __esModule: true, default: ({ children, href }) => React.createElement("a", { href }, children) },
  "next/navigation": { notFound: () => { throw Error("not-found"); } },
};
async function render(body) {
  const post = { id: 1, slug: "t", title: "Teste", excerpt: "Resumo", category: "tecnologia", body, coverMediaId: null, authorName: "Redação Apogee", publishedAt: new Date(), updatedAt: new Date() };
  const load = opportunityLoader({ ...frame, "@/lib/blog/data": { getPublicPost: async () => post, listPostMedia: async () => [] } });
  const html = renderToStaticMarkup(await load("components/blog/blog-article.tsx").BlogArticle({ params: Promise.resolve({ slug: "t" }) }));
  return /<article class="articleBody">([\s\S]*?)<\/article>/.exec(html)[1];
}
const anchorLabelled = (html, label) => new RegExp(`<a [^>]*>${label}</a>`).test(html);

test("## e ### viram h2 e h3 só em bloco de uma linha, no início", async () => {
  assert.equal(await render("## O que muda\n\n### Como se proteger"), "<h2>O que muda</h2><h3>Como se proteger</h3>");
  for (const value of ["Texto ## no meio", "#### quatro", "#sem-espaco", "##", "## ", "## a\nlinha 2", "## a\n### b"]) {
    const html = await render(value);
    assert.doesNotMatch(html, /<h[23]/, value);
    assert.match(html, /^<p>/, value);
  }
});

test("links internos: caminho / ou host exato apogee.community, sem target", async () => {
  assert.equal(await render("[post](/blog/meu-post)"), '<p><a href="/blog/meu-post">post</a></p>');
  assert.equal(await render("[a](https://apogee.community/blog/x)"), '<p><a href="https://apogee.community/blog/x">a</a></p>');
  assert.equal(await render("[a](https://www.apogee.community/blog/x)"), '<p><a href="https://www.apogee.community/blog/x">a</a></p>');
});

test("link externo só vira <a> se trustedArticleReference aceitar; passa com target e rel", async () => {
  assert.equal(await render(`Veja [NASA](${nasa}?utm_source=x) agora`), `<p>Veja <a href="${nasa}" target="_blank" rel="noopener noreferrer">NASA</a> agora</p>`);
  for (const url of ["https://grok.com/news/cursor-is-now-grok-build", "https://www.engadget.com/2331630/cursor-has-been-officially-grok-ified/", "https://9to5mac.com/2026/11/30/spacex-gives-cursor-a-new-name-and-faster-interface/"]) {
    assert.match(await render(`[x](${url})`), new RegExp(`^<p><a href="${url}" target="_blank" rel="noopener noreferrer">x</a></p>$`));
  }
  for (const url of ["https://example.com/a", "https://grok.com/outra-pagina"]) assert.equal(await render(`[x](${url})`), `<p>[x](${url})</p>`);
});

test("URLs recusadas ficam como texto, sem <a> e sem href", async () => {
  const cases = [
    ["https:evil", "[x](https:evil)"],
    ["user@host (usuário no externo)", "[x](https://user@www.nasa.gov/science/)"], ["user@host (apogee como usuário)", "[x](https://apogee.community@evil.test/)"],
    ["user@host (apogee como host)", "[x](https://evil.test@apogee.community/)"], ["porta", "[x](https://apogee.community:8443/x)"],
    ["parênteses aninhados", "[x](https://example.com/a_(b))"], ["notapogee.community", "[x](https://notapogee.community/x)"],
    ["subdomínio", "[x](https://evil.apogee.community/x)"], ["evil.apogee.community.example", "[x](https://evil.apogee.community.example/x)"],
    ["/out?url=", `[x](${nasa}out?url=https://evil.test)`], ["?url=", `[x](${nasa}?url=https://evil.test)`], ["http:", "[x](http://www.nasa.gov/science/)"],
    ["//", "[x](//evil.test)"], ["barra invertida", "[x](/\\evil.test)"], ["javascript", "[x](javascript:alert(1))"], ["JaVaScRiPt", "[x](JaVaScRiPt:alert(1))"],
    ["data", "[x](data:text/html,x)"], ["relativo", "[x](relativo/sem-barra)"], ["mailto", "[x](mailto:a@b.c)"], ["não ASCII (U+200B)", "[x](/\u200b/evil.test)"],
  ];
  for (const [name, source] of cases) {
    const html = await render(source);
    assert.doesNotMatch(html, /<a /, name);
    assert.ok(html.includes(source.replace(/&/g, "&amp;")), name);
  }
  // Com host registrado, o rótulo não vira link. Só a URL solta, visível no texto, continua ligada por ReferenceText.
  for (const source of [`[x]( ${nasa})`, `[x](${nasa}a_(b))`]) {
    const html = await render(source);
    assert.equal(anchorLabelled(html, "x"), false, source);
    assert.ok(html.startsWith("<p>[x]("), source);
  }
});

test("interfaceText não altera URLs: emoji no meio do caminho não gera //host", async () => {
  const html = await render("[x](/😀/evil.test)");
  assert.doesNotMatch(html, /<a /);
  assert.ok(html.includes("[x](/😀/evil.test)"));
});

test("rótulo vazio ou invisível não vira link", async () => {
  for (const label of [" ", "\u200b", "\u00a0", "\u2060"]) assert.doesNotMatch(await render(`[${label}](${nasa})`), /<a /, JSON.stringify(label));
  assert.doesNotMatch(await render("[ ](/blog/x)"), /<a /);
});

test("trechos sem link seguem em ReferenceText: [n] e URL solta continuam linkando ao lado de link markdown", async () => {
  const body = `Veja [1] e [NASA](${nasa}) e ${nasa}. Depois [2].\n\nFontes:\n[1] NASA — ${nasa} (2026-11-19)`;
  const html = await render(body);
  const link = `href="${nasa}" target="_blank" rel="noopener noreferrer"`;
  assert.ok(html.includes(`Veja <a ${link}>[1]</a> e <a ${link}>NASA</a> e <a ${link}>${nasa}</a>. Depois [2].`), html);
  assert.equal(await render("## [NASA](/blog/x) e [1]"), '<h2><a href="/blog/x">NASA</a> e [1]</h2>');
});

test("parágrafo sem marcação de link segue o caminho antigo, inclusive interfaceText", async () => {
  assert.equal(await render("Texto [3] — com travessão  e espaços."), "<p>Texto [3] - com travessão e espaços.</p>");
  assert.equal(await render("Texto <script>never()</script>"), "<p>Texto &lt;script&gt;never()&lt;/script&gt;</p>");
});

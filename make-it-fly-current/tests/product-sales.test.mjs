import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const load = opportunityLoader({
  "next/navigation": { notFound: () => { throw new Error("NOT_FOUND"); } },
});
const { findProduct } = load("content/products.ts");
const { default: ProductPage, generateMetadata } = load("app/produtos/[slug]/page.tsx");
const { ProductSalesPage } = load("components/products/product-sales-page.tsx");
const route = slug => ({ params: Promise.resolve({ slug }) });
const product = findProduct("sua-equipe-de-funcionarios-ia");

test("a rota usa a ficha do produto e mantém a prévia fora dos buscadores", async () => {
  const metadata = await generateMetadata(route("sua-equipe-de-funcionarios-ia"));
  assert.equal(metadata.title, "Sua equipe de funcionários IA | Apogee");
  assert.equal(metadata.description, product.description);
  assert.equal(metadata.alternates.canonical, "/produtos/sua-equipe-de-funcionarios-ia");
  assert.deepEqual(metadata.robots, { index: false, follow: false });
  assert.deepEqual(metadata.openGraph.images, []);
  assert.deepEqual(metadata.twitter.images, []);
  assert.equal(metadata.twitter.card, "summary");
});

test("um slug desconhecido retorna 404 na página e nos metadados", async () => {
  const missing = route("produto-inexistente");
  await assert.rejects(ProductPage(missing), /NOT_FOUND/);
  await assert.rejects(generateMetadata(missing), /NOT_FOUND/);
});

test("a página inclui conteúdo, prévia acessível e contato sem abrir cobrança", async () => {
  const html = renderToStaticMarkup(await ProductPage(route("sua-equipe-de-funcionarios-ia")));
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
  assert.match(html, /<main[^>]+id="experiencia"/);
  assert.match(html, /aria-haspopup="dialog"/);
  assert.match(html, /<dialog[^>]+aria-labelledby=/);
  for (const [, id] of html.matchAll(/(?:href="#|aria-labelledby=")([^"]+)"/g)) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.equal((html.match(/<summary\b/g) ?? []).length, product.contents.length + product.faq.length);
  for (const item of product.contents) assert.ok(html.includes(item.title));
  for (const item of product.faq) assert.ok(html.includes(item.question));
  assert.match(html, /href="#oferta"/);
  assert.match(html, /href="mailto:contato@apogee\.community\?subject=[^"]*Sua%20equipe%20de%20funcion%C3%A1rios%20IA/);
  assert.equal((html.match(/R\$\s*137,00/g) ?? []).length, 2);
  assert.match(html, /Quero ser avisado/);
  assert.match(html, /Inscrições fechadas/);
  assert.equal(product.offer.checkout, undefined);
  assert.equal(product.offer.announcedPriceInCents, 13700);
  assert.doesNotMatch(html, /Comprar agora|buy\.stripe\.com|checkout\.stripe\.com|href="\/membros\/assinatura/);
});

test("o curso apresenta o Grok Bot, o exercício sobre a Dragon e as fontes oficiais", async () => {
  const html = renderToStaticMarkup(await ProductPage(route(product.slug)));
  assert.doesNotMatch(html, /dragon-orbita|anel de luz azul|<main\b[^]*?<img\b[^]*?<\/main>/);
  assert.ok(html.includes(product.about.text));
  assert.match(html.replace(/<[^>]*>/g, ""), /Grok Bot, da SpaceX Super Intelligence/);
  assert.match(html, /Demonstração dos bots/);
  assert.match(html, /Conversa de exemplo/);
  assert.match(html, /Conheça a equipe/);
  assert.equal((html.match(/aria-label="Ver conversa de /g) ?? []).length, 3);
  for (const bot of product.demo.team) assert.ok(html.includes(bot.name));
  assert.ok(html.includes(product.demo.team[0].request));
  assert.match(html, /A Dragon em três passos/);
  assert.match(html, /Copiar exemplo/);
  assert.match(html, /Referências do conteúdo/);
  for (const url of [
    "https://grok.com/product/bot", "https://docs.grok.com/grok-bot/get-started",
    "https://spacexsi.com/", "https://www.spacex.com/vehicles/dragon", "https://grok.com/product/grok",
  ]) {
    assert.ok(html.includes(`href="${url}"`), url);
  }
  assert.doesNotMatch(html, /Grok Boot|oficina de fotografia/);
});

test("outro produto sem prévia exibe o preço em reais e o link de compra configurado", () => {
  const checkout = { priceInCents: 12345, url: "https://example.com/checkout/guia" };
  const guide = {
    ...product, slug: "guia", title: { text: "Guia de pesquisa" }, theme: undefined, sample: undefined, references: undefined,
    cover: "/capa.webp", about: { ...product.about, illustration: "/apoio.webp", alt: "Imagem de apoio" },
    offer: { includes: ["Guia digital"], checkout },
  };
  const html = renderToStaticMarkup(React.createElement(ProductSalesPage, { product: guide }));
  assert.match(html, /<h1[^>]*>Guia de pesquisa<\/h1>/);
  assert.match(html, /src="\/capa.webp"/);
  assert.match(html, /alt="Imagem de apoio"/);
  assert.match(html, /R\$\s*123,45/);
  assert.ok(html.includes(`href="${checkout.url}"`));
  assert.doesNotMatch(html, /<dialog|Ver prévia|mailto:|Inscrições em breve|Referências do conteúdo|https:\/\/spacexsi\.com|Demonstração dos bots/);
});

test("o tema claro também funciona sem uma demonstração", () => {
  const html = renderToStaticMarkup(React.createElement(ProductSalesPage, { product: { ...product, demo: undefined } }));
  assert.doesNotMatch(html, /Demonstração dos bots|data-in-demo/);
  assert.match(html, /Referências do conteúdo/);
});

test("a área do curso exige sessão e só mostra o acesso após confirmação da compra", async () => {
  const path = `/membros/cursos/${product.slug}`;
  let state = "inactive";
  const page = opportunityLoader({
    "next/navigation": { notFound: () => { throw new Error("NOT_FOUND"); } },
    "@/components/members/member-workspace": { MemberWorkspace: ({ children }) => children },
    "@/lib/members/dal": { requireSignedInMember: async next => {
      assert.equal(next, path);
      return { id: "student" };
    } },
    "@/lib/billing/course-store": {
      COURSE_PATH: path, COURSE_SLUG: product.slug,
      courseAccess: async id => {
        assert.equal(id, "student");
        if (state === "error") throw new Error("private detail");
        return state;
      },
    },
  })("app/membros/cursos/[slug]/page.tsx").default;
  const render = async (slug = product.slug) => renderToStaticMarkup(await page({
    ...route(slug), searchParams: Promise.resolve({ success: "true", session_id: "cs_fake" }),
  }));
  await assert.rejects(render(), /NOT_FOUND/);
  for (const [value, expected] of [
    ["verify", "Enviar link de confirmação"], ["missing", "Não encontramos uma compra ativa"],
    ["error", "Não foi possível consultar seu acesso"],
  ]) {
    state = value;
    const html = await render();
    assert.ok(html.includes(expected));
    assert.doesNotMatch(html, /Seu acesso está liberado|private detail|cs_fake/);
  }
  state = "granted";
  await assert.rejects(render("outro-curso"), /NOT_FOUND/);
  assert.match(await render(), /Seu acesso está liberado/);
});

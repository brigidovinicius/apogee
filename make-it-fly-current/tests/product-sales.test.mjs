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
  assert.doesNotMatch(html, /x\.ai\/bot\/|Big Boss/);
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
  assert.equal((html.match(/R\$\s*97,00/g) ?? []).length, 2);
  assert.match(html, /Quero ser avisado/);
  assert.match(html, /Inscrições fechadas/);
  assert.equal(product.offer.checkout, undefined);
  assert.equal(product.offer.announcedPriceInCents, 9700);
  assert.doesNotMatch(html, /Comprar agora|buy\.stripe\.com|checkout\.stripe\.com|href="\/membros\/assinatura/);
});

test("o curso da Rosa apresenta três módulos e exemplos de tarefas no Grok Bot", async () => {
  const html = renderToStaticMarkup(await ProductPage(route(product.slug)));
  assert.doesNotMatch(html, /dragon-orbita|anel de luz azul|<main\b[^]*?<img\b[^]*?<\/main>/);
  assert.ok(html.includes(product.about.text));
  assert.match(html, /Curso online com a Rosa/);
  assert.match(html, /SpaceX Super Intelligence/);
  assert.equal(product.contents.length, 3);
  assert.match(html, /3 módulos/);
  assert.match(html, /Texto e prática/);
  assert.match(html, /40 práticas/);
  assert.match(html, /27 exemplos de agentes/);
  assert.match(html, /videoaulas estão em preparação/);
  assert.doesNotMatch(html, /19 aulas|2h23/);
  assert.match(html, /Prompt da Apogee/);
  assert.doesNotMatch(html, /Dragon|boletim|4 módulos|Quatro módulos|Pergunta do leitor/i);
  assert.match(html, /Demonstração dos bots/);
  assert.match(html, /Conversa de exemplo/);
  assert.match(html, /Conheça a equipe/);
  assert.equal((html.match(/aria-label="Ver conversa de /g) ?? []).length, 3);
  for (const bot of product.demo.team) assert.ok(html.includes(bot.name));
  assert.ok(html.includes(product.demo.team[0].request));
  assert.deepEqual(product.demo.team.map(bot => bot.name), ["Patrocínios", "Conteúdo", "E-mail"]);
  assert.match(html, /Seu primeiro bot de e-mail/);
  assert.match(html, /Copiar exemplo/);
  assert.match(html, /Referências do conteúdo/);
  for (const url of [
    "https://grok.com/product/bot", "https://docs.grok.com/grok-bot/get-started",
    "https://spacexsi.com/", "https://docs.grok.com/grok-bot/routine-triggers", "https://docs.grok.com/build/overview",
  ]) {
    assert.ok(html.includes(`href="${url}"`), url);
  }
  assert.doesNotMatch(html, /Grok Boot|oficina de fotografia/);
});

test("a FAQ separa a assinatura mensal do Grok do preço único do curso", async () => {
  const html = renderToStaticMarkup(await ProductPage(route(product.slug)));
  const faq = html.split('id="duvidas"')[1];
  assert.match(faq, /Além do curso, pago mais alguma coisa\?/);
  assert.match(faq, /Premium.*US\$ 30 por mês/);
  assert.match(faq, /cota semanal.*Grok Bot, Grok e Grok Build/);
  assert.match(faq, /Super ou o Ultra/);
  assert.match(faq, /href="https:\/\/grok\.com\/pricing"/);
  assert.doesNotMatch(html.split('id="duvidas"')[0], /US\$ 30/);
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
  let role = "member";
  const page = opportunityLoader({
    "next/navigation": { notFound: () => { throw new Error("NOT_FOUND"); } },
    "@/components/members/member-workspace": { MemberWorkspace: ({ children }) => children },
    "@/lib/members/dal": { requireSignedInMember: async next => {
      assert.equal(next, path);
      return { id: "student", role };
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
    assert.doesNotMatch(html, /Seu acesso está liberado|private detail|cs_fake|x\.ai\/bot\/|Big Boss/);
  }
  state = "granted";
  await assert.rejects(render("outro-curso"), /NOT_FOUND/);
  const paid = await render();
  assert.match(paid, /Seu acesso está liberado/);
  assert.match(paid, /modulo=equipe#modulo/);
  assert.match(paid, /Começar curso/);
  assert.match(paid, /capitulo=2/);
  assert.doesNotMatch(paid, /As aulas estão em preparação/);
  const link = paid.match(/<a [^>]*href="https:\/\/x\.ai\/bot\/[A-Za-z0-9_-]+"[^>]*>/)?.[0];
  assert.ok(link);
  assert.match(link, /target="_blank"/);
  assert.match(link, /rel="noopener noreferrer"/);
  state = "missing";
  assert.doesNotMatch(await render(), /Big Boss|x\.ai\/bot\//);
  role = "admin";
  state = "inactive";
  const preview = await render();
  assert.match(preview, /Prévia do administrador/);
  assert.ok(preview.includes(link));
});

test("o perfil do Radar não interrompe o curso e continua obrigatório para as demais áreas", async () => {
  const path = `/membros/cursos/${product.slug}`;
  let access = "granted";
  const member = { id: "student", radarProfileRequired: true, profileBioMissing: true };
  const load = opportunityLoader({
    "next/navigation": { redirect: path => { throw new Error(path); } },
    "@/lib/members/dal": { requireSignedInMember: async (next, options) => {
      assert.ok([path, "/membros"].includes(next));
      assert.equal(options.allowRadarSetup, true);
      return member;
    } },
    "@/lib/members/radar-onboarding": {
      needsRadarSetup: async () => true, radarSetupPath: () => "/membros/perfil/radar",
    },
    "@/lib/billing/course-store": {
      COURSE_PATH: path, COURSE_SLUG: product.slug, courseAccess: async () => access,
    },
    "@/components/members/member-workspace": { MemberWorkspace: ({ children }) => children },
    "@/components/members/member-page-hero": { MemberPageHero: ({ children }) => children },
  });
  const home = load("app/membros/page.tsx").default;
  const open = load("app/membros/cursos/[slug]/page.tsx").default;
  const page = await open({ ...route(product.slug), searchParams: Promise.resolve({}) });
  assert.equal(page.props.showProfilePrompt, false);
  const dashboard = await home();
  assert.equal(dashboard.props.showProfilePrompt, false);
  const html = renderToStaticMarkup(dashboard);
  assert.ok(html.includes(path));
  assert.match(html, /Completar perfil do Radar/);
  assert.doesNotMatch(html, /href="\/membros\/oportunidades"/);
  for (access of ["missing", "inactive", "verify"]) {
    await assert.rejects(home(), { message: "/membros/perfil/radar" });
  }
});

test("o link de teste de R$ 97 só aparece na prévia local e no modo de teste", async t => {
  const prev = { ...process.env };
  t.after(() => { process.env = prev; });
  const render = async () => renderToStaticMarkup(await ProductPage(route(product.slug)));
  Object.assign(process.env, { STRIPE_GROK_TEST_CHECKOUT_URL: "https://buy.stripe.com/test_local", STRIPE_MODE: "test",
    STRIPE_GROK_PAYMENT_LINK_ID: "plink_local", APOGEE_LOCAL_PREVIEW: "1" });
  assert.match(await render(), /href="https:\/\/buy\.stripe\.com\/test_local"/);
  for (const [key,value] of [["STRIPE_MODE","live"], ["APOGEE_LOCAL_PREVIEW","0"], ["STRIPE_GROK_PAYMENT_LINK_ID",""],
    ["STRIPE_GROK_TEST_CHECKOUT_URL","https://buy.stripe.com/live"], ["STRIPE_GROK_TEST_CHECKOUT_URL","https://buy.stripe.com/test_x?url=other"]]) {
    const old = process.env[key];
    process.env[key] = value;
    assert.doesNotMatch(await render(), /Comprar agora|buy\.stripe\.com/);
    process.env[key] = old;
  }
});

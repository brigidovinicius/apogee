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

test("a rota usa a ficha do produto e mantém a oferta fora dos buscadores", async () => {
  const metadata = await generateMetadata(route("sua-equipe-de-funcionarios-ia"));
  assert.equal(metadata.title, "Sua equipe de funcionários IA | Apogee");
  assert.equal(metadata.description, product.description);
  assert.doesNotMatch(JSON.stringify(metadata), /Treinamento online com a Rosa|Configure o Grok Bot para priorizar/);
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

test("a página fechada mantém conteúdo e contato sem prévia nem selo de pagamento", async () => {
  const html = renderToStaticMarkup(await ProductPage(route("sua-equipe-de-funcionarios-ia")));
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
  assert.match(html, /<main[^>]+id="experiencia"/);
  assert.doesNotMatch(html, /x\.ai\/bot\/|Big Boss/);
  assert.doesNotMatch(html, /Ver prévia|aria-haspopup="dialog"|<dialog|Compra segura|Pagamento via Stripe|Pagamento seguro via|powered-by-stripe/);
  for (const [, id] of html.matchAll(/(?:href="#|aria-labelledby=")([^"]+)"/g)) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.equal((html.match(/<summary\b/g) ?? []).length, product.faq.length + 1);
  for (const item of product.contents) assert.ok(html.includes(item.title));
  for (const item of product.faq) assert.ok(html.includes(item.question));
  assert.doesNotMatch(html, /Ver detalhes do curso|Ver o curso e o preço/);
  assert.ok(html.indexOf('id="duvidas"') > html.indexOf('id="oferta"'));
  assert.match(html, /href="mailto:contato@apogee\.community"/);
  assert.equal((html.match(/R\$\s*97,00/g) ?? []).length, 1);
  assert.match(html, /Compra indisponível no momento/);
  assert.doesNotMatch(html, /Quero ser avisado|Avise-me|Adquirir Treinamento|Inscrições fechadas/);
  assert.equal(product.offer.checkout, undefined);
  assert.equal(product.offer.announcedPriceInCents, 9700);
  assert.doesNotMatch(html, /Comprar agora|buy\.stripe\.com|checkout\.stripe\.com|href="\/membros\/assinatura/);
});

test("a oferta apresenta os módulos do curso e a simulação de uma manhã de trabalho", async () => {
  const html = renderToStaticMarkup(await ProductPage(route(product.slug)));
  assert.doesNotMatch(html, /dragon-orbita|anel de luz azul/);
  assert.match(html, /<strong>Treinamento Grok Bot<\/strong><span>que trabalham por você<\/span>/);
  assert.doesNotMatch(html, /Treinamento online com a Rosa|Configure o Grok Bot para priorizar/);
  assert.match(html, /SpaceX Super Intelligence/);
  assert.equal(product.contents.length, 3);
  assert.match(html, /3 módulos/);
  const base = "app/membros/trilha/implementacao/";
  const { setupProgram } = load(base + "setup-program.ts");
  const { levels } = load(base + "practice.ts");
  const { areas } = load(base + "agents.ts");
  assert.deepEqual(product.contents.map(m => m.title), setupProgram.map(m => m.label));
  assert.ok(html.includes(setupProgram.flatMap(m => m.steps).length + " passos"));
  const practiceCount = levels.flatMap(l => l.steps).length;
  const agentCount = areas.flatMap(a => a.agents).length;
  assert.deepEqual(product.facts.map(f => f.value), [
    setupProgram.length + " módulos", practiceCount + " práticas", agentCount + " roteiros", "Texto e simulações",
  ]);
  assert.ok(html.includes(practiceCount + " práticas"));
  assert.ok(html.includes(agentCount + " exemplos de agentes"));
  assert.ok(html.includes(agentCount + " roteiros de agentes para copiar e adaptar"));
  assert.match(html, /3 módulos em texto/);
  assert.match(html, /<h1[^>]*>Sua equipe de <em>funcionários de IA<\/em><\/h1>/);
  assert.match(html, /href="#conteudo">O curso/);
  assert.match(html, /treinamento tem videoaulas/);
  assert.match(html, /href="\/membros\/trilha\/implementacao\?capitulo=2"/);
  assert.doesNotMatch(html, /19 aulas|2h23|plano de 7 dias|10 casos práticos|137,00/);
  assert.doesNotMatch(html, /Dragon|boletim|4 módulos|Quatro módulos|Pergunta do leitor/i);
  assert.doesNotMatch(html, /Demonstração dos bots|id="simular"|grok-equipe\.webp|Meu intervalo|Próxima reunião às|Intervalo entre reuniões|Escolha um bot|data-ap-control="avatar"/);
  assert.match(html, /Simulação/);
  assert.match(html, /aria-labelledby="team-heading"/);
  const gallery = html.split('id="equipe"')[1].split('<dl')[0];
  assert.ok(gallery.replace(/<[^>]+>/g, "").includes("O que você quer que sua equipe execute hoje?"));
  assert.doesNotMatch(html, /O que você delegaria hoje|Testar uma conversa|href="#simular"/);
  assert.equal((gallery.match(/<button /g) ?? []).length, 6);
  assert.equal((gallery.match(/data-ap-control="preview-card"/g) ?? []).length, 2);
  assert.equal((gallery.match(/data-ap-button="secondary" data-ap-icon-only=/g) ?? []).length, 4);
  assert.match(gallery, /Reuniões/);
  assert.match(gallery, /Mensagens/);
  for (const app of ["Agenda", "Facebook", "iFood", "Uber"]) assert.ok(html.includes('aria-label="'+app+' · '));
  assert.deepEqual(product.demo.team.map(bot => bot.name), ["Apps", "Reuniões", "Mensagens"]);
  assert.equal((gallery.match(/data-grok-app="/g) ?? []).length, 4);
  assert.doesNotMatch(gallery, /Nada será enviado|Quanto tempo você quer|A Marina quer antecipar|Quero criar meus agentes|href="#oferta"/);
  assert.doesNotMatch(html, /Copiar pedido|E se a Marina pedir|Ver a resposta para a Marina|Voltar aos aplicativos|Ver exemplo de reuniões/);
  assert.equal((html.match(/viewBox="0 0 360 205"/g) ?? []).length, 3);
  assert.doesNotMatch(html, /Seu primeiro bot de e-mail|Copiar exemplo/);
  assert.match(html, /Referências do conteúdo/);
  for (const url of [
    "https://grok.com/product/bot", "https://docs.grok.com/grok-bot/get-started",
    "https://spacexsi.com/", "https://docs.grok.com/grok-bot/routine-triggers", "https://docs.grok.com/build/overview",
  ]) {
    assert.ok(html.includes(`href="${url}"`), url);
  }
  assert.doesNotMatch(html, /Grok Boot|oficina de fotografia/);
});

test("os três módulos ficam visíveis em sequência, sem abrir controles", async () => {
  const html = renderToStaticMarkup(await ProductPage(route(product.slug)));
  const section = html.split('id="conteudo"')[1].split("</section>")[0];
  assert.match(section, /Do primeiro agente <em>à sua equipe<\/em>/);
  assert.doesNotMatch(section, /<details|<summary|<button|data-ap-disclosure|data-grok-open|aria-expanded/);
  assert.match(section, /<ol /);
  assert.equal((section.match(/<h3>/g) ?? []).length, 3);
  assert.equal((section.match(/viewBox="0 0 220 144"/g) ?? []).length, 3);
  const stages = section.split("<li>").slice(1);
  assert.equal(stages.length, product.contents.length);
  for (const [index, module] of product.contents.entries()) {
    assert.ok(stages[index].includes(module.title));
    assert.ok(stages[index].includes(module.items.join(" ")));
    assert.ok(stages[index].includes(module.example));
  }
  assert.match(html.split('id="duvidas"')[1], /<summary data-ap-disclosure/);
});

test("o exemplo de Rosa mostra a conversa ilustrativa em três balões antes da oferta", async () => {
  const html = renderToStaticMarkup(await ProductPage(route(product.slug)));
  const intro = html.split('id="equipe"')[0];
  assert.match(intro, /Feita sob medida para o seu dia a dia/);
  assert.doesNotMatch(intro, /#sobre|Rosa|R\$|Medir o uso do site|data-measurement-choice/);
  assert.ok(html.indexOf('id="conteudo"') < html.indexOf('id="sobre"'));
  assert.ok(html.indexOf('id="sobre"') < html.indexOf('id="oferta"'));
  const story = html.split('id="sobre"')[1].split("</aside>")[0];
  assert.doesNotMatch(story, /inspirada no relato|Out of Office|rosa-intercambio|Universidade X|professora Y|área X/);
  assert.doesNotMatch(story, /cinco PDFs|confirmacao-visita-tecnico|Trecho do e-mail|melhores universidades/);
  const messages = [...story.matchAll(/<li data-sender="([^"]+)">(.+?)<\/li>/g)];
  assert.deepEqual(messages.map(match => match[1]), ["Grok Bot", "Rosa", "Grok Bot"]);
  assert.match(messages[0][2], /Instituto Superior Técnico.*começa em 1 hora.*professora Inês/);
  assert.match(messages[1][2], /vale a pena ir\?.*super cansada.*hoje/);
  assert.match(messages[2][2], /Vale, sim!.*projetos de IA.*intercâmbio.*pedi seu Uber.*5 minutos.*entrada do hotel/);
  const photo = story.split("<ol")[0];
  assert.equal((photo.match(/<img\b/g) ?? []).length, 1);
  assert.match(photo, /cabine telefônica em Londres/);
  assert.match(photo, /rosa-inglaterra\.jpg/);
  assert.doesNotMatch(photo, /<figcaption/);
  assert.equal((story.match(/<img\b/g) ?? []).length, 3);
  assert.ok(story.indexOf("uber-embarque.webp") > story.indexOf("</ol>"));
  assert.match(story, /Seu Uber chega em 5 min.*Simulação.*entrada do hotel.*uber-motorista\.webp.*Jonh · 4,9/);
  assert.doesNotMatch(html, /prova-977|out-of-office\.html|apresentacao\?|data:image\/jpeg/);
});

test("perguntas por assunto mantêm respostas, links e eventos no HTML sem JavaScript", async () => {
  const html = renderToStaticMarkup(await ProductPage(route(product.slug)));
  const faq = html.split('id="duvidas"')[1].split("</section>")[0];
  const [course, purchase] = faq.split("Compra e acesso");
  assert.match(course, /Sobre o curso/);
  const firstQuestion = course.split("<details")[1].split("</details>")[0];
  assert.ok(firstQuestion.includes('data-grok-open="faq_coding"'));
  assert.ok(firstQuestion.includes("Preciso saber programar?"));
  assert.ok(firstQuestion.includes("Não, você não precisa saber programar. Você resolve tudo conversando."));
  assert.match(course, /Onde posso conhecer a ferramenta/);
  assert.match(purchase, /Além do curso, pago mais alguma coisa/);
  assert.doesNotMatch(faq, /<dialog|data-ap-button="checkout"/);
  for (const { question, answer, insight } of product.faq) {
    const item = faq.split('data-grok-open="' + insight + '"')[1].split("</details>")[0];
    assert.match(item, /<summary data-ap-disclosure/);
    assert.ok(item.includes(question));
    assert.ok(item.includes(answer));
  }
  for (const { url } of product.references) assert.ok(course.includes('href="' + url + '"'));
});

test("a FAQ separa a assinatura mensal do Grok do preço único do curso", async () => {
  const html = renderToStaticMarkup(await ProductPage(route(product.slug)));
  const faq = html.split('id="duvidas"')[1];
  assert.match(faq, /Além do curso, pago mais alguma coisa\?/);
  assert.match(faq, /sem contratar o Grok/);
  assert.match(faq, /assinatura do Grok é paga à parte/);
  assert.match(faq, /assinatura anual ativa/);
  assert.match(faq, /mesmo endereço da compra/);
  assert.match(faq, /href="https:\/\/grok\.com\/pricing"/);
  assert.doesNotMatch(html.split('id="duvidas"')[0], /US\$ 30/);
});

test("outro produto sem prévia exibe o preço em reais e o link de compra configurado", () => {
  const checkout = { priceInCents: 12345, url: "https://example.com/checkout/guia" };
  const guide = {
    ...product, slug: "guia", title: { text: "Guia de pesquisa" }, theme: undefined, sample: undefined, references: undefined,
    cover: "/capa.webp", about: { label: "Guia", title: { text: "Sobre o guia" }, text: "Como pesquisar", illustration: "/apoio.webp", alt: "Imagem de apoio" },
    offer: { includes: ["Guia digital"], checkout },
  };
  const html = renderToStaticMarkup(React.createElement(ProductSalesPage, { product: guide }));
  assert.match(html, /<h1[^>]*>Guia de pesquisa<\/h1>/);
  assert.match(html, /src="\/capa.webp"/);
  assert.match(html, /alt="Imagem de apoio"/);
  assert.match(html, /Como pesquisar/);
  assert.match(html, /R\$\s*123,45/);
  assert.ok(html.includes(`href="${checkout.url}"`));
  assert.doesNotMatch(html, /Compra segura|Pagamento via Stripe|Pagamento seguro via|powered-by-stripe/);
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
    ["verify", "Reenviar link de confirmação"], ["missing", "Não encontramos uma compra ativa"],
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

function checkoutFixture(t, live = false) {
  if (!t.savedEnv) {
    t.savedEnv = { ...process.env };
    t.after(() => { process.env = t.savedEnv; });
  }
  const origin = live ? "https://www.apogee.community" : "http://127.0.0.1:4381";
  Object.assign(process.env, {
    STRIPE_MODE: live ? "live" : "test", STRIPE_GROK_PRODUCT_ID: "prod_course",
    STRIPE_GROK_PRICE_ID: "price_course", STRIPE_GROK_PAYMENT_LINK_ID: "plink_course",
    STRIPE_GROK_SALES_ENABLED: "true", APOGEE_LOCAL_PREVIEW: live ? "0" : "1",
    STRIPE_WEBHOOK_SECRET: "whsec_fixture", DATABASE_URL: "postgres://example.invalid",
  });
  const link = {
    id: "plink_course", active: true, livemode: live, currency: "brl",
    url: live ? "https://buy.stripe.com/example" : "https://buy.stripe.com/test_example",
    allow_promotion_codes: false, automatic_tax: { enabled: false }, shipping_options: [],
    after_completion: { type: "redirect", redirect: { url: origin + "/membros/cursos/" + product.slug } },
    line_items: { has_more: false, data: [{
      quantity: 1, amount_subtotal: 9700, amount_total: 9700,
      price: { id: "price_course", active: true, type: "one_time", currency: "brl", unit_amount: 9700, livemode: live,
        product: { id: "prod_course", active: true, livemode: live, metadata: { course_slug: product.slug } } },
    }] },
  };
  const state = { link, reads: 0, mail: true, origin };
  const loader = opportunityLoader({
    "@/lib/members/mail": { applicationOrigin: () => state.origin, memberMailAvailable: () => state.mail },
    "./stripe": { stripeClient: () => ({ paymentLinks: {
      retrieve: async (id, options) => {
        state.reads++;
        assert.equal(id, link.id);
        assert.deepEqual(options.expand, ["line_items.data.price.product"]);
        if (state.fail) throw Error("private detail");
        return link;
      },
    } }) },
  });
  const page = loader("app/produtos/[slug]/page.tsx").default;
  state.render = async (query={}) => renderToStaticMarkup(await page({...route(product.slug),searchParams:Promise.resolve(query)}));
  return state;
}

test("o mesmo link validado da Stripe separa ofertas simultâneas sem propagar IDs, mesmo sem JS", async t=>{
  const state=checkoutFixture(t,true);
  const query={utm_source:"ig",utm_medium:"paid_social",utm_campaign:"120255963219660790",
    utm_term:"120255963219670790",utm_content:"120255963219650790",fbclid:"TestClickId1234"};
  const pages=await Promise.all([state.render(query),state.render({...query,utm_content:"120255963219640790"}),
    state.render(),state.render({...query,utm_content:[query.utm_content,query.utm_content]})]);
  assert.equal(state.reads,1);
  assert.deepEqual(pages.map(html=>html.match(/href="([^"]+)"[^>]+data-ap-button="checkout"/)?.[1]),
    ["?client_reference_id=apogee_r2_E14","?client_reference_id=apogee_r2_R01","",""].map(s=>state.link.url+s));
  for(const html of pages) assert.doesNotMatch(html,/utm_|fbclid|TestClickId1234|120255963/);
});

for (const live of [false, true]) {
  test("apenas o card final mostra preço e leva diretamente ao checkout · " + (live ? "produção simulada" : "teste"), async t => {
    const state = checkoutFixture(t, live);
    const [html] = await Promise.all([state.render(), state.render()]);
    assert.equal(state.reads, 1);
    assert.equal(html.split('href="' + state.link.url + '"').length - 1, 1);
    assert.doesNotMatch(html, /Comprar o curso Grok Bot|Ver a oferta do curso/);
    assert.equal(html.split("Comprar agora").length - 1, 1);
    assert.equal(html.split("Criar agora").length - 1, 1);
    assert.match(html.split('id="duvidas"')[1], /<a href="#oferta"[^>]*data-ap-button="primary"[^>]*>Criar agora/);
    assert.doesNotMatch(html, /data-ap-consent|data-measurement-choice|type="checkbox"|Medir o uso do site|Permitir medição/);
    assert.equal(html.split('data-ap-button="checkout"').length - 1, 1);
    const intro = html.split('id="oferta"')[0];
    assert.ok(html.indexOf('id="duvidas"') > html.indexOf('id="oferta"'));
    assert.doesNotMatch(intro.split('data-grok-intro=')[1].split('id="equipe"')[0], /href="#oferta"|Ver o curso e o preço/);
    assert.doesNotMatch(intro, /R\$|data-ap-button="checkout"|Comprar o curso|data-grok-subscriber/);
    assert.equal((html.match(/R\$\s*97,00/g) ?? []).length, 1);
    const card = html.split('id="oferta"')[1].split("</section>")[0];
    assert.match(card, /Aprenda a criar agentes de IA que trabalham <em>enquanto você dorme<\/em>/);
    assert.doesNotMatch(card, /Pagamento único|Pix ou cartão|sem renovação automática/);
    assert.match(card, /Seu primeiro agente em 9 passos/);
    assert.doesNotMatch(card, /Escolha um dos 27 roteiros|Pratique sem assinar o Grok|plano compatível|pago à parte/);
    assert.match(card, /Treinamento Grok Bot/);
    assert.match(card, /data-ap-button="checkout"[^>]*>Comprar agora[^]*?<\/a><p[^>]*>[^]*?Pagamento seguro via\s*<img[^>]*alt="Stripe"/);
    assert.doesNotMatch(card, /Powered by Stripe|powered-by-stripe/i);
    assert.doesNotMatch(card, /Compra segura|Pagamento via Stripe|shield-check/);
    assert.match(card, /recebe o link por e-mail/);
    assert.match(card, /data-grok-subscriber/);
    assert.match(card, /data-grok-price/);
    assert.ok(card.indexOf("data-grok-price") < card.indexOf('data-ap-button="checkout"'));
    assert.match(html.split('id="duvidas"')[1], /assinatura do Grok é paga à parte/);
    assert.match(card, /R\$\s*97,00/);
    assert.doesNotMatch(card, /mês|Start free trial|Starter|Growth|Scale/);
    assert.equal((card.match(/data-ap-button="checkout"/g) ?? []).length, 1);
    for (const feature of product.offer.includes) assert.ok(card.includes(feature));
    assert.doesNotMatch(html, /Treinamento online com a Rosa|Configure o Grok Bot para priorizar|Ver prévia|<dialog/);
    assert.equal((html.match(/Pagamento seguro via/g) ?? []).length, 1);
    assert.match(html, /mesmo e-mail da compra/);
    assert.doesNotMatch(html, /Quero ser avisado|Avise-me|mailto:|Inscrições fechadas|Compra indisponível|whsec_|plink_/);
    process.env.STRIPE_GROK_SALES_ENABLED = "false";
    assert.doesNotMatch(await state.render(), /buy\.stripe\.com/);
    assert.equal(state.reads, 1);
  });
}

test("configuração parcial ou ambiente incorreto mantém a venda fechada", async t => {
  for (const [key, value] of [
    ["STRIPE_GROK_SALES_ENABLED", ""], ["STRIPE_GROK_PAYMENT_LINK_ID", ""],
    ["STRIPE_GROK_PRICE_ID", "invalido"], ["STRIPE_GROK_PRODUCT_ID", ""],
    ["STRIPE_MODE", "live"], ["STRIPE_WEBHOOK_SECRET", ""], ["APOGEE_LOCAL_PREVIEW", "0"], ["DATABASE_URL", ""],
  ]) {
    const state = checkoutFixture(t);
    process.env[key] = value;
    assert.doesNotMatch(await state.render(), /buy\.stripe\.com/);
    assert.equal(state.reads, 0, key);
  }
});

test("não anuncia preço antigo, assinatura, produto errado ou checkout inválido", async t => {
  for (const change of [
    s => { s.fail = true; }, s => { s.mail = false; }, s => { s.origin = "https://example.org"; },
    s => { s.link.active = false; }, s => { s.link.livemode = false; },
    s => { s.link.url = "https://buy.stripe.com.example.org/test"; },
    s => { s.link.url = "https://buy.stripe.com/test_example"; },
    s => { s.link.after_completion.redirect.url += "?external"; },
    s => { s.link.line_items.has_more = true; }, s => { s.link.allow_promotion_codes = true; },
    s => { s.link.automatic_tax.enabled = true; }, s => { s.link.shipping_options = [{}]; },
    s => { s.link.optional_items = [{}]; }, (_, i) => { i.amount_total = 13700; },
    (_, i) => { i.quantity = 2; }, (_, i) => { i.adjustable_quantity = { enabled: true }; },
    (_, i) => { i.price.type = "recurring"; }, (_, i) => { i.price.currency = "usd"; },
    (_, i) => { i.price.unit_amount = 13700; }, (_, i) => { i.price.id = "price_other"; },
    (_, i) => { i.price.product.id = "prod_other"; }, (_, i) => { i.price.product.active = false; },
    (_, i) => { i.price.product.metadata.course_slug = "other"; },
  ]) {
    const state = checkoutFixture(t, true);
    change(state, state.link.line_items.data[0]);
    const html = await state.render();
    assert.match(html, /Compra indisponível/, String(change));
    assert.doesNotMatch(html, /buy\.stripe\.com|private detail|Adquirir Treinamento/);
  }
});

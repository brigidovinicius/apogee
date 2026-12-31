import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const billing = opportunityLoader()("lib/billing/community-config.ts");

function render(props = {}, enabled = false) {
  const load = opportunityLoader({
    "next/image": { __esModule: true, default: ({ preload, unoptimized, fill, ...props }) => { void preload; void unoptimized; void fill; return React.createElement("img", props); } },
    "next/link": { __esModule: true, default: ({ children, prefetch, ...props }) => { void prefetch; return React.createElement("a", props, children); } },
    "@/lib/billing/community-config": { ...billing, communityBillingEnabled: () => enabled },
  });
  return renderToStaticMarkup(React.createElement(load("components/community/community-sales-page.tsx").CommunitySalesPage, { resources: { ferramentas: true }, ...props }));
}

function assertAnnualPricing(card) {
  assert.match(card, /Assinatura anual<\/h3><p class="price">R\$\s119,90 <small>por mês<\/small><\/p>/);
  assert.match(card, /data-annual-stage="annual_price"[^>]*>Cobrança única de <strong>R\$\s1\.438,80 por ano\.<\/strong> Renovação automática\.<\/p>/);
}

test("sales page retains the complete offer and honest delivery states with working section links", () => {
  const html = render();
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
  for (const text of ["Caixa de Ferramentas", "Benefícios", "Até 10 oportunidades no Radar por mês", "Consulta às condições de até 10 ofertas por mês", "independente da assinatura"]) assert.ok(html.includes(text), text);
  assertAnnualPricing(html);
  for (const id of ["inicio", "comunidade", "radar", "ferramentas", "trilha", "perks", "planos", "plano-gratuito", "plano-anual", "participar"]) assert.ok(html.includes(`id="${id}"`), id);
  for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes(`id="${id}"`), `broken section link: ${id}`);
  const plans = html.match(/<section id="planos".*?<\/section>/)?.[0] ?? "";
  assert.equal((plans.match(/<article\b/g) ?? []).length, 2);
  assert.doesNotMatch(plans, /<table\b/);
  assert.doesNotMatch(plans, /Consulte as regras/);
  assert.match(html, /href="\/evento-openai#workshop-florianopolis"/);
  const events = html.match(/<section id="participar".*?<\/section>/s)?.[0] ?? "";
  assert.match(events, /href="\/eventos\/out-of-office".*gravação.*Entrar para ver fotos e vídeos do workshop/);
  assert.doesNotMatch(events, /href="\/galeria"|Ver fotos do Make It Fly/);
  assert.doesNotMatch(html, /href="\/makeitfly"/);
  assert.match(html, /href="\/evento-openai"/);
  assert.doesNotMatch(html, /href="\/membros\/ferramentas"|href="\/membros\/assinatura"/);
  assert.match(html, /A contratação anual está temporariamente indisponível/);
  assert.doesNotMatch(html, /Ver o que está incluído|10 consultas mensais na conta gratuita|consultas gratuitas por mês|Explore o catálogo sem usar a sua cota/);
});

test("the community page omits the FAQ and its return link for every access level", () => {
  for (const props of [{}, { signedIn: true }, { signedIn: true, subscribed: true }, { preview: true }]) {
    const html = render(props, true);
    assert.doesNotMatch(html, /id="duvidas"|href="#duvidas"|Dúvidas frequentes|Voltar aos planos/);
    const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
    assert.ok(main);
    const summaries = [...main.matchAll(/<summary\b[^>]*>(.*?)<\/summary>/g)];
    assert.deepEqual(summaries.map(match => match[1]), ["Ver os módulos de Equipe IA"]);
    assert.match(html.replace(/<\/?em>/g, ""), /id="planos".*id="participar".*Encontros da Apogee/);
  }
});

test("sales layout preserves the preview and safe return-destination contract", () => {
  assert.ok(render().includes('href="/membros/cadastro?next=%2Fmembros"'));
  const destination = "/membros/oportunidades/um-evento";
  assert.ok(render({ next: destination }).includes(`/membros/cadastro?next=${encodeURIComponent(destination)}`));
  assert.ok(render({ next: destination, signedIn: true }).includes(`href="${destination}">Continuar com minha conta`));
  const preview = render({ preview: true, next: destination });
  assert.match(preview, /href="\/previa\/entrada"/);
  assert.doesNotMatch(preview, /href="\/membros\/cadastro/);
});


test("community photos give equal space to both events and show a numeric counter", () => {
  const page = render();
  const hero = page.slice(page.indexOf('id="inicio"'), page.indexOf('id="comunidade"'));
  function eventCounts(markup) {
    const images = [...markup.matchAll(/src="\/media\/community\/((?:workshop|out-of-office)-[\w-]+\.(?:webp|avif))"/g)];
    const files = [...new Set(images.map(match => match[1]))];
    return ["workshop-", "out-of-office-"].map(prefix => files.filter(file => file.startsWith(prefix)).length);
  }
  assert.deepEqual(eventCounts(hero), [6, 6]);
  assert.deepEqual(eventCounts(page), [8, 8]);
  assert.match(hero, /aria-roledescription="carrossel"/);
  assert.match(hero, /aria-label="Foto anterior"/);
  assert.match(hero, /aria-label="Próxima foto"/);
  assert.equal((hero.match(/aria-label="Ver foto \d+ de 12"/g) ?? []).length, 12);
  assert.equal((hero.match(/<button\b[^>]*data-ap-control="thumbnail"[^>]*\shidden=/g) ?? []).length, 7);
  assert.match(hero, /<div class="photoCount" aria-hidden="true">1 \/ 12<\/div>/);
  assert.doesNotMatch(hero, /Out of Office|Codex Community|\/rosa\//);
});

test("only the visible slide is urgent and the other slides share their previews with the controls", () => {
  const page = render();
  const hero = page.slice(page.indexOf('id="inicio"'), page.indexOf('id="comunidade"'));
  const pictures = [...hero.matchAll(/<picture>(.*?)<\/picture>/g)].map(match => match[1]);
  assert.equal(pictures.length, 12);
  assert.match(pictures[0], /loading="eager".*fetchPriority="high"/);
  assert.doesNotMatch(pictures[0], /<source/);
  for (const slide of pictures.slice(1)) {
    const preview = slide.match(/<source media="\(scripting: enabled\)" srcSet="([^"]+)"/)?.[1];
    assert.match(preview, /-160-[a-f0-9]+\.avif$/);
    assert.ok(hero.includes(`src="${preview}"`));
    assert.match(slide, /loading="lazy".*fetchPriority="low"/);
  }
  const card = page.slice(page.indexOf('id="experiencias"'), page.indexOf('id="ferramentas"'));
  assert.equal((card.match(/<img [^>]*srcSet="[^"]*workshop-colaboracao-768-[^"]*"[^>]*loading="lazy"/g) ?? []).length, 2);
});

test("public photo variants match their cache keys and keep thumbnails small", () => {
  const photos = JSON.parse(readFileSync("components/community/photo-sizes.json", "utf8"));
  for (const [src, { width, variants }] of Object.entries(photos)) {
    const original = readFileSync(`public${src}`);
    for (const [size, name] of Object.entries(variants)) {
      const bytes = readFileSync(`public/media/community/optimized/${name}`);
      const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 12);
      assert.ok(name.endsWith(`-${size}-${hash}.avif`), name);
      assert.ok(Number(size) < width && bytes.length < original.length, name);
      if (size === "160") assert.ok(bytes.length < 6000, name);
    }
  }
});

test("annual sales link is enabled only by the commercial switch and never by preview", () => {
  const next = "/membros/ferramentas?categoria=video";
  const active = render({ next }, true);
  assert.ok(active.includes(`href="/membros/assinatura?next=${encodeURIComponent(next)}"`));
  const signedIn = render({ next, signedIn: true }, true);
  assert.ok(signedIn.includes(`action="/api/comunidade/assinatura/checkout?next=${encodeURIComponent(next)}"`));
  assert.match(signedIn, /method="post"/);
  const hero = active.slice(active.indexOf('id="inicio"'), active.indexOf('id="comunidade"'));
  assert.match(hero, /data-ap-button="primary" href="#planos">\s*Fazer Parte/);
  assert.doesNotMatch(hero, /Criar conta gratuita|Ver plano anual/);
  assert.match(hero.replace(/<\/?em>/g, ""), /Uma comunidade para aprender, criar e conviver com quem constrói com IA<\/h1>/);
  assert.doesNotMatch(hero, /Sem cartão|10 consultas|Na Apogee, você conhece gente|primeiro deploy|primeiro prompt/i);
  // Carousel arrows share the button system without competing with the sales action.
  const arrows = hero.match(/<button\b[^>]*data-ap-button="secondary"[^>]*data-ap-icon-only=""[^>]*aria-controls="community-photos"[^>]*>/g) ?? [];
  assert.equal(arrows.length, 2);
  assert.equal((hero.match(/data-ap-button=/g) ?? []).length - arrows.length, 1);
  assert.equal((hero.match(/data-ap-button="primary"/g) ?? []).length, 1);
  assert.doesNotMatch(hero, /Comece na Comunidade Apogee|A assinatura anual inclui|Já tem conta\?/);
  const directory = active.slice(active.indexOf('id="comunidade"'), active.indexOf('id="planos"'));
  assert.match(directory.replace(/<\/?em>/g, ""), /id="experiencias".*Workshops e encontros.*Experienciar no mundo real.*Participe de eventos e experiências com a comunidade na vida real\. Vamos além do online\..*href="#participar".*Ver os encontros/);
  assert.match(directory, /Caixa de Ferramentas.*aplicativos, repositórios de código e skills.*href="#plano-anual"/);
  assert.match(directory, /Radar de Oportunidades.*até 10 oportunidades por mês na conta gratuita.*href="\/oportunidades"/);
  assert.match(directory, /Benefícios e parcerias.*Assinantes da Apogee podem resgatar.*href="\/beneficios"/);
  assert.match(directory, /id="trilha".*Trilhas de Implementação e Aprendizagem.*Trilha de Implementação.*Trilha de Aprendizagem/);
  assert.doesNotMatch(hero, /Assinar plano anual/);
  assert.equal((active.match(/data-behavior-action="annual_choose"/g) ?? []).length, 1);
  assert.match(active, /Assinar plano anual/);
  const freeCard = active.match(/<article id="plano-gratuito".*?<\/article>/)?.[0] ?? "";
  const annualCard = active.match(/<article id="plano-anual".*?<\/article>/)?.[0] ?? "";
  assert.match(freeCard, /Grátis.*Criar conta gratuita/);
  assert.match(freeCard, /Sem cartão.*10 oportunidades.*10 ofertas.*Fórum/);
  assert.doesNotMatch(freeCard, /deploy|Trilha|Caixa de Ferramentas/i);
  assertAnnualPricing(annualCard);
  assert.match(annualCard, /Renovação automática.*Assinar plano anual/);
  assert.doesNotMatch(annualCard, /Guia do primeiro deploy/i);
  assert.match(annualCard, /<li>Experiências no mundo real<\/li>/);
  for (const benefit of ["3 módulos de Equipe IA na Trilha de Implementação", "Caixa de Ferramentas ilimitada", "Radar ilimitado", "Consultas ilimitadas e resgate de benefícios conforme as regras de cada parceiro"]) {
    assert.ok(annualCard.includes(benefit));
  }
  assert.doesNotMatch(annualCard, /Trilha de Aprendizagem/);
  assert.doesNotMatch(active, /O catálogo ainda está em preparação|valor proposto|serão apresentados antes da adesão/);
  const preview = render({ preview: true, next }, true);
  assert.doesNotMatch(preview, /action="\/api\/comunidade\/assinatura/);
  assert.match(preview, /aria-disabled="true"/);
});

test("the public annual card opens the guest checkout when enabled", () => {
  const previous = process.env.COMMUNITY_GUEST_CHECKOUT_ENABLED;
  process.env.COMMUNITY_GUEST_CHECKOUT_ENABLED = "true";
  try {
    const html = render({ next: "/membros/beneficios" }, true);
    const card = html.match(/<article id="plano-anual".*?<\/article>/)?.[0] ?? "";
    assert.match(card, /action="\/api\/comunidade\/assinatura\/iniciar\?next=%2Fmembros%2Fbeneficios" method="post"/);
    assert.doesNotMatch(card, /href="\/membros\/assinatura/);
    assertAnnualPricing(card);
    assert.doesNotMatch(render({ preview: true }, true), /action="\/api\/comunidade\/assinatura/);
    assert.doesNotMatch(render({}, false), /action="\/api\/comunidade\/assinatura/);
  } finally {
    if (previous === undefined) delete process.env.COMMUNITY_GUEST_CHECKOUT_ENABLED;
    else process.env.COMMUNITY_GUEST_CHECKOUT_ENABLED = previous;
  }
});

test("benefits availability reflects the real catalogue without promising eligibility", () => {
  const noOffers = render({ hasBenefits: false });
  assert.match(noOffers, /Sem ofertas vigentes no momento/);
  assert.doesNotMatch(noOffers, /Economize em assinaturas|registrar o domínio|Créditos para hospedar/);
  assert.match(noOffers, /id="example-perks">Sem ofertas vigentes no momento/);
  for (const hasBenefits of [true, null]) {
    assert.doesNotMatch(render({ hasBenefits }), /Sem ofertas vigentes no momento/);
  }
  assert.match(render({ hasBenefits: true }), /resgate de benefícios conforme as regras de cada parceiro/);
});

test("an unverified buyer goes to the annual email step even when new sales are paused", () => {
  for (const enabled of [true, false]) {
    const html = render({ signedIn: true, requiresEmailVerification: true, next: "/membros/beneficios" }, enabled);
    assert.match(html, /Pagamento confirmado/);
    assert.match(html, /href="\/membros\/assinatura\?next=%2Fmembros%2Fbeneficios">Confirmar meu e-mail/);
    assert.doesNotMatch(html, /Assinar plano anual|checkout_start|Acessar meus recursos|Criar conta gratuita/);
  }
});

test("the annual plan separates the available implementation chapter from upcoming lessons", () => {
  for (const signedIn of [false, true]) {
    const page = render({ signedIn });
    assert.match(page, /href="#plano-anual">Conhecer o plano anual/);
    assert.match(page, /capítulo Equipe IA, já disponível.*publicar seu primeiro projeto.*notas fiscais com IA estão em preparação/);
    assert.match(page, /Trilha de Aprendizagem.*preparando os primeiros módulos.*fundamentos da IA.*dar contexto/);
    assert.match(page, /plano anual inclui os 3 módulos de Equipe IA, com 40 práticas e 27 roteiros de agentes/);
    assert.match(page, /sem assinar o Grok, cobrado à parte/);
    assert.doesNotMatch(page, /Guia exclusivo|Do primeiro prompt ao projeto no ar/);
    assert.doesNotMatch(page, /href="\/membros\/trilha(?:\/implementacao)?"|home-trilha\.webp/);
  }
  const subscriber = render({ signedIn: true, subscribed: true });
  assert.match(subscriber, /href="\/membros\/trilha\/implementacao">Abrir a Trilha de Implementação/);
  assert.match(subscriber, /Acessar meus recursos/);
  assert.match(subscriber, /href="\/membros\/ferramentas">Abrir a Caixa/);
  assert.doesNotMatch(subscriber, /Assinar plano anual|Criar conta gratuita/);
});

test("the toolbox is absent from the offer when it has no published content", () => {
  const html = render({ resources: { ferramentas: false } });
  assert.doesNotMatch(html, /href="#ferramentas"|id="ferramentas"/);
  assert.match(html, /Até 10 oportunidades no Radar por mês.*Consulta às condições de até 10 ofertas por mês/);
});

test("each resource card opens a named dialog with a close control and a next step", () => {
  for (const ferramentas of [true, false]) {
    const html = render({ resources: { ferramentas } });
    const directory = html.match(/<section id="comunidade".*?<\/section>/s)?.[0] ?? "";
    const ids = ["experiencias", ...(ferramentas ? ["ferramentas"] : []), "radar", "perks", "trilha"];
    assert.deepEqual([...directory.matchAll(/<article id="([^"]+)"/g)].map(m => m[1]), ids);
    assert.equal((directory.match(/<dialog /g) ?? []).length, ids.length);
    for (const id of ids) {
      const article = directory.match(new RegExp(`<article id="${id}".*?</article>`, "s"))?.[0] ?? "";
      const button = article.match(/<button [^>]+>/)?.[0] ?? "";
      assert.ok(article.includes(`<label for="show-${id}">`));
      assert.match(button, /aria-label="Ver detalhes de [^"]+"/);
      assert.ok(button.includes(`aria-controls="preview-${id}"`));
      assert.ok(button.includes('aria-haspopup="dialog"'));
      assert.ok(button.includes('command="show-modal"'));
      assert.ok(button.includes(`commandfor="preview-${id}"`));
      const close = article.match(/<button [^>]*data-ap-control="window-close"[^>]*>/)?.[0] ?? "";
      assert.ok(close.includes('command="close"'));
      assert.ok(close.includes(`commandfor="preview-${id}"`));
      assert.ok(article.includes(`id="preview-${id}" aria-labelledby="example-${id}"`));
      assert.ok(article.includes(`id="example-${id}"`));
      assert.ok(article.includes('aria-label="Fechar detalhes"'));
      assert.match(article, /<dialog [^>]*data-ap-window=""/);
      for (const control of ["close", "minimize", "zoom", "prev", "next"]) {
        assert.match(article, new RegExp('<button type="button" data-ap-control="window-' + control + '" aria-label="[^"]+"'));
      }
      assert.match(article, /data-window-content="" role="region"/);
      assert.equal((article.match(/data-ap-button="primary"/g) ?? []).length, 1);
    }
    assert.match(directory, /data-annual-stage="guide_sample".*<summary data-ap-disclosure="".*Ver os módulos de Equipe IA.*Instalação.*Configuração.*Validação/);
    assert.doesNotMatch(directory, /Curso de agentes de IA|edital fictício|9 de março|testar-agente-ia/);
    assert.equal(directory.includes("Curadoria de soluções"), ferramentas);
    assert.doesNotMatch(directory, /home-(radar|ferramentas|beneficios)\.webp/);
  }
});

test("resource details show different tasks, eligibility and examples before the next step", () => {
  const html = render({ hasBenefits: true });
  const detail = id => html.match(new RegExp(`<dialog [^>]+id="preview-${id}".*?</dialog>`, "s"))?.[0] ?? "";
  assert.match(detail("ferramentas"), /Curadoria de soluções.*CapCut.*Perspective.*skill.*plano anual.*Ver plano anual/);
  assert.match(detail("radar"), /fonte oficial.*Bolsa de pesquisa.*Hackathon de IA.*inscrever a equipe.*dia acontece.*Estágio em tecnologia.*Explorar o Radar/);
  assert.match(detail("perks"), /promoções.*Assinaturas.*Compras.*Serviços de nuvem.*Ver ofertas e condições/);
  assert.doesNotMatch(detail("perks"), /ofertas por mês|desconto em hospedagem|Explorar Benefícios/);
});

test("both plan disclosures use visible secondary buttons", () => {
  const html = render();
  for (const label of ["O que inclui a conta gratuita", "O que inclui a assinatura"]) {
    assert.match(html, new RegExp(`<button [^>]*data-ap-button="secondary"[^>]*>${label}`));
  }
});

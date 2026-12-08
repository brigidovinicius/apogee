import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

function render(props = {}, enabled = false) {
  const load = opportunityLoader({
    "next/image": { __esModule: true, default: ({ preload, unoptimized, ...props }) => { void preload; void unoptimized; return React.createElement("img", props); } },
    "next/link": { __esModule: true, default: ({ children, prefetch, ...props }) => { void prefetch; return React.createElement("a", props, children); } },
    "@/lib/billing/community-config": { communityBillingEnabled: () => enabled },
  });
  return renderToStaticMarkup(React.createElement(load("components/community/community-sales-page.tsx").CommunitySalesPage, { resources: { ferramentas: true }, ...props }));
}

test("sales page retains the complete offer and honest delivery states with working section links", () => {
  const html = render();
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
  for (const text of ["Caixa de Ferramentas", "Benefícios", "R$ 1.438,80", "R$ 119,90", "10 oportunidades no Radar e 10 ofertas em Benefícios por mês", "Acessos antigos válidos seguem as condições originais", "resgate de benefícios conforme as condições de cada oferta", "independente da assinatura"]) assert.ok(html.includes(text), text);
  for (const id of ["inicio", "comunidade", "radar", "ferramentas", "trilha", "perks", "planos", "plano-gratuito", "plano-anual", "participar", "duvidas"]) assert.ok(html.includes(`id="${id}"`), id);
  for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes(`id="${id}"`), `broken section link: ${id}`);
  const plans = html.match(/<section id="planos".*?<\/section>/)?.[0] ?? "";
  assert.equal((plans.match(/<article\b/g) ?? []).length, 2);
  assert.doesNotMatch(plans, /<table\b|Curadoria completa por tarefa|10 consultas por mês/);
  assert.doesNotMatch(plans, /Consulte as regras|href="#duvidas">cotas, renovação e acessos anteriores/);
  assert.match(html, /href="\/evento-openai#workshop-florianopolis"/);
  assert.match(html, /href="\/galeria"[^>]*>Ver fotos do Make It Fly/);
  assert.doesNotMatch(html, /href="\/makeitfly"/);
  assert.match(html, /href="\/evento-openai"/);
  assert.doesNotMatch(html, /href="\/membros\/ferramentas"|href="\/membros\/assinatura"/);
  assert.match(html, /A contratação anual está temporariamente indisponível/);
  assert.doesNotMatch(html, /Ver o que está incluído|10 consultas mensais na conta gratuita|consultas gratuitas por mês|Explore o catálogo sem usar a sua cota/);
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


test("annual sales link is enabled only by the commercial switch and never by preview", () => {
  const next = "/membros/ferramentas?categoria=video";
  const active = render({ next }, true);
  assert.ok(active.includes(`href="/membros/assinatura?next=${encodeURIComponent(next)}"`));
  const signedIn = render({ next, signedIn: true }, true);
  assert.ok(signedIn.includes(`action="/api/comunidade/assinatura/checkout?next=${encodeURIComponent(next)}"`));
  assert.match(signedIn, /method="post"/);
  const hero = active.slice(active.indexOf('id="inicio"'), active.indexOf('id="comunidade"'));
  assert.match(hero, /href="#planos">Ver planos<\/a>/);
  assert.match(hero, /<figcaption>Encontros presenciais<\/figcaption>/);
  assert.doesNotMatch(hero, /Comece na Comunidade Apogee|A assinatura anual inclui|Já tem conta\?/);
  assert.match(active, /<h2 id="inside-title">Benefícios da comunidade<\/h2>/);
  assert.doesNotMatch(active, /Veja o que você pode fazer|Workshop Codex Community em Florianópolis/);
  assert.match(hero, /Criar conta gratuita/);
  assert.doesNotMatch(hero, /Assinar agora/);
  assert.equal((active.match(/data-behavior-action="annual_choose"/g) ?? []).length, 1);
  assert.match(active, /Assinar agora/);
  assert.match(active, /R\$ 1\.438,80/);
  const freeCard = active.match(/<article id="plano-gratuito".*?<\/article>/)?.[0] ?? "";
  const annualCard = active.match(/<article id="plano-anual".*?<\/article>/)?.[0] ?? "";
  assert.match(freeCard, /Grátis.*Criar conta gratuita/);
  assert.doesNotMatch(freeCard, /Sem cartão|consultas|reabra|fórum/i);
  assert.match(annualCard, /data-annual-stage="annual_price".*R\$ 119,90 <small>equivalente mensal<\/small>/);
  assert.doesNotMatch(annualCard, /R\$ 1\.438,80/);
  assert.doesNotMatch(annualCard, /renovação|Stripe|Caixa de Ferramentas|Radar completo|benefícios de parceiros|licenças/i);
  assert.match(active, /renovação automática/i);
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
    assert.match(card, /R\$ 119,90 <small>equivalente mensal<\/small>/);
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
  assert.doesNotMatch(noOffers, /home-beneficios\.webp/);
  for (const hasBenefits of [true, null]) {
    assert.doesNotMatch(render({ hasBenefits }), /Sem ofertas vigentes no momento/);
  }
  assert.match(render({ hasBenefits: true }), /dependem de disponibilidade e elegibilidade/);
});

test("the learning track remains available to members", () => {
  const visitor = render();
  assert.match(visitor, /href="#plano-gratuito">Ver acesso à Trilha/);
  assert.match(render({ signedIn: true }), /href="\/membros\/trilha">Abrir a Trilha/);
  const subscriber = render({ signedIn: true, subscribed: true });
  assert.match(subscriber, /Acessar meus recursos/);
  assert.match(subscriber, /href="\/membros\/ferramentas">Abrir a Caixa/);
  assert.doesNotMatch(subscriber, /Assinar agora|Criar conta gratuita/);
});

test("the toolbox is absent from the offer when it has no published content", () => {
  const html = render({ resources: { ferramentas: false } });
  assert.doesNotMatch(html, /href="#ferramentas"|id="ferramentas"/);
  assert.match(html, /10 oportunidades no Radar e 10 ofertas em Benefícios por mês/);
});

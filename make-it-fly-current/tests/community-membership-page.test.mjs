import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {opportunityLoader} from './helpers/load-opportunity-module.mjs';
function pageFor(status, options={}){
  return opportunityLoader({
    '@/lib/offer-preview':{localFunctionalReview:()=>false},
    '@/lib/members/dal':{requireSignedInMember:async()=>({id:'owner',name:'Pessoa Teste'})},
    '@/components/members/member-bar':{MemberBar:()=>null},
    '@/lib/billing/community-store':{communityMembership:async()=>({active:false,paidUntil:null,paymentStatus:status,
      subscription:{id:'sub_own',status:status==='unpaid'?'past_due':'active',cancelAtPeriodEnd:true},...options.membership})},
    '@/lib/billing/store':{radarAccess:async()=>options.radar ?? {active:false,source:null}},
    '@/lib/billing/community-config':{communityBillingEnabled:()=>options.enabled ?? true,COMMUNITY_ACCESS_PATH:'/membros/assinatura'},
    'next/navigation':{useRouter:()=>({refresh:()=>{}})},
    'next/link':{__esModule:true,default:({children,...props})=>React.createElement('a',props,children)},
  })('app/membros/assinatura/page.tsx').default;
}
const freeLimits = /Prefere continuar no acesso gratuito|10 consultas|10 ofertas por mês/;

test('only free members see the monthly quotas and free access links',async()=>{
  for(const subscription of [null,{status:'canceled'}]){
    const page=pageFor(null,{membership:{subscription}});
    const html=renderToStaticMarkup(await page({searchParams:Promise.resolve({})}));
    assert.match(html,/Sua conta tem 10 consultas mensais no Radar e 10 em Benefícios/);
    assert.match(html,/até 10 ofertas por mês com uma conta gratuita/);
    assert.match(html,/href="\/membros\/oportunidades">Abrir o Radar/);
    assert.match(html,/href="\/membros\/beneficios">explorar Benefícios/);
  }
});

test('paid access hides free limits with or without automatic renewal',async()=>{
  for(const cancelAtPeriodEnd of [false,true]){
    const page=pageFor('paid',{membership:{active:true,paidUntil:'2027-11-16T12:00:00Z',subscription:{status:'active',cancelAtPeriodEnd}}});
    const html=renderToStaticMarkup(await page({searchParams:Promise.resolve({})}));
    assert.doesNotMatch(html,freeLimits);
    assert.match(html,/Assinatura ativa/);
    assert.doesNotMatch(html,/Confirmar meu e-mail/);
    assert.match(html,/Abrir meus recursos/);
    assert.match(html,/elegibilidade de cada oferta/);
    assert.match(html,/Precisa de ajuda com o pagamento/);
  }
});

test('paid but unverified members see email confirmation even on a fresh visit or after cancelling renewal', async()=>{
  for(const payment of ['received',undefined]){
    const page=pageFor('paid',{membership:{paidUntil:'2027-11-16T12:00:00Z',requiresEmailVerification:true,
      subscription:{status:payment?'active':'canceled',cancelAtPeriodEnd:true}}});
    const html=renderToStaticMarkup(await page({searchParams:Promise.resolve({payment,next:'/membros/ferramentas'})}));
    assert.match(html,/Pagamento confirmado/);
    assert.match(html,/Confirmar meu e-mail/);
    assert.doesNotMatch(html,freeLimits);
    assert.doesNotMatch(html,/assinatura anual está ativa|Assinatura ativa|aguardando a confirmação do pagamento|Continuar para pagamento|Abrir Caixa de Ferramentas|checkout_start/);
  }
});

test('members with full Radar access never see the free Radar quota',async()=>{
  for(const source of ['legacy','stripe','admin','community']){
    const page=pageFor(null,{membership:{subscription:null},radar:{active:true,source}});
    const html=renderToStaticMarkup(await page({searchParams:Promise.resolve({})}));
    assert.doesNotMatch(html,freeLimits);
    if(source!=='community')assert.match(html,/Seu Radar continua com você/);
  }
});

test('refunded annual membership explains lost entitlement without calling it an in-progress payment or starting a new charge',async()=>{
  const html=renderToStaticMarkup(await pageFor('refunded')({searchParams:Promise.resolve({})}));
  assert.match(html,/reembolsada integralmente/);assert.match(html,/acessos antigos válidos ao Radar continuam preservados/);
  assert.doesNotMatch(html,/Há uma assinatura ou pagamento em andamento|action="\/api\/comunidade\/assinatura\/checkout|Assinatura ativa/);
});
test('failed renewal shows a pending annual payment without extending or selling another subscription',async()=>{
  const html=renderToStaticMarkup(await pageFor('unpaid')({searchParams:Promise.resolve({})}));
  assert.doesNotMatch(html,freeLimits);
  assert.match(html,/pagamento anual está pendente/);assert.match(html,/renovação não paga não estende o acesso/);
  assert.doesNotMatch(html,/action="\/api\/comunidade\/assinatura\/checkout|Assinatura ativa|reembolsada/);
});

test('checkout return alone waits for server confirmation and never grants access or offers another charge',async()=>{
  const page=pageFor(null,{membership:{subscription:null}});
  const html=renderToStaticMarkup(await page({searchParams:Promise.resolve({payment:'received',next:'/membros/ferramentas'})}));
  assert.doesNotMatch(html,freeLimits);
  assert.match(html,/aguardando a confirmação do pagamento/);
  assert.doesNotMatch(html,/Assinatura ativa|Pagamento confirmado|action="\/api\/comunidade\/assinatura\/checkout|href="\/membros\/ferramentas"/);
});

test('server-confirmed payment exposes the original destination and stops waiting',async()=>{
  const page=pageFor('paid',{membership:{active:true,paidUntil:'2027-11-16T12:00:00Z'}});
  const html=renderToStaticMarkup(await page({searchParams:Promise.resolve({payment:'received',next:'/membros/ferramentas'})}));
  assert.doesNotMatch(html,freeLimits);
  assert.match(html,/Pagamento confirmado/);assert.match(html,/href="\/membros\/ferramentas"/);
  assert.doesNotMatch(html,/aguardando a confirmação|action="\/api\/comunidade\/assinatura\/checkout/);
});

for(const status of ['refunded','disputed','fraud','unpaid']) test(`checkout return cannot hide ${status} behind a waiting message`,async()=>{
  const html=renderToStaticMarkup(await pageFor(status)({searchParams:Promise.resolve({payment:'received'})}));
  assert.doesNotMatch(html,/aguardando a confirmação|Pagamento confirmado|action="\/api\/comunidade\/assinatura\/checkout/);
});

test('new checkout remains gated by commercial switch',async()=>{
  for(const options of [{enabled:false},{}]) {
    const page=pageFor(null,{...options,membership:{subscription:null}});
    const html=renderToStaticMarkup(await page({searchParams:Promise.resolve({next:'/membros/ferramentas'})}));
    assert.equal(html.includes('action="/api/comunidade/assinatura/checkout?next=%2Fmembros%2Fferramentas"'),options.enabled !== false);
  }
});

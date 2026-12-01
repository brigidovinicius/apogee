import test from 'node:test';
import assert from 'node:assert/strict';
import {dealTitle} from '../src/deals.mjs';
import {normalizeItem} from '../src/editorial.mjs';
import {sourceCuration} from '../src/source-discovery.mjs';

// Real headline shapes observed in the production feeds (14 days to 2026-11-30).
const deals=['Amazon Echo Dot 5 fica por apenas R$ 231 na Black Friday','Esquenta Black: iPhone 17e (512 GB) cai para menor preço em meses',
  'Galaxy S26 FE chega a R$ 2.300 OFF na semana da Black Friday','Therabody Promo Codes: 15% Off November 2026','The best Black Friday deals on smart home gear',
  'Qobuz is my streaming service of choice and it\u2019s on sale during Cyber Monday','Hora de equipar seu setup: tablets e acessórios em promoção na Amazon',
  'iPhone 16e, 15 e até o 17: veja uma seleção de iPhones Apple em promoção na Amazon','Projetor na Black Friday 2026: Epson lidera isolada nas indicações do ChatGPT',
  'Galaxy Buds Core ou Buds 4: qual comprar na Black Friday?','Our favorite headphones and earbuds are cheaper than ever ahead of Black Friday',
  'Sony\u2019s impressive Bravia 8 II OLED hits a new low price ahead of Black Friday','Black November: Huawei Watch GT 6 Pro para poliatletas tem mega desconto','Nine European gadgets worth gifting this holiday season',
  'Samsung TV 65" OLED fica 40% off na Black Friday','MacBook Air M4 com cupom de desconto exclusivo','Melhores ofertas do dia: smartphones e notebooks em promoção'];
const news=['Black Friday deve movimentar R$ 11,5 bilhões no Brasil','What this year\u2019s Black Friday trends say about how people shop',
  'Na Black Friday dos agentes, IA é barrada nas lojas e frustra clientes','Arrecadação de outubro chega a R$ 293 bilhões e bate recorde para o mês',
  'Bolsa brasileira está 60% mais barata que a americana, mas BTG aposta mesmo no México','Anthropic prices initial public offering',
  'Prefeitura de São Paulo reabre renegociação de dívidas com até 95% de desconto','Astronomers discover rare black holes that formed when stars failed',
  'Euclid\u2019s hunt for strong gravitational lenses is off to a strong start','Oferta pública inicial da empresa é adiada','Antarctic sea ice extent hits new low','Banco oferece crédito a startups',
  'Dólar cai para R$ 5,30','Gasolina fica por R$ 6,19','Cupom fiscal eletrônico','Amazon offers $5 billion deal for startup',
  'Top 10 deals of the year in M&A','Melhor preço do minério','Nvidia stock hits all-time low','Onde comprar ações',
  'Black Friday: vendas online somam R$ 9 bi','Shoppers embrace a paradoxical Black Friday sale strategy'];
test('commerce titles are detected; reporting about retail events and finance stays eligible',()=>{
  for(const t of deals)assert.equal(dealTitle(t),true,t);
  for(const t of news)assert.equal(dealTitle(t),false,t);
});
const source={id:'REF37',editoria:'tecnologia',article_hosts:['www.wired.com'],keywords:[],feed_content_approved:true,rights_reference:'Excerto sintético'};
const item=title=>({title,link:'https://www.wired.com/story/synthetic/',isoDate:new Date().toISOString(),contentSnippet:'Synthetic public feed text with enough context. '.repeat(6)});
test('deal headlines never become candidates; feed weight only reorders the remaining items',()=>{
  assert.equal(normalizeItem(item('Birdfy Discount Codes: 15% Off Sitewide'),source,new Date()),null);
  const base=normalizeItem(item('Synthetic chip research announced'),source,new Date());
  assert.equal(base.score,50);
  assert.equal(normalizeItem(item('Synthetic chip research announced'),{...source,weight:-20},new Date()).score,30);
  assert.equal(normalizeItem(item('Synthetic chip research announced'),{...source,weight:10},new Date()).score,60);
  assert.equal(normalizeItem(item('Synthetic chip research announced'),{...source,weight:-50},new Date()).score,0);
});
test('research curation excludes a stored deal candidate that predates the ingestion filter',()=>{
  const c={url:'https://www.wired.com/story/synthetic/',title:'The 24 Very Best Amazon Black Friday Deals to Get Now (2026)',published_at:new Date().toISOString()};
  assert.equal(sourceCuration(c,[]).eligible,false);
  assert.equal(sourceCuration({...c,title:'Black Friday deve movimentar R$ 11,5 bilhões no Brasil'},[]).eligible,true);
});

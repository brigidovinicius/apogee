import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateSources,sitemapItems,collect,MAX_SOURCES} from '../src/worker.mjs';
import {referenceForUrl,primaryReference,independentReference} from '../src/article-research.mjs';
import {sameResearchEvent,automaticDossier} from '../src/automatic-research.mjs';
import {sourceDiscovery} from '../src/source-discovery.mjs';
import {defaultPolicy} from './fixtures.mjs';

const migration=await readFile(new URL('../sql/021-curated-sources.sql',import.meta.url),'utf8');
const block=tag=>JSON.parse(migration.match(new RegExp('\\$'+tag+'\\$(\\[[\\s\\S]*?\\])\\$'+tag+'\\$'))[1]);
const shipped=JSON.parse(await readFile(new URL('../config/sources.json',import.meta.url),'utf8'));
const curated=block('sources').map(r=>r.definition);

test('curated migration registers approved, valid sources that fit the raised catalog limit',()=>{
  assert.equal(curated.length,20);
  validateSources(curated);
  for(const s of curated){assert.equal(s.enabled,true);assert.ok(s.collection_approval_reference);assert.ok(s.rights_reference);}
  // 31 production rows today + 20 curated, still bounded.
  assert.ok(31+curated.length<=MAX_SOURCES);
  assert.throws(()=>validateSources(Array.from({length:MAX_SOURCES+1},(_,i)=>({...curated[1],id:'S'+i}))),/invalid_sources/);
  // The repository copy stays disabled until an operator approves activation.
  validateSources(shipped);
  for(const s of shipped)assert.equal(s.enabled,false,s.id);
  for(const s of curated)assert.ok(shipped.some(x=>x.id===s.id),s.id);
});
test('every curated source maps to a registered primary or independent reference; story signals never become evidence',()=>{
  const sample={PRIMARY_ANTHROPIC:'https://www.anthropic.com/news/synthetic-launch',PRIMARY_MICROSOFT_RESEARCH:'https://www.microsoft.com/en-us/research/blog/synthetic/',
    PRIMARY_GITHUB_BLOG:'https://github.blog/news-insights/synthetic/',PRIMARY_APPLE_NEWSROOM:'https://www.apple.com/newsroom/2026/11/synthetic/',PRIMARY_AWS_NEWS:'https://aws.amazon.com/blogs/aws/synthetic/',
    PRIMARY_JORNAL_USP:'https://jornal.usp.br/ciencias/synthetic/',PRIMARY_SEBRAE:'https://agenciasebrae.com.br/synthetic/',PRIMARY_BCB:'https://www.bcb.gov.br/detalhenoticia/1/synthetic',
    IND_TECHCRUNCH:'https://techcrunch.com/2026/11/30/synthetic/',IND_BBC_TECH:'https://www.bbc.co.uk/news/articles/synthetic',IND_AGENCIA_BRASIL:'https://agenciabrasil.ebc.com.br/economia/noticia/synthetic',
    IND_NEOFEED:'https://neofeed.com.br/negocios/synthetic/',IND_INFOMONEY:'https://www.infomoney.com.br/negocios/synthetic/',IND_BRAZIL_JOURNAL:'https://braziljournal.com/synthetic/',
    REF03:'https://www.estadao.com.br/tecmundo/software/synthetic/'};
  for(const [id,url] of Object.entries(sample)){
    const r=referenceForUrl(url);assert.equal(r?.id,id,url);
    assert.equal(id.startsWith('PRIMARY_')?primaryReference(r):independentReference(r),true,id);
  }
  for(const url of ['https://www.nytimes.com/2026/11/30/technology/synthetic.html','https://www.washingtonpost.com/technology/2026/11/30/synthetic/','https://valor.globo.com/empresas/noticia/2026/11/30/synthetic.ghtml']){
    const r=referenceForUrl(url);assert.equal(r.role,'sinal_de_pauta');assert.equal(primaryReference(r),false);assert.equal(independentReference(r),false);
  }
  assert.equal(sourceDiscovery({url:'https://techcrunch.com/x/',related_urls:['https://www.nytimes.com/2026/11/30/technology/synthetic.html']}).registered.length,0);
  for(const s of shipped.filter(s=>s.id.startsWith('SIG_'))){assert.equal(s.enabled,false);assert.equal(s.feed_content_approved,false);assert.ok(!curated.some(c=>c.id===s.id));}
});
test('an official announcement pairs with independent coverage that links it',()=>{
  const at='2026-11-30T12:00:00.000Z',text='Synthetic public announcement with dated scope, limitations and partners. '.repeat(6);
  const own={capture_id:'a'.repeat(64),source_id:'ARTICLE_PRIMARY_ANTHROPIC',url:'https://www.anthropic.com/news/synthetic-launch',title:'Synthetic launch',published_at:at,text,related_urls:[],rights_reference:'Excerto de página pública sintética'};
  const cover={capture_id:'b'.repeat(64),source_id:'IND_TECHCRUNCH',url:'https://techcrunch.com/2026/11/30/synthetic-launch/',title:'Anthropic ships a synthetic launch',published_at:at,
    text:'Independent synthetic reporting with its own context and caveats. '.repeat(6),related_urls:[own.url],rights_reference:'Excerto de página pública sintética'};
  assert.equal(sameResearchEvent(own,cover),true);
  const candidate={source_id:'PRIMARY_ANTHROPIC',url:own.url,title:own.title,editoria:'ia',published_at:at,evidence:[]};
  const d=automaticDossier(candidate,[own,cover],defaultPolicy,{category:'tecnologia',subcategory:'ia'});
  assert.ok(d);assert.deepEqual(d.documents.map(x=>x.kind),['primary','independent']);
  assert.equal(automaticDossier(candidate,[own,{...cover,related_urls:[]}],defaultPolicy,{category:'tecnologia',subcategory:'ia'}),null);
});
test('sitemap sources yield only recent article URLs under the declared prefix',async()=>{
  const now=new Date(),iso=now.toISOString();
  const xml=`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>https://www.anthropic.com/news</loc><lastmod>${iso}</lastmod></url>
<url><loc>https://www.anthropic.com/news/claude-synthetic-release</loc><lastmod>${iso}</lastmod></url>
<url><loc>https://www.anthropic.com/news/old-post</loc><lastmod>2020-01-01T00:00:00Z</lastmod></url>
<url><loc>https://www.anthropic.com/careers/engineer</loc><lastmod>${iso}</lastmod></url>
<url><loc>https://www.anthropic.com/news/nested/path</loc><lastmod>${iso}</lastmod></url>
<url><loc>https://www.anthropic.com/news/no-date</loc></url></urlset>`;
  const source=curated.find(s=>s.id==='PRIMARY_ANTHROPIC');
  assert.deepEqual(sitemapItems(xml,source).map(i=>i.title),['Claude synthetic release','Old post']);
  const created=[];
  const store={claimSource:async()=>({}),sourceResult:async()=>{},ingest:async c=>{created.push(c);return 'created';}};
  const r=await collect({store,sources:[source],download:async()=>({body:xml}),at:now});
  assert.deepEqual(r,{sources:1,created:1,duplicate:0,failed:0});
  assert.equal(created[0].url,'https://www.anthropic.com/news/claude-synthetic-release');assert.equal(created[0].status,'discovered');
  assert.throws(()=>validateSources([{...source,path_prefix:undefined}]),/invalid_source/);
  assert.throws(()=>validateSources([{...source,type:'html'}]),/invalid_source/);
});

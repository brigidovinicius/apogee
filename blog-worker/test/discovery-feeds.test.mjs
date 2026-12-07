import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {collect,validateSources} from '../src/worker.mjs';
import {referenceForUrl,primaryDocument,independentReference,ARTICLE_EXTRACTION_VERSION} from '../src/article-research.mjs';
import {enrichResearch,researchPriority} from '../src/research-service.mjs';
import {researchTopic} from '../src/automatic-research.mjs';
import {timelyTechNews} from '../src/source-discovery.mjs';
import {TABNEWS_AUTHOR_URL} from '../src/tabnews-feed.mjs';
import {normalizeItem} from '../src/editorial.mjs';

const at=new Date('2026-12-07T15:00:00Z');
const sourceFile=new URL('../config/sources.json',import.meta.url);
const sources=JSON.parse(await readFile(sourceFile,'utf8')).filter(s=>['SIG_DESCHAMPS','SIG_MANO_DEYVIN'].includes(s.id));
const validSource=s=>({...s,enabled:true,collection_approval_reference:'Synthetic collection permission'});
const primary='https://openai.com/index/synthetic-launch/';

test('TabNews collects only published top-level entries from the official account',async()=>{
  const [source]=sources;
  assert.equal(source.url,TABNEWS_AUTHOR_URL);
  assert.throws(()=>validateSources([{...validSource(source),url:source.url.replace('NewsletterOficial','OtherAuthor')}]),/invalid_source/);
  assert.throws(()=>validateSources([{...validSource(source),feed_content_approved:true,rights_reference:'Cannot override signal scope'}]),/invalid_source/);
  const row={id:'fixture',owner_username:'NewsletterOficial',status:'published',parent_id:null,slug:'synthetic-release',
    title:'OpenAI lança nova API',published_at:at.toISOString(),source_url:primary,body:'must not persist'};
  const captured=[];
  const stats=await collect({
    store:{claimSource:async()=>({}),sourceResult:async(_id,result)=>assert.equal(result,'ok'),
      ingest:async item=>{captured.push(item);return 'created';}},
    sources:[validSource(source)],at,
    download:async(_url,_hosts,options)=>{
      assert.equal(options.accept,'application/json');
      return {body:JSON.stringify([row,{...row,owner_username:'AnotherUser'},{...row,parent_id:'comment'},
        {...row,slug:'../escape'},{...row,status:'draft'}])};
    },
  });
  assert.equal(stats.created,1);
  const [candidate]=captured;
  assert.equal(candidate.url,'https://www.tabnews.com.br/NewsletterOficial/synthetic-release');
  assert.deepEqual(candidate.evidence,[]);
  assert.deepEqual(candidate.artifact.discovery,{source_id:'SIG_DESCHAMPS',urls:[primary]});
  assert.notEqual(candidate.event_key,normalizeItem({title:row.title,link:primary,isoDate:row.published_at},
    {id:'SRC06',editoria:'ia',article_hosts:['openai.com']},at).event_key);
  assert.equal(primaryDocument({url:candidate.url,text:'A empresa confirmou o lançamento.'}),false);
  assert.equal(independentReference(referenceForUrl(candidate.url)),false);
});

test('the Mano Deyvin feed stores only discovery links and researches the original source',async()=>{
  const [,source]=sources,seen=[],captured=[];
  const lead='https://manodeyvin.com.br/p/synthetic-news',coverage='https://techcrunch.com/2026/12/07/synthetic-news/';
  const rss=`<rss version="2.0"><channel><title>Example</title><link>https://manodeyvin.com.br</link>
    <item><title>OpenAI anuncia nova API</title><link>${lead}</link><pubDate>${at.toUTCString()}</pubDate>
    <description><![CDATA[Public lead. <a href="${coverage}">Independent coverage</a>]]></description></item></channel></rss>`;
  let candidate;
  await collect({sources:[validSource(source)],at,download:async()=>({body:rss}),
    store:{claimSource:async()=>({}),sourceResult:async(_id,result)=>assert.equal(result,'ok'),
      ingest:async item=>{candidate=item;return 'created';}}});
  assert.ok(candidate);
  assert.deepEqual(candidate.evidence,[]);
  assert.deepEqual(candidate.artifact.discovery.urls,[coverage]);
  const origin={url:primary,title:'OpenAI announces a new API',text:'Primary release',related_urls:[],source_id:'ARTICLE_SRC06',
    published_at:at.toISOString(),extraction_method:'public_article',extraction_version:ARTICLE_EXTRACTION_VERSION};
  const article={...origin,url:coverage,text:'Independent coverage of the announced launch.',related_urls:[primary],source_id:'ARTICLE_IND_TECHCRUNCH'};
  const result=await enrichResearch({candidate,captures:[],topic:{category:'tecnologia',subcategory:'ia'},clock:()=>+at,
    read:async url=>{seen.push(url);return url===lead?{url,text:'Creator text must remain transient',related_urls:[]}:url===coverage?article:origin;},
    store:{captureResearchDocument:async(_candidate,doc)=>captured.push(doc.url),researchProgress:async()=>{},
      ingest:async()=>{},researchCandidate:async()=>({url:primary,title:origin.title,artifact:{}})}});
  assert.deepEqual(seen,[lead,coverage,primary]);
  assert.deepEqual(captured,[coverage,primary]);
  assert.equal(result.primary.url,primary);
  assert.equal(independentReference(referenceForUrl(lead)),false);
});

test('time-sensitive product changes and confirmed incidents outrank generic coverage',()=>{
  const recent={published_at:'2026-12-07T11:00:00Z',source_id:'SIG_DESCHAMPS',editoria:'tecnologia',
    url:'https://www.tabnews.com.br/NewsletterOficial/synthetic-test'};
  const renaming={...recent,title:'Cursor passa a se chamar Grok Build'};
  const alert={...recent,title:'CISA alerta sobre novo malware após incidente confirmado'};
  const generic={...recent,title:'Como usar APIs no dia a dia'};
  assert.deepEqual(researchTopic(renaming),{category:'tecnologia',subcategory:'ia'});
  assert.ok(researchPriority(renaming,at,true)>researchPriority(generic,at,true));
  assert.ok(timelyTechNews(alert,at)>0);
  assert.equal(timelyTechNews({...renaming,published_at:'2026-12-01T11:00:00Z'},at),0);
  assert.equal(researchPriority({...renaming,title:'Vazamento sugere que Cursor vai virar Grok Build'},at,true),-1);
});

import {hash} from './policy.mjs';
import {referenceUrl} from './corroboration.mjs';
import {referenceForUrl,primaryReference,primaryDocument,independentReference,ARTICLE_EXTRACTION_VERSION} from './article-research.mjs';
import {researchTopic} from './automatic-research.mjs';
import {validateExplainerCatalog} from './explainers.mjs';
import {topicAvailable,focusPool} from '../../make-it-fly-current/lib/blog/editorial-plan.mjs';
import {isArticlePath} from './research-links.mjs';

// This is source discovery, never factual validation. It uses no model or
// search API. Every proposed subject still needs the native comparison, source
// independence, protected critical facts, original text, cover and publication
// gates. A rejected news event cannot be relabelled as an explainer.
const STOP=new Set(('what which where when how why does have has with from that this your their about through into over under using used use uses new news update updated introducing launches launch official guide guides learn understanding explained explains microsoft google openai meta nvidia intel azure technology technologies artificial intelligence business article available novembro november november2026 english portugues sobre como para pelo pela pelos pelas uma umas que dos das por mais com sao voce seu sua seus suas entenda confira saiba agora novo nova novos novas').split(' '));
for(const word of ('the and are for our out not but you its can all any will may say than them they those these there only very most more new now first world everyone every everyday work help team app platform build building latest today year next part across get give make take launch announce announcement release partnership agreement strategic update expand introduces introducing improve better best free billion million service product feature tool').split(' '))STOP.add(word);
for(const word of ['could','should','would','must','might','also','just','still','some','much','many','each','another','other'])STOP.add(word);
// Course/site labels and broad disciplines cannot identify an editorial question.
for(const word of 'machine learning model models training course courses crash introduction overview documentation docs tutorial tutorials basic basics advanced'.split(' '))STOP.add(word);
for(const word of 'enterprise custom template templates plan plans getting started difference differences between managing manage github create creating project projects featuring example examples'.split(' '))STOP.add(word);
const DISTINCT_CONCEPTS=new Set('kubernetes container serverless hypervisor virtualization cryptography cybersecurity concurrency database tokenization embedding tokenizador criptografia ciberseguranca escalabilidade observabilidade computacao virtualizacao aprendizado iaas paas saas microservice transformer observability budget budgeting bookkeeping'.split(' '));
for(const word of ['websocket','oauth','compression','franchise','patent'])DISTINCT_CONCEPTS.add(word);
const normalize=value=>String(value??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
const words=value=>[...new Set((normalize(value).match(/[a-z][a-z0-9-]{2,}/g)??[])
  .map(w=>w.length>5&&w.endsWith('s')&&!w.endsWith('ss')&&!w.endsWith('us')?w.slice(0,-1):w).filter(w=>!STOP.has(w)&&!/^\d|^announc|^introduc|^launch|^updat|^expand|^improv/.test(w)))];
const canonical=url=>{try{return referenceUrl(url);}catch{return null;}};
const DAY=86400000;
const captureAge=(d,at)=>+at-Date.parse(d.checked_at??d.captured_at);
const planningGuide=(d,at,maxAge)=>d.extraction_method==='public_article'
  &&typeof d.text==='string'&&d.text.length>=400&&typeof d.title==='string'&&d.title.length>=8
  &&captureAge(d,at)>=0&&captureAge(d,at)<maxAge
  &&(!d.published_at||Number.isFinite(Date.parse(d.published_at))&&Date.parse(d.published_at)<=+at+900000);
const fresh=(d,at)=>d.extraction_version===ARTICLE_EXTRACTION_VERSION&&planningGuide(d,at,7*DAY);
const topicFor=d=>{
 const ref=referenceForUrl(d.url);
 if(ref?.categories.length===1&&ref.categories[0]==='negocios')return {category:'negocios',subcategory:/marketing|advertis|social media/i.test(d.title)?'marketing':null};
 const topic=researchTopic({title:d.title,source_id:d.source_id,editoria:ref?.categories.includes('ciencia')?'ciencia-espaco':'tecnologia',evidence:[d]});
 // Technical documentation often uses the concept alone as its title (for
 // example WebSockets). Its registered educational scope supplies the focus;
 // an arbitrary news feed still cannot infer a topic from its publisher alone.
 if(['PRIMARY_GOOGLE_EDUCATION','PRIMARY_MICROSOFT_EDUCATION','PRIMARY_MDN','PRIMARY_GIT','PRIMARY_GITHUB'].includes(ref?.id)){
  if((!topic||topic.category==='tecnologia'&&!topic.subcategory)&&/\/(?:machine-learning|decision-forests|copilot)(?:\/|$)/.test(new URL(d.url).pathname))return {category:'tecnologia',subcategory:'ia'};
  return topic??{category:'tecnologia',subcategory:null};
 }
 return topic;
};
const fingerprint=text=>String(text??'').normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
const subjectTitle=d=>{
 const title=d.title.split(/\s+[|｜]\s+/)[0],u=new URL(d.url);
 // Some Google course pages publish a site-wide og:title. The observed URL
 // supplies a discovery label only; original captured metadata stays intact.
 if(u.hostname==='developers.google.com'&&u.pathname.startsWith('/machine-learning/')&&/^machine learning$/i.test(title))return u.pathname.split('/').filter(Boolean).at(-1).replace(/[-_]/g,' ');
 return title;
};
function isGuidePath(url){
 const {hostname,pathname}=new URL(url);
 const leaf=pathname.split('/').filter(Boolean).at(-1)??'';
 return isArticlePath(pathname)
   &&!/(?:^|[-_])(?:exercises?|quizzes?|quiz)(?:[-_.]|$)/i.test(leaf)
   &&!(hostname==='learn.microsoft.com'&&/^\/[a-z]{2}-[a-z]{2}\/(?:dotnet\/api|archive\/blogs)(?:\/|$)/i.test(pathname))
   &&!/(?:^|\/)developer\/videos(?:\/|$)/i.test(pathname);
}
export function substantiveGuide(d){
 const ref=referenceForUrl(d.url);if(!ref||!/educacao/.test(ref.role))return false;
 const path=new URL(d.url).pathname,leaf=path.split('/').filter(Boolean).at(-1)??'';
 return isGuidePath(d.url)&&!/(?:^|\/)(?:acknowledg(?:e)?ments?|citing|citations?|faq|glossary|test-your-knowledge|exercises?|quiz|quizzes|credits|advanced-courses)(?:\/|$)/i.test(path)
   &&!/(?:^|[-_])templates?(?:$|[-_])/i.test(leaf)
   &&!/^\s*(?:acknowledg(?:e)?ments?|citing|faq|glossary|introduction|overview|courses?|test your knowledge|exercises?|quiz)\s*$/i.test(subjectTitle(d))
   &&words(subjectTitle(d)).length>0;
}

export function storedExplainerPlans(existing){
 const plans=[];
 for(const c of existing){
  const p=c.artifact?.research?.plan;
  try{if(!p||!p.terms?.some(t=>words(t).length)||p.key!==c.explainer_key||!p.key.startsWith('auto-')||!/educacao/.test(referenceForUrl(p.urls?.[0])?.role??''))continue;validateExplainerCatalog([p]);plans.push(p);}catch{/* Invalid metadata never becomes permission or executable input. */}
 }
 return plans.slice(0,200);
}


// A planning signal only. Keep the full concept (including words like
// "learning" and "business") when two independent guides use different titles.
const guidePhrases=new Map();
for(const [desk,terms] of Object.entries({
 tecnologia:
 'disaster recovery|load balancer|virtual network|virtual machine|private cloud|public cloud|cloud migration|cloud storage|cloud architecture|'+
 'domain name|command line|environment variable|version control|continuous integration|pull request|code review|merge conflict|release branch|'+
 'container registry|node pool|network policy|control plane|data warehouse|query language|web server|unit testing|'+
 'screen reader|color contrast|responsive design|accessibility tree|local storage|cache control|event listener|request header|'+
 'status code|memory management|database table|virtual desktop|virtual environment|dependency tree|package manager',
 ia:'generative ai|ai agent|large language model|natural language processing|neural network|hidden layer|deep learning|linear regression|'+
 'logistic regression|training dataset|model evaluation|validation set|feature selection|loss function|learning rate|decision tree|'+
 'supervised learning|unsupervised learning|feature engineering|model training|computer vision|object detection|image classification|'+
 'text classification|machine translation|speech recognition|model deployment|model inference|vector search|prompt engineering|fine tuning',
 negocios:'business continuity|competitive advantage|market analysis|business strategy|supply chain|target market|social media marketing|'+
 'market research|marketing strategy|sales forecast|sales funnel|customer service|customer feedback|value proposition|cash flow|'+
 'digital marketing|email marketing|brand identity|search engine optimization|customer experience|customer relationship management|'+
 'market segmentation|product development|risk management|staff training|business growth|venture capital|business location|project management'
}))for(const term of terms.split('|'))guidePhrases.set(term,desk);
const phraseTokens=value=>normalize(value).replace(/[^a-z0-9]+/g,' ').trim().split(' ');
function guideConcepts(title,text){
 const tokens=phraseTokens(title),body=' '+phraseTokens(text).join(' ')+' ',hits=new Set();
 for(let i=0;i<tokens.length;i++)for(const width of [3,2]){
  if(i+width>tokens.length)continue;
  const phrase=tokens.slice(i,i+width).join(' ');
  const term=guidePhrases.has(phrase)?phrase:phrase.endsWith('s')?phrase.slice(0,-1):'';
  if(guidePhrases.has(term)&&(body.includes(' '+term+' ')||body.includes(' '+term+'s ')))hits.add(term);
 }
 return [...hits];
}
function crossTitlePeers(rows){
 const index=new Map(),bySeed=new Map();
 for(const row of rows){
  if(!/educacao/.test(row.ref.role)||!primaryReference(row.ref))continue;
  const heading=guideConcepts(subjectTitle(row),row.text).filter(term=>guidePhrases.get(term)===focusPool(row.topic));
  for(const phrase of heading){
   if(!index.has(phrase))index.set(phrase,[]);
   index.get(phrase).push(row);
  }
  bySeed.set(row,heading);
 }
 // Only exact, recurrent phrases are usable as context. Never infer a
 // shared subject from one incidental occurrence or an unrelated category.
 const peers=new Map();
 for(const row of bySeed.keys()){
  const words=phraseTokens(row.text),found=new Map();
  for(let i=0;i<words.length-1;i++){
   for(const phrase of [words[i]+' '+words[i+1],i+2<words.length?words[i]+' '+words[i+1]+' '+words[i+2]:'']){
    const key=index.has(phrase)?phrase:phrase.endsWith('s')?phrase.slice(0,-1):'';
    if(key&&index.has(key))found.set(key,(found.get(key)??0)+1);
   }
  }
  for(const [term,n] of found){
   if(n<2&&!bySeed.get(row).includes(term))continue;
   for(const seed of index.get(term)){
    if(seed.ref.publisher===row.ref.publisher||seed.fingerprint===row.fingerprint||focusPool(seed.topic)!==focusPool(row.topic))continue;
    if(!peers.has(seed))peers.set(seed,[]);
    peers.get(seed).push({d:row,common:term.split(' '),score:n+(bySeed.get(row).includes(term)?10:0),phrase:true});
   }
  }
 }
 return peers;
}


export function renewableExplainerPlans(captures,{blockedUrls=[],seedBlockedUrls=blockedUrls,existing=[],usage=[],failedTopics=[],policy=null,at=new Date(),limit=30,expandSubjects=false,allowRefresh=false,replenishmentDesks=null}={}){
 const blocked=new Set(blockedUrls.map(canonical).filter(Boolean)),seen=new Set(),rows=[],referenceCounts=new Map();
 const usedSeeds=new Set(seedBlockedUrls.map(canonical).filter(Boolean));
 const current=d=>d.extraction_version===ARTICLE_EXTRACTION_VERSION&&planningGuide(d,at,DAY);
 // Historical captures can propose a pair. The dossier builder still requires
 // a fresh capture from today's extractor for every source in that pair.
 for(const d of [...captures].sort((a,b)=>Number(current(b))-Number(current(a))||captureAge(a,at)-captureAge(b,at))){
  const url=canonical(d.url),ref=url&&referenceForUrl(url);
  if(!url||seen.has(url)||blocked.has(url)||blocked.has(canonical(d.requested_url))||!ref||!(fresh(d,at)||allowRefresh&&planningGuide(d,at,30*DAY))||!d.rights_reference||!substantiveGuide(d))continue;
  const topic=topicFor(d);if(!topic||!topicAvailable(policy,usage,topic,at)
    ||replenishmentDesks&&!replenishmentDesks.includes(focusPool(topic))||(referenceCounts.get(ref.id)??0)>=(allowRefresh?380:80))continue;
  if(expandSubjects&&focusPool(topic)==='negocios'&&!ref.categories.includes('negocios'))continue;
  referenceCounts.set(ref.id,(referenceCounts.get(ref.id)??0)+1);
  seen.add(url);rows.push({...d,url,ref,current:current(d),tokens:words(subjectTitle(d)),normalizedText:normalize(d.text),fingerprint:fingerprint(d.text),topic});if(rows.length===(allowRefresh?2400:800))break;
 }
 // Index titles once. A seed only needs candidates sharing a meaningful term.
 const index=new Map();
 for(const d of rows)for(const t of d.tokens){
  if(!index.has(t))index.set(t,[]);
  index.get(t).push(d);
 }
 const frequencies=new Map([...index].map(([term,docs])=>[term,docs.length]));
 const extraPeers=expandSubjects&&allowRefresh?crossTitlePeers(rows):new Map();
 const byKey=new Map(existing.map(c=>[c.explainer_key,c])),plans=[],paired=new Set(),subjects=new Set(existing.map(c=>c.artifact?.research?.plan?.terms).filter(Boolean).map(t=>[...t].sort().join('|')));
 const fullTerms=terms=>[...terms].map(t=>t.length>5&&t.endsWith('s')&&!t.endsWith('ss')&&!t.endsWith('us')?t.slice(0,-1):t).sort().join('|');
 const covered=new Set([...subjects].map(s=>fullTerms(s.split('|'))));
 for(const seed of rows){
  if(plans.length>=Math.min(30,limit))break;
  if(!primaryDocument(seed,seed.ref)||!/educacao/.test(seed.ref.role)||usedSeeds.has(seed.url)||usedSeeds.has(canonical(seed.requested_url))||paired.has(seed.url))continue;
  const topic=seed.topic;if(!topic||!topicAvailable(policy,usage,topic,at))continue;
  const key='auto-'+hash(seed.url).slice(0,40);
  if(byKey.has(key))continue; // No new identity after a hold, failure, restart or publication.
  const matches=new Set(seed.tokens.flatMap(token=>index.get(token)??[]));
  const peers=[...matches].filter(d=>d.ref.publisher!==seed.ref.publisher&&(primaryReference(d.ref)||independentReference(d.ref))
    &&d.fingerprint!==seed.fingerprint&&focusPool(d.topic)===focusPool(topic))
    .map(d=>({d,common:seed.tokens.filter(t=>d.tokens.includes(t)&&seed.normalizedText.includes(t)&&d.normalizedText.includes(t))}))
    .filter(p=>p.common.length>=2||p.common.length===1&&DISTINCT_CONCEPTS.has(p.common[0])&&frequencies.get(p.common[0])<=10)
    .filter(p=>p.common.length/seed.tokens.length>=0.5&&p.common.length/p.d.tokens.length>=0.5
      ||allowRefresh&&p.common.length>=2&&p.common.every(w=>w.length>=4)
        &&p.common.some(w=>frequencies.get(w)<=12)
        &&[seed,p.d].every(d=>d.normalizedText.includes(p.common.slice(0,2).join(' '))))
    .map(p=>({...p,score:p.common.reduce((n,t)=>n+Math.min(t.length,12)/(frequencies.get(t)??1),0)}))
    .sort((a,b)=>Number(b.d.current)-Number(a.d.current)||b.score-a.score);
  // Keep the curated, literal concepts ahead of loose token matches. If a
  // seed is unavailable, a later cycle can use another untried source.
  const extra=(extraPeers.get(seed)??[]).filter(p=>!paired.has(p.d.url)&&!covered.has(fullTerms(p.common)))
    .sort((a,b)=>b.score-a.score||Number(b.d.current)-Number(a.d.current));
  if(extra.length)peers.splice(0,peers.length,...extra.filter(p=>p.common.join(' ')===extra[0].common.join(' ')));
  if(!peers.length)continue;
  const peer=peers[0],terms=peer.common.slice(0,6);
  if(terms.join(' ')==='large language'&&[seed,peer.d].every(d=>d.normalizedText.includes('large language model')))terms.push('model');
  if(expandSubjects){
   const concept=terms.join(' '),desk=guidePhrases.get(concept)??guidePhrases.get(concept.replace(/s$/,''));
   if(desk&&desk!==focusPool(topic))continue;
  }
  const subjectKey=[...terms].sort().join('|');if(subjects.has(subjectKey)||expandSubjects&&covered.has(fullTerms(terms)))continue;
  if((!peer.phrase||extraPeers.get(peer.d)?.some(p=>p.d===seed&&p.common.join(' ')===terms.join(' ')))&&primaryDocument(peer.d,peer.d.ref)&&/educacao/.test(peer.d.ref.role)&&!usedSeeds.has(peer.d.url)
    &&!usedSeeds.has(canonical(peer.d.requested_url))&&peer.d.url.localeCompare(seed.url)<0)continue;
  const subject=terms.join(' ').slice(0,120);
  const plan={key,...topic,question:`Como funciona “${subject}” e em que situação é útil para quem está aprendendo?`,terms,
    writing_brief:'Escreva para estudantes e profissionais em início de carreira que precisam aplicar o conceito em um projeto. Responda em português logo no início. Use o nome técnico por extenso no título e um exemplo apoiado pelas fontes. Diferencie conceitos próximos e explique limites. Não invente editais, links, vagas, datas ou resultados.',
    urls:[seed.url,peer.d.url],provenance:[
      {kind:'primary',origin_url:seed.url,independence_note:'Página primária pública capturada; a comparação deve verificar o assunto e preservar datas, contexto e limitações.'},
      {kind:'independent',origin_url:peer.d.url,independence_note:'Outra autoria sobre o assunto, selecionada apenas para pesquisa. Confirmar independência real; cópia de release não é corroboradora.'}],
    additional_sources:peers.slice(1).filter((v,i,a)=>a.findIndex(x=>x.d.ref.publisher===v.d.ref.publisher)===i&&v.d.ref.publisher!==peer.d.ref.publisher).slice(0,3)
      .map(v=>({url:v.d.url,kind:'independent',origin_url:v.d.url,terms:v.common.slice(0,6),independence_note:'Outra referência pública do mesmo assunto para reapuração. A comparação verifica dependência, fatos críticos e divergências.'}))};
  try{validateExplainerCatalog([plan]);plans.push({plan,current:Number(seed.current)+Number(peer.d.current)+(peer.phrase?3:0)});subjects.add(subjectKey);covered.add(fullTerms(terms));paired.add(seed.url);paired.add(peer.d.url);}catch{/* Discovery cannot relax the approved catalog contract. */}
 }
 // Prior failed identities stay blocked above. A different subject can still
 // use its native article/day budget; two bad pairs must not black out a focus.
 return plans.sort((a,b)=>b.current-a.current||Number(failedTopics.find(f=>f.pool===focusPool(a.plan))?.failed??0)-Number(failedTopics.find(f=>f.pool===focusPool(b.plan))?.failed??0)).map(v=>v.plan);
}

export function nextReferenceDiscovery(captures,{blockedUrls=[],seedBlockedUrls=[],attemptedUrls=[],approvedReferenceIds=null,isApproved=null,usage=[],policy=null,at=new Date(),replenishmentDesks=null,recentCaptureUrls=null}={}){
 const allowedTopic=topic=>topic&&topicAvailable(policy,usage,topic,at)&&(!replenishmentDesks||replenishmentDesks.includes(focusPool(topic)));
 const seen=new Set([...captures.map(c=>canonical(c.url)),...blockedUrls.map(canonical),...seedBlockedUrls.map(canonical),...attemptedUrls.map(canonical)].filter(Boolean));
 const held=new Set(blockedUrls.map(canonical).filter(Boolean)),used=new Set(seedBlockedUrls.map(canonical).filter(Boolean));
 // Prioritize an observed link that can supply a missing second authorship.
 // This is acquisition planning, never support for a fact: the actual page
 // must still be read and pass the unchanged native comparison afterwards.
 const index=new Map();
 for(const d of captures.slice(0,800)){
  const url=canonical(d.url),ref=url&&referenceForUrl(url);
  if(!ref||!/educacao/.test(ref.role)||!fresh(d,at)||!substantiveGuide(d)||held.has(url)||held.has(canonical(d.requested_url))
    ||used.has(url)||used.has(canonical(d.requested_url))||approvedReferenceIds&&!approvedReferenceIds.includes('ARTICLE_'+ref.id)||isApproved&&!isApproved(url))continue;
  const tokens=words(subjectTitle(d)),topic=topicFor(d),item={publisher:ref.publisher,tokens,topic};
  for(const token of tokens){if(!index.has(token))index.set(token,[]);if(index.get(token).length<80)index.get(token).push(item);}
 }
 const canBridge=(ref,title,topic)=>{
  if(!/educacao/.test(ref.role))return false;
  const tokens=words(title),matches=new Set(tokens.flatMap(t=>index.get(t)??[]));
  for(const d of matches){
   if(d.publisher===ref.publisher||!d.topic||focusPool(d.topic)!==focusPool(topic))continue;
   const common=tokens.filter(t=>d.tokens.includes(t));
   if((common.length>=2||common.length===1&&DISTINCT_CONCEPTS.has(common[0]))
     &&common.length/tokens.length>=0.5&&common.length/d.tokens.length>=0.5)return true;
  }
  return false;
 };
 const visits=new Map();for(const url of attemptedUrls){const publisher=referenceForUrl(url)?.publisher;if(publisher)visits.set(publisher,(visits.get(publisher)??0)+1);}
 const recentCaptures=new Map();
 for(const url of recentCaptureUrls??[]){
  const publisher=referenceForUrl(url)?.publisher;
  if(publisher)recentCaptures.set(publisher,(recentCaptures.get(publisher)??0)+1);
 }
 const selected=new Map();
 const consider=(ref,value)=>{const previous=selected.get(ref.publisher);if(!previous||value.priority>previous.priority)selected.set(ref.publisher,{...value,publisher:ref.publisher});};
 // Follow only visible links already captured from approved public reference
 // pages. No guessed URL, generic web search, new host, authentication or asset.
 for(const parent of captures.slice(0,800)){
  const owner=referenceForUrl(parent.url),checked=Date.parse(parent.checked_at??parent.captured_at);
  if(!owner||!primaryReference(owner)||parent.extraction_method!=='public_article'||!Number.isFinite(checked)||checked>+at)continue;
  const approved=url=>{const ref=referenceForUrl(url);return ref&&(!approvedReferenceIds||approvedReferenceIds.includes('ARTICLE_'+ref.id))&&(!isApproved||isApproved(url));};
  // Old extractor snapshots can identify a page to refresh, but can never
  // supply factual evidence. Written/held source URLs remain blocked as new
  // article identities; refreshing a parent only discovers current links.
  if(isGuidePath(parent.url)&&(parent.extraction_version!==ARTICLE_EXTRACTION_VERSION||+at-checked>=7*DAY)
    &&!attemptedUrls.includes(canonical(parent.url))&&approved(parent.url)){
   const topic=topicFor(parent);
   if(allowedTopic(topic))consider(owner,{url:canonical(parent.url),topic,parent_url:parent.url,refresh_parent:true,priority:/educacao/.test(owner.role)?80:40});
  }
  // Historical public links are discovery pointers only. The linked document
  // must still be freshly read before it can support a comparison or article.
  for(const value of (parent.related_urls??[]).slice(0,150)){
   const url=canonical(value),ref=url&&referenceForUrl(url);
   if(!url||seen.has(url)||!ref||approvedReferenceIds&&!approvedReferenceIds.includes('ARTICLE_'+ref.id)
     ||isApproved&&!isApproved(url)||!(primaryReference(ref)||independentReference(ref)))continue;
   const u=new URL(url);if(!isGuidePath(url)
     ||/(?:^|\/)(?:privacy|terms|login|signup|tag|category|author|feed|search|acknowledg(?:e)?ments?|citing|citations?|faq|glossary|test-your-knowledge|exercises?|quiz|quizzes|credits|advanced-courses)(?:\/|$)/i.test(u.pathname))continue;
   let title;try{title=decodeURIComponent(u.pathname.split('/').filter(Boolean).slice(-2).join(' ')).replace(/[-_]/g,' ');}catch{continue;}
   const topic=topicFor({url,title,source_id:'ARTICLE_'+ref.id,text:title});
   if(!allowedTopic(topic))continue;
   const educational=/educacao/.test(ref.role),guide=/(?:what-is|what-are|learn|guide|planning|business-plan|marketing|how-to)/i.test(url);
   const bridge=canBridge(ref,title,topic);
   // Keep preference for plausible corroboration and for fresh educational leads.
   const priority=(educational?100:0)+(guide?10:0)+(bridge?200:0);
   consider(ref,{url,topic,parent_url:parent.url,priority,bridge});
  }
 }
 const next=[...selected.values()].sort((a,b)=>{
  if(recentCaptureUrls){
   const bridgeOrder=Number(b.bridge===true)-Number(a.bridge===true);
   if(bridgeOrder)return bridgeOrder;
   // Within the same corroboration tier, reduce repeated reads from a
   // publisher that has already supplied most of the current research.
   const captureOrder=(recentCaptures.get(a.publisher)??0)-(recentCaptures.get(b.publisher)??0);
   if(captureOrder)return captureOrder;
  }
  return b.priority-a.priority||(visits.get(a.publisher)??0)-(visits.get(b.publisher)??0);
 })[0];
 return next?{url:next.url,topic:next.topic,parent_url:next.parent_url,...(next.refresh_parent?{refresh_parent:true}:{})}:null;
}

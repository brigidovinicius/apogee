import {parse} from 'parse5';
import {referenceCatalog,referenceUrl} from './corroboration.mjs';
import {getFeed} from './http.mjs';
import {hash,fail} from './policy.mjs';
import {canonicalResearchUrl} from './research-links.mjs';
import {isIP} from 'node:net';

export const ARTICLE_EXTRACTION_VERSION='public-article-v8-published-date';
export const primaryReference=r=>!!r&&(/^(institucional|periodico_cientifico$|periodico_e_jornalismo$|projeto_software_proprio$)/.test(r.role));
export const independentReference=r=>!!r&&!primaryReference(r)&&/jornalismo|divulgacao|analise_especialista|publicacao_especializada/.test(r.role);
export function primaryDocument(document,reference=referenceForUrl(document.url)){
  if(primaryReference(reference))return true;
  if(!independentReference(reference))return false;
  const brands=[reference.name.split('/')[0].trim(),...(reference.id==='REF04'?['g1']:reference.id==='REF47'?['Startups']:[])];
  const name=brands.map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|');
  const attribution='(?:\\b(?:told|tells?|confirmed to|in an interview with|documents (?:obtained|viewed) by)|(?:disse(?:ram)?|diz|afirm(?:a|ou)|confirmou|informou|explic(?:a|ou)|cont(?:a|ou)|declar(?:a|ou)) (?:ao|à|a|para)|entrevista (?:ao|à|a)|(?:segundo )?apura[cç][aã]o (?:do|da)|apurou (?:o|a))';
  return new RegExp(attribution+'\\s+(?:the\\s+)?(?:'+name+')\\b','i').test(document.text)
    ||new RegExp('\\b(?:'+name+')\\s+(?:conversou|entrevistou|ouviu|apurou)\\b','i').test(document.text);
}
const host=u=>new URL(u).hostname.replace(/^www\./,'');
// Catalogue order breaks ties. A matching path outranks a longer fallback path.
const referencesByHost = new Map();
for (const reference of referenceCatalog) {
  const path = new URL(reference.url).pathname;
  for (const domain of reference.hosts ?? [host(reference.url)]) {
    if (!referencesByHost.has(domain)) referencesByHost.set(domain, []);
    referencesByHost.get(domain).push({reference, path});
  }
}
for (const entries of referencesByHost.values()) entries.sort((a,b) => b.path.length - a.path.length);

export function referenceForUrl(value){
  try{const u=referenceUrl(value),h=host(u),path=new URL(u).pathname;
    if(h==='nature.com'&&path.startsWith('/articles/')){
      const id=Object.entries({s41593:'REF12',s41591:'REF14',s41550:'REF24',s42256:'REF36',s41586:'PRIMARY_NATURE_RESEARCH'}).find(([prefix])=>path.startsWith('/articles/'+prefix))?.[1];
      // The registered Nature research reference also covers public papers
      // in the publisher's other journals, not only the flagship s41586 code.
      const researchId=id??(/^\/articles\/s\d{4,5}-\d{2,4}-[a-z0-9-]+\/?$/i.test(path)?'PRIMARY_NATURE_RESEARCH':null);
      return referenceCatalog.find(r=>r.id===researchId)??null;
    }
    let fallback = null;
    for (const entry of referencesByHost.get(h) ?? []) {
      const {reference} = entry;
      if (reference.allowed_urls && !reference.allowed_urls.includes(u)) continue;
      if (path.startsWith(entry.path)) return reference;
      fallback ??= reference;
    }
    return fallback;
  } catch { return null; }
}
const hostsFor=r=>[...new Set((r.hosts??[host(r.url)]).flatMap(h=>[h,'www.'+h]))];
export function articleSource(r){return {id:'ARTICLE_'+r.id,reference_id:r.id,name:r.name,editoria:r.categories[0]==='negocios'?'startups':r.categories[0]==='ciencia'?'ciencia-espaco':'tecnologia',type:'article',url:r.url,
  article_hosts:hostsFor(r),enabled:true,content_approved:true,feed_content_approved:true,interval_minutes:1440,keywords:[],collection_approval_reference:r.collection_approval_reference??'Pesquisa multifonte autorizada pelo titular em 2026-11-11; somente páginas públicas dos sites de referência',
  rights_reference:'Excerto de página pública para apuração e atribuição; sem reprodução integral, acesso restrito ou licença de imagens; respeitar robots.txt'};}

// RFC 9309: most-specific agent group, longest matching rule; Allow wins ties.
export function robotsAllowed(text,url){
  if(Buffer.byteLength(text)>65536||text.includes('\0'))return false;
  const groups=[];let agents=[],rules=[],hasRules=false;
  const flush=()=>{if(agents.length)groups.push({agents,rules});agents=[];rules=[];hasRules=false;};
  for(const line of text.split(/\r?\n/)){
    const m=line.replace(/#.*/,'').match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/);if(!m)continue;
    const key=m[1].toLowerCase(),value=m[2];
    if(key==='user-agent'){if(hasRules)flush();agents.push(value.toLowerCase());}
    else if(['allow','disallow'].includes(key)&&agents.length){hasRules=true;if(value)rules.push({allow:key==='allow',path:value});}
  }flush();
  const scored=groups.map(g=>({...g,score:Math.max(-1,...g.agents.map(a=>a==='*'?0:'apogeeblog'.startsWith(a)?a.length:-1))}));
  const best=Math.max(-1,...scored.map(g=>g.score));if(best<0)return true;
  const normalize=s=>s.replace(/%([0-9a-f]{2})/gi,(m,h)=>/[\w.~\-]/.test(String.fromCharCode(parseInt(h,16)))?String.fromCharCode(parseInt(h,16)):m.toUpperCase());
  const u=new URL(url),path=normalize(u.pathname+u.search);let winner;
  for(const g of scored.filter(g=>g.score===best))for(const r of g.rules){
    const source=normalize(r.path),end=source.endsWith('$');
    const pattern=source.replace(/\$$/,'').split('*').map(p=>p.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('.*');
    if(!new RegExp('^'+pattern+(end?'$':'')).test(path))continue;
    const length=source.replace(/[*$]/g,'').length;
    if(!winner||length>winner.length||(length===winner.length&&r.allow))winner={...r,length};
  }
  return winner?.allow??true;
}
const attrs=n=>Object.fromEntries((n.attrs??[]).map(a=>[a.name,a.value]));
const ignored=new Set(['script','style','nav','header','footer','aside','form','button','noscript','svg','template']);
function textOf(node){
  const a=attrs(node),headingButton=node.tagName==='button'&&/^h[1-6]$/.test(node.parentNode?.tagName??'')&&!!a['aria-controls']&&/^(true|false)$/.test(a['aria-expanded']??'');
  if(ignored.has(node.tagName)&&!headingButton||a.hidden!==undefined||a['aria-hidden']==='true'||/display\s*:\s*none|visibility\s*:\s*hidden/i.test(a.style??'')
    ||a['data-card-link']!==undefined||/(?:^|\s)(?:interactive-media-modal|articles-modules__share)(?:\s|$)/.test(a.class??''))return '';
  if(node.nodeName==='#text')return node.value;
  return (node.childNodes??[]).map(textOf).join(' ');
}
const clean=s=>String(s??'').replace(/\s+/g,' ').trim();
const visible=node=>{for(let n=node;n;n=n.parentNode){const a=attrs(n);if(a.hidden!==undefined||a['aria-hidden']==='true'||/display\s*:\s*none|visibility\s*:\s*hidden/i.test(a.style??''))return false;}return true;};
const mediaLink=(value,base)=>{try{if(typeof value!=='string'||!value)return null;const url=canonicalResearchUrl(value,base),u=new URL(url);return !isIP(u.hostname)&&u.hostname.includes('.')&&!/\.(?:local|internal|invalid|test|example)$/.test(u.hostname)?url:null;}catch{return null;}};
function within(node,ancestor){
  for(let n=node;n;n=n.parentNode)if(n===ancestor)return true;
  return false;
}
function openAIPublicationDate(nodes,withinRoot){
  const headline=nodes.find(n=>n.tagName==='h1'&&attrs(n)['data-article-hero-copy-region']==='headline'&&visible(n)&&withinRoot(n));
  let hero=headline?.parentNode;
  while(hero&&withinRoot(hero)&&attrs(hero)['data-section-header']!=='true')hero=hero.parentNode;
  if(!hero||!withinRoot(hero))return null;
  const dates=new Set();
  for(const n of nodes){
    if(n.tagName!=='p'||attrs(n.parentNode)['data-article-hero-copy-region']!=='meta'||!visible(n)||!within(n,hero))continue;
    const text=clean(textOf(n));
    const parts=/^(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2}), (\d{4})$/.exec(text);
    if(!parts)continue;
    const date=new Date(text+' UTC');
    if(Number.isFinite(+date)&&date.getUTCDate()===Number(parts[2]))dates.add(date.toISOString());
  }
  return dates.size===1?[...dates][0]:null;
}
function articleTime(node,root,url){
  if(node.tagName!=='time'||!attrs(node).datetime||!visible(node))return false;
  for(let n=node.parentNode;n&&n!==root;n=n.parentNode){
    if(['aside','footer','nav'].includes(n.tagName))return false;
    const href=n.tagName==='a'&&attrs(n).href;
    if(href){
      try{if(canonicalResearchUrl(href,url)!==referenceUrl(url))return false;}
      catch{return false;}
    }
  }
  return true;
}
export function extractArticle(html,url,{fallbackTitle='',fallbackDate=null}={}){
  if(Buffer.byteLength(html)>3145728)fail('research_page_size');
  const tree=parse(html),nodes=[];const visit=n=>{nodes.push(n);for(const c of n.childNodes??[])visit(c);};visit(tree);
  const meta={};for(const n of nodes.filter(n=>n.tagName==='meta')){const a=attrs(n);meta[(a.property??a.name??'').toLowerCase()]=a.content??'';}
  if(/nosnippet|max-snippet\s*:\s*0/i.test(meta.robots??''))fail('research_excerpt_disallowed');
  // Scope access metadata to this article, not unrelated recommended stories.
  const structured=[];
  for(const n of nodes.filter(n=>n.tagName==='script'&&/ld\+json/i.test(attrs(n).type??'')))try{
    const scan=v=>{if(!v||typeof v!=='object')return;if([v['@type']].flat().some(t=>['NewsArticle','Article','BlogPosting','ScholarlyArticle'].includes(t)))structured.push(v);for(const child of Object.values(v))if(Array.isArray(child))child.forEach(scan);else if(child&&typeof child==='object')scan(child);};scan(JSON.parse((n.childNodes??[]).map(c=>c.value??'').join('')));
  }catch{/* Malformed metadata never grants access. */}
  const own=structured.filter(v=>{const value=v.url??v.mainEntityOfPage?.['@id']??v['@id'];try{return value?referenceUrl(value)===referenceUrl(url):structured.length===1;}catch{return false;}});
  const restricted=own.length?own.some(v=>v.isAccessibleForFree===false||v.isAccessibleForFree==='false'):/"isAccessibleForFree"\s*:\s*(?:false|"false")/.test(html);
  // A visible, explicitly-labelled abstract remains public even when the full
  // paper requires a subscription. Never read hidden sections or gated bodies.
  const abstracts=nodes.filter(n=>visible(n)&&(/^(?:abstract|abs1)$/i.test(attrs(n).id??'')||/^abstract$/i.test(attrs(n)['data-title']??''))&&textOf(n).trim().length>=200);
  if(restricted&&!abstracts.length)fail('research_access_restricted');
  const guideHost=new URL(url).hostname.replace(/^www\./,'');
  const bodies=nodes.filter(n=>{const a=attrs(n);return a.itemprop==='articleBody'||/(?:^|\s)(?:article-body|article_body|story-body|story_body|post-content|entry-content|article-content|news-article--content|story_text|elementor-widget-theme-post-content|mc-article-body|book-content|field--name-body|field-name-body)(?:\s|$)/i.test((a.id??'')+' '+(a.class??''))
    ||guideHost==='git-scm.com'&&a.id==='main'&&(/(?:^|\s)book(?:\s|$)/.test(a.class??'')
      ||/^\/docs\/[^/]+(?:\/[^/]+)?\/?$/.test(new URL(url).pathname)&&a['data-pagefind-filter']==='category:reference'&&Object.hasOwn(a,'data-pagefind-body'))
    ||guideHost==='qbi.uq.edu.au'&&/(?:^|\s)field-name-field-uq-basic-body(?:\s|$)/.test(a.class??'');});
  const articles=nodes.filter(n=>n.tagName==='article');
  const usable=items=>items.filter(n=>visible(n)&&clean(textOf(n)).length>=200);
  const landmarks=usable(nodes.filter(n=>n.tagName==='main'||attrs(n).role==='main'||guideHost==='qbi.uq.edu.au'&&attrs(n).id==='block-system-main'));
  // These verified public layouts split one guide into sibling sections, or
  // place recommendation <article> cards inside main. Preserve article order
  // and complete context; never treat the longest teaser/chapter as the guide.
  const guideParts=guideHost==='azure.microsoft.com'&&new URL(url).pathname.includes('/resources/cloud-computing-dictionary/')
    ?usable(nodes.filter(n=>n.tagName==='article'&&/(?:^|\s)editorial-article__main(?:\s|$)/.test(attrs(n).class??'')))
    :guideHost==='www.intel.com'||guideHost==='intel.com'
      ?usable(nodes.filter(n=>attrs(n).id==='articleSFBody'&&attrs(n)['data-component']==='articleSFBody')):[];
  // Public FAQ panels are ordinary expandable answers, not authenticated content.
  // These exact, inspected pages have no main/article landmark. Retain every
  // FAQ section (including limits) and the expert's complete article container.
  const steFaqParts=guideHost==='asd-ste100.org'&&new URL(url).pathname==='/STE_faq.html'
    ?usable(nodes.filter(n=>n.tagName==='section'&&/(?:^|\s)list1(?:\s|$)/.test(attrs(n).class??''))):[];
  const steExpertParts=guideHost==='techscribe.co.uk'&&new URL(url).pathname==='/techw/asd-simplified-technical-english.htm'
    ?usable(nodes.filter(n=>n.tagName==='div'&&/(?:^|\s)mainbody(?:\s|$)/.test(attrs(n).class??''))):[];
  const steParts=steFaqParts.length>=2?steFaqParts:steExpertParts;
  const completeGuide=guideParts.length?{nodeName:'#document-fragment',childNodes:guideParts}:steParts.length?{nodeName:'#document-fragment',childNodes:steParts}:guideHost==='esa.int'&&nodes.some(n=>/(?:^|\s)articles-modules(?:\s|$)/.test(attrs(n).class??''))?landmarks[0]:null;
  // Google's public /learn and /discover guides use labelled sections without an article or
  // main landmark. Permit that known guide shell only; gated/hidden content is
  // still excluded above and by textOf. Never use arbitrary page bodies.
  const googleGuide=new URL(url).hostname==='cloud.google.com'&&/^\/(?:learn|discover)\//.test(new URL(url).pathname)
    &&nodes.some(n=>n.tagName==='section'&&/(?:^|\s)cws-jump-section(?:\s|$)/.test(attrs(n).class??''));
  const roots=restricted?usable(abstracts):completeGuide?[completeGuide]:usable(bodies).length?usable(bodies):usable(articles).length?usable(articles):landmarks.length?landmarks:googleGuide?usable(nodes.filter(n=>n.tagName==='body')):[];
  const root=roots.sort((a,b)=>textOf(b).length-textOf(a).length)[0];if(!root)fail(bodies.length||articles.length?'research_text_insufficient':'research_article_missing');
  // Keep late guide sections available for subject selection. The dossier and
  // provider request retain their separate, smaller limits.
  const text=clean(textOf(root)).slice(0,48000);if(text.length<200)fail('research_text_insufficient');
  const title=clean(meta['og:title']??textOf(nodes.find(n=>n.tagName==='h1')??{}))
    ||clean(textOf(nodes.find(n=>n.tagName==='title')??{}))||fallbackTitle;
  if(title.length<3)fail('research_title_missing');
  const structuredDate=own.find(v=>typeof v.datePublished==='string')?.datePublished;
  const withinRoot=n=>{for(let parent=n;parent;parent=parent.parentNode)if(parent===root||guideParts.includes(parent))return true;return false;};
  const time=nodes.find(n=>articleTime(n,root,url)&&withinRoot(n));
  const heroDate=guideHost==='openai.com'&&new URL(url).pathname.startsWith('/index/')?openAIPublicationDate(nodes,withinRoot):null;
  const rawDate=meta['article:published_time']??meta['citation_online_date']??structuredDate??meta['citation_publication_date']??meta['date']??meta['dc.date']??meta['dcterms.created']??heroDate??(time?attrs(time).datetime:null)??fallbackDate;
  const date=rawDate?new Date(rawDate):null;
  const bodyNodes=[];const walk=n=>{if(ignored.has(n.tagName)||!visible(n))return;bodyNodes.push(n);for(const c of n.childNodes??[])walk(c);};walk(root);
  // Explicit journal-reference blocks belong to the article, even when the
  // publisher places them after the main prose. Never scan recommendations.
  if(new URL(url).hostname.replace(/^www\./,'')==='sciencedaily.com')for(const n of nodes.filter(n=>/^(?:journal_references|story_source)$/.test(attrs(n).id??'')))walk(n);
  const related_urls=[...new Set(bodyNodes.filter(n=>n.tagName==='a').map(n=>{try{return canonicalResearchUrl(attrs(n).href,url);}catch{return null;}}).filter(Boolean))].slice(0,150);
  const declaredImage=[own[0]?.image].flat().find(v=>v&&typeof v==='object');
  const image_candidates=[],imageSeen=new Set();
  const addImage=(value,alt='')=>{
    const image=mediaLink(value,url);if(!image)return;
    if(imageSeen.has(image)){const previous=image_candidates.find(v=>v.url===image);if(previous&&!previous.alt)previous.alt=clean(alt).slice(0,200);return;}
    if(image_candidates.length>=3)return;
    const declared=mediaLink(declaredImage?.contentUrl??declaredImage?.url,url)===image;
    imageSeen.add(image);image_candidates.push({url:image,source_url:referenceUrl(url),alt:clean(alt).slice(0,200),
      credit:declared?clean(declaredImage?.creditText??declaredImage?.copyrightNotice??'').slice(0,240)||null:null,
      license_url:declared?mediaLink(declaredImage?.license,url):null,rights_status:'review_required'});
  };
  if(!restricted){
    addImage(meta['og:image']??declaredImage?.contentUrl??declaredImage?.url,meta['og:image:alt']);
    for(const n of bodyNodes.filter(n=>n.tagName==='img'&&visible(n))){const a=attrs(n);if(a.width&&Number(a.width)<320||a.height&&Number(a.height)<180)continue;addImage(a.src,a.alt);}
  }
  return {url:referenceUrl(url),title:title.slice(0,220),published_at:date&&Number.isFinite(+date)?date.toISOString():null,text,content_hash:hash(text),related_urls,image_candidates,doi:meta.citation_doi??null,extraction_method:'public_article',extraction_version:ARTICLE_EXTRACTION_VERSION,evidence_scope:restricted?'public_abstract':'public_article',snapshot_hash:hash(html)};
}

export function createArticleReader({download=getFeed,clock=Date.now}={}){
  const robots=new Map();
  return async function read(value,budget,{fallbackTitle='',fallbackDate=null}={}){
    if(/^https:\/\/(?:dx\.)?doi\.org\/10\.\d{4,9}\//i.test(value)){
      const doi=referenceUrl(value.replace('https://dx.doi.org/','https://doi.org/')),origin='https://doi.org';
      const request=async(url,options)=>{if(budget.used>=budget.max||clock()>budget.deadline)fail('research_cycle_limit');budget.used++;return download(url,['doi.org','www.doi.org'],{timeoutMs:Math.min(7000,Math.max(1,budget.deadline-clock())),...options});};
      let rules=robots.get(origin);
      if(!rules||rules.expires<clock()){
        const options={maxBytes:65536,statuses:[200,301,302,303,307,308,404,410],accept:'text/plain'};
        let r=await request(origin+'/robots.txt',options);
        if([301,302,303,307,308].includes(r.status)){
          // DOI's public robots file uses its official www alias. This single
          // exact redirect never authorizes another host, path or login flow.
          const target=referenceUrl(new URL(r.location,origin+'/robots.txt').href);
          if(target!=='https://www.doi.org/robots.txt')fail('research_robots_redirect');
          r=await request(target,{...options,statuses:[200,404,410]});
        }
        if(![200,404,410].includes(r.status))fail('research_robots_redirect');
        rules={text:r.status===200?r.body:'',expires:clock()+6*3600000};
        if(robots.size>=100)robots.delete(robots.keys().next().value);robots.set(origin,rules);
      }
      if(!robotsAllowed(rules.text,doi))fail('research_robots_disallowed');
      const result=await request(doi,{maxBytes:65536,statuses:[301,302,303,307,308],accept:'text/html'});
      const target=referenceUrl(new URL(result.location,doi).href);
      if(!primaryReference(referenceForUrl(target)))fail('research_reference_unregistered');
      const doc=await read(target,budget,{fallbackTitle,fallbackDate});return {...doc,doi:doc.doi??new URL(doi).pathname.slice(1)};
    }
    const reference=referenceForUrl(value);if(!reference)fail('research_reference_unregistered');
    let url=referenceUrl(value,reference);
    const request=async(target,options={})=>{
      if(budget.used>=budget.max||clock()>budget.deadline)fail('research_cycle_limit');budget.used++;
      return download(target,hostsFor(reference),{maxBytes:3145728,timeoutMs:Math.min(7000,Math.max(1,budget.deadline-clock())),accept:'text/html,application/xhtml+xml,text/plain',...options});
    };
    for(let redirects=0;redirects<=2;redirects++){
      const origin=new URL(url).origin;let rules=robots.get(origin);
      if(!rules||rules.expires<clock()){
        const r=await request(origin+'/robots.txt',{maxBytes:65536,statuses:[200,404,410]});
        rules={text:r.status===404||r.status===410?'':r.body,expires:clock()+6*3600000};
        if(robots.size>=100)robots.delete(robots.keys().next().value);robots.set(origin,rules);
      }
      if(!robotsAllowed(rules.text,url))fail('research_robots_disallowed');
      const result=await request(url,{statuses:[200,301,302,303,307,308]});
      if(result.status!==200){
        if(!result.location||redirects===2)fail('research_redirect');
        // A redirect is revalidated and DNS-pinned, never followed across publishers.
        url=referenceUrl(new URL(result.location,url).href,reference);continue;
      }
      if(result.contentType&&!/text\/html|application\/xhtml\+xml/i.test(result.contentType))fail('research_format_unsupported');
      if(/nosnippet|max-snippet\s*:\s*0/i.test(result.robots??''))fail('research_excerpt_disallowed');
      const article=extractArticle(result.body,url,{fallbackTitle,fallbackDate});
      return {...article,source_id:articleSource(reference).id,rights_reference:articleSource(reference).rights_reference};
    }
    fail('research_redirect');
  };
}

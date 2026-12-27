import Parser from 'rss-parser';
import {readFile,writeFile,rename} from 'node:fs/promises';
import {Blocked,CATEGORIES,fail,validatePolicy,comparisonReservationPolicy} from './policy.mjs';
import {allowedUrl,getFeed} from './http.mjs';
import {normalizeItem,cleanText} from './editorial.mjs';
import {dealTitle} from './deals.mjs';
import {DEFAULT_OPENAI_CONFIG,validateOpenAIConfig,apiOperationPolicy,API_FALLBACK_REASONS,GOOGLE_FALLBACK_REASONS} from './openai-routing.mjs';
import {focusedEditorial} from '../../make-it-fly-current/lib/blog/editorial-plan.mjs';
import {desksToReplenish} from './supply.mjs';
import {TABNEWS_AUTHOR_URL,tabNewsAuthorItems} from './tabnews-feed.mjs';

// Curated catalog (2026-11-30): official/primary channels plus independent
// outlets for the pair check. Sitemaps cover official newsrooms without RSS.
export const MAX_SOURCES=80;
export const SOURCE_TYPES=Object.freeze(['rss','sitemap','tabnews_author']);
// Sitemap entries carry only URL and lastmod: the slug is a provisional title,
// the item stays "discovered" (no feed text) and research reads the page.
export function sitemapItems(body,source){
  const items=[];
  for(const m of body.matchAll(/<url>([\s\S]*?)<\/url>/g)){
    const loc=m[1].match(/<loc>\s*([^<\s]+)\s*<\/loc>/)?.[1],lastmod=m[1].match(/<lastmod>\s*([^<\s]+)\s*<\/lastmod>/)?.[1];
    if(!loc||!lastmod)continue;let u;try{u=new URL(loc.replaceAll('&amp;','&'));}catch{continue;}
    if(!u.pathname.startsWith(source.path_prefix))continue;
    const slug=source.path_prefix==='/'?u.pathname.slice(1).replace(/\/$/,''):u.pathname.slice(source.path_prefix.length).replace(/\/$/,'');
    if(!slug||(source.path_prefix!=='/'&&slug.includes('/')))continue;
    const title=decodeURIComponent(slug.split('/').pop()||slug).replace(/[-_]+/g,' ').replace(/\s+/g,' ').trim();
    items.push({title:title.charAt(0).toUpperCase()+title.slice(1),link:u.href,isoDate:lastmod,guid:u.href});
  }
  return items;
}
export function validateSources(sources) {
  if(!Array.isArray(sources)||sources.length>MAX_SOURCES||new Set(sources.map(s=>s.id)).size!==sources.length)fail('invalid_sources');
  for(const s of sources){
    if(!/^[A-Z0-9_-]{1,40}$/.test(s.id??'') || typeof s.enabled!=='boolean' || typeof s.feed_content_approved!=='boolean'
      || !CATEGORIES[s.editoria] || !SOURCE_TYPES.includes(s.type) || !Number.isInteger(s.interval_minutes)||s.interval_minutes<60||s.interval_minutes>1440
      || (s.weight!==undefined&&(!Number.isInteger(s.weight)||s.weight<-50||s.weight>50))
      || (s.type==='sitemap'&&(typeof s.path_prefix!=='string'||!/^\/([a-z0-9/_-]{1,80}\/)?$/.test(s.path_prefix)))
      || (s.discovery_only!==undefined&&typeof s.discovery_only!=='boolean')
      || (s.discovery_only&&s.feed_content_approved)
      || (s.type==='tabnews_author'&&(s.url!==TABNEWS_AUTHOR_URL||s.discovery_only!==true||s.article_hosts?.length!==1))
      || !Array.isArray(s.article_hosts)||!s.article_hosts.length||s.article_hosts.some(h=>typeof h!=='string'||!/^[a-z0-9.-]+\.[a-z]+$/.test(h))
      || !Array.isArray(s.keywords)||s.keywords.length>30||s.keywords.some(x=>typeof x!=='string'||!x||x.length>100))fail('invalid_source');
    allowedUrl(s.url,s.article_hosts);
    if(s.enabled&&!s.collection_approval_reference)fail('collection_unapproved');
    if(s.feed_content_approved&&!s.rights_reference)fail('rights_unapproved');
  }
  return sources;
}
export async function loadConfig(directory) {
  const policy=validatePolicy(JSON.parse(await readFile(new URL('policy.json',directory),'utf8')));
  const sources=validateSources(JSON.parse(await readFile(new URL('sources.json',directory),'utf8')));
  const catalog=JSON.parse(await readFile(new URL('prices.json',directory),'utf8'));
  if(!Array.isArray(catalog)||catalog.length>10)fail('invalid_catalog');
  let openai=DEFAULT_OPENAI_CONFIG,openai_error=null;
  try{openai=validateOpenAIConfig(JSON.parse(await readFile(new URL('openai-text.json',directory),'utf8')));}
  catch(error){if(error.code!=='ENOENT')openai_error='openai_config_invalid';}
  return {policy,sources,catalog,openai,openai_error};
}
export function assertSafeFeedXml(body){
  if(typeof body!=='string'||Buffer.byteLength(body)>2*1024*1024)fail('unsafe_xml');
  const markers=/<!\[CDATA\[|<!--|<!DOCTYPE|<!ENTITY/gi;let match;
  while((match=markers.exec(body))){
    const end=match[0]==='<![CDATA['?']]>' : match[0]==='<!--'?'-->':null;
    if(!end)fail('unsafe_xml');
    const close=body.indexOf(end,markers.lastIndex);if(close<0)fail('unsafe_xml');
    markers.lastIndex=close+end.length;
  }
  // Parse the unchanged original. Declarations inside CDATA/comments are
  // literal article examples; executable DTD/entity declarations stay blocked.
  return body;
}
export async function collect({store,sources,download=getFeed,at=new Date()}) {
  const stats={sources:0,created:0,duplicate:0,failed:0};
  for(const source of validateSources(sources)){
    if(!source.enabled)continue;
    const state=await store.claimSource(source);if(!state)continue;
    stats.sources++;
    try{
      const json=source.type==='tabnews_author';
      const feed=await download(source.url,source.article_hosts,{etag:state.etag,lastModified:state.last_modified,
        ...(json?{accept:'application/json',maxBytes:65536}:{})});
      if(feed.notModified){await store.sourceResult(source.id,'not_modified');continue;}
      if(!json)assertSafeFeedXml(feed.body);
      const parsed=json?{items:tabNewsAuthorItems(feed.body)}:source.type==='sitemap'?{items:sitemapItems(feed.body,source)}:await new Parser().parseString(feed.body);
      // Limit the whole document by bytes before parsing; then inspect at most 20 recent items.
      const items=(parsed.items??[]).sort((a,b)=>Date.parse(b.isoDate??b.pubDate)-Date.parse(a.isoDate??a.pubDate)).slice(0,20);
      let dealsBlocked=0;const dealsSample=[];
      for(const item of items){
        const candidate=normalizeItem(item,source,at);
        if(candidate)stats[await store.ingest(candidate)]++;
        else if(item.title&&dealTitle(cleanText(item.title))){
          dealsBlocked++;
          if(dealsSample.length<3)dealsSample.push(cleanText(item.title));
        }
      }
      if(dealsBlocked>0)console.log(JSON.stringify({component:'blog-worker',event:'deals_blocked',source_id:source.id,count:dealsBlocked,sample:dealsSample}));
      await store.sourceResult(source.id,'ok',feed);
    }catch(error){stats.failed++;await store.sourceResult(source.id,'feed_error',{retryAfter:error.retryAfter});}
  }
  return stats;
}
const brasiliaTime=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export function apiGenerationWindow(value='06:00-09:55'){
  const parts=/^((?:[01]\d|2[0-3]):[0-5]\d)-((?:[01]\d|2[0-3]):[0-5]\d)$/.exec(value);
  if(!parts||parts[1]>=parts[2])fail('invalid_api_generation_window');
  const [,start,end]=parts;
  return {firstHour:Number(start.slice(0,2)),isOpen:(at=new Date())=>{
    const time=brasiliaTime.format(at);
    return time>=start&&time<end;
  }};
}

export async function tick({store,config,identity,provider,apiProvider,api,apiSelection,download,generationWindow}) {
  validatePolicy(config.policy);validateSources(config.sources);
  const apiOnly=!!apiSelection;
  await store.recover();
  const sources=store.syncPipeline?validateSources(await store.syncPipeline({...config,openai_runtime_ready:apiOnly?!!api:!!apiProvider,
    api_provider:apiOnly?api?.id??apiSelection:null},identity)):config.sources;
  let access;
  if(!apiOnly&&config.policy.provider==='google_subscription'&&config.policy.generation_enabled&&config.policy.google_automatic_access_validation_enabled){
    try{access=await store.revalidateGoogleAccess(config.policy,provider);}
    catch(error){access={status:'blocked',reason:error instanceof Blocked?error.code:'google_access_unavailable'};}
  }
  const command=store.claimCommand?await store.claimCommand():null;
  const storage=await store.maintenance();
  const collection=storage.capture_allowed?await collect({store,sources,download}):{sources:0,created:0,duplicate:0,failed:0,reason:'storage_cap'};
  // Expand preparation time only while the dated, owner-enabled recovery has capacity.
  const recovery=apiOnly&&!command&&focusedEditorial(config.policy)&&store.recoveryCapacity&&await store.recoveryCapacity()>10;
  const recoveryWindow=recovery?apiGenerationWindow('06:00-23:55'):null;
  const generationOpen=()=>!apiOnly||!!command||!generationWindow||generationWindow.isOpen()||!!recoveryWindow?.isOpen();
  let research={prepared:0};
  let replenishmentDesks=null;
  async function generate(){
    if(command?.kind==='collect')return {collection,generation:{status:'idle'}};
    if(!config.policy.generation_enabled)return {collection,generation:{status:'blocked',reason:'generation_disabled'}};
    if(config.policy.operator_commands_only && !command)return {collection,generation:{status:'idle',reason:'waiting_for_editor'}};
    if(!generationOpen())return {collection,generation:{status:'idle',reason:'outside_api_generation_window'}};
    if(apiOnly?!api:!provider&&!apiProvider)return {collection,generation:{status:'blocked',reason:'credentials_missing'}};
    const automaticEditorial=!command&&(apiOnly||config.policy.provider==='google_subscription')&&!config.policy.operator_commands_only;
    const protectReserve=automaticEditorial&&focusedEditorial(config.policy)&&!!store.editorialReserve;
    const options={...config,sources,identity,candidateId:command?.candidate_id??null,protectReserve};
    async function perform(method){
      const kind=method==='reserveComparison'?'comparison':method==='reserveImage'?'image':'text';
      if(apiOnly){
        if(!generationOpen())return {status:'idle',reason:'outside_api_generation_window'};
        let reservation;
        try{reservation=await api.reserve(store,method,options,kind);}
        catch(error){
          if(!(error instanceof Blocked))throw error;
          if(!command&&options.candidateId&&error.code==='input_limit'&&store.deferAutomaticWork)await store.deferAutomaticWork(options.candidateId,error.code);
          return {status:'blocked',reason:error.code,provider:api.id};
        }
        if(reservation.status!=='reserved')return reservation;
        if(!generationOpen()){
          const result=await store.finish(reservation,{outcome:'not_sent',reason:'outside_api_generation_window'});
          return {...result,provider:api.id};
        }
        let result;try{result=await api.dispatch(reservation);}catch{result={outcome:'unknown'};}
        return {...await store.finish(reservation,result),provider:api.id};
      }
      const optional=options.candidateId&&config.openai?.enabled&&config.policy.provider==='google_subscription';
      const order=optional?(kind==='text'?['api','google']:['google','api']):['google'];
      let fallbackReason=null,fallbackFrom=null;
      for(const lane of order){
        let reservation;
        const selected=lane==='api'?apiProvider:provider;
        try{
          if(!selected)fail('credentials_missing');
          if(lane==='api'){
            const circuit=await store.apiCircuit();if(circuit.blocked)fail(circuit.reason==='openai_disabled'?'openai_disabled':'openai_circuit_open');
            reservation=await store[method]({...options,policy:apiOperationPolicy(config.policy,config.openai,kind)});
          }else{
            if(access&&access.status!=='valid')fail(access.reason??'google_access_unverified');
            if(provider.preflight){const quota=await provider.preflight();if(store.observeQuota)await store.observeQuota(quota,'before');}
            reservation=await store[method](options);
          }
        }catch(error){
          if(!(error instanceof Blocked))throw error;
          const recoverable=(lane==='api'?API_FALLBACK_REASONS:GOOGLE_FALLBACK_REASONS).has(error.code);
          if(recoverable&&lane!==order.at(-1)){fallbackReason=error.code;fallbackFrom=lane==='api'?'openai_api':'google_subscription';continue;}
          if(!command&&options.candidateId&&error.code==='input_limit'&&store.deferAutomaticWork)await store.deferAutomaticWork(options.candidateId,error.code);
          return {status:'blocked',reason:error.code,...(fallbackReason?{fallback_from:fallbackFrom,fallback_reason:fallbackReason}:{})};
        }
        if(reservation.status!=='reserved')return reservation;
        let result;try{result=await selected(reservation);}catch{result={outcome:'unknown'};}
        const completed=await store.finish(reservation,result);
        // Only proof of zero generation permits a second provider. Uncertain
        // outcomes retain both the request and billing reservation for review.
        if(lane==='api'&&completed.status==='not_generated'&&API_FALLBACK_REASONS.has(completed.reason)&&lane!==order.at(-1)){
          fallbackReason=completed.reason;fallbackFrom='openai_api';continue;
        }
        if(lane==='google'&&provider.preflight&&store.observeQuota){try{await store.observeQuota(await provider.preflight(),'after');}catch{/* Durable settlement cannot trigger a retry. */}}
        return {...completed,...(fallbackReason?{fallback_from:fallbackFrom,fallback_reason:fallbackReason}:{}),...(lane==='api'?{provider:'openai_api'}:{})};
      }
    }
    const reserve=protectReserve?await store.editorialReserve():null;
    if(reserve)replenishmentDesks=desksToReplenish(reserve.stock);
    const workOptions={reserve,publicationReadyCovers:apiOnly,preferNews:apiOnly};
    let automatic=automaticEditorial&&store.nextAutomaticWork
      ?await store.nextAutomaticWork(config.policy,{...workOptions,allowText:!replenishmentDesks?.length}):null;
    if(!automatic&&automaticEditorial&&store.prepareAutomaticResearch&&(!reserve||replenishmentDesks.length)){
      let researchPolicy=config.policy,googleResearchError=null;
      try{
        if(apiOnly){await api.checkResearch(store);researchPolicy=api.researchPolicy();}
        else if(store.checkResearchBudget)await store.checkResearchBudget(comparisonReservationPolicy(config.policy));
      }
      catch(error){
        if(!(error instanceof Blocked))throw error;
        if(apiOnly||!GOOGLE_FALLBACK_REASONS.has(error.code))return {collection,research,generation:{status:'blocked',reason:error.code}};
        googleResearchError=error;
      }
      // A supplementary source must not disappear merely because its full,
      // protected context fits the free API but not the Google transport.
      // Planning never reserves a request; both dispatches still recheck caps.
      if(!apiOnly&&config.openai?.enabled&&config.openai.comparison_enabled&&apiProvider&&store.checkAPIResearchBudget){
        try{await store.checkAPIResearchBudget(config,identity);researchPolicy=apiOperationPolicy(config.policy,config.openai,'comparison');}
        catch(apiError){if(!(apiError instanceof Blocked))throw apiError;if(googleResearchError)return {collection,research,generation:{status:'blocked',reason:apiError.code}};}
      }else if(googleResearchError)return {collection,research,generation:{status:'blocked',reason:googleResearchError.code}};
      if(storage.capture_allowed)research=await store.prepareAutomaticResearch(researchPolicy,{replenishmentDesks,preferNews:apiOnly});
      automatic=store.nextAutomaticWork?await store.nextAutomaticWork(config.policy,workOptions):null;
    }
    if(automaticEditorial&&store.nextAutomaticWork&&!automatic){
      const reason=reserve&&replenishmentDesks.length?'editorial_reserve_refilling':'waiting_for_evidence';
      return {collection,research,generation:{status:'idle',reason}};
    }
    if(automatic){
      options.candidateId=automatic.candidateId;
      options.reserveRecheck=automatic.reserveRecheck===true;
    }
    const generation=await perform(automatic?.method??(command?.kind==='compare'?'reserveComparison':'reserve'));
    // At most one metered operation in an automatic tick. Pending covers have priority on the next tick.
    if(automatic)return {collection,research,generation};
    if(command?.kind==='compare')return {collection,generation};
    if(!config.policy.automatic_image_generation_enabled || !['draft','idle'].includes(generation.status))return {collection,generation};
    return {collection,research,generation,image:await perform('reserveImage')};
  }
  try{
    const generated=await generate();
    // Spend the single public research cycle on a publishable dossier first.
    // Discovery remains model-free when budgets are held, but cannot suppress
    // cached comparisons or consume a second network cycle after research.
    if(!command&&storage.capture_allowed&&config.policy.generation_enabled&&(apiOnly||config.policy.provider==='google_subscription')
      &&config.policy.automatic_explainers_enabled&&store.prepareRenewableResearch
      &&(!replenishmentDesks||replenishmentDesks.length)
      &&!research?.prepared&&!research?.requests&&['idle','blocked'].includes(generated.generation?.status)){
      let discovery;
      try{discovery=await store.prepareRenewableResearch(config.policy,{discoveryOnly:true,replenishmentDesks});}
      catch(error){discovery={prepared:0,kind:'reference_discovery',reason:error instanceof Blocked?error.code:'research_source_unavailable'};}
      if(discovery){research=discovery;generated.research=research;}
    }
    const publication=store.publishAutomatically?await store.publishAutomatically():null;
    const result=publication?{...generated,publication}:generated;
    if(store.recordAutomaticOutcome)await store.recordAutomaticOutcome(result);
    if(command)await store.completeCommand(command.id,result);
    return access?{...result,access}:result;
  }catch(error){
    if(command)await store.completeCommand(command.id,{generation:{status:'blocked',reason:'worker_error'}});
    throw error;
  }
}
export async function heartbeat(file,state) {
  await writeFile(file+'.tmp',JSON.stringify(state),{mode:0o600});await rename(file+'.tmp',file);
}
export async function healthy(file,at=Date.now()) {
  try{const state=JSON.parse(await readFile(file,'utf8')),age=at-Date.parse(state.at);return state.alive===true&&age>=0&&age<240000;}catch{return false;}
}

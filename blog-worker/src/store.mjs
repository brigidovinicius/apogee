import {readSignals,orderByInterest,searchIntent} from './search-console.mjs';
import {room,capacity} from './recovery.mjs';
import {automaticDossier,balancedResearchCandidates,nextResearchCandidate} from './automatic-research.mjs';
import {enrichResearch,enrichSelectedEvidence,researchPriority,defaultArticleReader} from './research-service.mjs';
import {timelyTechNews} from './source-discovery.mjs';
import {articleSource,referenceForUrl,ARTICLE_EXTRACTION_VERSION} from './article-research.mjs';
import {explainerCatalog,explainerId,explainerWindowOpen,nextExplainer,automaticExplainerDossier,explainerRecoveryEligible,explainerEvidenceHash,expandExplainerSources,editorialAttemptLimit,explainerSupply} from './explainers.mjs';
import {renewableExplainerPlans,storedExplainerPlans,nextReferenceDiscovery,substantiveGuide} from './replenishment.mjs';
import {apiOperationPolicy} from './openai-routing.mjs';
import {randomUUID} from 'node:crypto';
import {baselinePostIds,dailyDraftCap,topicAvailable,extraBatch,focusPool,focusedEditorial} from '../../make-it-fly-current/lib/blog/editorial-plan.mjs';
import {readFile} from 'node:fs/promises';
import {supplyStatus,desksToReplenish,canUseApprovedTopic} from './supply.mjs';
import {actualUsageCost,assertWindow,cycleCap,fail,hash,periodKeys,selectPrice,usageCost,validateGrant,validatePolicy,validateSubscription,validateSubscriptionBinding,subscriptionUsage,googleUsageLimits,freeCreditStatus,comparisonReservationPolicy} from './policy.mjs';
import {buildRequest,cacheKey,cmsDraft,validateArticle,ARTICLE_REPAIR_REASONS,SEO_GUIDELINES} from './editorial.mjs';
import {coverBrief,imageRequest,imageCost,imageUsageCost,selectImagePrice,validateWebp} from './images.mjs';
import {validateDossier,assessDossier,approvedEvidence,validateComparison,buildComparisonRequest,comparisonCacheKey,COMPARISON_PROMPT_VERSION,COMPARISON_FORMAT_ERRORS,isExplainer,scopeVerified,explainerOverlap,isEvidenceGapClaim,resolveComparisonQuotes} from './corroboration.mjs';

const priorityExplainers=explainerCatalog.filter(plan=>plan.priority);
const priorityExplainerKeys=priorityExplainers.map(plan=>plan.key);
function recheckFacts(document) {
  return [...new Map([...(document.previous_critical_claims??[]),...document.claims.filter(claim=>claim.critical)]
    .map(({id,text})=>[text,{id,text}])).values()];
}

export async function migrate(sql) {
  const sources=await Promise.all(['001-initial.sql','002-editorial-images.sql','003-google-subscription.sql','004-multisource.sql','005-automatic-research.sql','006-google-access.sql','007-article-research.sql','008-primary-corporate-references.sql','009-marketing-startups-references.sql','010-hybrid-explainers.sql','011-complete-reference-guides.sql','012-research-recovery.sql','013-hourly-publication.sql','014-ste-editorial-references.sql','015-research-provenance-kinds.sql','016-autonomous-evidence-recovery.sql','017-capped-openai-text.sql','018-renewable-editorial-queue.sql','019-resilient-free-credit-pipeline.sql','020-human-md-references.sql','021-curated-sources.sql','022-daily-morning-publication.sql','023-editorial-discovery-feeds.sql','024-bounded-recovery.sql'].map(f=>readFile(new URL('../sql/'+f,import.meta.url),'utf8')));
  return sql.begin(async tx=>{
    await tx`select pg_advisory_xact_lock(174911,601)`;
    const [{exists}]=await tx`select to_regclass('blog_worker.migration') is not null as exists`;
    const rows=exists?await tx`select version,sha256 from blog_worker.migration order by version`:[];
    if(rows.some((r,i)=>r.version!==i+1||r.sha256!==hash(sources[i]??''))||rows.length>sources.length)fail('migration_drift');
    if(rows.length===sources.length)return 'already_applied';
    const [{cms}]=await tx`select to_regclass('public.blog_post') is not null and to_regclass('public.blog_post_event') is not null as cms`;
    if(!cms)fail('cms_missing');
    for(let i=rows.length;i<sources.length;i++){
      await tx.unsafe(sources[i]);await tx`insert into blog_worker.migration(version,sha256) values(${i+1},${hash(sources[i])})`;
    }return 'applied';
  });
}
const scopeEditoria=d=>d.category==='ciencia'?'ciencia-espaco':d.category==='negocios'?'startups':d.subcategory==='ia'?'ia':'tecnologia';
const hybrid=p=>p?.editorial_pipeline==='google_multisource_v1';
const pendingRequest=async(tx,google)=>{
  const [pending]=await tx`select id from blog_worker.attempt where state='reserved' or (state='unknown'
    and not(${google} and provider='openai_api' and policy->>'editorial_pipeline' is not distinct from 'google_multisource_v1')) limit 1`;
  if(pending)fail('request_pending');
};
async function assertDraftAccess(tx){
  const [access]=await tx`select has_function_privilege(current_user,'blog_worker.import_draft(text,jsonb)','EXECUTE') as draft,
    has_function_privilege(current_user,'blog_worker.queue_cover(text,text,text,text)','EXECUTE') as queue,
    has_function_privilege(current_user,'blog_worker.import_cover(text,text)','EXECUTE') as cover`;
  if(!access.draft||!access.queue||!access.cover)fail('draft_import_unavailable');
}
export const n=value=>{const num=Number(value);if(!Number.isSafeInteger(num)||num<0)fail('invalid_ledger');return num;};
const benefit=row=>row?{...row.attestation,...row,provider_grant_id:row.id,amount_micro_usd:n(row.amount_micro_usd),remaining_micro_usd:n(row.remaining_micro_usd)}:null;
export async function lock(tx) {
  const [control]=await tx`select * from blog_worker.control where singleton=true for update`;
  if(!control)fail('control_missing');
  const [{at}]=await tx`select clock_timestamp() as at`;return {control,at};
}
export class Store {
  constructor(sql,{reserveReplenishBeforeMs}={}){
    this.sql=sql;
    this.reserveReplenishBeforeMs=reserveReplenishBeforeMs;
  }
  async openAICreditStatus(identity,sql=this.sql) {
    // Read only: no attestation, reservation, provider request or quota change.
    const rows=await sql`select * from blog_worker.benefit where starts_at<=now() and expires_at>now() and revoked_at is null`;
    return freeCreditStatus(rows.map(benefit),identity);
  }
  async apiCircuit(sql=this.sql){
    const [ready]=await sql`select to_regclass('blog_worker.openai_circuit') is not null as ready`;
    if(!ready.ready)return {blocked:true,reason:'openai_disabled'};
    return (await sql`select blocked,reason from blog_worker.openai_circuit where singleton`)[0];
  }
  async attestSubscription(record){
    return this.sql.begin(async tx=>{const {at}=await lock(tx);validateSubscription(record,at);
      await tx`insert into blog_worker.subscription(singleton,account_email,plan,verified_at,valid_until,attestation) values(true,${record.account_email},${record.plan},${record.verified_at},${record.valid_until},${tx.json(record)}) on conflict(singleton) do update set account_email=excluded.account_email,plan=excluded.plan,verified_at=excluded.verified_at,valid_until=excluded.valid_until,attestation=excluded.attestation`;
      return {status:'subscription_verified',valid_until:record.valid_until};});
  }
  async revalidateGoogleAccess(policy,provider){
    if(!provider?.verifyAccess||!provider.clientSha256)return {status:'blocked',reason:'google_access_unverified'};
    const [{result:claim}]=await this.sql`select blog_worker.claim_google_access(${policy.google_account_email},${provider.clientSha256}) as result`;
    if(claim.status!=='claimed')return claim;
    let receipt;
    try{receipt=await provider.verifyAccess();}catch(error){receipt={ok:false,reason:error instanceof Error?error.code:'google_access_unavailable'};}
    try{
      const [{result}]=await this.sql`select blog_worker.settle_google_access(${claim.claim_id},${this.sql.json(receipt)}) as result`;
      return result;
    }catch{
      const [{result}]=await this.sql`select blog_worker.settle_google_access(${claim.claim_id},${this.sql.json({ok:false,reason:'google_access_unavailable'})}) as result`;
      return result;
    }
  }
  async attestGrant(g,identity) {
    return this.sql.begin(async tx=>{
      const {at}=await lock(tx);validateGrant(g,at,identity);
      const [old]=await tx`select * from blog_worker.benefit where id=${g.provider_grant_id}`;
      if(old && (old.organization_id!==g.organization_id||old.project_id!==g.project_id||n(old.amount_micro_usd)!==g.amount_micro_usd
        || +old.starts_at!==Date.parse(g.starts_at)||+old.expires_at!==Date.parse(g.expires_at)||old.revoked_at))fail('immutable_grant');
      const overlaps=await tx`select id from blog_worker.benefit where id<>${g.provider_grant_id}
        and starts_at<${g.expires_at} and expires_at>${g.starts_at}`;
      if(overlaps.length)fail('overlapping_cycle');
      await tx`insert into blog_worker.benefit(id,organization_id,project_id,starts_at,expires_at,amount_micro_usd,remaining_micro_usd,verified_at,attestation)
        values(${g.provider_grant_id},${g.organization_id},${g.project_id},${g.starts_at},${g.expires_at},${g.amount_micro_usd},${g.remaining_micro_usd},${g.verified_at},${tx.json(g)})
        on conflict(id) do update set remaining_micro_usd=excluded.remaining_micro_usd,verified_at=excluded.verified_at,attestation=excluded.attestation`;
      return {status:'grant_recorded',id:g.provider_grant_id};
    });
  }
  async claimSource(source) {
    await this.sql`insert into blog_worker.source_state(id) values(${source.id}) on conflict do nothing`;
    const [state]=await this.sql`update blog_worker.source_state set next_due_at=now()+(${source.interval_minutes}*interval '1 minute')
      where id=${source.id} and next_due_at<=now() returning *`;
    return state??null;
  }
  async sourceResult(id,result,headers={}) {
    await this.sql`update blog_worker.source_state set last_collected_at=now(),last_result=${result},
      etag=coalesce(${headers.etag??null},etag),last_modified=coalesce(${headers.lastModified??null},last_modified),
      failures=case when ${result}='feed_error' then least(20,failures+1) else 0 end,
      next_due_at=case when ${result}='feed_error' then greatest(next_due_at,
        now()+least(86400,3600*power(2,failures))*interval '1 second',
        now()+${Math.min(604800,Math.max(0,Number.isSafeInteger(headers.retryAfter)?headers.retryAfter:0))}*interval '1 second') else next_due_at end where id=${id}`;
  }
  async observeQuota(group,stage) {
    const fractions=group?.buckets?.map(b=>b.remaining_fraction);
    if(!fractions?.length||fractions.some(v=>typeof v!=='number'||!Number.isFinite(v)||v<0||v>1))fail('google_quota_unavailable');
    await this.sql`insert into blog_worker.quota_observation(stage,minimum_fraction) values(${stage},${Math.min(...fractions)})`;
  }
  async maintenance() {
    await this.sql`delete from blog_worker.quota_observation where created_at<now()-interval '90 days'`;

    // A dossier's complete source snapshot is production history, never a disposable cache.
    await this.sql`delete from blog_worker.captured_document where id in (
      select d.id from blog_worker.captured_document d where d.captured_at<now()-interval '30 days'
      and not exists(select 1 from blog_worker.dossier_version v,jsonb_array_elements(v.document->'documents') e where e->>'capture_id'=d.id) limit 200)`;
    // Only disposable, never-generated candidates. Evidence supporting any attempt/draft stays intact.
    await this.sql`update blog_worker.candidate set evidence='[]'::jsonb,status='held',reason='retention'
      where id in (select c.id from blog_worker.candidate c where c.created_at<now()-interval '30 days'
        and c.post_id is null and c.evidence<>'[]'::jsonb and not exists(select 1 from blog_worker.dossier_version v where v.candidate_id=c.id) and not exists(select 1 from blog_worker.attempt a where a.candidate_id=c.id) limit 200)`;
    await this.sql`delete from blog_worker.candidate where id in
      (select c.id from blog_worker.candidate c where c.created_at<now()-interval '180 days' and c.post_id is null and not exists(select 1 from blog_worker.dossier_version v where v.candidate_id=c.id)
        and not exists(select 1 from blog_worker.attempt a where a.candidate_id=c.id) limit 200)`;
    const [{bytes}]=await this.sql`select coalesce(sum(pg_total_relation_size(c.oid)),0)::text as bytes
      from pg_class c join pg_namespace s on s.oid=c.relnamespace where s.nspname='blog_worker' and c.relkind='r'`;
    return {bytes:n(bytes),capture_allowed:n(bytes)<1073741824};
  }
  async ingest(c) {
    return this.sql.begin(async tx=>{
      const inserted=await tx`insert into blog_worker.candidate(id,source_id,guid,url,event_key,title,editoria,score,published_at,evidence,evidence_hash,status,artifact)
        values(${c.id},${c.source_id},${c.guid},${c.url},${c.event_key},${c.title},${c.editoria},${c.score},${c.published_at},${tx.json(c.evidence)},${c.evidence_hash},${c.status},${c.artifact?tx.json(c.artifact):null}) on conflict do nothing returning id`;
      const [parent]=await tx`select id from blog_worker.candidate where id=${c.id} or event_key=${c.event_key} order by case when id=${c.id} then 0 else 1 end limit 1`;
      const [previousRSS]=!inserted.length&&parent&&!c.evidence.some(e=>e.extraction_method==='public_article')?await tx`select document from blog_worker.captured_document where candidate_id=${parent.id} and source_id=${c.source_id} and document->>'extraction_method' is distinct from 'public_article' order by captured_at desc,id limit 1`:[];
      if(parent)for(const e of c.evidence)await tx`insert into blog_worker.captured_document(id,candidate_id,source_id,url,snapshot_hash,document)
        values(${hash(e)},${parent.id},${c.source_id},${e.url},${hash(e)},${tx.json(e)}) on conflict do nothing`;
      if(inserted.length)return 'created';
      // Preserve dossiers already used by a reservation or reviewed draft. Changed evidence requires human assessment.
      const [current]=await tx`select * from blog_worker.candidate where id=${c.id} for update`;
      if(current && current.source_id!==c.source_id)return 'duplicate'; // Preserve curated input while retaining the raw snapshot.
      if(current?.artifact?.discovery&&c.artifact?.discovery){
        await tx`update blog_worker.candidate
          set artifact=jsonb_set(artifact,'{discovery}',${tx.json(c.artifact.discovery)}::jsonb)
          where id=${c.id} and artifact->'discovery' is distinct from ${tx.json(c.artifact.discovery)}::jsonb`;
        return 'duplicate';
      }
      if(current?.evidence.some(e=>e.extraction_method==='public_article')&&!c.evidence.some(e=>e.extraction_method==='public_article')){
        // Summaries cannot replace full article evidence. A changed RSS snapshot
        // still fences every dependent dossier, preserving the original captures.
        const factual=e=>e.map(({related_urls,...document})=>document);
        if(previousRSS&&hash(factual([previousRSS.document]))!==hash(factual(c.evidence)))await tx`update blog_worker.candidate p set reason='source_changed_after_reservation',status=case when p.post_id is null then 'held' else p.status end
          where p.id=${current.id} or exists(select 1 from blog_worker.dossier_version v,jsonb_array_elements(v.document->'documents') d where v.candidate_id=p.id and d->>'url'=${c.url})`;
        return 'duplicate';
      }
      if(current && current.evidence_hash!==c.evidence_hash){
        const factual=e=>e.map(({related_urls,...document})=>document);
        if(hash(factual(current.evidence))===hash(factual(c.evidence)))return 'duplicate';
        const [used]=await tx`select id from blog_worker.attempt where candidate_id=${c.id} limit 1`;
        const [dossier]=await tx`select revision from blog_worker.dossier_version where candidate_id=${c.id} limit 1`;
        if(!used && !dossier && current.source_id===c.source_id)await tx`update blog_worker.candidate set evidence=${tx.json(c.evidence)},evidence_hash=${c.evidence_hash},status=${c.status} where id=${c.id}`;
        else await tx`update blog_worker.candidate set evidence=${tx.json(c.evidence)},evidence_hash=${c.evidence_hash},reason='source_changed_after_reservation' where id=${c.id}`;
      }
      return 'duplicate';
    });
  }
  async recover() {
    return this.sql.begin(async tx=>{
      await lock(tx);
      const stale=await tx`update blog_worker.attempt set state='unknown',reason='worker_interrupted' where state='reserved' and created_at<now()-interval '5 minutes' returning candidate_id,policy`;
      if(stale.length){
        if(stale.some(r=>!hybrid(r.policy)))await tx`update blog_worker.control set paused=true,reason='unknown_charge',updated_at=now() where singleton=true`;
        if(stale.some(r=>hybrid(r.policy)))await tx`select blog_worker.block_openai('unknown_charge')`;
        await tx`update blog_worker.candidate set status='held',reason='unknown_charge' where id in ${tx(stale.map(r=>r.candidate_id))}`;
        await tx`update blog_worker.image_job set state='held',reason='unknown_charge',updated_at=now() where state='reserved' and candidate_id in ${tx(stale.map(r=>r.candidate_id))}`;
      }
      return stale.length;
    });
  }
  async researchCandidate(url){const [c]=await this.sql`select * from blog_worker.candidate where url=${url} and content_kind='news'`;return c;}
  async captureResearchDocument(candidate,document){
    return this.sql.begin(async tx=>{
      const [approved]=await tx`select definition from blog_worker.research_reference where id=${document.source_id} and definition->>'enabled'='true' and definition->>'content_approved'='true'`;
      if(!approved)fail('research_reference_unapproved');
      const u=new URL(document.url);if(u.protocol!=='https:'||u.username||u.password||!approved.definition.article_hosts.includes(u.hostname)||(approved.definition.allowed_urls&&!approved.definition.allowed_urls.includes(document.url)))fail('research_reference_unapproved');
      const [c]=await tx`select * from blog_worker.candidate where id=${candidate.id} for update`;if(!c)return false;
      await tx`insert into blog_worker.captured_document(id,candidate_id,source_id,url,snapshot_hash,document)
        values(${hash(document)},${c.id},${document.source_id},${document.url},${hash(document)},${tx.json(document)}) on conflict do nothing`;
      if(c.url===document.url&&!c.post_id&&!c.first_attempt_day){
        const evidence=[{id:'E1',...document}];
        await tx`update blog_worker.candidate set evidence=${tx.json(evidence)},evidence_hash=${hash(evidence)}
          where id=${c.id} and not exists(select 1 from blog_worker.dossier_version where candidate_id=${c.id}) and not exists(select 1 from blog_worker.attempt where candidate_id=${c.id})`;
      }return true;
    });
  }
  async researchProgress(id,progress){
    const {day}=periodKeys(new Date());
    // Only bounded operational metadata is mutable; captured texts and dossier history are immutable.
    await this.sql`update blog_worker.candidate c set artifact=jsonb_set(coalesce(artifact,'{}'::jsonb),'{research}',
      jsonb_strip_nulls(jsonb_build_object('source_discovery',c.artifact->'research'->'source_discovery','plan',c.artifact->'research'->'plan')) || ${this.sql.json({...progress,day,at:new Date().toISOString()})}::jsonb)
      where c.id=${id} and c.post_id is null and c.reason is distinct from 'operator_hold' and c.reason is distinct from 'retention'
      and c.reason is distinct from 'source_changed_after_reservation'
      and not exists(select 1 from blog_worker.attempt where candidate_id=c.id and (kind='text' or state in ('reserved','unknown')))`;
  }
  async productionUsage(tx=this.sql,at=new Date(),policy=null){
    const {day,week}=periodKeys(at);
    const baseline=baselinePostIds(policy,at);
    return tx`select d.document->>'category' as category,d.document->>'subcategory' as subcategory,
      count(*) filter(where a.day=${day}::date)::int as day,count(*) filter(where a.week=${week}::date)::int as week,
      count(*) filter(where a.day=${day}::date and a.written_post_id=any(${baseline}::int[]))::int as baseline_day
      from (select distinct on (t.candidate_id) t.*,c.post_id as written_post_id from blog_worker.attempt t
        join blog_worker.candidate c on c.id=t.candidate_id
        where t.kind='text' and ((c.post_id is not null and t.state='confirmed' and t.reason is null)
          or (c.post_id is null and (t.state='reserved' or (t.state='unknown' and not(t.provider='openai_api' and t.policy->>'editorial_pipeline' is not distinct from 'google_multisource_v1')))))
        order by t.candidate_id,t.finished_at desc nulls first,t.ordinal desc) a
      join blog_worker.dossier_version d on d.candidate_id=a.candidate_id and d.revision=a.dossier_revision
      group by 1,2`;
  }
  async checkResearchBudget(policy){
    return this.sql.begin(async tx=>{const {control,at}=await lock(tx);if(control.paused)fail('paused');await subscriptionBudget(tx,policy,at);});
  }
  async checkAPIResearchBudget({policy,catalog,openai},identity){
    const p=apiOperationPolicy(policy,openai,'comparison');
    return this.sql.begin(async tx=>{
      const {at,control}=await lock(tx);if(control.paused)fail('paused');
      const circuit=await this.apiCircuit(tx);if(circuit.blocked)fail('openai_circuit_open');
      selectPrice(catalog,p,at);const eligible=await this.openAICreditStatus(identity,tx);if(!eligible.eligible)fail(eligible.reason);
      const [{spent}]=await tx`select coalesce(sum(coalesce(charged_micro_usd,reserved_micro_usd)),0) as spent from blog_worker.attempt where day=${periodKeys(at).day}::date`;
      if(n(spent)>=p.daily_budget_micro_usd_cap)fail('daily_budget');
    });
  }
  async prepareAutomaticExplainer(policy,{read=defaultArticleReader,plans=explainerCatalog,at=new Date(),replenishmentDesks=null}={}){
    plans=orderByInterest(plans,readSignals(at));
    if(replenishmentDesks)plans=plans.filter(plan=>replenishmentDesks.includes(focusPool(plan)));
    if(!plans.length||!explainerWindowOpen(policy,at))return null;
    const [control]=await this.sql`select paused from blog_worker.control where singleton=true`;
    if(control?.paused)return null;
    const usage=replenishmentDesks?[]:await this.productionUsage(this.sql,at,policy);
    const existing=await this.sql`select c.id,c.explainer_key,c.post_id,c.first_attempt_day,c.reason,c.artifact,
      v.document,v.assessment,v.revision is not null as has_dossier,
      (select count(*)::int from blog_worker.attempt a where a.candidate_id=c.id and a.kind in ('text','comparison')) as attempts,
      (select count(*)::int from blog_worker.attempt a where a.candidate_id=c.id and a.kind='comparison') as comparisons,
      (select count(*)::int from blog_worker.attempt a where a.candidate_id=c.id and a.kind='comparison' and a.state='confirmed' and a.reason=any(${COMPARISON_FORMAT_ERRORS}::text[])) as format_failures,
      exists(select 1 from blog_worker.attempt a where a.candidate_id=c.id and a.kind='text') as text_attempts,
      exists(select 1 from blog_worker.attempt a where a.candidate_id=c.id and a.state in ('reserved','unknown')) as pending
      from blog_worker.candidate c left join lateral(select * from blog_worker.dossier_version where candidate_id=c.id order by revision desc limit 1)v on true where c.explainer_key=any(${plans.map(plan=>plan.key)}::text[])`;
    const researched=new Set(existing.filter(candidate=>candidate.has_dossier).map(candidate=>candidate.explainer_key));
    const freshPlans=replenishmentDesks?plans.filter(plan=>!researched.has(plan.key)):[];
    let plan=nextExplainer(freshPlans,usage,existing,at,policy)??nextExplainer(plans,usage,existing,at,policy);
    if(!plan)return null;
    const id=explainerId(plan),source=articleSource(referenceForUrl(plan.urls[0])),previous=existing.find(c=>c.id===id),recovering=explainerRecoveryEligible(previous);
    // Planning time is distinct from the actual source publication dates kept
    // in the immutable captured documents and the final references.
    await this.sql`insert into blog_worker.candidate(id,source_id,guid,url,event_key,title,editoria,score,published_at,evidence,evidence_hash,status,content_kind,explainer_key)
      values(${id},${source.id},${id},${plan.urls[0]},${hash('explainer:'+plan.key)},${plan.question},${scopeEditoria(plan)},45,${at},'[]'::jsonb,${hash([])},'discovered','explainer',${plan.key}) on conflict do nothing`;
    const [candidate]=await this.sql`select * from blog_worker.candidate where id=${id}`;
    if(plan.key.startsWith('auto-'))await this.researchProgress(id,{plan,topic:{category:plan.category,subcategory:plan.subcategory},kind:'explainer',stage:'renewable_plan_selected'});
    const cacheUrls=[...new Set([...plan.urls,...(plan.additional_sources??[]).map(s=>s.url)])];
    const rows=await this.sql`select id as capture_id,source_id,document,captured_at from blog_worker.captured_document
      where (url=any(${cacheUrls}::text[]) or document->>'requested_url'=any(${cacheUrls}::text[])) and captured_at>now()-interval '24 hours' order by captured_at desc`;
    const captures=rows.map(r=>({...r.document,capture_id:r.capture_id,source_id:r.source_id,captured_at:r.captured_at}));
    const requiredUrls=[...plan.urls];if(recovering)plan=expandExplainerSources(plan,captures);
    const unavailable=[];
    const budget={used:0,max:8,deadline:Date.now()+30000};let reason='explainer_sources_missing';
    try{
      for(const url of plan.urls){
        if(captures.some(d=>(d.url===url||d.requested_url===url)&&d.extraction_version===ARTICLE_EXTRACTION_VERSION&&Date.parse(d.checked_at??d.captured_at)<=+at&&+at-Date.parse(d.checked_at??d.captured_at)<86400000))continue;
        try{
          const doc={...await read(url,budget),requested_url:url,checked_at:new Date().toISOString()};
          await this.captureResearchDocument(candidate,doc);captures.unshift({...doc,capture_id:hash(doc)});
        }catch(error){if(requiredUrls.includes(url))throw error;unavailable.push({url,reason:error.code??'research_source_unavailable'});}
      }
      if(recovering){const retained=plan.urls.map((url,i)=>({url,provenance:plan.provenance[i]})).filter(v=>requiredUrls.includes(v.url)||captures.some(c=>c.url===v.url||c.requested_url===v.url));plan={...plan,urls:retained.map(v=>v.url),provenance:retained.map(v=>v.provenance)};}
      const own=captures.find(d=>d.url===plan.urls[0]||d.requested_url===plan.urls[0]);
      if(own&&!recovering){
        const primary=Object.fromEntries(Object.entries(own).filter(([key])=>!['capture_id','captured_at'].includes(key))),evidence=[{id:'E1',...primary}];
        await this.sql`update blog_worker.candidate c set url=${own.url},source_id=${own.source_id},evidence=${this.sql.json(evidence)},evidence_hash=${hash(evidence)}
          where c.id=${id} and c.post_id is null and c.first_attempt_day is null and c.reason is distinct from 'operator_hold' and c.reason is distinct from 'source_changed_after_reservation'
          and not exists(select 1 from blog_worker.dossier_version where candidate_id=c.id)`;
      }
      const [current]=await this.sql`select * from blog_worker.candidate where id=${id}`;
      const unchangedCaptures=recovering&&plan.urls.length===previous.document.documents.length&&plan.urls.every((url,i)=>{const old=previous.document.documents[i],current=captures.find(d=>d.url===url||d.requested_url===url);return old.url===url&&current?.capture_id===old.capture_id;});
      const document=unchangedCaptures?null:automaticExplainerDossier(plan,captures,policy,new Date(),{
        previousCriticalClaims:recovering?previous.document.claims.filter(c=>c.critical&&!isEvidenceGapClaim(c.text)).map(({id,text})=>({id,text})):[],
        previousUnresolvedClaims:recovering?(previous.assessment.claims??[]).filter(c=>c.status!=='convergent'&&!isEvidenceGapClaim(c.text)).map(({id,text,critical})=>({id,text,critical})):[],
        previousDocuments:recovering&&plan.urls.length>previous.document.documents.length?previous.document.documents:[]});
      if(unchangedCaptures||recovering&&document&&explainerEvidenceHash(document)===explainerEvidenceHash(previous.document))reason='research_evidence_unchanged';
      else
      if(document&&(await this.sql`select blog_worker.prepare_automatic_research(${id},${this.sql.json(document)},${current.evidence_hash}) as prepared`)[0].prepared)return {prepared:1,kind:'explainer',requests:budget.used,...(recovering?{recovery:true,unavailable_sources:unavailable}:{})};
    }catch(error){reason=error.code??'research_source_unavailable';}
    const {day}=periodKeys(at),tries=candidate.artifact?.research?.day===day?Number(candidate.artifact.research.tries??0)+1:1;
    await this.researchProgress(id,{stage:reason,topic:{category:plan.category,subcategory:plan.subcategory},kind:'explainer',tries,
      ...(recovering?{recovery_day:day,recovery_tries:candidate.artifact?.research?.recovery_day===day?Number(candidate.artifact.research.recovery_tries??0)+1:1}:{}),next_at:new Date(+at+3600000).toISOString()});
    return {prepared:0,kind:'explainer',reason,requests:budget.used};
  }
  async prepareRenewableResearch(policy,{read=defaultArticleReader,at=new Date(),discoveryOnly=false,allowDiscovery=true,replenishmentDesks=null,expandSubjects=false}={}){
    if(!policy.automatic_explainers_enabled)return null;
    const [control]=await this.sql`select paused from blog_worker.control where singleton=true`;if(control?.paused)return null;
    const usage=replenishmentDesks?[]:await this.productionUsage(this.sql,at,policy);
    const stored=discoveryOnly?[]:await this.sql`select explainer_key,artifact from blog_worker.candidate where content_kind='explainer' and post_id is null and explainer_key like 'auto-%' order by created_at desc limit 200`;
    const approved=await this.sql`select id,definition from blog_worker.research_reference where definition->>'enabled'='true' and definition->>'content_approved'='true'`;
    const definitions=new Map(approved.map(row=>[row.id,row.definition]));
    const permitted=url=>{
      const ref=referenceForUrl(url);
      const definition=ref&&definitions.get('ARTICLE_'+ref.id);
      return !!definition&&(!definition.allowed_urls||definition.allowed_urls.includes(url));
    };
    const blocked=await this.sql`select distinct doc->>'url' as url from blog_worker.dossier_version v join blog_worker.candidate c on c.id=v.candidate_id cross join lateral jsonb_array_elements(v.document->'documents') doc
      where c.post_id is not null or c.reason in ('operator_hold','source_changed_after_reservation','retention') or exists(select 1 from blog_worker.attempt a where a.candidate_id=c.id)
      union select c.url from blog_worker.candidate c where c.post_id is not null or c.reason in ('operator_hold','source_changed_after_reservation','retention') or exists(select 1 from blog_worker.attempt a where a.candidate_id=c.id)`;
    const held=await this.sql`select distinct doc->>'url' as url from blog_worker.dossier_version v join blog_worker.candidate c on c.id=v.candidate_id cross join lateral jsonb_array_elements(v.document->'documents') doc
      where c.reason in ('operator_hold','source_changed_after_reservation','retention') or (c.content_kind='news' and exists(select 1 from blog_worker.attempt a where a.candidate_id=c.id))
      union select c.url from blog_worker.candidate c where c.reason in ('operator_hold','source_changed_after_reservation','retention') or (c.content_kind='news' and exists(select 1 from blog_worker.attempt a where a.candidate_id=c.id))`;
    const rows=await this.sql`with latest as (
      select distinct on(d.url) d.id,d.source_id,d.captured_at from blog_worker.captured_document d
      join blog_worker.research_reference r on r.id=d.source_id where r.definition->>'enabled'='true' and r.definition->>'content_approved'='true'
      and d.document->>'extraction_method'='public_article' order by d.url,d.captured_at desc,d.id
    ), ranked as (
      select id,captured_at,row_number() over(partition by source_id order by captured_at desc,id) as source_rank from latest
      order by source_rank,captured_at desc,id limit ${discoveryOnly?1200:3200}
    )
    select d.id as capture_id,d.candidate_id,d.source_id,
      case when ${discoveryOnly} then d.document else
        -- A planning pass that can fall back to discovery still needs the observed links.
        (case when ${allowDiscovery} then d.document else d.document-'related_urls' end - 'text')
        ||jsonb_build_object('text',left(d.document->>'text',3000)) end as document,d.captured_at
    from ranked join blog_worker.captured_document d on d.id=ranked.id
    order by ranked.source_rank,ranked.captured_at desc,ranked.id`;
    const captures=rows.map(r=>({...r.document,capture_id:r.capture_id,candidate_id:r.candidate_id,source_id:r.source_id,captured_at:r.captured_at}));
    const existing=discoveryOnly?[]:await this.sql`select explainer_key,artifact from blog_worker.candidate where content_kind='explainer'`;
    // Used guides may be supporting context for a different, never-used primary
    // URL. Holds and rejected news stay excluded; native claim overlap still
    // rejects recycling prior material, and prior dossiers remain immutable.
    const failedTopics=discoveryOnly?[]:await this.sql`select case when v.document->>'category'='negocios' then 'negocios' when v.document->>'subcategory'='ia' then 'ia' else 'tecnologia' end as pool,count(*)::int as failed
      from blog_worker.candidate c join lateral(select document,assessment from blog_worker.dossier_version where candidate_id=c.id order by revision desc limit 1)v on true
      where c.explainer_key like 'auto-%' and c.post_id is null and v.assessment->>'eligible'='false'
        and exists(select 1 from blog_worker.attempt a where a.candidate_id=c.id and a.kind='comparison' and a.day=${periodKeys(at).day}::date and a.state='confirmed' and not coalesce(a.usage->>'not_generated'='true',false)) group by 1`;
    const options={expandSubjects,blockedUrls:held.map(r=>r.url),seedBlockedUrls:blocked.map(r=>r.url),existing,usage,failedTopics,policy,at,replenishmentDesks,approvedReferenceIds:approved.map(r=>r.id)};
    // These previews are for matching only. prepareAutomaticExplainer reads the
    // full approved snapshots separately and rechecks freshness before drafting.
    // Never let stale failed plans starve fresh, independently sourced topics.
    const plans=discoveryOnly?[]:[...renewableExplainerPlans(captures,{...options,allowRefresh:true}),...storedExplainerPlans(stored)].filter(p=>p.urls.every(url=>permitted(url)&&substantiveGuide(captures.find(d=>d.url===url||d.requested_url===url)??{url,title:''})))
      .map(p=>({...p,...(p.additional_sources?{additional_sources:p.additional_sources.filter(s=>permitted(s.url))}:{})}));
    if(!discoveryOnly&&explainerWindowOpen(policy,at)&&plans.length){const result=await this.prepareAutomaticExplainer(policy,{read,plans,at,replenishmentDesks});if(result)return {...result,renewable:true};}
    if(!allowDiscovery)return null;
    // A durable two-minute interval shares the tick's one bounded HTTP cycle.
    // Restarting cannot reset failures, cooldowns, already-used URLs or holds.
    const [recent]=await this.sql`select exists(select 1 from blog_worker.reference_discovery where attempted_at>${new Date(+at-120000)}) as busy`;
    if(recent.busy)return null;
    const nonArticleReasons=['research_format_unsupported','invalid_reference_url'];
    const attempted=await this.sql`select url from blog_worker.reference_discovery where next_at>${at}
      or (reason=any(${nonArticleReasons}::text[]) and attempted_at>${new Date(+at-7*86400000)})`;
    const recentCaptures=replenishmentDesks
      ?await this.sql`select url from blog_worker.reference_discovery
        where state='captured' and attempted_at>${new Date(+at-86400000)} and attempted_at<=${at}`
      :null;
    const selected=nextReferenceDiscovery(captures,{...options,isApproved:permitted,
      attemptedUrls:attempted.map(r=>r.url),recentCaptureUrls:recentCaptures?.map(r=>r.url)});if(!selected)return null;
    const parent=captures.find(d=>d.url===selected.parent_url);if(!parent?.candidate_id)return null;
    const claimed=await this.sql.begin(async tx=>{
      const {control}=await lock(tx);if(control.paused)return [];
      const [recent]=await tx`select exists(select 1 from blog_worker.reference_discovery where attempted_at>${new Date(+at-120000)}) as busy`;
      if(recent.busy)return [];
      return tx`insert into blog_worker.reference_discovery(url,parent_url,attempted_at,next_at,state) values(${selected.url},${selected.parent_url},${at},${new Date(+at+3600000)},'reading')
        on conflict(url) do update set attempted_at=excluded.attempted_at,next_at=excluded.next_at,state='reading',reason=null where blog_worker.reference_discovery.next_at<=${at} returning url`;
    });
    if(!claimed.length)return null;
    const budget={used:0,max:8,deadline:Date.now()+30000};let reason=null;
    try{
      const doc={...await read(selected.url,budget),requested_url:selected.url,checked_at:new Date().toISOString()};
      if(!await this.captureResearchDocument({id:parent.candidate_id},doc))fail('research_parent_missing');
      await this.sql`update blog_worker.reference_discovery set state='captured',next_at=${new Date(+at+7*86400000)} where url=${selected.url}`;
    }catch(error){
      reason=error.code??'research_source_unavailable';
      const nextAt=new Date(+at+(nonArticleReasons.includes(reason)?7*86400000:3600000));
      await this.sql`update blog_worker.reference_discovery set state='held',reason=${reason},next_at=${nextAt} where url=${selected.url}`;
    }
    return {prepared:0,kind:'reference_discovery',renewable:true,reason:reason??'reference_captured',requests:budget.used};
  }
  async prepareAutomaticNewsRecovery(policy,{read=defaultArticleReader,at=new Date(),replenishmentDesks=null}={}){
    const usage=replenishmentDesks?[]:await this.productionUsage(this.sql,at,policy);
    const rows=await this.sql`select c.*,v.document,v.assessment,v.revision is not null as has_dossier,
      (select count(*)::int from blog_worker.attempt a where a.candidate_id=c.id and a.kind in ('text','comparison')) as attempts,
      (select count(*)::int from blog_worker.attempt a where a.candidate_id=c.id and a.kind='comparison') as comparisons,
      (select count(*)::int from blog_worker.attempt a where a.candidate_id=c.id and a.kind='comparison' and a.state='confirmed' and a.reason=any(${COMPARISON_FORMAT_ERRORS}::text[])) as format_failures,
      exists(select 1 from blog_worker.attempt a where a.candidate_id=c.id and a.kind='text') as text_attempts,
      exists(select 1 from blog_worker.attempt a where a.candidate_id=c.id and a.state in ('reserved','unknown')) as pending
      from blog_worker.candidate c join lateral(select * from blog_worker.dossier_version where candidate_id=c.id order by revision desc limit 1)v on true
      where c.content_kind='news' and c.post_id is null and c.reason in ('compatibility_below_90','critical_fact_unresolved','independence_unverified')
      and c.published_at>${new Date(+at-7*86400000)} order by c.published_at desc limit 50`;
    const candidate=rows.find(c=>explainerRecoveryEligible(c)&&topicAvailable(policy,usage,c.document,at)
      &&(!replenishmentDesks||replenishmentDesks.includes(focusPool(c.document)))
      &&(!c.artifact?.research?.next_at||Date.parse(c.artifact.research.next_at)<=+at)
      &&!(c.artifact?.research?.recovery_day===periodKeys(at).day&&c.artifact.research.recovery_tries>=3));
    if(!candidate)return null;
    const topic={category:candidate.document.category,subcategory:candidate.document.subcategory};
    const saved=await this.sql`select id as capture_id,source_id,document,captured_at from blog_worker.captured_document
      where captured_at>${new Date(+at-7*86400000)} order by captured_at desc limit 2000`;
    const captures=saved.map(r=>({...r.document,capture_id:r.capture_id,source_id:r.source_id,captured_at:r.captured_at}));
    const progress=candidate.artifact?.research??{},day=periodKeys(at).day;let result,reason='research_evidence_unchanged';
    try{
      const build=()=>automaticDossier(candidate,captures,policy,topic,{
        previousCriticalClaims:candidate.document.claims.filter(c=>c.critical&&!isEvidenceGapClaim(c.text)).map(({id,text})=>({id,text})),
        previousUnresolvedClaims:(candidate.assessment.claims??[]).filter(c=>c.status!=='convergent'&&!isEvidenceGapClaim(c.text)).map(({id,text,critical})=>({id,text,critical}))});
      const prepare=async document=>document&&(await this.sql`select blog_worker.prepare_automatic_research(${candidate.id},${this.sql.json(document)},${candidate.evidence_hash}) as prepared`)[0].prepared;
      if(await prepare(build()))return {prepared:1,kind:'news',recovery:true,requests:0};
      // Prior source locations remain discovery leads, not fresh evidence.
      // Force a bounded public refresh when expanding cached context was not
      // enough. Only newly captured, approved snapshots can enter the dossier.
      const priorUrls=new Set(candidate.document.documents.map(d=>d.url));
      for(const d of captures)if(priorUrls.has(d.url)&&d.extraction_method==='public_article')d.extraction_version='previous_recovery_snapshot';
      result=await enrichResearch({store:this,candidate,topic,captures,read});
      const document=build();
      if(await prepare(document))return {prepared:1,kind:'news',recovery:true,requests:result.requests??0};
      if(!document)reason=result.reason??'research_independent_missing';
    }catch(error){reason=error.code??'research_source_unavailable';}
    await this.researchProgress(candidate.id,{stage:reason,topic,recovery_day:day,recovery_tries:progress.recovery_day===day?Number(progress.recovery_tries??0)+1:1,next_at:new Date(+at+3600000).toISOString()});
    return {prepared:0,kind:'news',recovery:true,reason,requests:result?.requests??0};
  }
  async prepareAutomaticResearch(policy,{read,at=new Date(),replenishmentDesks=null,preferNews=false}={}){
    const [control]=await this.sql`select paused,snapshot#>'{operation,research}' as previous_research from blog_worker.control where singleton=true`;
    if(control?.paused)return {prepared:0};
    // Give fresh news up to two missed research passes before offering a cycle
    // to an explainer. An empty news queue can still fall through immediately.
    const previous=control.previous_research;
    const previousMisses=previous?.kind==='news'&&previous.prepared===0?(previous.consecutive_misses??1):0;
    const newsFirst=preferNews&&previousMisses<2;
    const priority=()=>this.prepareAutomaticExplainer(policy,{read,plans:priorityExplainers,at,replenishmentDesks});
    if(!newsFirst){
      const preferred=await priority();
      if(preferred?.prepared||preferred?.requests)return preferred;
    }
    const {day}=periodKeys(at),usage=replenishmentDesks?[]:await this.productionUsage(this.sql,at,policy);
    const candidates=await this.sql`select * from (select c.*,row_number() over(partition by c.source_id order by c.score desc,c.published_at desc) as source_rank
      from blog_worker.candidate c where c.content_kind='news' and c.post_id is null and c.first_attempt_day is null and c.published_at>now()-interval '7 days'
      and c.reason is distinct from 'source_changed_after_reservation' and c.reason is distinct from 'operator_hold' and c.reason is distinct from 'retention'
      and (c.artifact->'discovery' is null or exists(select 1 from blog_worker.source_catalog s where s.id=c.source_id
        and s.definition->>'enabled'='true' and s.definition->>'discovery_only'='true'))
      and not exists(select 1 from blog_worker.dossier_version v where v.candidate_id=c.id)
      and not exists(select 1 from blog_worker.attempt a where a.candidate_id=c.id)) q
      order by source_rank,score desc,published_at desc limit ${preferNews?180:1000}`;
    const rows=await this.sql`select d.id as capture_id,d.source_id,d.document,d.captured_at from blog_worker.captured_document d
      left join blog_worker.source_catalog s on s.id=d.source_id left join blog_worker.research_reference r on r.id=d.source_id
      where (s.definition->>'enabled'='true' and s.definition->>'feed_content_approved'='true' or r.definition->>'enabled'='true' and r.definition->>'content_approved'='true')
      and d.captured_at>now()-interval '7 days' order by (d.document->>'extraction_method'='public_article') desc nulls last,d.captured_at desc limit 2000`;
    const captures=rows.map(r=>({...r.document,capture_id:r.capture_id,source_id:r.source_id,captured_at:r.captured_at}));
    const signals=readSignals(at);
    const ranked=candidates.map((candidate,index)=>{
      const base=researchPriority(candidate,at,preferNews);
      return {candidate,index,priority:base<0?base:base+searchIntent(candidate.title,signals).score};
    }).filter(v=>v.priority>=0).sort((a,b)=>b.priority-a.priority||a.index-b.index).map(v=>v.candidate);
    const plan=balancedResearchCandidates(ranked,usage,1000,policy,at)
      .filter(({topic})=>!replenishmentDesks||replenishmentDesks.includes(focusPool(topic)));
    if(preferNews){
      const order=new Map(ranked.map((candidate,index)=>[candidate.id,index]));
      plan.sort((a,b)=>order.get(a.candidate.id)-order.get(b.candidate.id));
    }
    const due=c=>!c.artifact?.research?.next_at||Date.parse(c.artifact.research.next_at)<=Date.now();
    let publicReadUsed=false,publicReadRequests=0;
    const prepare=async(candidate,topic,{allowNetwork=true,freshOnly=false}={})=>{
      let document;try{document=automaticDossier(candidate,captures,policy,topic);}catch{return false;}
      if(!document)return false;
      // Fresh corroboration can arrive during a network backoff. Recheck the
      // immutable cache, while keeping the cooldown for repeated page fetches.
      if(freshOnly&&!document.documents.some(d=>new Date(captures.find(s=>s.capture_id===d.capture_id)?.captured_at).getTime()>Date.parse(candidate.artifact?.research?.at)))return false;
      const [duplicate]=await this.sql`select v.candidate_id from blog_worker.dossier_version v where v.candidate_id<>${candidate.id}
        and (v.document->>'event_key'=${document.event_key} or (coalesce(v.document->'editorial'->>'kind','news')='news' and exists(select 1 from jsonb_array_elements(v.document->'documents') old_doc join jsonb_array_elements(${this.sql.json(document.documents)}::jsonb) new_doc on old_doc->>'url'=new_doc->>'url'))) limit 1`;
      if(duplicate)return false;
      if(allowNetwork&&!publicReadUsed){
        // Complete short public RSS previews before spending a comparison.
        // One shared eight-request/30-second research budget per cycle.
        const enriched=await enrichSelectedEvidence({store:this,candidate,dossier:document,captures,read});
        publicReadUsed=enriched.attempted;publicReadRequests+=enriched.requests;
        if(enriched.refreshed){
          candidate=await this.researchCandidate(candidate.url)??candidate;
          try{document=automaticDossier(candidate,captures,policy,topic);}catch{return false;}
          if(!document)return false;
        }
      }
      return (await this.sql`select blog_worker.prepare_automatic_research(${candidate.id},${this.sql.json(document)},${candidate.evidence_hash}) as prepared`)[0].prepared;
    };
    // One bounded network research per cycle; no search API, model call or paid service.
    // Count today's completed network selections even while their candidates
    // are in backoff. Restarting the process must not favor the first topic.
    const history=await this.sql`select artifact->'research'->'topic' as topic,count(*)::int as researched from blog_worker.candidate
      where content_kind='news' and artifact->'research'->>'day'=${day} and artifact->'research'->>'stage' is distinct from 'primary_found'
      and jsonb_typeof(artifact->'research'->'topic')='object' group by 1`;
    const explanations=async()=>{
      if(!explainerWindowOpen(policy,at))return null;
      const eligible=explainerCatalog.filter(p=>!p.priority&&(!plan.some(v=>v.topic.category===p.category&&v.topic.subcategory===p.subcategory)
        ||history.some(h=>h.topic.category===p.category&&h.topic.subcategory===p.subcategory&&h.researched>=1)));
      // A cached failure is not a consumed HTTP cycle. Continue to fresh news
      // when a fallback did neither preparation nor a network request.
      // During recovery try unconsumed guide pairs before repeating failed research.
      const recovering=preferNews&&await this.recoveryCapacity()>10;
      if(recovering){
        const fresh=await this.prepareRenewableResearch(policy,{read,at,allowDiscovery:false,replenishmentDesks,expandSubjects:true});
        if(fresh?.prepared||fresh?.requests)return fresh;
      }
      const explainer=await this.prepareAutomaticExplainer(policy,{read,plans:eligible,at,replenishmentDesks});if(explainer?.prepared||explainer?.requests)return explainer;
      if(recovering)return null;
      const renewed=await this.prepareRenewableResearch(policy,{read,at,allowDiscovery:false,replenishmentDesks});if(renewed?.prepared||renewed?.requests)return renewed;
      return null;
    };
    if(!newsFirst){const fallback=await explanations();if(fallback)return fallback;}
    // After the hybrid window, a topic already researched today gets its
    // explanatory fallback before another news-page enrichment can starve it.
    const news=result=>preferNews?{...result,kind:'news',consecutive_misses:result.prepared?0:Math.min(2,previousMisses+1)}:result;
    for(const {candidate,topic} of plan){
      if(await prepare(candidate,topic,{allowNetwork:due(candidate),freshOnly:!due(candidate)}))return news({prepared:1,...(publicReadRequests?{requests:publicReadRequests}:{})});
      if(publicReadUsed){
        const tries=candidate.artifact?.research?.day===day?Number(candidate.artifact.research.tries??0)+1:1;
        await this.researchProgress(candidate.id,{stage:'research_independent_missing',topic,tries,next_at:new Date(Date.now()+3600000).toISOString()});
        return news({prepared:0,reason:'research_independent_missing',requests:publicReadRequests});
      }
    }
    const recovered=await this.prepareAutomaticNewsRecovery(policy,{read,at,replenishmentDesks});if(recovered?.prepared||recovered?.requests)return news(recovered);
    const selected=nextResearchCandidate(plan.filter(({candidate})=>due(candidate)&&(candidate.artifact?.research?.day!==day||Number(candidate.artifact?.research?.tries??0)<3)),history);
    if(!selected){
      if(newsFirst){
        const preferred=await priority();
        if(preferred?.prepared||preferred?.requests)return preferred;
        const fallback=await explanations();if(fallback)return fallback;
      }
      return {prepared:0};
    }
    const {candidate,topic}=selected,tries=candidate.artifact?.research?.day===day?Number(candidate.artifact.research.tries??0)+1:1;
    let result;try{result=await enrichResearch({store:this,candidate,topic,captures,read});}catch(error){result={reason:error.code??'research_source_unavailable'};}
    if(result.primary&&await prepare(result.primary,result.topic??topic,{allowNetwork:result.requests===0}))return news({prepared:1,requests:(result.requests??0)+publicReadRequests});
    await this.researchProgress(candidate.id,{stage:result.reason??'research_independent_missing',topic:result.topic??topic,tries,next_at:new Date(Date.now()+3600000).toISOString()});
    return news({prepared:0,reason:result.reason??'research_independent_missing',requests:result.requests??0});
  }
  async reserveRecheckCandidate(tx,at,desks,candidateId=null) {
    const rows=await tx`select c.id,d.document from blog_worker.candidate c
      join lateral(select * from blog_worker.dossier_version x where x.candidate_id=c.id order by x.revision desc limit 1) d on true
      join blog_worker.attempt a on a.id=d.comparison_attempt_id and a.candidate_id=c.id
      where c.status='ready' and c.reason is null and c.post_id is null
        and c.content_kind='explainer' and c.published_at>${at}::timestamptz-interval '7 days'
        and (${candidateId}::text is null or c.id=${candidateId})
        and d.source_hash=c.evidence_hash and d.assessment->>'eligible'='true' and d.assessment->>'comparison_verified'='true'
        and a.kind='comparison' and a.state='confirmed' and a.reason is null
        and a.finished_at between ${at}::timestamptz-interval '7 days' and ${at}::timestamptz-interval '36 hours'
        and not exists(select 1 from blog_worker.attempt other where other.candidate_id=c.id and other.id<>a.id)
        and not exists(select 1 from jsonb_array_elements(d.document->'documents') doc
          left join blog_worker.captured_document capture on capture.id=doc->>'capture_id'
          left join blog_worker.research_reference ref on ref.id=capture.source_id
          where capture.captured_at is null or capture.captured_at<${at}::timestamptz-interval '7 days'
            or ref.definition->>'enabled' is distinct from 'true' or ref.definition->>'content_approved' is distinct from 'true'
            or (ref.definition ? 'allowed_urls' and not (ref.definition->'allowed_urls' ? (doc->>'url'))))
      order by a.finished_at desc, c.id`;
    return rows.find(row=>desks.includes(focusPool(row.document)))??null;
  }
  async recoveryCapacity(){return capacity(this.sql);}
  async nextAutomaticWork(policy,{reserve=null,allowText=true,publicationReadyCovers=false,preferNews=false}={}){
    const [image]=await this.sql`select j.candidate_id from blog_worker.image_job j join blog_worker.candidate c on c.id=j.candidate_id
      where j.state='pending' and c.status='draft' and c.reason is distinct from 'source_changed_after_reservation'
      and (not ${publicationReadyCovers} or exists(
        select 1 from blog_worker.attempt t
        join blog_worker.dossier_version d on d.candidate_id=t.candidate_id and d.revision=t.dossier_revision and d.document_hash=t.dossier_hash
        join blog_worker.attempt a on a.id=d.comparison_attempt_id
        where t.candidate_id=c.id and t.kind='text' and t.state='confirmed' and t.reason is null
          and d.revision=(select max(v.revision) from blog_worker.dossier_version v where v.candidate_id=c.id)
          and d.source_hash=c.evidence_hash and d.assessment->>'eligible'='true'
          and t.finished_at>=now()-interval '48 hours' and a.finished_at>=now()-interval '48 hours'))
      and not exists(select 1 from blog_worker.attempt a where a.candidate_id=c.id and a.kind='image' and not(coalesce(a.provider='openai_api' and a.policy->>'editorial_pipeline'='google_multisource_v1' and a.state='confirmed' and a.charged_micro_usd=0 and a.usage->>'not_generated'='true',false))) order by j.created_at limit 1`;
    if(policy.automatic_image_generation_enabled&&image)return {method:'reserveImage',candidateId:image.candidate_id};
    const at=new Date(),usage=await this.productionUsage(this.sql,at,policy);
    const replenishmentDesks=reserve?desksToReplenish(reserve.stock):null;
    const cap=reserve&&publicationReadyCovers?await this.recoveryCapacity():10;
    const recovering=cap>10;
    const atDraftCap=reserve&&!recovering&&(usage.reduce((sum,row)=>sum+row.day,0)>=dailyDraftCap(policy,at)
      ||usage.reduce((sum,row)=>sum+row.week,0)>=policy.new_drafts_per_week_cap);
    const rows=await this.sql`select c.id,c.status,c.reason,c.first_attempt_day,c.content_kind,c.title,c.published_at,v.document,v.assessment,
      v.actor_id='automatic_research_recovery' and exists(select 1 from blog_worker.attempt a where a.candidate_id=c.id and a.kind='comparison' and a.dossier_revision<v.revision) as refreshed_research,
      (select count(*)::int from blog_worker.attempt a where a.candidate_id=c.id and a.kind in ('text','comparison')) as attempts,
      (select count(*)::int from blog_worker.attempt a where a.candidate_id=c.id and a.kind='comparison') as comparisons,
      (select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'kind',a.kind,'state',a.state,'reason',a.reason,'not_generated',coalesce(a.provider='openai_api' and a.policy->>'editorial_pipeline'='google_multisource_v1' and a.state='confirmed' and a.charged_micro_usd=0 and a.usage->>'not_generated'='true',false))),'[]'::jsonb) from blog_worker.attempt a where a.candidate_id=c.id and a.kind in ('comparison','text')) as attempt_history,
      exists(select 1 from blog_worker.attempt a where a.candidate_id=c.id and a.state in ('reserved','unknown')) as pending
      from blog_worker.candidate c join lateral(select * from blog_worker.dossier_version where candidate_id=c.id order by revision desc limit 1) v on true
      where c.post_id is null and c.reason is distinct from 'source_changed_after_reservation' and c.reason is distinct from 'operator_hold' and c.published_at>now()-interval '7 days'
      and (not ${!!reserve} or v.assessment->>'comparison_verified' is distinct from 'true'
        or c.id=any(${reserve?.topics.map(topic=>topic.id)??[]}::text[]))
      and c.status in ('ready','held','discovered') order by (${preferNews} and c.content_kind='news') desc,coalesce(c.explainer_key=any(${priorityExplainerKeys}::text[]),false) desc,
        case when c.status='ready' and v.assessment->>'eligible'='true' then 0 when c.reason='comparison_incomplete' and v.assessment->>'comparison_verified'='false' then 1 when c.reason=any(${COMPARISON_FORMAT_ERRORS}::text[]) then 2 else 3 end,c.score desc,c.published_at desc limit 100`;
    const approved=new Map(reserve?.topics.map(topic=>[topic.id,topic]));
    let oldest=null;
    for(const c of rows){
      if(reserve&&c.pending)continue;
      const topicOpen=recovering?room(cap,usage,c.document):topicAvailable(policy,usage,c.document,at);
      const counted=c.attempt_history.filter(a=>!a.not_generated);
      if(counted.length>=editorialAttemptLimit(policy,c.document,counted))continue;
      if(c.status==='ready'&&c.assessment.eligible&&c.assessment.comparison_verified){
        if(!topicOpen)continue;
        if(!reserve)return {method:'reserve',candidateId:c.id};
        const topic=approved.get(c.id);
        const rank=preferNews&&c.content_kind==='news'?-1-timelyTechNews(c,at):0;
        if((allowText||recovering)&&!atDraftCap&&topic&&(recovering||canUseApprovedTopic(reserve.stock,topic))
          &&(!oldest||rank<oldest.rank||rank===oldest.rank&&topic.expires_at<oldest.expires_at))oldest={...topic,rank};
        continue;
      }
      if(recovering&&oldest)return {method:'reserve',candidateId:oldest.id};
      if(reserve?!replenishmentDesks.includes(focusPool(c.document)):!topicOpen)continue;
      const comparison={method:'reserveComparison',candidateId:c.id};
      if(!counted.length&&!c.assessment.comparison_verified&&c.document.documents.length>=2&&scopeVerified(c.document))return comparison;
      if(c.refreshed_research&&c.attempts<=2&&!c.pending&&c.reason==='comparison_incomplete'&&!c.assessment.comparison_verified&&scopeVerified(c.document))return comparison;
      // One format-only repair. Never repeat a factual rejection or an unknown
      // request. It shares the existing article/day budgets; old receipts stay.
      if(!c.pending&&c.comparisons===1&&COMPARISON_FORMAT_ERRORS.includes(c.reason)&&c.document.documents.length>=2&&scopeVerified(c.document))return comparison;
    }
    if(oldest)return {method:'reserve',candidateId:oldest.id};
    if(publicationReadyCovers&&replenishmentDesks?.length){
      const renewal=await this.reserveRecheckCandidate(this.sql,at,replenishmentDesks);
      if(renewal)return {method:'reserveComparison',candidateId:renewal.id,reserveRecheck:true};
    }
    return null;
  }
  async reserveComparison(options) { return this.reserve({...options,policy:comparisonReservationPolicy(options.policy),kind:'comparison'}); }
  async reserve({policy,catalog,identity,sources,candidateId=null,kind='text',protectReserve=false,reserveRecheck=false}) {
    validatePolicy(policy);
    if(!policy.generation_enabled)fail('generation_disabled');
    return this.sql.begin(async tx=>{
      const {at,control}=await lock(tx);
      if(control.paused)fail('paused');
      await assertDraftAccess(tx);
      const google=policy.provider==='google_subscription';
      const multisource=google||hybrid(policy),editorial=hybrid(policy)?policy.editorial_policy:policy;
      if(hybrid(policy)){
        if(!candidateId||(policy.api_operation??'text')!==kind)fail('invalid_policy');
        const [circuit]=await tx`select blocked from blog_worker.openai_circuit where singleton`;
        if(circuit?.blocked!==false)fail('openai_circuit_open');
      }
      if(kind==='comparison'&&(!(google||hybrid(policy))||!candidateId))fail('comparison_requires_google');
      const price=google?{model:policy.model_id,provider:policy.provider,billing_mode:'subscription_no_overages'}:selectPrice(catalog,policy,at);assertWindow(at);
      let grant;
      if(google)await subscriptionBudget(tx,policy,at);
      else {
        const rows=await tx`select * from blog_worker.benefit where starts_at<=${at} and expires_at>${at} and revoked_at is null`;
        if(rows.length!==1)fail('benefit_unverified');grant=validateGrant(benefit(rows[0]),at,identity);
      }
      await pendingRequest(tx,google);
      const enabled=sources.filter(s=>s.enabled && s.feed_content_approved && s.rights_reference);
      if(!multisource&&!enabled.length)fail('no_approved_sources');
      const [candidate]=await tx`select c.* from blog_worker.candidate c
        where (c.status='ready' or (${kind}='comparison' and c.status in ('discovered','held') and c.post_id is null)) and c.reason is distinct from 'source_changed_after_reservation' and c.reason is distinct from 'operator_hold'
        and (${candidateId}::text is null or c.id=${candidateId})
        and (not ${multisource} or ${candidateId}::text is not null or exists(select 1 from blog_worker.dossier_version v where v.candidate_id=c.id and v.revision=(select max(z.revision) from blog_worker.dossier_version z where z.candidate_id=c.id) and v.source_hash=c.evidence_hash and v.assessment->>'eligible'='true' and v.assessment->>'comparison_verified'='true'))
        and (${multisource} or c.source_id=any(${enabled.map(s=>s.id)}::text[])) and c.published_at>now()-interval '7 days'
        order by (select count(*) from blog_worker.candidate d where d.editoria=c.editoria and d.status='draft' and d.created_at>now()-interval '28 days') asc,
        c.score desc,c.published_at desc,c.id asc limit 1 for update`;
      if(!candidate)return {status:'idle'};
      const source=enabled.find(s=>s.id===candidate.source_id);
      if(!multisource&&candidate.evidence.some(e=>e.rights_reference!==source.rights_reference))fail('source_approval_changed');
      let version,effective=candidate;
      if(multisource){
        [version]=await tx`select * from blog_worker.dossier_version where candidate_id=${candidate.id} order by revision desc limit 1`;
        if(!version)fail('comparison_incomplete');
        if(version.source_hash!==candidate.evidence_hash)fail('source_changed_after_reservation');
        validateDossier(version.document);
        if(kind==='text'){
          const verification=version.assessment.comparison_verified?{actor_id:version.actor_id,hash:version.document_hash}:null;
          effective={...candidate,editoria:scopeEditoria(version.document),evidence:approvedEvidence(version.document,verification),corroboration:assessDossier(version.document,{comparisonVerified:!!verification}),editorial:version.document.editorial};
          effective.evidence_hash=hash(effective.evidence);
        }
      }
      const {day,week}=periodKeys(at);
      const manageReserve=protectReserve&&multisource&&focusedEditorial(editorial);
      const replenishing=manageReserve&&kind==='comparison';
      const recoveryCap=manageReserve&&hybrid(policy)?await capacity(tx):10;
      if(manageReserve){
        const reserve=await this.editorialReserve(at,tx);
        const desk=focusPool(version.document);
        if(replenishing){
          const desks=desksToReplenish(reserve.stock);
          if(!desks.includes(desk))fail('editorial_reserve_full');
          if(reserveRecheck&&(!hybrid(policy)||!await this.reserveRecheckCandidate(tx,at,desks,candidate.id)))fail('research_evidence_unchanged');
        }else if(!reserve.topics.some(topic=>topic.id===candidate.id)||(recoveryCap<=10&&!canUseApprovedTopic(reserve.stock,version.document))){
          fail('editorial_reserve_refilling');
        }
      }
      if(reserveRecheck&&!replenishing)fail('invalid_policy');
      let counts;
      if(multisource&&editorial.schema_version===3){
        const usage=await this.productionUsage(tx,at,editorial);
        counts={day:usage.reduce((n,u)=>n+u.day,0),week:usage.reduce((n,u)=>n+u.week,0)};
        if(!replenishing&&!(recoveryCap>10?room(recoveryCap,usage,version.document):topicAvailable(policy,usage,version.document,at)))fail('topic_frequency');
        const [duplicate]=await tx`select a.id from blog_worker.attempt a join blog_worker.dossier_version v on v.candidate_id=a.candidate_id and v.revision=a.dossier_revision
          where a.candidate_id<>${candidate.id} and (v.document->>'event_key'=${version.document.event_key} or (${!isExplainer(version.document)} and coalesce(v.document->'editorial'->>'kind','news')='news' and exists(select 1 from jsonb_array_elements(v.document->'documents') old_doc join jsonb_array_elements(${tx.json(version.document.documents)}::jsonb) new_doc on old_doc->>'url'=new_doc->>'url'))) limit 1`;
        if(duplicate)fail('duplicate_research_event');
      }else [counts]=await tx`select count(*) filter(where first_attempt_day=${day}::date)::int as day,count(*) filter(where first_attempt_week=${week}::date)::int as week from blog_worker.candidate`;
      if(!replenishing&&recoveryCap<=10&&(multisource||!candidate.first_attempt_day)&&(counts.day>=dailyDraftCap(policy,at)||counts.week>=policy.new_drafts_per_week_cap))fail('draft_frequency');

      const allAttempts=await tx`select * from blog_worker.attempt where candidate_id=${candidate.id} and kind in ('text','comparison')`;
      const attempts=allAttempts.filter(a=>!(hybrid(a.policy)&&a.state==='confirmed'&&n(a.charged_micro_usd)===0&&a.usage?.not_generated===true));
      if(attempts.length>=editorialAttemptLimit(editorial,version?.document,attempts))fail('attempt_limit');
      if(kind==='comparison'&&version.assessment.comparison_verified&&!reserveRecheck)fail('research_evidence_unchanged');
      if(kind==='comparison'&&attempts.filter(a=>a.kind==='comparison').length>=2&&editorialAttemptLimit(editorial,version.document,attempts)!==4)fail('comparison_attempt_limit');
      const comparisonRepair=kind==='comparison'&&attempts.some(a=>a.kind==='comparison'&&a.dossier_revision===version?.revision);
      const comparisonDocument=reserveRecheck?{...version.document,previous_critical_claims:recheckFacts(version.document)}:version?.document;
      if(kind==='text'&&effective.corroboration) {
        const guide=searchIntent(effective.editorial?.question??effective.title,readSignals(at));
        if(guide.score) effective={...effective,searchGuide:guide.hint};
      }
      const body=kind==='comparison'?buildComparisonRequest(comparisonDocument,policy,comparisonRepair):buildRequest(effective,policy,attempts.some(a=>a.kind==='text'));
      const key=kind==='comparison'?comparisonCacheKey(comparisonDocument,policy,comparisonRepair):cacheKey(effective,policy);
      const reserve=google?0:usageCost(price,policy.input_tokens_cap_including_overhead,policy.billed_output_tokens_cap_including_reasoning);
      const [spent]=await tx`select
        coalesce(sum(coalesce(charged_micro_usd,reserved_micro_usd)) filter(where benefit_id=${grant?.id??null}),0) as cycle,
        coalesce(sum(coalesce(charged_micro_usd,reserved_micro_usd)) filter(where day=${day}::date),0) as day,
        coalesce(sum(coalesce(charged_micro_usd,reserved_micro_usd)) filter(where candidate_id=${candidate.id}),0) as article
        from blog_worker.attempt`;
      if(!google && (n(spent.cycle)+reserve>cycleCap(policy,grant) || n(spent.cycle)+reserve>grant.remaining_micro_usd-(grant.credit_safety_buffer_micro_usd??0)))fail('cycle_budget');
      if(!google && n(spent.day)+reserve>policy.daily_budget_micro_usd_cap)fail('daily_budget');
      if(!google && n(spent.article)+reserve>policy.article_budget_micro_usd_cap_including_all_attempts)fail('article_budget');
      const id=randomUUID(),recordedPolicy={...policy,...(kind==='comparison'?{comparison_prompt_version:COMPARISON_PROMPT_VERSION}:{}),
        ...(replenishing?{reserve_replenishment:true}:{}),...(reserveRecheck?{reserve_recheck:true}:{}),effective_editorial_attempts_cap:editorialAttemptLimit(editorial,version?.document,attempts)};
      await tx`insert into blog_worker.attempt(id,candidate_id,benefit_id,kind,ordinal,cache_key,request_hash,price,policy,day,week,state,reserved_micro_usd,provider,quota_reserved,dossier_revision,dossier_hash)
        values(${id},${candidate.id},${grant?.id??null},${kind},${allAttempts.filter(a=>a.kind===kind).length+1},${key},${hash(body)},${tx.json(price)},${tx.json(recordedPolicy)},${day},${week},'reserved',${reserve},${google?'google_subscription':'openai_api'},${google?googleUsageLimits(policy,at).reservedTokens:0},${version?.revision??null},${version?.document_hash??null})`;
      await tx`update blog_worker.candidate set first_attempt_day=coalesce(first_attempt_day,${day}::date),
        first_attempt_week=coalesce(first_attempt_week,${week}::date) where id=${candidate.id}`;
      return {status:'reserved',id,kind,candidate:effective,body,reserved_micro_usd:reserve,policy,identity,...(google?{}:{credit_grant:grant}),not_after:new Date(+at+180000).toISOString()};
    });
  }
  async finish(reservation,result) {
    if(reservation.kind==='image')return this.finishImage(reservation,result);
    return this.sql.begin(async tx=>{
      const {at}=await lock(tx);
      const [attempt]=await tx`select * from blog_worker.attempt where id=${reservation.id} for update`;
      if(!attempt || attempt.state!=='reserved')fail('stale_completion');
      const [candidate]=await tx`select * from blog_worker.candidate where id=${attempt.candidate_id} for update`;
      const hold=async reason=>{
        await tx`update blog_worker.attempt set state='unknown',reason=${reason} where id=${attempt.id}`;
        await tx`update blog_worker.candidate set status='held',reason=${reason} where id=${candidate.id}`;
        if(hybrid(attempt.policy))await tx`select blog_worker.block_openai(${reason})`;
        else await tx`update blog_worker.control set paused=true,reason=${reason},updated_at=now() where singleton=true`;
        return {status:'held',reason,reserved_micro_usd:n(attempt.reserved_micro_usd)};
      };
      if(result.outcome==='unknown')return hold(attempt.provider==='google_subscription'?(result.reason??'google_execution_unknown'):'unknown_charge');
      const google=attempt.provider==='google_subscription';let cost,quota=0;
      try{
        if(result.outcome==='not_sent'||result.outcome==='not_generated')cost=0;
        else if(google){cost=0;quota=subscriptionUsage(result.usage);}
        else {
          if(result.usage?.total_tokens!==result.usage?.input_tokens+result.usage?.output_tokens)fail('invalid_usage');
          cost=actualUsageCost(attempt.price,result.usage);
        }
      }catch{return hold('invalid_usage');}
      const notGenerated=hybrid(attempt.policy)&&['not_sent','not_generated'].includes(result.outcome);
      await tx`update blog_worker.attempt set state='confirmed',charged_micro_usd=${cost},quota_used=${google?quota:null},usage=${tx.json(notGenerated?{not_generated:true}:result.usage??{})},finished_at=now() where id=${attempt.id}`;
      if(notGenerated){
        if(result.reason==='openai_credit_limit')await tx`select blog_worker.block_openai('openai_credit_limit')`;
        await tx`update blog_worker.attempt set reason=${result.reason??'not_generated'} where id=${attempt.id}`;
        await tx`update blog_worker.candidate set status=case when ${attempt.kind}='comparison' then 'held' else 'ready' end where id=${candidate.id} and reason is distinct from 'operator_hold' and reason is distinct from 'source_changed_after_reservation'`;
        return {status:'not_generated',reason:result.reason??'not_generated',charged_micro_usd:0};
      }
      if((google && quota>n(attempt.quota_reserved)) || (!google && (cost>n(attempt.reserved_micro_usd) || (result.usage?.input_tokens??0)>attempt.policy.input_tokens_cap_including_overhead
        || (result.usage?.output_tokens??0)>attempt.policy.billed_output_tokens_cap_including_reasoning))){
        if(hybrid(attempt.policy))await tx`select blog_worker.block_openai('usage_exceeded_reservation')`;
        else await tx`update blog_worker.control set paused=true,reason='usage_exceeded_reservation',updated_at=now() where singleton=true`;
        await tx`update blog_worker.candidate set status='held',reason='usage_exceeded_reservation' where id=${candidate.id}`;
        return {status:'held',reason:'usage_exceeded_reservation',charged_micro_usd:cost};
      }
      let article,reason=result.reason;
      let version,corroboration,effective=candidate;
      if(google||hybrid(attempt.policy)){
        [version]=await tx`select * from blog_worker.dossier_version where candidate_id=${candidate.id} order by revision desc limit 1`;
        if(!version||version.source_hash!==candidate.evidence_hash||version.revision!==attempt.dossier_revision||version.document_hash!==attempt.dossier_hash)return holdAfterCharge(tx,candidate.id,cost);
        if(attempt.kind==='comparison'){
          let suggestion;
          try{
            if(result.outcome==='completed'){
              const claims=resolveComparisonQuotes(JSON.parse(result.text),version.document);
              if(attempt.policy.reserve_recheck)validateComparison(claims,{...version.document,previous_critical_claims:recheckFacts(version.document)});
              suggestion=validateComparison(claims,version.document);
            }
          }catch(error){reason=error.code??'invalid_comparison';}
          if(suggestion){
            const assessment=assessDossier(suggestion,{comparisonVerified:true});
            if(isExplainer(suggestion)&&assessment.eligible){
              const reserveIds=attempt.policy.reserve_replenishment
                ?(await this.editorialReserve(at,tx)).topics.map(topic=>topic.id):[];
              const previous=await tx`select v.document from blog_worker.candidate c join lateral(select document from blog_worker.dossier_version where candidate_id=c.id order by revision desc limit 1) v on true
                where c.content_kind='explainer' and c.id<>${candidate.id}
                  and (c.post_id is not null or c.id=any(${reserveIds}::text[]))`;
              if(explainerOverlap(suggestion,previous.map(v=>v.document))){
                await tx`update blog_worker.candidate set status='held',reason='explainer_overlap' where id=${candidate.id}`;
                await tx`update blog_worker.attempt set reason='explainer_overlap' where id=${attempt.id}`;
                return {status:'held',reason:'explainer_overlap',charged_micro_usd:cost};
              }
            }
            await tx`select blog_worker.record_assisted_comparison(${candidate.id},${attempt.id},${tx.json(suggestion.claims)},${tx.json(assessment)})`;
            return {status:'comparison_ready',reason:assessment.blockers[0]??null,charged_micro_usd:cost};
          }
          await tx`update blog_worker.candidate set status='held',reason=${reason??'invalid_comparison'} where id=${candidate.id}`;
          await tx`update blog_worker.attempt set reason=${reason??'invalid_comparison'} where id=${attempt.id}`;
          return {status:'held',reason:reason??'invalid_comparison',charged_micro_usd:cost};
        }
        try{
          const verification=version.assessment.comparison_verified?{actor_id:version.actor_id,hash:version.document_hash}:null;
          corroboration=assessDossier(version.document,{comparisonVerified:!!verification});
          effective={...candidate,editoria:scopeEditoria(version.document),evidence:approvedEvidence(version.document,verification),editorial:version.document.editorial};
        }catch{return holdAfterCharge(tx,candidate.id,cost);}
      }
      if(result.outcome==='completed'){
        try{article=validateArticle(JSON.parse(result.text),effective.evidence,corroboration,effective.editorial);}catch(error){reason=error.code??'invalid_structure';}
      }
      if(!article){
        const history=await tx`select * from blog_worker.attempt where candidate_id=${candidate.id} and kind in ('text','comparison')`;
        const counted=history.filter(a=>!(hybrid(a.policy)&&a.state==='confirmed'&&n(a.charged_micro_usd)===0&&a.usage?.not_generated===true));
        const retry=ARTICLE_REPAIR_REASONS.includes(reason)&&counted.length<editorialAttemptLimit(hybrid(attempt.policy)?attempt.policy.editorial_policy:attempt.policy,version?.document,counted)&&counted.filter(a=>a.kind==='text').length<2;
        await tx`update blog_worker.candidate set status=${retry?'ready':'held'},reason=${reason??'invalid_response'} where id=${candidate.id}`;
        await tx`update blog_worker.attempt set reason=${reason??'invalid_response'} where id=${attempt.id}`;
        return {status:retry?'repair_pending':'held',reason:reason??'invalid_response',charged_micro_usd:cost};
      }
      if(hash(candidate.evidence)!==candidate.evidence_hash || candidate.reason==='source_changed_after_reservation')return holdAfterCharge(tx,candidate.id,cost);
      const draft=cmsDraft(effective,article);
      const [{post_id}]=await tx`select blog_worker.import_draft(${candidate.id},${tx.json(draft)}) as post_id`;
      await tx`update blog_worker.candidate set artifact=jsonb_strip_nulls(jsonb_build_object('research',artifact->'research')) || ${tx.json({article,generated_post:draft,evidence:effective.evidence,corroboration:corroboration??null,dossier_revision:version?.revision??null,cache_key:attempt.cache_key,seo:{guideline_id:SEO_GUIDELINES.id,sources:SEO_GUIDELINES.sources,prepared_in_same_call:true,human_review_required:true},human_review_required:true})} where id=${candidate.id}`;
      if(attempt.policy.automatic_image_generation_enabled||hybrid(attempt.policy)&&attempt.policy.editorial_policy.automatic_image_generation_enabled){
        const brief=coverBrief(article);
        await tx`select blog_worker.queue_cover(${candidate.id},${brief.prompt},${brief.alt},${brief.caption})`;
      }
      return {status:'draft',post_id,charged_micro_usd:cost};
    });
  }
  async reserveImage({policy,catalog,identity,sources,candidateId=null}) {
    validatePolicy(policy);
    if(!policy.generation_enabled)fail('generation_disabled');
    return this.sql.begin(async tx=>{
      const {at,control}=await lock(tx);if(control.paused)fail('paused');assertWindow(at);
      await assertDraftAccess(tx);
      const google=policy.provider==='google_subscription';
      if(hybrid(policy)){
        if(policy.api_operation!=='image'||!candidateId)fail('invalid_policy');
        if((await this.apiCircuit(tx))?.blocked)fail('openai_circuit_open');
      }
      const price=google?{model:policy.image_model_id,provider:policy.provider,billing_mode:'subscription_no_overages'}:selectImagePrice(catalog,policy,at);
      let grant;
      if(google)await subscriptionBudget(tx,policy,at);
      else {const rows=await tx`select * from blog_worker.benefit where starts_at<=${at} and expires_at>${at} and revoked_at is null`;
        if(rows.length!==1)fail('benefit_unverified');grant=validateGrant(benefit(rows[0]),at,identity);}
      await pendingRequest(tx,google);
      const [job]=await tx`select j.*,c.source_id,c.reason as candidate_reason,c.evidence,c.evidence_hash,c.artifact from blog_worker.image_job j
        join blog_worker.candidate c on c.id=j.candidate_id where j.state='pending'
        and (${candidateId}::text is null or j.candidate_id=${candidateId}) order by j.created_at limit 1 for update of j`;
      if(!job)return {status:'idle'};
      const previousImages=await tx`select id,state from blog_worker.attempt where candidate_id=${job.candidate_id} and kind='image'
        and not(coalesce(provider='openai_api' and policy->>'editorial_pipeline'='google_multisource_v1' and state='confirmed' and charged_micro_usd=0 and usage->>'not_generated'='true',false)) order by ordinal`;
      const [imageOrdinals]=await tx`select coalesce(max(ordinal),0)::int as maximum from blog_worker.attempt where candidate_id=${job.candidate_id} and kind='image'`;
      if(imageOrdinals.maximum>=2)fail('image_attempt_limit');
      // Only a trusted editor/owner can append this authorization; runtime has no event INSERT grant.
      // One explicit replacement is permitted, preserving both actual receipts and media.
      const [revisionAuthorization]=google&&previousImages.length===1&&previousImages[0].state==='confirmed'?await tx`select id from blog_worker.operator_event
        where action='image_revision_authorized' and target=${job.candidate_id}
          and detail->>'previous_attempt_id'=${previousImages[0].id} and detail->>'expected_revision'=${String(job.expected_revision)}
          and length(detail->>'previous_media_id')>0 order by id desc limit 1`:[];
      if(previousImages.length && (!revisionAuthorization||previousImages.length!==1))fail('image_attempt_limit');
      const source=sources.find(s=>s.id===job.source_id&&s.enabled&&s.feed_content_approved);
      if((google||hybrid(policy))&&job.artifact?.corroboration){
        const [v]=await tx`select * from blog_worker.dossier_version where candidate_id=${job.candidate_id} order by revision desc limit 1`;
        if(!v||job.candidate_reason==='source_changed_after_reservation'||v.source_hash!==job.evidence_hash||(!revisionAuthorization&&v.revision!==job.artifact.dossier_revision)||!assessDossier(v.document,{comparisonVerified:v.assessment.comparison_verified===true}).eligible)fail('comparison_review_required');
      }else if(!source || job.candidate_reason==='source_changed_after_reservation' || job.evidence.some(e=>e.rights_reference!==source.rights_reference))fail('source_approval_changed');
      const body=google?{prompt:job.prompt}:imageRequest(job,policy),reserve=google?0:imageCost(price,policy.image_input_tokens_cap,policy.image_output_tokens_reservation);
      const {day,week}=periodKeys(at);
      const [spent]=await tx`select
        coalesce(sum(coalesce(charged_micro_usd,reserved_micro_usd)) filter(where benefit_id=${grant?.id??null}),0) as cycle,
        coalesce(sum(coalesce(charged_micro_usd,reserved_micro_usd)) filter(where day=${day}::date),0) as day,
        coalesce(sum(coalesce(charged_micro_usd,reserved_micro_usd)) filter(where candidate_id=${job.candidate_id}),0) as article from blog_worker.attempt`;
      if(!google && (n(spent.cycle)+reserve>cycleCap(policy,grant)||n(spent.cycle)+reserve>grant.remaining_micro_usd-(grant.credit_safety_buffer_micro_usd??0)))fail('cycle_budget');
      if(!google && n(spent.day)+reserve>policy.daily_budget_micro_usd_cap)fail('daily_budget');
      if(!google && n(spent.article)+reserve>policy.article_budget_micro_usd_cap_including_all_attempts)fail('article_budget');
      const id=randomUUID();
      await tx`insert into blog_worker.attempt(id,candidate_id,benefit_id,kind,ordinal,cache_key,request_hash,price,policy,day,week,state,reserved_micro_usd,provider,quota_reserved)
        values(${id},${job.candidate_id},${grant?.id??null},'image',${imageOrdinals.maximum+1},${hash(body)},${hash(body)},${tx.json(price)},${tx.json(policy)},${day},${week},'reserved',${reserve},${google?'google_subscription':'openai_api'},${google?googleUsageLimits(policy,at).reservedTokens:0})`;
      await tx`update blog_worker.image_job set state='reserved',updated_at=now() where candidate_id=${job.candidate_id}`;
      return {status:'reserved',kind:'image',id,candidate_id:job.candidate_id,body,policy,identity,...(google?{}:{credit_grant:grant}),reserved_micro_usd:reserve,not_after:new Date(+at+180000).toISOString()};
    });
  }
  async finishImage(reservation,result) {
    return this.sql.begin(async tx=>{
      await lock(tx);
      const [attempt]=await tx`select * from blog_worker.attempt where id=${reservation.id} and kind='image' for update`;
      if(!attempt||attempt.state!=='reserved')fail('stale_completion');
      const hold=async reason=>{
        await tx`update blog_worker.attempt set state='unknown',reason=${reason} where id=${attempt.id}`;
        await tx`update blog_worker.image_job set state='held',reason=${reason},updated_at=now() where candidate_id=${attempt.candidate_id}`;
        if(hybrid(attempt.policy))await tx`select blog_worker.block_openai(${reason})`;
        else await tx`update blog_worker.control set paused=true,reason=${reason},updated_at=now() where singleton=true`;
        return {status:'held',reason,reserved_micro_usd:n(attempt.reserved_micro_usd)};
      };
      const google=attempt.provider==='google_subscription';
      if(result.outcome==='unknown')return hold(google?(result.reason??'google_execution_unknown'):'unknown_image_charge');
      let cost=0,quota=0;
      const notGenerated=hybrid(attempt.policy)&&['not_sent','not_generated'].includes(result.outcome);
      try{if(!['not_sent','not_generated'].includes(result.outcome)){if(google)quota=subscriptionUsage(result.usage);else cost=imageUsageCost(attempt.price,result.usage);}}catch{return hold('invalid_image_usage');}
      await tx`update blog_worker.attempt set state='confirmed',charged_micro_usd=${cost},quota_used=${google?quota:null},usage=${tx.json(notGenerated?{not_generated:true}:result.usage??{})},finished_at=now() where id=${attempt.id}`;
      if(notGenerated){
        if(result.reason==='openai_credit_limit')await tx`select blog_worker.block_openai('openai_credit_limit')`;
        await tx`update blog_worker.attempt set reason=${result.reason??'not_generated'} where id=${attempt.id}`;
        await tx`update blog_worker.image_job set state='pending',reason=null,updated_at=now() where candidate_id=${attempt.candidate_id}`;
        return {status:'not_generated',reason:result.reason??'not_generated',charged_micro_usd:0};
      }
      let reason=result.reason;
      if((google && quota>n(attempt.quota_reserved)) || (!google && (cost>n(attempt.reserved_micro_usd)||(result.usage?.input_tokens??0)>attempt.policy.image_input_tokens_cap
        ||(result.usage?.output_tokens??0)>attempt.policy.image_output_tokens_reservation))){
        reason='usage_exceeded_reservation';if(hybrid(attempt.policy))await tx`select blog_worker.block_openai(${reason})`;
        else await tx`update blog_worker.control set paused=true,reason=${reason},updated_at=now() where singleton=true`;
      }
      if(result.outcome==='completed'&&!reason)try{validateWebp(result.image);}catch{reason='invalid_image';}
      const [candidate]=await tx`select * from blog_worker.candidate where id=${attempt.candidate_id}`;
      if(candidate.reason==='source_changed_after_reservation'||hash(candidate.evidence)!==candidate.evidence_hash)reason='evidence_changed';
      if(reason||result.outcome!=='completed'){
        reason??='invalid_image';
        await tx`update blog_worker.image_job set state='held',reason=${reason},updated_at=now() where candidate_id=${attempt.candidate_id}`;
        await tx`update blog_worker.attempt set reason=${reason} where id=${attempt.id}`;
        return {status:'held',reason,charged_micro_usd:cost};
      }
      await tx`update blog_worker.image_job set image=${result.image},state='review',updated_at=now() where candidate_id=${attempt.candidate_id}`;
      const [{media_id}]=await tx`select blog_worker.import_cover(${attempt.candidate_id},${randomUUID()}) as media_id`;
      if(!media_id)await tx`update blog_worker.image_job set reason='post_changed_requires_review' where candidate_id=${attempt.candidate_id}`;
      return {status:media_id?'cover_ready':'cover_review',post_id:candidate.post_id,media_id,charged_micro_usd:cost};
    });
  }
  async deferAutomaticWork(candidateId,reason){
    if(reason!=='input_limit')return false;
    return this.sql.begin(async tx=>{
      const rows=await tx`update blog_worker.candidate c set status='held',reason=${reason},
          artifact=jsonb_set(coalesce(artifact,'{}'::jsonb),'{automatic_hold}',jsonb_build_object('reason',${reason}::text,'at',now(),'provider_calls',0))
        where c.id=${candidateId} and c.post_id is null and (c.status='ready' or c.reason='comparison_incomplete')
          and not exists(select 1 from blog_worker.attempt a where a.candidate_id=c.id and (a.kind='text' or a.state in ('reserved','unknown'))) returning c.id`;
      return rows.length>0;
    });
  }
  async publishAutomatically() {
    const [installed]=await this.sql`select to_regprocedure('blog_worker.schedule_automatic_publication()') is not null as ready`;
    if(!installed.ready)return {status:'disabled',reason:'publication_not_installed'};
    const [{result}]=await this.sql`select blog_worker.schedule_automatic_publication() as result`;
    return result;
  }
  async editorialReserve(at=new Date(),tx=this.sql){
    // The latest dossier and a current comparison must still support generation.
    // Use the same seven-day candidate and 48-hour comparison windows as the worker and publisher.
    const topics=await tx`select c.id,v.document->>'category' as category,v.document->>'subcategory' as subcategory,
      least(c.published_at+interval '7 days',comparison.finished_at+interval '48 hours') as expires_at
      from blog_worker.candidate c
      join lateral(select * from blog_worker.dossier_version where candidate_id=c.id order by revision desc limit 1)v on true
      join blog_worker.attempt comparison on comparison.id=v.comparison_attempt_id and comparison.candidate_id=c.id
      where c.status='ready' and c.post_id is null and c.published_at>${at}::timestamptz-interval '7 days'
        and c.reason is distinct from 'operator_hold' and c.reason is distinct from 'source_changed_after_reservation'
        and v.source_hash=c.evidence_hash and v.assessment->>'eligible'='true'
        and v.assessment->>'comparison_verified'='true' and (v.assessment->>'percentage')::numeric>=90
        and comparison.kind='comparison' and comparison.state='confirmed' and comparison.reason is null
        and comparison.finished_at between ${at}::timestamptz-interval '48 hours' and ${at}::timestamptz
        and not exists(select 1 from blog_worker.attempt a where a.candidate_id=c.id and a.state in ('reserved','unknown'))`;
    return {topics,stock:supplyStatus(topics,at,this.reserveReplenishBeforeMs)};
  }
  async editorialStock(at=new Date()){
    return (await this.editorialReserve(at)).stock;
  }
  async recordAutomaticOutcome(result){
    // Operational state only. It cannot pause/resume, change policy or expose a
    // provider credential. The actual receipts remain the source of truth.
    const part=value=>value?Object.fromEntries(['status','reason','prepared','kind','renewable','requests','consecutive_misses','post_id','scheduled_at','cadence','provider','fallback_from','fallback_reason'].filter(k=>Object.hasOwn(value,k)).map(k=>[k,value[k]])):null;
    let supply=null;
    try {
      const existing=await this.sql`select c.explainer_key,c.post_id,c.first_attempt_day,c.reason,v.revision is not null as has_dossier,v.document,v.assessment,
        (select count(*)::int from blog_worker.attempt a where a.candidate_id=c.id and a.kind in ('text','comparison')) as attempts,
        (select count(*)::int from blog_worker.attempt a where a.candidate_id=c.id and a.kind='comparison') as comparisons,
        (select count(*)::int from blog_worker.attempt a where a.candidate_id=c.id and a.kind='comparison' and a.state='confirmed' and a.reason=any(${COMPARISON_FORMAT_ERRORS}::text[])) as format_failures,
        exists(select 1 from blog_worker.attempt a where a.candidate_id=c.id and a.kind='text') as text_attempts,
        exists(select 1 from blog_worker.attempt a where a.candidate_id=c.id and a.state in ('reserved','unknown')) as pending
        from blog_worker.candidate c left join lateral(select * from blog_worker.dossier_version where candidate_id=c.id order by revision desc limit 1)v on true
        where c.content_kind='explainer' and c.explainer_key not like 'auto-%'`;
      const explainer=explainerSupply(explainerCatalog,existing);
      const stock=await this.editorialStock();
      // Catalog potential is displayed separately from the approved reserve.
      supply={...explainer,stock,alert:stock.alert};
      if(stock.alert)console.warn(JSON.stringify({component:'blog-worker',event:'editorial_supply_low',...stock.alert}));
    } catch(error) {
      console.error('Failed to compute explainer supply:',error);
    }
    const state={at:new Date().toISOString(),generation:part(result.generation),research:part(result.research),publication:part(result.publication),supply};
    await this.sql`update blog_worker.control set snapshot=jsonb_set(coalesce(snapshot,'{}'::jsonb),'{operation}',${this.sql.json(state)}),heartbeat_at=now() where singleton=true`;
  }
  async syncPipeline(config,identity) {
    return this.sql.begin(async tx=>{
      const {control}=await lock(tx);
      for(const s of config.sources)await tx`insert into blog_worker.source_catalog(id,definition) values(${s.id},${tx.json(s)}) on conflict do nothing`;
      const [publicationInstalled]=await tx`select to_regclass('blog_worker.publication_policy') is not null as ready`;
      const publication=publicationInstalled.ready?(await tx`select enabled,starts_on,first_hour,last_hour,catch_up_enabled,catch_up_starts_on from blog_worker.publication_policy where singleton`)[0]:{enabled:false};
      const enabled=config.openai?.enabled===true,circuit=enabled?await this.apiCircuit(tx):null;
      const eligibility=enabled?await this.openAICreditStatus(identity,tx):null;
      const missingKey=enabled&&config.openai_runtime_ready===false;
      const api={enabled,eligible:eligibility?.eligible===true&&!circuit?.blocked&&!missingKey,
        reason:config.openai_error??(missingKey?'credentials_missing':null)??(circuit?.blocked?(circuit.reason??'openai_circuit_open'):eligibility?.reason)??null,
        cycle_cap:config.openai?.cycle_budget_micro_usd_cap??5000000,daily_cap:config.openai?.daily_budget_micro_usd_cap??250000,
        model:config.openai?.model_id??'gpt-6-luna',operations:config.openai?.schema_version===2?['text',...(config.openai.comparison_enabled?['comparison']:[]),...(config.openai.image_enabled?['image']:[])]:['text']};
    const provider=config.api_provider?{
      provider:config.api_provider,account_email:null,daily_calls_cap:null,weekly_calls_cap:null,daily_tokens_cap:null,weekly_tokens_cap:null,
      automatic_access_validation:false,model:api.model,image_model:config.openai?.image_model_id??null,
    }:{
      provider:config.policy.provider,account_email:config.policy.google_account_email??null,daily_calls_cap:googleUsageLimits(config.policy).dailyCalls??0,
      weekly_calls_cap:config.policy.google_weekly_calls_cap??0,daily_tokens_cap:googleUsageLimits(config.policy).dailyTokens??0,
      weekly_tokens_cap:config.policy.google_weekly_tokens_cap??0,automatic_access_validation:config.policy.google_automatic_access_validation_enabled===true,
      model:config.policy.model_id,image_model:config.policy.image_model_id??null,
    };
      const limit=await capacity(tx);
      const snapshot={operation:control.snapshot?.operation??null,automatic_publication:publication,renewable_explainers:config.policy.automatic_explainers_enabled===true,
        ...provider,generation_enabled:config.policy.generation_enabled,images_enabled:config.policy.automatic_image_generation_enabled,
        automatic_explainers:config.policy.automatic_explainers_enabled===true,explainer_after_local_hour:config.policy.explainer_after_local_hour??null,operator_commands_only:config.policy.operator_commands_only===true,
        organization_id:identity?.organization_id??null,project_id:identity?.project_id??null,
        article_cap:config.policy.article_budget_micro_usd_cap_including_all_attempts,daily_cap:config.policy.daily_budget_micro_usd_cap,
        cycle_cap:config.policy.cycle_budget_micro_usd_cap,cycle_fraction:config.policy.cycle_grant_fraction_cap_basis_points,openai:api,
        editorial_focus:config.policy.editorial_focus??null,extra_batch:extraBatch(config.policy),
        per_day:limit>10?limit:dailyDraftCap(config.policy),per_week:limit>10?105:config.policy.new_drafts_per_week_cap};
      await tx`update blog_worker.control set snapshot=${tx.json(snapshot)},heartbeat_at=now() where singleton=true`;
      // A crash during an operator command never silently dispatches it again.
      await tx`update blog_worker.command set state='blocked',result='{"reason":"worker_interrupted"}'::jsonb,finished_at=now()
        where state='running' and started_at<now()-interval '5 minutes'`;
      return (await tx`select definition from blog_worker.source_catalog order by id`).map(r=>r.definition);
    });
  }
  async claimCommand() {
    return this.sql.begin(async tx=>{
      await lock(tx);
      const [command]=await tx`select * from blog_worker.command where state='queued' order by created_at limit 1 for update`;
      if(!command)return null;
      await tx`update blog_worker.command set state='running',started_at=now() where id=${command.id}`;return command;
    });
  }
  async completeCommand(id,result) {
    const blocked=result.generation?.status==='blocked'||result.generation?.status==='held'||result.image?.status==='blocked'||result.image?.status==='held';
    await this.sql`update blog_worker.command set state=${blocked?'blocked':'completed'},result=${this.sql.json(result)},finished_at=now() where id=${id} and state='running'`;
  }
  async summary() {
    const [control]=await this.sql`select paused,reason from blog_worker.control where singleton=true`;
    const candidates=await this.sql`select status,count(*)::int as count from blog_worker.candidate group by status`;
    const [usage]=await this.sql`select coalesce(sum(charged_micro_usd),0)::text as charged_micro_usd,
      coalesce(sum(reserved_micro_usd) filter(where state<>'confirmed'),0)::text as held_micro_usd,
      count(*)::int as attempts from blog_worker.attempt`;
    return {control,candidates,usage};
  }
  async correctImagePrice(record) {
    if(!record || !/^[a-f0-9-]{36}$/.test(record.attempt_id??'')
      || typeof record.verification_reference!=='string' || record.verification_reference.length<8)fail('invalid_price_correction');
    return this.sql.begin(async tx=>{
      const {at}=await lock(tx);
      const [a]=await tx`select * from blog_worker.attempt where id=${record.attempt_id} for update`;
      if(!a || a.kind!=='image' || a.state!=='confirmed' || a.charged_micro_usd===null)fail('price_correction_not_confirmed');
      const price=selectImagePrice([record.price],a.policy,at),cost=imageUsageCost(price,a.usage),previous=n(a.charged_micro_usd);
      if(cost<previous)fail('price_correction_cannot_reduce_charge');
      if(cost===previous && hash(price)===hash(a.price))return {status:'already_corrected',charged_micro_usd:cost};
      const [{actor}]=await tx`select current_user as actor`;
      await tx`insert into blog_worker.operator_event(actor_id,action,target,detail)
        values(${actor},'image_price_corrected',${a.id},${tx.json({previous_price:a.price,previous_charged_micro_usd:previous,
          corrected_price:price,corrected_charged_micro_usd:cost,usage:a.usage,verification_reference:record.verification_reference})})`;
      await tx`update blog_worker.attempt set price=${tx.json(price)},charged_micro_usd=${cost} where id=${a.id}`;
      if(cost>n(a.reserved_micro_usd))await tx`update blog_worker.control set paused=true,reason='usage_exceeded_reservation',updated_at=now() where singleton=true`;
      return {status:'price_corrected',previous_charged_micro_usd:previous,charged_micro_usd:cost};
    });
  }
  async reconcile(record) {
    if(!record || !/^[a-f0-9-]{36}$/.test(record.attempt_id??'') || typeof record.verification_reference!=='string'
      || record.verification_reference.length<8 || !Number.isSafeInteger(record.charged_micro_usd)||record.charged_micro_usd<0)fail('invalid_reconciliation');
    return this.sql.begin(async tx=>{
      await lock(tx);
      const [a]=await tx`select * from blog_worker.attempt where id=${record.attempt_id} for update`;
      if(!a || a.state!=='unknown')fail('reconciliation_not_pending');
      const google=a.provider==='google_subscription';
      if(google&&record.charged_micro_usd!==0)fail('invalid_reconciliation');
      const quota=google?subscriptionUsage(record.usage):null;
      await tx`update blog_worker.attempt set state='confirmed',charged_micro_usd=${record.charged_micro_usd},
        quota_used=${quota},usage=${tx.json({...(google?record.usage:{}),reconciliation_reference:record.verification_reference})},reason='manually_reconciled',finished_at=now() where id=${a.id}`;
      if(google&&quota>n(a.quota_reserved))await tx`update blog_worker.control set paused=true,reason='usage_exceeded_reservation',updated_at=now() where singleton=true`;
      // Reconciliation never retries, imports a draft or clears the circuit automatically.
      return {status:'reconciled',paused:true};
    });
  }
  async resume() {
    return this.sql.begin(async tx=>{
      await lock(tx);
      await pendingRequest(tx,true);
      const [exceeded]=await tx`select id from blog_worker.attempt where (charged_micro_usd>reserved_micro_usd or quota_used>quota_reserved)
        and not(provider='openai_api' and policy->>'editorial_pipeline' is not distinct from 'google_multisource_v1') limit 1`;
      if(exceeded)fail('usage_exceeded_reservation');
      await tx`update blog_worker.control set paused=false,reason=null,updated_at=now() where singleton=true`;
      return {status:'circuit_cleared_generation_still_subject_to_policy'};
    });
  }
}
async function holdAfterCharge(tx,id,cost){
  await tx`update blog_worker.candidate set status='held',reason='evidence_changed' where id=${id}`;
  return {status:'held',reason:'evidence_changed',charged_micro_usd:cost};
}

async function subscriptionBudget(tx,policy,at) {
  const [record]=await tx`select attestation from blog_worker.subscription where singleton=true`;
  if(policy.google_automatic_access_validation_enabled){
    validateSubscriptionBinding(record?.attestation,at,policy.google_account_email);
    const [access]=await tx`select state,binding_hash,succeeded_at,valid_until from blog_worker.google_access where singleton=true`;
    if(access?.state!=='valid'||access.binding_hash!==hash(record.attestation)||!(+access.succeeded_at<=+at)
      ||!(+access.valid_until>+at+180000)||+access.valid_until-(+access.succeeded_at)>21600000)fail('google_access_unverified');
  }else validateSubscription(record?.attestation,at,policy.google_account_email);
  const {day,week}=periodKeys(at);
  const [q]=await tx`select count(*) filter(where day=${day}::date)::int as day_calls,count(*) filter(where week=${week}::date)::int as week_calls,
    coalesce(sum(coalesce(quota_used,quota_reserved)) filter(where day=${day}::date),0) as day_tokens,
    coalesce(sum(coalesce(quota_used,quota_reserved)) filter(where week=${week}::date),0) as week_tokens from (
      select day,week,quota_used,quota_reserved from blog_worker.attempt where provider='google_subscription'
      union all select (created_at at time zone 'America/Sao_Paulo')::date,date_trunc('week',created_at at time zone 'America/Sao_Paulo')::date,
        (detail->>'quota_used')::bigint,0::bigint from blog_worker.operator_event e where e.action='google_diagnostic_usage' and not exists (
          select 1 from blog_worker.attempt a where e.actor_id='google_editorial_pilot'
          and e.detail->>'purpose'='Authorized real editorial batch; legacy-compatible usage accounting'
          and e.target=a.id::text and a.provider='google_subscription' and a.state='confirmed'
          and e.detail->>'usage_known'='true' and e.detail->>'kind'=a.kind
          and (e.detail->>'quota_used')::bigint=a.quota_used and e.detail->'usage'=a.usage
          and a.day=(e.created_at at time zone 'America/Sao_Paulo')::date)
    ) q`;
  const limits=googleUsageLimits(policy,at);
  if(q.day_calls>=limits.dailyCalls || q.week_calls>=policy.google_weekly_calls_cap)fail('google_call_limit');
  if(n(q.day_tokens)+limits.reservedTokens>limits.dailyTokens || n(q.week_tokens)+limits.reservedTokens>policy.google_weekly_tokens_cap)fail('google_token_limit');
}

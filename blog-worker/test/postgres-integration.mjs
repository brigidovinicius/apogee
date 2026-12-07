// Own temporary PostgreSQL cluster only. Never reads DATABASE_URL, .env or an API key.
// Run via the global npm queue; BLOG_TEST_PG_BIN must point to existing native PostgreSQL tools.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import {mkdtemp,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:net';
import {spawnSync} from 'node:child_process';
import postgres from 'postgres';
import {normalizeItem,cmsDraft} from '../src/editorial.mjs';
import {Store,migrate} from '../src/store.mjs';
import {tick} from '../src/worker.mjs';
import {supplyStatus} from '../src/supply.mjs';
import {openAIProvider} from '../src/provider.mjs';
import {createApiProvider} from '../src/api-provider.mjs';
import {loadCms} from './cms-harness.mjs';
import {dossierFixture} from './corroboration-fixture.mjs';
import {assessDossier,dossierHash,quoteUnits,resolveComparisonQuotes} from '../src/corroboration.mjs';
import {hash,periodKeys} from '../src/policy.mjs';
import {TOPICS,topicKey} from '../src/automatic-research.mjs';
import {FOCUSED_EDITORIAL_PLAN,focusProgress} from '../../make-it-fly-current/lib/blog/editorial-plan.mjs';
import {articleSource,referenceForUrl,ARTICLE_EXTRACTION_VERSION} from '../src/article-research.mjs';
import {explainerCatalog,explainerId} from '../src/explainers.mjs';
import {identity,policy,source,grant,cappedGrant,price,candidate,completed,imagePolicy,imagePrice,imageUsage,webpFixture} from './fixtures.mjs';
import {apiTextPolicy,apiOperationPolicy,DEFAULT_OPENAI_CONFIG} from '../src/openai-routing.mjs';

const bin=process.env.BLOG_TEST_PG_BIN;if(!bin)throw Error('Set BLOG_TEST_PG_BIN to native PostgreSQL binaries; no existing DB is accepted.');
const directory=await mkdtemp(join(tmpdir(),'apogee-blog-test-'));
const data=join(directory,'data');
const free=createServer();await new Promise(resolve=>free.listen(0,'127.0.0.1',resolve));
const port=free.address().port;await new Promise(resolve=>free.close(resolve));
function pg(command,args){const result=spawnSync(join(bin,command),args,{encoding:'utf8',timeout:60000});if(result.status!==0)throw Error(command+' failed: '+result.stderr);}
pg('initdb',['-D',data,'-A','trust','-U','blog_test','--no-locale','-E','UTF8']);
let started=false,admin,runtime,other,cmsClient,editorClient,passed=0;
try{
  pg('pg_ctl',['-D',data,'-l',join(directory,'postgres.log'),'-o',`-h 127.0.0.1 -p ${port} -k ${directory} -c shared_buffers=16MB -c max_connections=12 -c fsync=off`,'-w','start']);started=true;
  const connection={host:'127.0.0.1',port,database:'postgres',username:'blog_test',ssl:false,max:2,prepare:false,onnotice:()=>{}};
  admin=postgres(connection);
  // Actual checked-in CMS DDL, only inside our newly-created temporary cluster.
  for(const file of ['0000_init.sql','0002_rapid_queen_noir.sql'])
    await admin.unsafe(await readFile(new URL('../../make-it-fly-current/drizzle/'+file,import.meta.url),'utf8'));
  // Drizzle customizes postgres-js type parsers. Keep the CMS client independent of worker/admin clients.
  cmsClient=postgres(connection);const cms=loadCms(cmsClient);
  await admin`insert into public."user"(id,name,email) values('test-editor','Synthetic Editor','editor@example.test')`;
  assert.equal(await migrate(admin),'applied');assert.equal(await migrate(admin),'already_applied');
  await admin.unsafe(`CREATE ROLE blog_runtime LOGIN;
    GRANT USAGE ON SCHEMA blog_worker TO blog_runtime;
    GRANT SELECT ON ALL TABLES IN SCHEMA blog_worker TO blog_runtime;
    GRANT INSERT,UPDATE ON blog_worker.candidate,blog_worker.attempt,blog_worker.source_state,blog_worker.control,blog_worker.image_job,blog_worker.source_catalog,blog_worker.command,blog_worker.captured_document,blog_worker.quota_observation,blog_worker.reference_discovery TO blog_runtime;
    GRANT DELETE ON blog_worker.candidate,blog_worker.captured_document,blog_worker.quota_observation TO blog_runtime;
    GRANT USAGE ON SEQUENCE blog_worker.quota_observation_id_seq TO blog_runtime;
    GRANT EXECUTE ON FUNCTION blog_worker.block_openai(text),blog_worker.claim_google_access(text,text),blog_worker.settle_google_access(uuid,jsonb),blog_worker.prepare_automatic_research(text,jsonb,text),blog_worker.record_assisted_comparison(text,uuid,jsonb,jsonb),blog_worker.import_draft(text,jsonb),blog_worker.queue_cover(text,text,text,text),blog_worker.import_cover(text,text),blog_worker.schedule_automatic_publication() TO blog_runtime;`);
  await admin.unsafe(`CREATE ROLE blog_editor LOGIN;
    GRANT USAGE ON SCHEMA public,blog_worker TO blog_editor;
    GRANT SELECT ON ALL TABLES IN SCHEMA blog_worker TO blog_editor;
    GRANT SELECT ON public.blog_post,public.blog_media TO blog_editor;
    GRANT UPDATE ON public.blog_post TO blog_editor;
    GRANT INSERT ON blog_worker.dossier_version,blog_worker.post_review,blog_worker.operator_event,blog_worker.command,blog_worker.candidate TO blog_editor;
    GRANT UPDATE ON blog_worker.control,blog_worker.candidate TO blog_editor;
    GRANT USAGE ON SEQUENCE blog_worker.operator_event_id_seq,blog_worker.post_review_id_seq TO blog_editor;`);
  editorClient=postgres({...connection,username:'blog_editor'});
  runtime=postgres({...connection,username:'blog_runtime'});other=postgres({...connection,username:'blog_runtime'});
  const store=new Store(runtime),second=new Store(other),operator=new Store(admin);
  async function reset(){
    await admin.unsafe('TRUNCATE blog_worker.reference_discovery,blog_worker.google_access,blog_worker.subscription,blog_worker.source_catalog,blog_worker.command,blog_worker.operator_event,blog_worker.attempt,blog_worker.candidate,blog_worker.benefit,blog_worker.source_state,public.blog_post_event,public.blog_post RESTART IDENTITY CASCADE');
    await admin`update blog_worker.control set paused=false,reason=null`;
    await admin`update blog_worker.publication_policy set enabled=false,catch_up_enabled=false,daily_batch_starts_on=null,daily_batch_authorization_reference=null`;
    await admin`update blog_worker.openai_circuit set blocked=false,reason=null`;
  }
  async function setup({benefit=grant(),items=[candidate()]}={}){await reset();await operator.attestGrant(benefit,identity);for(const c of items)await store.ingest(c);}
  const options=(overrides={})=>({policy,catalog:[price()],identity,sources:[source],...overrides});
  async function check(name,run){await run();passed++;console.log('PASS '+name);}

  await check('migration 023 enables both editorial leads without authorizing their content',async()=>{
    const ids=['SIG_DESCHAMPS','SIG_MANO_DEYVIN'];
    const definitions=await admin`select id,definition from blog_worker.source_catalog where id=any(${ids}::text[]) order by id`;
    assert.deepEqual(definitions.map(({id,definition:d})=>[id,d.type,d.enabled,d.discovery_only,d.feed_content_approved]),
      [['SIG_DESCHAMPS','tabnews_author',true,true,false],['SIG_MANO_DEYVIN','rss',true,true,false]]);
    const source=definitions[0].definition,links=['https://openai.com/index/synthetic-launch/','https://www.anthropic.com/news/synthetic-launch'];
    const item={title:'OpenAI anuncia lançamento sintético',link:'https://www.tabnews.com.br/NewsletterOficial/fixture',
      isoDate:new Date().toISOString(),source_url:links[0]};
    const discovered=normalizeItem(item,source,new Date());
    assert.equal(await store.ingest(discovered),'created');
    assert.equal(await store.ingest(normalizeItem({...item,source_url:links[1]},source,new Date())),'duplicate');
    const [row]=await admin`select artifact,evidence from blog_worker.candidate where id=${discovered.id}`;
    assert.deepEqual(row.artifact.discovery.urls,links.slice(1));
    assert.deepEqual(row.evidence,[]);
    const references=await admin`select definition from blog_worker.research_reference where id=any(${ids.map(id=>'ARTICLE_'+id)}::text[])`;
    assert.equal(references.length,2);
    assert.ok(references.every(r=>r.definition.enabled===true&&r.definition.content_approved===false));
    assert.equal((await admin`select count(*)::int n from blog_worker.captured_document where candidate_id=${discovered.id}`)[0].n,0);
  });
  await check('migration 021 enables the curated sources atomically and is idempotent',async()=>{
    await reset();
    const migration=await readFile(new URL('../sql/021-curated-sources.sql',import.meta.url),'utf8');
    const configured=JSON.parse(await readFile(new URL('../config/sources.json',import.meta.url),'utf8'));
    const curated=JSON.parse(migration.match(/\$sources\$(\[[\s\S]*?\])\$sources\$/)[1]);
    const ids=curated.map(({id})=>id);
    for(const {id} of curated){
      const source=configured.find(row=>row.id===id);
      assert.equal(source.enabled,false);
      await admin`insert into blog_worker.source_catalog(id,definition) values(${id},${admin.json(source)})`;
    }
    await assert.rejects(()=>admin.begin(async tx=>{
      await tx.unsafe(migration);
      throw Error('synthetic migration failure');
    }),/synthetic migration failure/);
    const sources=()=>admin`select id,definition->>'enabled' as enabled,revision from blog_worker.source_catalog where id=any(${ids}::text[]) order by id`;
    assert.ok((await sources()).every(row=>row.enabled==='false'));
    await admin.begin(tx=>tx.unsafe(migration));
    const enabled=await sources();
    assert.equal(enabled.length,20);
    assert.ok(enabled.every(row=>row.enabled==='true'));
    await admin.begin(tx=>tx.unsafe(migration));
    assert.deepEqual(await sources(),enabled);
    const [reference]=await admin`select definition->>'path_prefix' as path_prefix from blog_worker.research_reference where id='ARTICLE_REF03'`;
    assert.equal(reference.path_prefix,'/tecmundo/');
    assert.equal((await admin`select count(*)::int as n from blog_worker.migration where version=21`)[0].n,1);
  });

  await check('free-credit authorization diagnostics are read-only and never reserve API calls',async()=>{
    await reset();assert.deepEqual(await store.openAICreditStatus(identity),{eligible:false,reason:'benefit_unverified'});
    await operator.attestGrant(grant(),identity);
    const status=await runtime.begin(async tx=>{
      await tx`set transaction read only`;
      return new Store(tx).openAICreditStatus(identity);
    });
    assert.equal(status.eligible,true);
    assert.equal((await admin`select count(*)::int as count from blog_worker.attempt`)[0].count,0);
  });

  await check('legacy mixed-balance grants cannot authorize text or images, even after an old attestation',async()=>{
    await setup();const g={...grant(),billing_scope:'authorized_shared_organization',no_paid_balance:false,no_paid_billing:false,
      dedicated_project:false,credit_safety_buffer_micro_usd:1000000,authorization_reference:'Historical authorization is insufficient for free-credit-only use'};
    await assert.rejects(()=>operator.attestGrant(g,identity),/free_credit_isolation_required/);
    await admin`update blog_worker.benefit set attestation=${admin.json(g)}`;
    assert.deepEqual(await store.openAICreditStatus(identity),{eligible:false,reason:'free_credit_isolation_required'});
    await assert.rejects(()=>store.reserve(options()),/free_credit_isolation_required/);
    await assert.rejects(()=>store.reserveImage(options({policy:imagePolicy,catalog:[price(),imagePrice()]})),/free_credit_isolation_required/);
    assert.equal((await admin`select count(*)::int as count from blog_worker.attempt`)[0].count,0);
    assert.equal((await admin`select paused from blog_worker.control`)[0].paused,false);
  });

  await check('new marketing and startup references are available to research without runtime registry-write privileges',async()=>{
    const rows=await runtime`select id,definition from blog_worker.research_reference where id in ('ARTICLE_REF45','ARTICLE_REF46','ARTICLE_REF47') order by id`;
    assert.deepEqual(rows.map(r=>r.id),['ARTICLE_REF45','ARTICLE_REF46','ARTICLE_REF47']);
    assert.ok(rows.every(r=>r.definition.enabled&&r.definition.content_approved&&r.definition.rights_reference.includes('sem reprodução integral')));
    const [privileges]=await runtime`select has_table_privilege(current_user,'blog_worker.research_reference','SELECT') as read,has_table_privilege(current_user,'blog_worker.research_reference','UPDATE') as write`;
    assert.deepEqual(privileges,{read:true,write:false});
    assert.ok((await runtime`select definition from blog_worker.research_reference where id='ARTICLE_PRIMARY_MICROSOFT_EDUCATION'`)[0].definition.article_hosts.includes('support.microsoft.com'));
  });
  await check('STE editorial references are available without enabling feeds, modifying prior settings or expanding runtime grants',async()=>{
    const ids=['ARTICLE_EXPERT_TECHSCRIBE','ARTICLE_PRIMARY_ASD_STE','ARTICLE_REF_PLUSTAG'];
    const rows=await runtime`select id,definition from blog_worker.research_reference where id in ${runtime(ids)} order by id`;
    assert.deepEqual(rows.map(r=>r.id),ids);
    assert.ok(rows.every(r=>r.definition.content_approved&&r.definition.collection_approval_reference.includes('2026-11-16')&&r.definition.rights_reference.includes('sem reprodução integral')));
    const [privileges]=await runtime`select has_table_privilege(current_user,'blog_worker.research_reference','UPDATE') as write,has_table_privilege(current_user,'public.blog_post','UPDATE') as publish,has_table_privilege(current_user,'blog_worker.publication_policy','UPDATE') as policy`;
    assert.deepEqual(privileges,{write:false,publish:false,policy:false});
    await admin`update blog_worker.research_reference set definition=jsonb_set(definition,'{enabled}','false'::jsonb) where id='ARTICLE_REF_PLUSTAG'`;
    assert.equal(await migrate(admin),'already_applied');
    assert.equal((await runtime`select definition->>'enabled' as enabled from blog_worker.research_reference where id='ARTICLE_REF_PLUSTAG'`)[0].enabled,'false');
    await admin`update blog_worker.research_reference set definition=jsonb_set(definition,'{enabled}','true'::jsonb) where id='ARTICLE_REF_PLUSTAG'`;
  });
  await check('runtime cannot alter benefits or publish directly',async()=>{
    await assert.rejects(()=>runtime`insert into blog_worker.benefit(id) values('forged')`,/permission denied/);
    await assert.rejects(()=>runtime`update public.blog_post set status='published'`,/permission denied/);
  });
  await check('disabled, ungranted, unpriced and unapproved source paths make zero requests',async()=>{
    await reset();await store.ingest(candidate());
    await assert.rejects(()=>store.reserve(options()),/benefit_unverified/);
    await operator.attestGrant(grant(),identity);
    await assert.rejects(()=>store.reserve(options({catalog:[]})),/price_missing/);
    await assert.rejects(()=>store.reserve(options({policy:{...policy,generation_enabled:false}})),/generation_disabled/);
    await assert.rejects(()=>store.reserve(options({sources:[{...source,enabled:false}]})),/no_approved_sources/);
    assert.equal((await admin`select count(*)::int as count from blog_worker.attempt`)[0].count,0);
  });
  await check('only one concurrent reservation and remaining grant cannot be double-spent',async()=>{
    await setup({benefit:{...grant(),remaining_micro_usd:16000},items:[candidate(1),candidate(2)]});
    const results=await Promise.allSettled([store.reserve(options()),second.reserve(options())]);
    assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
    assert.equal(results.filter(x=>x.status==='rejected').length,1);
    assert.equal((await admin`select sum(reserved_micro_usd)::int as amount from blog_worker.attempt`)[0].amount,16000);
  });
  await check('one private CMS draft, atomic settlement and idempotent recollection',async()=>{
    await setup();const r=await store.reserve(options()),done=await store.finish(r,completed);assert.equal(done.status,'draft');assert.equal(done.charged_micro_usd,3000);
    const [post]=await admin`select * from public.blog_post`;assert.equal(post.status,'draft');assert.equal(post.scheduled_at,null);assert.equal(post.published_at,null);assert.equal(post.seo_noindex,true);
    assert.ok(post.body.includes('https://example.org/research/1'));
    assert.equal(await store.ingest(candidate()),'duplicate');assert.equal((await store.reserve(options())).status,'idle');
    await assert.rejects(()=>store.finish(r,completed),/stale_completion/);
    assert.equal((await admin`select count(*)::int as count from public.blog_post`)[0].count,1);
    assert.equal((await admin`select count(*)::int as count from public.blog_post_event`)[0].count,1);
  });
  await check('unknown timeout holds money, pauses globally and refuses automatic retry',async()=>{
    await setup();const r=await store.reserve(options());assert.equal((await store.finish(r,{outcome:'unknown'})).status,'held');
    await assert.rejects(()=>second.reserve(options()),/paused/);
    await assert.rejects(()=>operator.resume(),/request_pending/);
    const [a]=await admin`select * from blog_worker.attempt`;assert.equal(a.state,'unknown');assert.equal(Number(a.reserved_micro_usd),16000);assert.equal(a.charged_micro_usd,null);
    await operator.reconcile({attempt_id:r.id,charged_micro_usd:16000,verification_reference:'fixture-provider-cost-record'});
    assert.equal((await store.summary()).control.paused,true);await operator.resume();
    assert.equal((await store.reserve(options())).status,'idle'); // held candidate is never auto-requeued
  });
  await check('cache classes settle the ledger using the price frozen in the reservation',async()=>{
    await setup();const tariff={...price(),cache_write_micro_usd_per_million:1250000};
    const r=await store.reserve(options({catalog:[tariff]}));
    assert.equal(Number((await admin`select reserved_micro_usd from blog_worker.attempt`)[0].reserved_micro_usd),18000);
    const result=await store.finish(r,{...completed,usage:{input_tokens:1000,output_tokens:500,total_tokens:1500,
      input_tokens_details:{cached_tokens:300,cache_write_tokens:300}}});
    assert.equal(result.status,'draft');assert.equal(result.charged_micro_usd,2805);
    assert.equal(Number((await admin`select charged_micro_usd from blog_worker.attempt`)[0].charged_micro_usd),2805);
  });
  await check('missing cache usage holds the full reservation and creates no draft',async()=>{
    await setup();const r=await store.reserve(options());const usage={...completed.usage};delete usage.input_tokens_details;
    assert.equal((await store.finish(r,{...completed,usage})).status,'held');
    const [a]=await admin`select * from blog_worker.attempt`;
    assert.equal(a.state,'unknown');assert.equal(a.charged_micro_usd,null);assert.equal(Number(a.reserved_micro_usd),16000);
    assert.equal((await admin`select count(*)::int as count from public.blog_post`)[0].count,0);
    await assert.rejects(()=>operator.resume(),/request_pending/);

  });
  await check('crash recovery fences late responses and retains the reservation across instances',async()=>{
    await setup();const r=await store.reserve(options());await admin`update blog_worker.attempt set created_at=now()-interval '6 minutes' where id=${r.id}`;
    assert.equal(await second.recover(),1);await assert.rejects(()=>store.finish(r,completed),/stale_completion/);
    assert.equal((await second.summary()).usage.held_micro_usd,'16000');
    assert.equal((await admin`select count(*)::int as count from public.blog_post`)[0].count,0);
  });
  await check('one syntax repair uses the same article budget and never creates a third attempt',async()=>{
    await setup();const invalid={...completed,text:'{'};
    const first=await store.reserve(options());assert.equal((await store.finish(first,invalid)).status,'repair_pending');
    const repair=await store.reserve(options());assert.ok(repair.body.instructions.includes('tentativa anterior'));
    assert.equal((await store.finish(repair,invalid)).status,'held');
    assert.equal((await store.reserve(options())).status,'idle');
    assert.equal((await admin`select count(*)::int as count from blog_worker.attempt`)[0].count,2);
  });
  await check('repair exceeding the shared article ceiling is refused before dispatch',async()=>{
    await setup();const limited={...policy,article_budget_micro_usd_cap_including_all_attempts:17000};
    const first=await store.reserve(options({policy:limited}));await store.finish(first,{...completed,text:'{'});
    await assert.rejects(()=>store.reserve(options({policy:limited})),/article_budget/);
    assert.equal((await admin`select count(*)::int as count from blog_worker.attempt`)[0].count,1);
  });
  await check('day and week frequencies count first reservations, including invalid outputs',async()=>{
    await setup({items:[candidate(1),candidate(2)]});const r=await store.reserve(options());await store.finish(r,{outcome:'not_sent',reason:'input_limit'});
    await assert.rejects(()=>store.reserve(options()),/draft_frequency/);
    await reset();await operator.attestGrant(grant(),identity);
    const {day,week}=periodKeys(new Date());
    for(let i=1;i<=5;i++){await store.ingest(candidate(i));await admin`update blog_worker.candidate set status='held',first_attempt_day=${day}::date-1,first_attempt_week=${week}::date where id=${candidate(i).id}`;}
    await store.ingest(candidate(6));await assert.rejects(()=>store.reserve(options()),/draft_frequency/);
  });
  await check('daily and cycle spend cannot be reset by retries or refreshed balance attestations',async()=>{
    const g=grant();await setup({benefit:g});const r=await store.reserve(options());await store.finish(r,{...completed,text:'{'});
    await assert.rejects(()=>store.reserve(options({policy:{...policy,daily_budget_micro_usd_cap:17000}})),/daily_budget/);
    await operator.attestGrant({...g,verified_at:new Date().toISOString()},identity);
    await assert.rejects(()=>store.reserve(options({policy:{...policy,cycle_budget_micro_usd_cap:17000}})),/cycle_budget/);
    await assert.rejects(()=>operator.attestGrant({...g,provider_grant_id:'another-grant'},identity),/overlapping_cycle/);
  });
  await check('expired and revoked benefits stop dispatch without touching balances',async()=>{
    await setup();await admin`update blog_worker.benefit set expires_at=now()-interval '1 minute'`;
    await assert.rejects(()=>store.reserve(options()),/benefit_unverified/);
    assert.equal((await admin`select count(*)::int as count from blog_worker.attempt`)[0].count,0);
    await setup();await admin`update blog_worker.benefit set revoked_at=now()`;await assert.rejects(()=>store.reserve(options()),/benefit_unverified/);
  });
  await check('usage outside reservation trips circuit and never imports',async()=>{
    await setup();const r=await store.reserve(options());const out={...completed,usage:{input_tokens:9000,output_tokens:2000,total_tokens:11000,input_tokens_details:{cached_tokens:0,cache_write_tokens:0}}};
    assert.equal((await store.finish(r,out)).reason,'usage_exceeded_reservation');await assert.rejects(()=>operator.resume(),/usage_exceeded_reservation/);
    assert.equal((await admin`select count(*)::int as count from public.blog_post`)[0].count,0);
  });
  await check('material source change after reservation holds the result for review',async()=>{
    await setup();const r=await store.reserve(options());const changed=candidate();changed.evidence[0].text+=' Updated evidence.';changed.evidence[0].content_hash=hash(changed.evidence[0].text);changed.evidence_hash=hash(changed.evidence);
    await store.ingest(changed);assert.equal((await store.finish(r,completed)).reason,'evidence_changed');
    assert.equal((await admin`select count(*)::int as count from public.blog_post`)[0].count,0);
  });
  await check('all five editorias receive fair initial selection',async()=>{
    const editorias=['ia','startups','ciencia-espaco','tecnologia','oportunidades'];
    await setup({items:editorias.map((e,i)=>candidate(i+1,e))});const selected=[];
    for(let i=0;i<5;i++){
      // Simulate distinct days while retaining the fair-selection history; no additional provider calls.
      await admin`update blog_worker.candidate set first_attempt_day=null,first_attempt_week=null where status='draft'`;
      const r=await store.reserve(options());selected.push(r.candidate.editoria);assert.equal((await store.finish(r,completed)).status,'draft');
    }
    assert.deepEqual(new Set(selected),new Set(editorias));
  });
  await check('full tick collects RSS without provider and exposes blocked generation honestly',async()=>{
    await reset();let calls=0;
    const config={policy:{...policy,generation_enabled:false},sources:[source],catalog:[]};
    const text=`<rss version="2.0"><channel><title>Fixture</title><item><title>Fresh research</title><link>https://example.org/full</link><pubDate>${new Date().toUTCString()}</pubDate><description>${candidate().evidence[0].text}</description></item></channel></rss>`;
    const result=await tick({store,config,identity,provider:()=>assert.fail('no generation'),download:async()=>{calls++;return {body:text};}});
    assert.equal(result.collection.created,1);assert.equal(result.generation.reason,'generation_disabled');
    await tick({store,config,identity,download:()=>assert.fail('source interval respected')});assert.equal(calls,1);
  });
  await check('source failures persist Retry-After and exponential backoff without blocking other sources',async()=>{
    await reset();await store.claimSource(source);await store.sourceResult(source.id,'feed_error',{retryAfter:7200});
    const [s]=await admin`select failures,next_due_at>now()+interval '119 minutes' as delayed from blog_worker.source_state`;
    assert.equal(s.failures,1);assert.equal(s.delayed,true);assert.equal(await second.claimSource(source),null);
    assert.ok(await second.claimSource({...source,id:'OTHER'}));
  });
  await check('retention clears only disposable evidence and preserves draft provenance',async()=>{
    await setup({items:[candidate(1),candidate(2),candidate(3)]});const r=await store.reserve(options());await store.finish(r,completed);
    const draft=r.candidate.id;
    await admin`update blog_worker.candidate set created_at=now()-interval '181 days' where id=${draft}`;
    const others=(await admin`select id from blog_worker.candidate where id<>${draft} order by id`).map(x=>x.id);
    await admin`update blog_worker.candidate set created_at=now()-interval '31 days' where id=${others[0]}`;
    await admin`update blog_worker.candidate set created_at=now()-interval '181 days' where id=${others[1]}`;
    assert.equal((await store.maintenance()).capture_allowed,true);
    const rows=await admin`select id,evidence from blog_worker.candidate`;
    assert.equal(rows.length,2);assert.equal(rows.find(x=>x.id===draft).evidence.length,1);assert.equal(rows.find(x=>x.id===others[0]).evidence.length,0);
  });
  const feedXml=()=>{
    const item=`<item><title>Synthetic research for complete flow</title><link>https://example.org/complete?utm_source=test</link><guid>complete-flow</guid><pubDate>${new Date().toUTCString()}</pubDate><description>${candidate().evidence[0].text}</description></item>`;
    return `<rss version="2.0"><channel><title>Synthetic feed</title>${item}${item}</channel></rss>`;
  };
  const response=body=>new Response(JSON.stringify(body),{headers:{'Content-Type':'application/json'}});
  const completion=(text=completed.text)=>({model:policy.model_id,service_tier:'default',status:'completed',usage:completed.usage,
    output:[{type:'message',content:[{type:'output_text',text}]}]});
  const fullConfig=()=>({policy,sources:[source],catalog:[price()]});
  await check('retention preserves full snapshots referenced by any immutable dossier version',async()=>{
    await reset();await store.ingest(candidate());await store.ingest(candidate(2));
    const rows=await admin`select id,candidate_id from blog_worker.captured_document order by candidate_id`;
    assert.equal(rows.length,2);const referenced=rows[0];const document=dossierFixture(1);document.documents[0].capture_id=referenced.id;
    await admin`insert into blog_worker.dossier_version(candidate_id,revision,document,document_hash,assessment,actor_id,source_hash,change_reason) values(${referenced.candidate_id},1,${admin.json(document)},${dossierHash(document)},${admin.json(assessDossier(document))},'test-editor','synthetic-snapshot-hash','Keep the original source supporting editorial history')`;
    await admin`update blog_worker.captured_document set captured_at=now()-interval '31 days'`;
    await store.maintenance();
    const remaining=await admin`select id from blog_worker.captured_document`;assert.deepEqual(remaining.map(r=>r.id),[referenced.id]);
  });
  await check('RSS to real adapter to durable private CMS draft, public queries and cached recollection',async()=>{
    await reset();await operator.attestGrant(grant(),identity);const calls=[];
    const provider=openAIProvider({apiKey:'sk-synthetic-not-a-real-key',identity,fetcher:async(url,request)=>{
      const [pending]=await admin`select state,reserved_micro_usd from blog_worker.attempt`;
      assert.equal(pending.state,'reserved');assert.equal(Number(pending.reserved_micro_usd),16000);
      const payload=JSON.parse(request.body);calls.push({url,payload});
      assert.equal(payload.model,policy.model_id);assert.deepEqual(payload.tools,[]);
      assert.equal(request.headers['OpenAI-Project'],identity.project_id);
      return response(url.endsWith('/input_tokens')?{input_tokens:1000}:completion());
    }});
    const config=fullConfig();
    const result=await tick({store,config,identity,provider,download:async()=>({body:feedXml(),etag:'"fixture-v1"'})});
    assert.deepEqual(result.collection,{sources:1,created:1,duplicate:1,failed:0});assert.equal(result.generation.status,'draft');
    assert.equal(calls.length,2);assert.ok(calls[0].url.endsWith('/input_tokens'));assert.ok(calls[1].url.endsWith('/responses'));
    const [c]=await admin`select * from blog_worker.candidate`;assert.equal(c.url,'https://example.org/complete');assert.equal(c.artifact.human_review_required,true);
    const post=await cms.getAdminPost(result.generation.post_id);
    assert.equal(post.status,'draft');assert.equal(post.seoNoIndex,true);assert.equal(post.revision,1);assert.equal(post.scheduledAt,null);assert.equal(post.publishedAt,null);
    assert.equal((await cms.listAdminPosts(1)).total,1);assert.equal(await cms.getPublicPost(post.slug),null);
    assert.equal((await cms.listPublicPosts(null,1)).total,0);assert.deepEqual(await cms.listPublicPostUrls(),[]);
    assert.equal((await cms.listPostEvents(post.id))[0].action,'automated_draft_requires_review');
    assert.equal((await store.summary()).usage.charged_micro_usd,'3000');
    await admin`update blog_worker.source_state set next_due_at=now()-interval '1 second'`;
    const replay=await tick({store,config,identity,provider:()=>assert.fail('draft must never regenerate'),download:async(_url,_hosts,headers)=>{
      assert.equal(headers.etag,'"fixture-v1"');return {notModified:true};
    }});
    assert.equal(replay.generation.status,'idle');assert.equal((await cms.listAdminPosts(1)).total,1);
  });
  await check('CMS review, media privacy, stale edit, scheduling, publication and withdrawal use actual data functions',async()=>{
    await setup();const done=await store.finish(await store.reserve(options()),completed);let post=await cms.getAdminPost(done.post_id);
    const media=Buffer.from([0,1,2,3]);
    await cms.createPostMedia({id:'synthetic-media',postId:post.id,alt:'Imagem sintética de teste',caption:'Fixture sem ativo externo',width:1,height:1,image:media});
    assert.equal(await cms.getPostMediaImage('synthetic-media',false),null);
    assert.deepEqual(await cms.getPostMediaImage('synthetic-media',true),media);
    const edit=(intent,extra={})=>({id:post.id,revision:post.revision,slug:post.slug,title:post.title,excerpt:post.excerpt,body:post.body,
      category:post.category,featured:false,seoTitle:post.seoTitle,seoDescription:post.seoDescription,focusKeyword:null,
      seoNoIndex:true,coverMediaId:'synthetic-media',videoUrl:null,intent,scheduledAt:null,actorId:'test-editor',actorName:'Synthetic Editor',...extra});
    const stale=edit('save');assert.notEqual(await cms.savePost(edit('save')),'conflict');
    assert.equal(await cms.savePost(stale),'conflict');post=await cms.getAdminPost(post.id);
    await cms.savePost(edit('schedule',{scheduledAt:new Date(Date.now()+3600000)}));post=await cms.getAdminPost(post.id);
    assert.equal(post.status,'scheduled');assert.equal(await cms.getPublicPost(post.slug),null);
    await cms.savePost(edit('publish',{seoNoIndex:false}));post=await cms.getAdminPost(post.id);
    assert.equal((await cms.getPublicPost(post.slug)).id,post.id);assert.equal((await cms.listPublicPosts(post.category,1)).total,1);
    assert.equal((await cms.listPublicPostUrls()).length,1);assert.deepEqual(await cms.getPostMediaImage('synthetic-media',false),media);
    await cms.savePost(edit('unpublish'));post=await cms.getAdminPost(post.id);
    assert.equal(await cms.getPublicPost(post.slug),null);assert.equal(await cms.getPostMediaImage('synthetic-media',false),null);
    assert.deepEqual(await cms.listPublicPostUrls(),[]);
    await cms.savePost(edit('archive'));assert.equal((await cms.getAdminPost(post.id)).status,'archived');
    assert.deepEqual((await cms.listPostEvents(post.id)).map(e=>e.action),['archive','unpublish','publish','schedule','editado','automated_draft_requires_review']);
    await assert.rejects(()=>runtime`update public.blog_post set status='published',published_at=now()`,/permission denied/);
  });
  await check('one invalid response is repaired through the adapter and charged within the same article',async()=>{
    await reset();await operator.attestGrant(grant(),identity);let generates=0,counts=0;
    const provider=openAIProvider({apiKey:'sk-synthetic-not-a-real-key',identity,fetcher:async(url,request)=>{
      if(url.endsWith('/input_tokens')){counts++;return response({input_tokens:1000});}
      generates++;if(generates===2)assert.ok(JSON.parse(request.body).instructions.includes('tentativa anterior'));
      return response(completion(generates===1?'{':completed.text));
    }});
    const config=fullConfig(),run=()=>tick({store,config,identity,provider,download:async()=>({body:feedXml()})});
    assert.equal((await run()).generation.status,'repair_pending');assert.equal((await run()).generation.status,'draft');
    assert.equal((await run()).generation.status,'idle');assert.equal(counts,2);assert.equal(generates,2);
    assert.equal((await store.summary()).usage.charged_micro_usd,'6000');assert.equal((await cms.listAdminPosts(1)).total,1);
  });
  await check('adapter timeout pauses subsequent ticks without releasing the charge or sending again',async()=>{
    await reset();await operator.attestGrant(grant(),identity);let calls=0;
    const provider=openAIProvider({apiKey:'sk-synthetic-not-a-real-key',identity,fetcher:async url=>{
      calls++;if(url.endsWith('/input_tokens'))return response({input_tokens:1000});throw Error('simulated timeout');
    }});
    const config=fullConfig(),run=()=>tick({store,config,identity,provider,download:async()=>({body:feedXml()})});
    assert.equal((await run()).generation.reason,'unknown_charge');assert.equal((await run()).generation.reason,'paused');
    assert.equal(calls,2);assert.equal((await store.summary()).usage.held_micro_usd,'16000');assert.equal((await cms.listAdminPosts(1)).total,0);
  });
  await check('CMS insert failure rolls back settlement and crash recovery does not regenerate',async()=>{
    await setup();const r=await store.reserve(options()),slug=cmsDraft(r.candidate,JSON.parse(completed.text)).slug;
    await admin`insert into public.blog_post(slug,title,excerpt,body,category,author_name) values(${slug},'Existing fixture','Fixture excerpt','Fixture body','estudos','Synthetic Editor')`;
    await assert.rejects(()=>store.finish(r,completed),e=>e.code==='23505');
    const [a]=await admin`select state,charged_micro_usd from blog_worker.attempt`;assert.equal(a.state,'reserved');assert.equal(a.charged_micro_usd,null);
    assert.equal((await admin`select post_id from blog_worker.candidate`)[0].post_id,null);
    await admin`update blog_worker.attempt set created_at=now()-interval '6 minutes'`;
    assert.equal(await store.recover(),1);await assert.rejects(()=>store.reserve(options()),/paused/);
  });
  const economical=()=>({...price(),input_micro_usd_per_million:100000,cached_input_micro_usd_per_million:10000,cache_write_micro_usd_per_million:125000,output_micro_usd_per_million:500000});
  const imageOptions=()=>options({policy:imagePolicy,catalog:[economical(),imagePrice()]});
  async function textThenImage(){await setup();const r=await store.reserve(imageOptions());await store.finish(r,completed);return store.reserveImage(imageOptions());}
  await check('image shares article ledger, attaches privately and never regenerates completed cover',async()=>{
    const r=await textThenImage();assert.equal(r.reserved_micro_usd,47120);
    const done=await store.finish(r,{outcome:'completed',image:webpFixture(),usage:imageUsage});assert.equal(done.status,'cover_ready');
    const post=await cms.getAdminPost(done.post_id);assert.equal(post.coverMediaId,done.media_id);assert.equal(post.revision,2);
    assert.equal((await store.summary()).usage.charged_micro_usd,'42260');
    assert.equal(await cms.getPostMediaImage(done.media_id,false),null);assert.ok(await cms.getPostMediaImage(done.media_id,true));
    assert.equal((await store.reserveImage(imageOptions())).status,'idle');assert.equal(await cms.getPublicPost(post.slug),null);
    await assert.rejects(()=>store.finish(r,{outcome:'unknown'}),/stale_completion/);
    const [{id}]=await admin`select blog_worker.import_cover(${r.candidate_id},'unused') as id`;assert.equal(id,done.media_id);
  });
  await check('standard price correction preserves previous charge in audit and is idempotent',async()=>{
    const r=await textThenImage();await store.finish(r,{outcome:'completed',image:webpFixture(),usage:imageUsage});
    const legacy={...imagePrice(),billing_mode:'batch',input_micro_usd_per_million:2500000,output_micro_usd_per_million:15000000};
    await admin`update blog_worker.attempt set price=${admin.json(legacy)},charged_micro_usd=20955 where id=${r.id}`;
    const record={attempt_id:r.id,price:imagePrice(),verification_reference:'Verified official standard rates; original usage retained'};
    assert.equal((await operator.correctImagePrice(record)).charged_micro_usd,41910);
    assert.equal((await operator.correctImagePrice(record)).status,'already_corrected');
    const events=await admin`select detail from blog_worker.operator_event where action='image_price_corrected'`;
    assert.equal(events.length,1);assert.equal(events[0].detail.previous_charged_micro_usd,20955);
    await assert.rejects(()=>operator.correctImagePrice({...record,price:legacy}),/image_price_unapproved/);
    await assert.rejects(()=>operator.correctImagePrice({...record,price:{...record.price,output_micro_usd_per_million:1000000}}),/cannot_reduce_charge/);
    await operator.correctImagePrice({...record,price:{...record.price,output_micro_usd_per_million:40000000}});
    assert.equal((await store.summary()).control.paused,true);
    await assert.rejects(()=>operator.resume(),/usage_exceeded_reservation/);
  });
  await check('image budget includes all text repairs and refuses dispatch when total cannot fit',async()=>{
    await setup();const o=imageOptions();o.policy={...imagePolicy,article_budget_micro_usd_cap_including_all_attempts:47400};
    const r=await store.reserve(o);await store.finish(r,completed);await assert.rejects(()=>store.reserveImage(o),/article_budget/);
    assert.equal((await store.summary()).usage.attempts,1);
  });
  await check('image timeout keeps full reservation and pauses without retry or losing the draft',async()=>{
    const r=await textThenImage();const done=await store.finish(r,{outcome:'unknown'});assert.equal(done.reason,'unknown_image_charge');
    assert.equal((await store.summary()).usage.held_micro_usd,'47120');assert.equal((await cms.listAdminPosts()).total,1);
    await assert.rejects(()=>store.reserveImage(imageOptions()),/paused/);await assert.rejects(()=>operator.resume(),/request_pending/);
  });
  await check('invalid image is charged once and cannot be attached or automatically retried',async()=>{
    const r=await textThenImage();const done=await store.finish(r,{outcome:'completed',image:Buffer.from('bad'),usage:imageUsage});
    assert.equal(done.reason,'invalid_image');assert.equal(done.charged_micro_usd,41910);
    assert.equal((await admin`select count(*)::int as n from public.blog_media`)[0].n,0);
    assert.equal((await store.reserveImage(imageOptions())).status,'idle');
  });
  await check('concurrent editing retains generated cover for explicit review and cannot overwrite published content',async()=>{
    const r=await textThenImage();await admin`update public.blog_post set title='Manual editor correction',revision=revision+1`;
    const done=await store.finish(r,{outcome:'completed',image:webpFixture(),usage:imageUsage});assert.equal(done.status,'cover_review');
    const [post]=await admin`select * from public.blog_post`;assert.equal(post.cover_media_id,null);assert.equal(post.title,'Manual editor correction');
    const pipeline=loadCms(cmsClient,'lib/blog/pipeline.ts');
    assert.equal(await pipeline.applyReviewedCover('test-editor',r.candidate_id,1),false);
    assert.equal(await pipeline.applyReviewedCover('test-editor',r.candidate_id,post.revision),true);
    assert.ok((await admin`select cover_media_id from public.blog_post`)[0].cover_media_id);
    assert.equal((await store.summary()).usage.attempts,2);
    await textThenImage();await admin`update public.blog_post set status='published',published_at=now()`;
    const [last]=await admin`select id from blog_worker.attempt where kind='image'`;
    const result=await store.finish({...r,id:last.id},{outcome:'completed',image:webpFixture(),usage:imageUsage});assert.equal(result.status,'cover_review');
    assert.equal(await pipeline.applyReviewedCover('test-editor',(await admin`select id from blog_worker.candidate`)[0].id,1),false);
  });
  await check('admin source changes persist, commands deduplicate and manual mode makes no unsolicited generation',async()=>{
    await setup();const pipeline=loadCms(cmsClient,'lib/blog/pipeline.ts');
    const config={policy:{...imagePolicy,operator_commands_only:true},sources:[source],catalog:[economical(),imagePrice()]};
    await store.syncPipeline(config,identity);
    assert.equal(await pipeline.savePipelineSource('test-editor',{...source,enabled:false},1),true);
    assert.equal(await pipeline.savePipelineSource('test-editor',source,1),false);
    assert.equal((await store.syncPipeline(config,identity))[0].enabled,false);
    assert.equal(await pipeline.savePipelineSource('test-editor',source,2),true);
    let requests=0;const provider=async r=>{requests++;return r.kind==='image'?{outcome:'completed',image:webpFixture(),usage:imageUsage}:completed;};
    const run=()=>tick({store,config,identity,provider,download:async()=>({notModified:true})});
    assert.equal((await run()).generation.reason,'waiting_for_editor');assert.equal(requests,0);
    assert.equal(await pipeline.enqueuePipeline('test-editor','generate',candidate().id),true);
    assert.equal(await pipeline.enqueuePipeline('test-editor','generate',candidate().id),false);
    assert.equal((await run()).image.status,'cover_ready');assert.equal(requests,2);
    const dash=await pipeline.getPipelineDashboard();assert.equal(dash.attempts.length,2);assert.equal(dash.commands[0].state,'completed');
    assert.equal(dash.candidates[0].image_state,'completed');assert.equal(dash.usage.charged,'42260');
    await run();assert.equal(requests,2);
    assert.equal(await pipeline.setPipelinePaused('test-editor',true),true);assert.equal((await store.summary()).control.paused,true);
  });
  const googlePolicy={...JSON.parse(await readFile(new URL('../config/policy.json',import.meta.url),'utf8')),google_account_email:'blog-owner@example.test',generation_enabled:true,automatic_image_generation_enabled:true};
  const subscription=()=>({account_email:'blog-owner@example.test',plan:'google_ai_pro',auth_method:'official_google_oauth',use_g1_credits:false,verified_at:new Date().toISOString(),valid_until:new Date(Date.now()+3600000).toISOString(),verification_reference:'Synthetic official account verification for integration tests'});
  const googleOptions=()=>options({policy:googlePolicy,catalog:[]});
  async function googleDossier(reviewed=true){
    const c=candidate(),document=dossierFixture(3),assessment=assessDossier(document,{comparisonVerified:reviewed});
    const [stored]=await admin`select evidence_hash from blog_worker.candidate where id=${c.id}`;
    await admin`insert into blog_worker.dossier_version(candidate_id,revision,document,document_hash,assessment,actor_id,reviewed_by,reviewed_at,source_hash,change_reason)
      values(${c.id},1,${admin.json(document)},${dossierHash(document)},${admin.json(assessment)},'test-editor',${reviewed?'test-editor':null},${reviewed?new Date():null},${stored.evidence_hash},'Synthetic fixture dossier')`;
  }
  const googleCompleted={...completed,text:JSON.stringify({...JSON.parse(completed.text),paragraphs:JSON.parse(completed.text).paragraphs.map(p=>({...p,claimIds:['C1']}))})};
  const googleUsage={input_tokens:10000,output_tokens:500,thinking_tokens:100,cache_read_tokens:10000,total_tokens:10500};
  await check('missing draft-wrapper permission blocks comparison and text before reserving or invoking a provider',async()=>{
    await reset();await operator.attestSubscription(subscription());await store.ingest(candidate());await googleDossier();
    await admin.unsafe('REVOKE EXECUTE ON FUNCTION blog_worker.import_draft(text,jsonb) FROM blog_runtime');
    try{
      await assert.rejects(()=>store.reserve(googleOptions()),/draft_import_unavailable/);
      await assert.rejects(()=>store.reserveComparison({...googleOptions(),candidateId:candidate().id}),/draft_import_unavailable/);
      assert.equal((await admin`select count(*)::int as n from blog_worker.attempt`)[0].n,0);
    }finally{await admin.unsafe('GRANT EXECUTE ON FUNCTION blog_worker.import_draft(text,jsonb) TO blog_runtime');}
    assert.equal(await runtime`select has_function_privilege(current_user,'blog_worker.import_draft_legacy(text,jsonb)','EXECUTE') permitted`.then(r=>r[0].permitted),false);
    assert.equal((await store.reserve(googleOptions())).status,'reserved');
  });
  await check('operator holds stay excluded from automatic comparison and explicit reservation',async()=>{
    await reset();await operator.attestSubscription(subscription());await store.ingest(candidate());await googleDossier(false);
    await admin`update blog_worker.candidate set status='held',reason='operator_hold' where id=${candidate().id}`;
    assert.equal(await store.nextAutomaticWork(googlePolicy),null);
    assert.equal((await store.reserveComparison({...googleOptions(),candidateId:candidate().id})).status,'idle');
    assert.equal((await admin`select count(*)::int as n from blog_worker.attempt`)[0].n,0);
  });
  await check('admin generation waits for a current eligible comparison and rejects stale evidence before enqueueing',async()=>{
    await reset();await store.ingest(candidate());await store.syncPipeline({policy:googlePolicy,sources:[source],catalog:[]},{});
    const pipeline=loadCms(cmsClient,'lib/blog/pipeline.ts'),editorial=loadCms(cmsClient,'lib/blog/dossier.ts');
    await admin`insert into public.blog_post(slug,title,excerpt,body,category,author_id,author_name) values('manual-admin-fixture','Manual draft fixture','Synthetic manual draft for admin coverage','Synthetic manual draft body for admin coverage. No article is published.','tecnologia','test-editor','Synthetic Editor')`;
    assert.equal((await pipeline.getPipelineDashboard()).totalPosts,1,'manual drafts count in CMS even without a worker candidate');
    assert.equal(await pipeline.enqueuePipeline('test-editor','generate',candidate().id),false,'one captured source is research, not a verified article');
    assert.equal((await pipeline.getPipelineDashboard()).candidates[0].generation_ready,false);
    await googleDossier(false);
    assert.equal(await pipeline.enqueuePipeline('test-editor','generate',candidate().id),false,'an unverified comparison cannot enter the generation queue');
    assert.equal(await editorial.reviewDossier('test-editor',candidate().id,1),true);
    assert.equal((await pipeline.getPipelineDashboard()).candidates[0].generation_ready,true);
    assert.equal(await pipeline.enqueuePipeline('test-editor','generate',candidate().id),true);
    await admin`update blog_worker.command set state='completed'`;
    await admin`update blog_worker.candidate set evidence_hash=${'f'.repeat(64)} where id=${candidate().id}`;
    assert.equal((await pipeline.getPipelineDashboard()).candidates[0].generation_ready,false);
    assert.equal(await pipeline.enqueuePipeline('test-editor','generate',candidate().id),false,'source changes invalidate readiness before another command is queued');
    assert.equal((await admin`select count(*)::int as n from blog_worker.attempt`)[0].n,0);
  });
  await check('Google subscription imports text and cover with zero API charge and distinct quota ledger',async()=>{
    await reset();await operator.attestSubscription(subscription());await store.ingest(candidate());await googleDossier();
    await assert.rejects(()=>runtime`update blog_worker.subscription set plan='google_ai_pro'`,/permission denied/);
    const r=await store.reserve(googleOptions());assert.equal(r.reserved_micro_usd,0);
    const done=await store.finish(r,{...googleCompleted,usage:googleUsage});assert.equal(done.status,'draft');
    const image=await store.reserveImage(googleOptions());assert.equal(image.reserved_micro_usd,0);
    const cover=await store.finish(image,{outcome:'completed',image:webpFixture(),usage:googleUsage});assert.equal(cover.status,'cover_ready');
    const attempts=await admin`select provider,benefit_id,charged_micro_usd,quota_used from blog_worker.attempt`;
    assert.equal(attempts.length,2);for(const a of attempts){assert.equal(a.provider,'google_subscription');assert.equal(a.benefit_id,null);assert.equal(Number(a.charged_micro_usd),0);assert.equal(Number(a.quota_used),20600);}
    assert.equal(await cms.getPostMediaImage(cover.media_id,false),null);
    const pipeline=loadCms(cmsClient,'lib/blog/pipeline.ts');await store.syncPipeline({policy:googlePolicy,sources:[source],catalog:[]},{});
    const dashboard=await pipeline.getPipelineDashboard();assert.equal(dashboard.quota.day_calls,2);assert.equal(dashboard.quota.day_tokens,'41200');assert.equal(dashboard.subscription.plan,'google_ai_pro');
  });
  await check('a second cover requires explicit authorization, preserves the original and cannot become an automatic retry',async()=>{
    await reset();await operator.attestSubscription(subscription());await store.ingest(candidate());await googleDossier();
    const r=await store.reserve(googleOptions());await store.finish(r,{...googleCompleted,usage:googleUsage});
    const first=await store.reserveImage(googleOptions());const old=await store.finish(first,{outcome:'completed',image:webpFixture(),usage:googleUsage});
    const [p]=await admin`select revision from public.blog_post where id=${old.post_id}`;
    await admin`update blog_worker.image_job set state='pending',media_id=null,image=null,expected_revision=${p.revision} where candidate_id=${candidate().id}`;
    await assert.rejects(()=>store.reserveImage(googleOptions()),/image_attempt_limit/);
    await assert.rejects(()=>runtime`insert into blog_worker.operator_event(actor_id,action,target) values('forged','image_revision_authorized',${candidate().id})`,/permission denied/);
    await admin`insert into blog_worker.operator_event(actor_id,action,target,detail) values('authorized-editor','image_revision_authorized',${candidate().id},${admin.json({previous_attempt_id:first.id,previous_media_id:old.media_id,expected_revision:p.revision})})`;
    const replacement=await store.reserveImage(googleOptions());assert.equal(replacement.status,'reserved');
    const fresh=await store.finish(replacement,{outcome:'completed',image:webpFixture(),usage:googleUsage});assert.equal(fresh.status,'cover_ready');assert.notEqual(fresh.media_id,old.media_id);
    assert.equal((await admin`select count(*)::int as n from public.blog_media where post_id=${old.post_id}`)[0].n,2);
    const receipts=await admin`select ordinal,state,charged_micro_usd from blog_worker.attempt where kind='image' order by ordinal`;assert.deepEqual(receipts.map(a=>a.ordinal),[1,2]);assert.ok(receipts.every(a=>a.state==='confirmed'&&Number(a.charged_micro_usd)===0));
    await admin`update blog_worker.image_job set state='pending',media_id=null,image=null where candidate_id=${candidate().id}`;
    await assert.rejects(()=>store.reserveImage(googleOptions()),/image_attempt_limit/);
  });
  const accessPolicy=()=>({...googlePolicy,google_automatic_access_validation_enabled:true});
  const accessReceipt=(fraction=1)=>({ok:true,command:'usage',num_turns:0,model_tokens:0,use_g1_credits:false,client_sha256:'a'.repeat(64),quota:{name:'Gemini Models',buckets:[{window:'weekly',remaining_fraction:fraction,reset_time:new Date(Date.now()+86400000).toISOString()},{window:'5h',remaining_fraction:fraction,reset_time:new Date(Date.now()+3600000).toISOString()}]}});
  const accessProvider=(inspect)=>({clientSha256:'a'.repeat(64),verifyAccess:inspect??(async()=>accessReceipt())});
  await check('automatic access renews operational proof without changing expired plan evidence or spending tokens',async()=>{
    await reset();await operator.attestSubscription(subscription());
    await admin`update blog_worker.subscription set verified_at=now()-interval '2 days',valid_until=now()-interval '1 day',attestation=attestation||jsonb_build_object('verified_at',now()-interval '2 days','valid_until',now()-interval '1 day')`;
    const [before]=await admin`select attestation from blog_worker.subscription`;
    let checks=0;const provider=accessProvider(async()=>{checks++;return accessReceipt();});
    await store.ingest(candidate());await googleDossier();
    await assert.rejects(()=>store.reserve({...googleOptions(),policy:accessPolicy()}),/google_access_unverified/);
    assert.equal((await store.revalidateGoogleAccess(accessPolicy(),provider)).status,'valid');assert.equal(checks,1);
    assert.equal((await store.revalidateGoogleAccess(accessPolicy(),provider)).status,'valid');assert.equal(checks,1,'hourly result reused without another diagnostic');
    await admin`update blog_worker.google_access set succeeded_at=now()-interval '7 hours',valid_until=now()-interval '1 hour',next_check_at=now()-interval '1 hour'`;
    await assert.rejects(()=>store.reserve({...googleOptions(),policy:accessPolicy()}),/google_access_unverified/);
    assert.equal((await store.revalidateGoogleAccess(accessPolicy(),provider)).status,'valid');assert.equal(checks,2,'expired operational lease is renewed by a fresh diagnostic');
    const [after]=await admin`select attestation from blog_worker.subscription`;assert.deepEqual(after.attestation,before.attestation);
    assert.equal((await admin`select count(*)::int as n from blog_worker.attempt`)[0].n,0,'diagnostics never enter the model ledger');
    assert.equal((await store.reserve({...googleOptions(),policy:accessPolicy()})).status,'reserved','manual 24h expiry no longer blocks a verified native profile');
    await assert.rejects(()=>runtime`update blog_worker.subscription set valid_until=now()+interval '1 year'`,/permission denied/);
    await assert.rejects(()=>runtime`update blog_worker.google_access set valid_until=now()+interval '1 year'`,/permission denied/);
  });
  await check('concurrent access checks deduplicate, reject stale bindings and reject model or credit receipts',async()=>{
    await reset();await operator.attestSubscription(subscription());
    const [first]=await runtime`select blog_worker.claim_google_access(${googlePolicy.google_account_email},${'a'.repeat(64)}) as result`;
    const [busy]=await other`select blog_worker.claim_google_access(${googlePolicy.google_account_email},${'a'.repeat(64)}) as result`;assert.equal(busy.result.reason,'google_access_check_in_progress');
    for(const change of [{num_turns:1},{model_tokens:1},{use_g1_credits:true},{client_sha256:'b'.repeat(64)}])await assert.rejects(()=>runtime`select blog_worker.settle_google_access(${first.result.claim_id},${runtime.json({...accessReceipt(),...change})})`,/invalid_access_receipt/);
    await admin`update blog_worker.subscription set attestation=attestation||'{"verification_reference":"New authorized profile observation invalidates old checks"}'::jsonb`;
    const [stale]=await runtime`select blog_worker.settle_google_access(${first.result.claim_id},${runtime.json(accessReceipt())}) as result`;assert.equal(stale.result.reason,'google_access_stale_check');
  });
  await check('failed checks block dispatch, back off and recover without clearing a paused circuit',async()=>{
    await reset();await operator.attestSubscription(subscription());await store.ingest(candidate());await googleDossier();
    let checks=0;const provider=accessProvider(async()=>{checks++;throw Object.assign(new Error('fixture'),{code:'google_auth_required'});});
    const result=await store.revalidateGoogleAccess(accessPolicy(),provider);assert.equal(result.reason,'google_auth_required');
    await store.revalidateGoogleAccess(accessPolicy(),provider);assert.equal(checks,1,'failure backoff prevents per-minute retries');
    await assert.rejects(()=>store.reserve({...googleOptions(),policy:accessPolicy()}),/google_access_unverified/);
    await admin`update blog_worker.google_access set next_check_at=now()-interval '1 second'`;await admin`update blog_worker.control set paused=true,reason='operator_hold'`;
    assert.equal((await store.revalidateGoogleAccess(accessPolicy(),accessProvider())).status,'valid');assert.equal((await store.summary()).control.paused,true);
  });
  await check('automatic idle worker revalidates access but never invokes a model',async()=>{
    await reset();await operator.attestSubscription(subscription());let checks=0,modelCalls=0;
    const provider=Object.assign(async()=>{modelCalls++;throw Error('unexpected model');},accessProvider(async()=>{checks++;return accessReceipt();}));
    const config={policy:{...accessPolicy(),operator_commands_only:false},sources:[],catalog:[]};
    const result=await tick({store,config,identity:{},provider});assert.equal(result.access.status,'valid');assert.equal(result.generation.reason,'waiting_for_evidence');assert.equal(checks,1);assert.equal(modelCalls,0);
    const pipeline=loadCms(cmsClient,'lib/blog/pipeline.ts');const dashboard=await pipeline.getPipelineDashboard();assert.equal(dashboard.googleAccess.valid,true);assert.equal(dashboard.quota.day_calls,0);
  });
  await check('Google requires current subscription and reserves quota atomically across instances',async()=>{
    await reset();await store.ingest(candidate());await googleDossier();await assert.rejects(()=>store.reserve(googleOptions()),/google_subscription_unverified/);
    await operator.attestSubscription({...subscription(),account_email:'another@example.test'});
    await assert.rejects(()=>store.reserve(googleOptions()),/google_subscription_unverified/);
    await operator.attestSubscription(subscription());
    const results=await Promise.allSettled([store.reserve(googleOptions()),second.reserve(googleOptions())]);
    assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(results.filter(r=>r.status==='rejected').length,1);
    await admin`update blog_worker.attempt set created_at=now()-interval '6 minutes'`;assert.equal(await store.recover(),1);
    const a=(await admin`select quota_reserved,quota_used from blog_worker.attempt`)[0];assert.equal(Number(a.quota_reserved),60000);assert.equal(a.quota_used,null);
    await assert.rejects(()=>operator.resume(),/request_pending/);
    const [pending]=await admin`select * from blog_worker.attempt`;
    await assert.rejects(()=>operator.reconcile({attempt_id:pending.id,charged_micro_usd:0,verification_reference:'missing Google usage'}),/google_usage_missing/);
    await assert.rejects(()=>operator.reconcile({attempt_id:pending.id,charged_micro_usd:1,usage:googleUsage,verification_reference:'Google cannot incur dollars'}),/invalid_reconciliation/);
    await operator.reconcile({attempt_id:pending.id,charged_micro_usd:0,usage:googleUsage,verification_reference:'Official client terminal result reviewed'});
    assert.equal((await admin`select quota_used from blog_worker.attempt`)[0].quota_used,'20600');
    await operator.resume();assert.equal((await store.reserve(googleOptions())).status,'idle');
  });
  await check('Google daily quota and over-reservation stop additional work without charging dollars',async()=>{
    await reset();await operator.attestSubscription(subscription());await store.ingest(candidate());await googleDossier();
    const tight=googleOptions();tight.policy={...googlePolicy,google_daily_tokens_cap:59999};await assert.rejects(()=>store.reserve(tight),/google_token_limit/);
    const r=await store.reserve(googleOptions());const done=await store.finish(r,{...googleCompleted,usage:{...googleUsage,input_tokens:80000,total_tokens:80500}});
    assert.equal(done.status,'held');assert.equal(done.charged_micro_usd,0);await assert.rejects(()=>operator.resume(),/usage_exceeded_reservation/);
  });
  await check('diagnostic consumption remains visible and cannot evade local quota',async()=>{
    await reset();await operator.attestSubscription(subscription());await store.ingest(candidate());await googleDossier();
    await admin`insert into blog_worker.operator_event(actor_id,action,detail) values('operator','google_diagnostic_usage','{"quota_used":1778}'::jsonb)`;
    const pipeline=loadCms(cmsClient,'lib/blog/pipeline.ts');await store.syncPipeline({policy:googlePolicy,sources:[source],catalog:[]},{});
    const dashboard=await pipeline.getPipelineDashboard();assert.equal(dashboard.quota.day_calls,1);assert.equal(dashboard.quota.day_tokens,'1778');
    await assert.rejects(()=>store.reserve({...googleOptions(),policy:{...googlePolicy,google_daily_calls_cap:1}}),/google_call_limit/);
    await assert.rejects(()=>store.reserve({...googleOptions(),policy:{...googlePolicy,google_daily_tokens_cap:60000}}),/google_token_limit/);
  });
  await check('mirrored pilot usage counts once only when the confirmed native receipt matches exactly',async()=>{
    await reset();await operator.attestSubscription(subscription());await store.ingest(candidate());await googleDossier();
    const r=await store.reserve(googleOptions());await store.finish(r,{...googleCompleted,usage:googleUsage});
    const detail={quota_used:20600,usage_known:true,usage:googleUsage,kind:'text',purpose:'Authorized real editorial batch; legacy-compatible usage accounting'};
    await admin`insert into blog_worker.operator_event(actor_id,action,target,detail) values('google_editorial_pilot','google_diagnostic_usage',${r.id},${admin.json(detail)})`;
    const pipeline=loadCms(cmsClient,'lib/blog/pipeline.ts');await store.syncPipeline({policy:googlePolicy,sources:[source],catalog:[]},{});
    let dash=await pipeline.getPipelineDashboard();assert.equal(dash.quota.day_calls,1);assert.equal(dash.quota.day_tokens,'20600');
    // A genuine extra diagnostic can reference the same attempt; it must still consume quota.
    await admin`insert into blog_worker.operator_event(actor_id,action,target,detail) values('operator','google_diagnostic_usage',${r.id},${admin.json({...detail,purpose:'Additional independent diagnostic',quota_used:100})})`;
    dash=await pipeline.getPipelineDashboard();assert.equal(dash.quota.day_calls,2);assert.equal(dash.quota.day_tokens,'20700');
    await assert.rejects(()=>store.reserveImage({...googleOptions(),policy:{...googlePolicy,google_daily_calls_cap:2}}),/google_call_limit/);
    assert.equal((await store.reserveImage({...googleOptions(),policy:{...googlePolicy,google_daily_calls_cap:3}})).status,'reserved');
    assert.equal((await admin`select count(*)::int as n from blog_worker.operator_event where action='google_diagnostic_usage'`)[0].n,2,'audit events retained');
  });
  await check('automatic research is bounded to captured approved sources and advances through metered comparison to a private draft',async()=>{
    await reset();await operator.attestSubscription(subscription());
    const approved=[{...source,id:'SRC01',url:'https://www.nasa.gov/news-release/feed/',article_hosts:['www.nasa.gov'],editoria:'ciencia-espaco'},
      {...source,id:'REF27',url:'https://www.space.com/feeds/all',article_hosts:['www.space.com'],editoria:'ciencia-espaco'}];
    const autoPolicy={...googlePolicy,operator_commands_only:false,automatic_image_generation_enabled:false};
    await store.syncPipeline({policy:autoPolicy,sources:approved,catalog:[]},{});
    const text='A equipe anunciou um experimento inicial. Trata-se de um teste sintético da integração, sem valor de notícia. O estudo sintético DOI 10.1234/fixture-automatic não comprova aplicações clínicas nem lançamento comercial.';
    const make=(src,title,url,content)=>normalizeItem({title,link:url,contentSnippet:content,isoDate:new Date().toISOString()},src,new Date());
    const a=make(approved[0],'Synthetic NASA test','https://www.nasa.gov/synthetic-auto-test/',text);
    const b=make(approved[1],'Synthetic independent test','https://www.space.com/synthetic-auto-test/','Análise própria de limitações metodológicas para um teste sintético. '+text);
    await store.ingest(a);await store.ingest(b);
    assert.deepEqual(await store.prepareAutomaticResearch(autoPolicy,{read:async()=>{throw Object.assign(Error('offline fixture'),{code:'research_source_unavailable'});}}),{prepared:1});
    const [v]=await admin`select * from blog_worker.dossier_version where candidate_id=${a.id}`;
    assert.equal(v.actor_id,'automatic_research');assert.equal(v.reviewed_by,null);assert.equal(v.assessment.comparison_verified,false);
    assert.equal((await store.prepareAutomaticResearch(autoPolicy,{read:async()=>{throw Object.assign(Error('fixture unavailable'),{code:'research_source_unavailable'});}})).prepared,0);
    const changed=structuredClone(v.document);changed.documents[0].text+=' invented';changed.documents[0].content_hash=dossierHash(changed.documents[0].text);
    // The narrow function cannot overwrite a dossier or manufacture an approval.
    assert.equal((await runtime`select blog_worker.prepare_automatic_research(${a.id},${runtime.json(changed)},${a.evidence_hash}) as prepared`)[0].prepared,false);
    const work=await store.nextAutomaticWork(autoPolicy);assert.equal(work.method,'reserveComparison');assert.equal(work.candidateId,a.id);
    const r=await store.reserveComparison({...googleOptions(),policy:autoPolicy,candidateId:a.id});
    const claim={id:'C1',text:'A equipe anunciou um experimento inicial.',critical:true,cells:v.document.documents.map(d=>({document_id:d.id,status:'supports',quote:'A equipe anunciou um experimento inicial.',note:'Synthetic fixture correspondence only'}))};
    assert.equal((await store.finish(r,{outcome:'completed',text:JSON.stringify({claims:[claim]}),usage:googleUsage})).status,'comparison_ready');
    assert.equal((await store.nextAutomaticWork(autoPolicy)).method,'reserve');
    const draftReservation=await store.reserve({...googleOptions(),policy:autoPolicy,candidateId:a.id});
    const result=await store.finish(draftReservation,{...googleCompleted,usage:googleUsage});assert.equal(result.status,'draft');
    assert.equal((await admin`select status from public.blog_post where id=${result.post_id}`)[0].status,'draft');
    await assert.rejects(()=>admin`update public.blog_post set status='published' where id=${result.post_id}`,/blog_factual_review_required/);
    assert.equal((await admin`select count(*)::int as n from blog_worker.attempt`)[0].n,2);
  });
  await check('short RSS sources are completed with public snapshots before the first metered comparison and keep the fresh source hash',async()=>{
    await reset();await operator.attestSubscription(subscription());
    const sources=[{...source,id:'SRC01',url:'https://www.nasa.gov/news-release/feed/',article_hosts:['www.nasa.gov'],editoria:'ciencia-espaco'},
      {...source,id:'REF27',url:'https://www.space.com/feeds/all',article_hosts:['www.space.com'],editoria:'ciencia-espaco'}];
    await store.syncPipeline({policy:googlePolicy,sources,catalog:[]},{});
    const at=new Date().toISOString(),short='Synthetic report with DOI 10.1234/complete-preview. This is a synthetic source for testing public research, never a real news article. Evidence and limitations must be checked before any draft or model invocation.';
    const a=normalizeItem({title:'Synthetic NASA preview',link:'https://www.nasa.gov/complete-preview/',isoDate:at,contentSnippet:short},sources[0],new Date());
    const b=normalizeItem({title:'Synthetic independent analysis',link:'https://www.space.com/complete-preview/',isoDate:at,contentSnippet:'Independent context. '+short},sources[1],new Date());
    await store.ingest(a);await store.ingest(b);let reads=0;
    const read=async(url,budget)=>{reads++;budget.used+=2;return {url,title:'Synthetic full public article',published_at:at,text:short.repeat(10),source_id:articleSource(referenceForUrl(url)).id,rights_reference:articleSource(referenceForUrl(url)).rights_reference,extraction_method:'public_article',extraction_version:ARTICLE_EXTRACTION_VERSION,evidence_scope:'public_article',related_urls:[]};};
    const r=await store.prepareAutomaticResearch(googlePolicy,{read});assert.equal(r.prepared,1);assert.equal(reads,2);assert.equal(r.requests,4);
    const [v]=await admin`select * from blog_worker.dossier_version where candidate_id=${a.id}`;
    const [c]=await admin`select * from blog_worker.candidate where id=${a.id}`;
    assert.notEqual(c.evidence_hash,a.evidence_hash);assert.equal(v.source_hash,c.evidence_hash);assert.equal(v.assessment.comparison_verified,false);
    assert.ok(v.document.documents.every(d=>d.text.length>short.length));assert.equal((await admin`select count(*)::int as n from blog_worker.attempt`)[0].n,0);
  });
  await check('network research rotates through all ten topics across restarts and backoff without model calls',async()=>{
    await reset();const items=[];
    for(let i=0;i<TOPICS.length;i++)for(let j=0;j<2;j++){
      const c=candidate(20+i*2+j);await store.ingest(c);items.push(c);
      await admin`update blog_worker.candidate set artifact=${admin.json({research:{topic:TOPICS[i]}})} where id=${c.id}`;
    }
    const calls=[],scopes=[];
    const read=async url=>{calls.push(url);throw Object.assign(Error('Synthetic inaccessible source'),{code:'research_source_unavailable'});};
    for(let i=0;i<TOPICS.length;i++){
      const fresh=new Store(runtime);assert.equal((await fresh.prepareAutomaticResearch(googlePolicy,{read})).prepared,0);
      const c=items.find(c=>c.url===calls.at(-1));const [row]=await admin`select artifact from blog_worker.candidate where id=${c.id}`;
      scopes.push(topicKey(row.artifact.research.topic));assert.ok(row.artifact.research.next_at>new Date().toISOString());
    }
    assert.equal(calls.length,10);assert.equal(new Set(calls).size,10);
    assert.deepEqual([...new Set(scopes)].sort(),TOPICS.map(topicKey).sort());
    assert.equal((await admin`select count(*)::int as n from blog_worker.attempt`)[0].n,0);
  });
  await check('public article enrichment captures approved snapshots, promotes the primary and preserves the dossier on RSS recollection',async()=>{
    await reset();await operator.attestSubscription(subscription());
    const src={...source,id:'REF27',url:'https://www.space.com/feeds/all',article_hosts:['www.space.com'],editoria:'ciencia-espaco'};
    await store.syncPipeline({policy:googlePolicy,sources:[src],catalog:[]},{});
    const date=new Date().toISOString(),url='https://www.space.com/research-enrichment-test/';
    const seed=normalizeItem({title:'Synthetic NASA experiment',link:url,isoDate:date,contentSnippet:'A partial RSS discovery; primary evidence and independent verification are still required. '.repeat(4)},src,new Date());await store.ingest(seed);
    const text='A equipe anunciou um experimento inicial. Este documento sintético descreve os limites do método de avaliação e não representa uma notícia real. '+('Dr. Silva mediu 3.14 unidades no teste?! O DOI 10.1234/fixture-enrichment exige novas medições. '.repeat(30));
    const read=async(url,budget)=>{budget.used++;return {source_id:url===seed.url?'ARTICLE_REF27':'ARTICLE_REF22',url,title:'Synthetic public research',published_at:date,text:(url===seed.url?'Análise independente de contexto. ':'')+text,rights_reference:'Public fixture excerpt for testing',content_hash:hash(text),extraction_method:'public_article',extraction_version:ARTICLE_EXTRACTION_VERSION,related_urls:url===seed.url?['https://www.nasa.gov/research-enrichment-test/']:[]};};
    assert.equal((await store.prepareAutomaticResearch({...googlePolicy,operator_commands_only:false},{read})).prepared,1);
    const [d]=await admin`select * from blog_worker.dossier_version`;assert.equal(d.document.documents.length,2);assert.equal(d.assessment.eligible,false);
    assert.equal(d.document.documents[0].url,'https://www.nasa.gov/research-enrichment-test/');assert.equal(d.reviewed_by,null);
    for(const doc of d.document.documents){const [snapshot]=await admin`select document from blog_worker.captured_document where id=${doc.capture_id}`;assert.equal(snapshot.document.text.slice(0,doc.text.length),doc.text);}
    assert.equal((await admin`select count(*)::int as n from blog_worker.captured_document`)[0].n>=3,true);
    await store.ingest(seed);assert.equal((await store.researchCandidate(seed.url)).evidence[0].extraction_method,'public_article');
    const changed=structuredClone(seed);changed.evidence[0].text+=' Material change recorded by the source.';changed.evidence[0].content_hash=hash(changed.evidence[0].text);changed.evidence_hash=hash(changed.evidence);await store.ingest(changed);
    assert.equal((await store.researchCandidate(seed.url)).evidence[0].extraction_method,'public_article');
    assert.equal((await admin`select reason from blog_worker.candidate where id=${d.candidate_id}`)[0].reason,'source_changed_after_reservation');
    assert.equal((await admin`select count(*)::int as n from blog_worker.dossier_version`)[0].n,1);
    assert.equal((await admin`select count(*)::int as n from blog_worker.attempt`)[0].n,0);
  });
  await check('multisource comparison is metered, advances automatically to a private draft, and protects final publication',async()=>{
    await reset();await operator.attestSubscription(subscription());await store.ingest(candidate());
    assert.equal((await store.reserve(googleOptions())).status,'idle');
    await assert.rejects(()=>store.reserve({...googleOptions(),candidateId:candidate().id}),/comparison_incomplete/);
    assert.equal((await admin`select count(*)::int as n from blog_worker.attempt`)[0].n,0);
    await googleDossier(false);
    await assert.rejects(()=>runtime`update blog_worker.dossier_version set reviewed_by='forged'`,/permission denied/);
    await assert.rejects(()=>editorClient`delete from blog_worker.dossier_version`,/permission denied/);
    await assert.rejects(()=>editorClient`insert into blog_worker.attempt(id) values('00000000-0000-0000-0000-000000000000')`,/permission denied/);
    await assert.rejects(()=>runtime`select blog_worker.import_draft_legacy(${candidate().id},'{}'::jsonb)`,/permission denied/);
    const editorial=loadCms(editorClient,'lib/blog/dossier.ts');
    const config={policy:{...googlePolicy,automatic_image_generation_enabled:false},sources:[source],catalog:[]};
    await store.syncPipeline(config,identity);
    assert.equal(await editorial.requestDossierComparison('test-editor',candidate().id,1),true);
    let requests=0;
    const run=()=>tick({store,config,identity,download:async()=>({notModified:true}),provider:async r=>{
      requests++;return r.kind==='comparison'?{outcome:'completed',text:JSON.stringify({claims:dossierFixture(3).claims}),usage:googleUsage}:{...googleCompleted,usage:googleUsage};
    }});
    assert.equal((await run()).generation.status,'comparison_ready');assert.equal(requests,1);
    assert.equal((await admin`select count(*)::int as n from public.blog_post`)[0].n,0);
    const [assisted]=await admin`select * from blog_worker.dossier_version where candidate_id=${candidate().id} order by revision desc limit 1`;
    assert.equal(assisted.revision,2);assert.equal(assisted.actor_id,'google_assisted');assert.equal(assisted.reviewed_by,null);assert.equal(assisted.assessment.eligible,true);
    assert.equal(await editorial.reviewDossier('test-editor',candidate().id,1),false,'stale editor version rejected');
    const pipeline=loadCms(cmsClient,'lib/blog/pipeline.ts');
    assert.equal(await pipeline.enqueuePipeline('test-editor','generate',candidate().id),true);
    const draft=(await run()).generation;assert.equal(draft.status,'draft');assert.equal(requests,2);
    const [p]=await admin`select * from public.blog_post where id=${draft.post_id}`;
    assert.equal(p.status,'draft');assert.equal(await cms.getPublicPost(p.slug),null);
    await assert.rejects(()=>admin`update public.blog_post set status='published',published_at=now() where id=${p.id}`,/blog_factual_review_required/);
    assert.equal(await editorial.reviewFinalArticle('test-editor',candidate().id,p.revision),true);
    await admin`insert into public.blog_media(id,post_id,alt,caption,width,height,image) values('test-factual-cover',${p.id},'Capa sintética de teste','Crédito sintético autorizado',1536,1024,${webpFixture()})`;
    await admin`update public.blog_post set cover_media_id='test-factual-cover' where id=${p.id}`;
    await assert.rejects(()=>admin`update public.blog_post set status='published',published_at=now() where id=${p.id}`,/blog_factual_review_required/);
    assert.equal(await editorial.reviewFinalArticle('test-editor',candidate().id,p.revision),true);
    const [ready]=await admin`select * from public.blog_post where id=${p.id}`;
    const saved=await cms.savePost({id:ready.id,revision:ready.revision,slug:ready.slug,title:ready.title,excerpt:ready.excerpt,
      body:ready.body.replace(/\n/g,'\r\n'),category:ready.category,featured:ready.featured,seoTitle:ready.seo_title,seoDescription:ready.seo_description,
      focusKeyword:ready.focus_keyword,seoNoIndex:false,coverMediaId:ready.cover_media_id,videoUrl:ready.video_url,intent:'publish',scheduledAt:null,actorId:'test-editor',actorName:'Synthetic Editor'});
    assert.notEqual(saved,'conflict','the actual editor round-trip accepts browser CRLF after review');
    assert.equal((await admin`select body from public.blog_post where id=${p.id}`)[0].body,ready.body,'canonical text remains unchanged');
    await assert.rejects(()=>admin`update public.blog_post set body=body||' changed' where id=${p.id}`,/blog_factual_review_required/);
    assert.ok(await cms.getPublicPost(p.slug));
    assert.equal((await admin`select count(*)::int as n from blog_worker.attempt`)[0].n,2);
    assert.equal((await store.reserveComparison({...googleOptions(),candidateId:candidate().id})).status,'idle');
  });
  await check('database independently verifies assisted scores and preserves the human-review boundary',async()=>{
    for(const [total,confirmed,criticalConflict] of [[10,9,false],[9,8,false],[10,10,true]]){
      await reset();await operator.attestSubscription(subscription());await store.ingest(candidate());await googleDossier(false);
      const reservation=await store.reserveComparison({...googleOptions(),candidateId:candidate().id});
      const document=dossierFixture(total,confirmed);if(criticalConflict)document.claims[0].cells[1].status='contradicts';
      const assessment=assessDossier(document,{comparisonVerified:true});
      await admin`update blog_worker.attempt set state='confirmed',charged_micro_usd=0,quota_used=0,finished_at=now() where id=${reservation.id}`;
      await assert.rejects(()=>runtime`select blog_worker.record_assisted_comparison(${candidate().id},${reservation.id},${runtime.json(document.claims)},${runtime.json({...assessment,hash:'0'.repeat(64)})})`,/invalid_assessment/);
      await runtime`select blog_worker.record_assisted_comparison(${candidate().id},${reservation.id},${runtime.json(document.claims)},${runtime.json(assessment)})`;
      const [version]=await admin`select * from blog_worker.dossier_version order by revision desc limit 1`;
      assert.equal(version.assessment.eligible,assessment.eligible);assert.equal(version.reviewed_by,null);assert.equal(version.actor_id,'google_assisted');
      assert.equal(version.document_hash,dossierHash(document));
      await assert.rejects(()=>runtime`insert into blog_worker.post_review(candidate_id) values(${candidate().id})`,/permission denied/);
      await assert.rejects(()=>runtime`select blog_worker.record_assisted_comparison(${candidate().id},${reservation.id},${runtime.json(document.claims)},${runtime.json(assessment)})`,/stale_comparison/);
    }
  });
  await check('dossier edited while comparison is in flight preserves charged usage and rejects stale result',async()=>{
    await reset();await operator.attestSubscription(subscription());await store.ingest(candidate());await googleDossier(false);
    const r=await store.reserveComparison({...googleOptions(),candidateId:candidate().id});const editorial=loadCms(editorClient,'lib/blog/dossier.ts');
    assert.equal(await editorial.saveDossierScope('test-editor',candidate().id,1,{event_key:'changed-fixture-event',category:'ciencia',subcategory:'aeroespacial'},'Scope changed during comparison'),true);
    const result=await store.finish(r,{outcome:'completed',text:JSON.stringify({claims:dossierFixture(3).claims}),usage:googleUsage});
    assert.equal(result.status,'held');assert.equal(result.reason,'evidence_changed');
    const [a]=await admin`select state,charged_micro_usd,quota_used from blog_worker.attempt`;assert.equal(a.state,'confirmed');assert.equal(a.charged_micro_usd,'0');assert.equal(a.quota_used,'20600');
  });
  await check('ten distinct topics complete comparison, text and credited cover as drafts; failed comparisons do not occupy production',async()=>{
    await reset();await operator.attestSubscription(subscription());
    const topics=[['ciencia',null],['ciencia','aeroespacial'],['ciencia','neurociencia'],['tecnologia',null],['tecnologia','ia'],['tecnologia','software-ferramentas'],['tecnologia','hardware-robotica'],['negocios',null],['negocios','marketing'],['negocios','empreendedorismo-startups']];
    const smallUsage={input_tokens:100,output_tokens:100,thinking_tokens:0,cache_read_tokens:0,total_tokens:200};
    const dossier=async(c,document)=>admin`insert into blog_worker.dossier_version(candidate_id,revision,document,document_hash,assessment,actor_id,source_hash,change_reason) values(${c.id},1,${admin.json(document)},${dossierHash(document)},${admin.json(assessDossier(document))},'test-editor',${c.evidence_hash},'Daily topic fixture')`;
    for(let i=0;i<topics.length;i++){
      const c=candidate(i+1);await store.ingest(c);const document={...dossierFixture(1),event_key:'daily-unique-event-'+i,category:topics[i][0],subcategory:topics[i][1]};
      document.documents=document.documents.map(d=>({...d,url:d.url+i,origin_url:d.origin_url+i}));
      await dossier(c,document);
      const r=await store.reserveComparison({...googleOptions(),candidateId:c.id});assert.equal(r.status,'reserved');
      assert.equal((await store.finish(r,{outcome:'completed',text:JSON.stringify({claims:document.claims}),usage:smallUsage})).status,'comparison_ready');
      if(i===0){const invalid=await store.reserve({...googleOptions(),candidateId:c.id});assert.equal((await store.finish(invalid,{outcome:'completed',text:'{}',usage:smallUsage})).status,'repair_pending');}
      const text=await store.reserve({...googleOptions(),candidateId:c.id});
      const result=await store.finish(text,{...googleCompleted,usage:smallUsage});assert.equal(result.status,'draft');
      assert.equal((await admin`select category from public.blog_post where id=${result.post_id}`)[0].category,{ciencia:'ciencias',tecnologia:'tecnologia',negocios:'empreendedorismo'}[topics[i][0]]);
      const image=await store.reserveImage({...googleOptions(),candidateId:c.id});assert.equal(image.status,'reserved');
      assert.equal((await store.finish(image,{outcome:'completed',image:webpFixture(),usage:smallUsage})).status,'cover_ready');
      if(i===0){
        const extra=candidate(50);await store.ingest(extra);await dossier(extra,{...document,event_key:'daily-extra-event',documents:document.documents.map(d=>({...d,url:d.url+'extra',origin_url:d.origin_url+'extra'}))});
        await assert.rejects(()=>store.reserveComparison({...googleOptions(),candidateId:extra.id}),/topic_frequency/);
      }
    }
    const dashboard=await loadCms(cmsClient,'lib/blog/pipeline.ts').getPipelineDashboard();
    assert.equal(dashboard.production.reduce((n,t)=>n+t.complete,0),10);
    assert.ok(dashboard.candidates.filter(c=>c.post_id).every(c=>c.topic_category&&c.topic_subcategory!==undefined));
    assert.equal((await admin`select count(*)::int as n from public.blog_post where status='draft' and published_at is null and scheduled_at is null`)[0].n,10);
    assert.equal((await admin`select count(*)::int as n from blog_worker.attempt where charged_micro_usd<>0`)[0].n,0);
    assert.equal((await admin`select count(*)::int as n from blog_worker.attempt`)[0].n,31);
    const usage=await store.productionUsage();assert.equal(usage.reduce((n,r)=>n+r.day,0),10,'a repaired article occupies only one daily slot');
    assert.equal(usage.reduce((n,r)=>n+r.week,0),10,'cost attempts do not become weekly articles');
    assert.equal((await admin`select count(*)::int as n from blog_worker.candidate where artifact->'seo'->>'guideline_id'='google-search-editorial-2026-11-13' and artifact->'seo'->>'prepared_in_same_call'='true'`)[0].n,10,'each new draft keeps the applied SEO guideline version without another call');
    const yesterday=new Date(Date.now()-86400000),old=periodKeys(yesterday);
    await admin`update blog_worker.attempt set day=${old.day}::date,week=${old.week}::date where reason='invalid_structure'`;
    assert.equal((await store.productionUsage()).reduce((n,r)=>n+r.day,0),10,'a failed attempt from yesterday does not move today’s completed article');
    assert.equal((await store.productionUsage(runtime,yesterday)).reduce((n,r)=>n+r.day,0),0,'a failed attempt is not a completed article on its original day');
    await assert.rejects(()=>runtime`update blog_worker.research_reference set definition='{}'::jsonb`,/permission denied/);
    await reset();await operator.attestSubscription(subscription());
    const failed=candidate(1);await store.ingest(failed);await dossier(failed,dossierFixture(1));
    const reservation=await store.reserveComparison({...googleOptions(),candidateId:failed.id});await store.finish(reservation,{outcome:'completed',text:'{}',usage:smallUsage});
    assert.equal((await store.productionUsage()).length,0);
    const replacement=candidate(2);await store.ingest(replacement);const replacementDoc={...dossierFixture(1),event_key:'different-event-replacement',documents:dossierFixture(1).documents.map(d=>({...d,url:d.url+'replacement',origin_url:d.origin_url+'replacement'}))};await dossier(replacement,replacementDoc);
    assert.equal((await store.reserveComparison({...googleOptions(),candidateId:replacement.id})).status,'reserved');
  });
  await check('ten topics run from captured feeds through automatic comparison, text and credited covers without publishing',async()=>{
    await reset();await operator.attestSubscription(subscription());
    const auto={...googlePolicy,operator_commands_only:false,google_automatic_access_validation_enabled:false};
    const def=(id,url,host,editoria)=>({...source,id,url,article_hosts:[host],editoria});
    const sources=[def('SRC01','https://www.nasa.gov/news-release/feed/','www.nasa.gov','ciencia-espaco'),def('SRC04','https://news.mit.edu/rss/research','news.mit.edu','ciencia-espaco'),def('SRC06','https://openai.com/news/rss.xml','openai.com','tecnologia'),def('PRIMARY_GOOGLE_BLOG','https://blog.google/rss/','blog.google','tecnologia'),def('REF27','https://www.space.com/feeds/all','www.space.com','ciencia-espaco'),def('REF15','https://neurosciencenews.com/feed/','neurosciencenews.com','ciencia-espaco'),def('REF33','https://www.sciencedaily.com/rss/all.xml','www.sciencedaily.com','ciencia-espaco'),def('REF05','https://tecnoblog.net/feed/','tecnoblog.net','tecnologia'),def('REF45','https://www.meioemensagem.com.br/feed','www.meioemensagem.com.br','startups'),def('REF47','https://startups.com.br/feed/','startups.com.br','startups'),def('REF43','https://exame.com/feed/','exame.com','startups')];
    await store.syncPipeline({policy:auto,sources,catalog:[]},{});
    const items=[['NASA spacecraft synthetic launch','SRC01','REF27'],['Brain research synthetic experiment','SRC04','REF15'],['Pesquisa científica experimental sintética','SRC04','REF33'],['Artificial intelligence synthetic research','PRIMARY_GOOGLE_BLOG','REF05'],['Software experimental synthetic research','PRIMARY_GOOGLE_BLOG','REF05'],['Hardware robot synthetic research','PRIMARY_GOOGLE_BLOG','REF05'],['Pesquisa computacional experimental sintética','SRC06','REF05'],['Marketing campanha experimental sintética','PRIMARY_GOOGLE_BLOG','REF45'],['Startup empreendedor experimental sintético','PRIMARY_GOOGLE_BLOG','REF47'],['Negócios mercado experimental sintético','PRIMARY_GOOGLE_BLOG','REF43']];
    const sentence='A equipe anunciou um experimento inicial.',at=new Date().toISOString();
    for(let i=0;i<items.length;i++)for(let side=1;side<=2;side++){
      const item=items[i],src=sources.find(v=>v.id===item[side]),url='https://'+src.article_hosts[0]+'/synthetic-ten-topic-'+i+'/';
      const text=(side===2?'Análise jornalística independente sobre métodos e limitações. ':'')+sentence+' DOI 10.1234/synthetic-ten-topic-'+i+'. '+('Este texto é inteiramente sintético para testar a produção e não apresenta resultados reais. '.repeat(20));
      await store.ingest(normalizeItem({title:item[0],link:url,isoDate:at,contentSnippet:text},src,new Date()));
    }
    const usage={input_tokens:100,output_tokens:100,thinking_tokens:0,cache_read_tokens:0,total_tokens:200};let invocations=0,networkReads=0;
    const simulationStore=new Store(runtime);simulationStore.prepareAutomaticResearch=policy=>Store.prototype.prepareAutomaticResearch.call(simulationStore,policy,{read:async()=>{networkReads++;throw Error('synthetic network disabled');}});
    const provider=async r=>{invocations++;if(r.kind==='image')return {outcome:'completed',image:webpFixture(),usage};if(r.kind==='comparison'){const docs=JSON.parse(r.body.input).documents;return {outcome:'completed',text:JSON.stringify({claims:[{id:'C1',text:sentence,critical:true,cells:docs.map(d=>({document_id:d.id,status:'supports',quote:sentence,note:'Synthetic fixture correspondence, never a real editorial validation.'}))}]}),usage};}return {...googleCompleted,usage};};
    // Only synthetic HTTP and provider adapters; no external request is possible.
    for(let cycle=0;cycle<40;cycle++){
      const result=await tick({store:simulationStore,config:{policy:auto,sources,catalog:[]},identity,provider,download:async()=>({notModified:true})});
      const [{complete}]=await admin`select count(*)::int as complete from blog_worker.image_job where state='completed'`;
      if(complete===10)break;
      assert.notEqual(result.generation?.reason,'internal_error');
    }
    const dashboard=await loadCms(cmsClient,'lib/blog/pipeline.ts').getPipelineDashboard();
    assert.equal(dashboard.production.filter(t=>t.complete===1).length,10);assert.equal(invocations,30);assert.equal(networkReads,0);
    assert.equal((await admin`select count(*)::int as count from public.blog_post where status='draft' and scheduled_at is null and published_at is null`)[0].count,10);
    assert.equal((await admin`select count(*)::int as count from blog_worker.attempt where charged_micro_usd<>0`)[0].count,0);
    await assert.rejects(()=>admin`update public.blog_post set status='published'`,/blog_factual_review_required/);
  });
  await check('a shared supporting article cannot produce another story under an alternative primary URL or topic',async()=>{
    await reset();await operator.attestSubscription(subscription());await store.ingest(candidate());await googleDossier(true);
    const first=await store.reserve(googleOptions());await store.finish(first,{...googleCompleted,usage:googleUsage});
    const next=candidate(2);await store.ingest(next);const doc={...dossierFixture(3),event_key:'alternate-primary-same-news',category:'tecnologia',subcategory:null};
    doc.documents[0]={...doc.documents[0],url:doc.documents[0].url+'alternate',origin_url:doc.documents[0].origin_url+'alternate'};
    await admin`insert into blog_worker.dossier_version(candidate_id,revision,document,document_hash,assessment,actor_id,source_hash,change_reason) values(${next.id},1,${admin.json(doc)},${dossierHash(doc)},${admin.json(assessDossier(doc))},'test-editor',${next.evidence_hash},'Synthetic alternate primary citation')`;
    await assert.rejects(()=>store.reserveComparison({...googleOptions(),candidateId:next.id}),/duplicate_research_event/);
    assert.equal((await admin`select count(*)::int as count from blog_worker.attempt`)[0].count,1);
    assert.equal((await admin`select count(*)::int as count from public.blog_post`)[0].count,1);
  });
  await check('dashboard keeps a general dossier separate from an earlier subtopic and reports evidence blockers',async()=>{
    await reset();await operator.attestSubscription(subscription());await store.ingest(candidate());await googleDossier(true);
    await admin`update blog_worker.dossier_version set document=jsonb_set(jsonb_set(document,'{category}','"tecnologia"'::jsonb),'{subcategory}','null'::jsonb)`;
    await admin`update blog_worker.candidate set artifact=${admin.json({research:{topic:{category:'tecnologia',subcategory:'ia'},stage:'research_primary_missing'}})}`;
    const dash=await loadCms(cmsClient,'lib/blog/pipeline.ts').getPipelineDashboard();
    const general=dash.production.find(t=>t.category==='tecnologia'&&t.subcategory===null);assert.ok(general);assert.equal(general.compared,1);assert.equal(general.primary_pending,1);
    assert.ok(!dash.production.some(t=>t.category==='tecnologia'&&t.subcategory==='ia'&&t.compared));
    await admin`update blog_worker.candidate set status='held',reason='operator_hold'`;
    const held=await loadCms(cmsClient,'lib/blog/pipeline.ts').getPipelineDashboard();
    const retained=held.production.find(t=>t.category==='tecnologia'&&t.subcategory===null);
    assert.equal(retained.compared,0,'A retained duplicate cannot be advertised as waiting for automatic writing');
    assert.equal(retained.review_held,1);
    await admin`update blog_worker.candidate set status='ready',reason=null,evidence_hash=${'f'.repeat(64)}`;
    const changed=await loadCms(cmsClient,'lib/blog/pipeline.ts').getPipelineDashboard();
    assert.equal(changed.production.find(t=>t.category==='tecnologia'&&t.subcategory===null).compared,0,'A comparison cannot approve changed source evidence');
  });
  await check('one bounded format repair can write text without repeating factual rejections or losing receipts',async()=>{
    await reset();await operator.attestSubscription(subscription());await store.ingest(candidate());await googleDossier(false);
    const auto={...googlePolicy,operator_commands_only:false,automatic_image_generation_enabled:false};
    const first=await store.reserveComparison({...googleOptions(),policy:auto,candidateId:candidate().id});
    await store.finish(first,{outcome:'completed',text:'{}',usage:googleUsage});
    assert.equal((await store.nextAutomaticWork(auto)).method,'reserveComparison','one format repair is allowed under the same prompt');
    assert.equal((await store.nextAutomaticWork(auto)).method,'reserveComparison');
    const second=await store.reserveComparison({...googleOptions(),policy:auto,candidateId:candidate().id});
    assert.match(second.body.instructions,/Única reparação de formato/);
    assert.equal((await store.finish(second,{outcome:'completed',text:JSON.stringify({claims:dossierFixture(3).claims}),usage:googleUsage})).status,'comparison_ready');
    const text=await store.reserve({...googleOptions(),policy:auto,candidateId:candidate().id});
    assert.equal((await store.finish(text,{...googleCompleted,usage:googleUsage})).status,'draft');
    const receipts=await admin`select kind,ordinal,state,charged_micro_usd from blog_worker.attempt order by created_at`;
    assert.deepEqual(receipts.map(a=>[a.kind,a.ordinal]),[['comparison',1],['comparison',2],['text',1]]);
    assert.ok(receipts.every(a=>a.state==='confirmed'&&Number(a.charged_micro_usd)===0));
    assert.equal((await admin`select status from public.blog_post`)[0].status,'draft');
  });
  await check('factual rejections and a second invalid comparison never trigger another automatic call',async()=>{
    const auto={...googlePolicy,operator_commands_only:false,automatic_image_generation_enabled:false};
    for(const malformed of [false,true]){
      await reset();await operator.attestSubscription(subscription());await store.ingest(candidate());await googleDossier(false);
      const first=await store.reserveComparison({...googleOptions(),policy:auto,candidateId:candidate().id});
      const document=dossierFixture(3);document.claims[0].cells[1].status='contradicts';
      await store.finish(first,{outcome:'completed',text:malformed?'{}':JSON.stringify({claims:document.claims}),usage:googleUsage});
      if(malformed){const second=await store.reserveComparison({...googleOptions(),policy:auto,candidateId:candidate().id});await store.finish(second,{outcome:'completed',text:'{}',usage:googleUsage});}
      await admin`update blog_worker.attempt set policy=policy-'comparison_prompt_version'`;
      assert.equal(await store.nextAutomaticWork(auto),null);
    }
  });
  await check('discovered source leads survive operational updates without approving an article',async()=>{
    await reset();const c=candidate();await store.ingest(c);
    const discovery={registered:[{url:'https://www.nasa.gov/news-release/synthetic/',name:'NASA',publisher:'nasa',kind:'primary'}],unregistered:[],images:[],rights_status:'review_required'};
    await store.researchProgress(c.id,{stage:'source_links_discovered',topic:{category:'tecnologia',subcategory:'ia'},source_discovery:discovery});
    await store.researchProgress(c.id,{stage:'research_independent_missing',tries:1});
    const [row]=await admin`select artifact,post_id from blog_worker.candidate where id=${c.id}`;
    assert.deepEqual(row.artifact.research.source_discovery,discovery);assert.equal(row.post_id,null);
    assert.equal((await admin`select * from blog_worker.dossier_version where candidate_id=${c.id}`).length,0);
    await operator.attestSubscription(subscription());await googleDossier();
    const reservation=await store.reserve(googleOptions());
    assert.equal((await store.finish(reservation,{...googleCompleted,usage:googleUsage})).status,'draft');
    const [written]=await admin`select artifact,post_id from blog_worker.candidate where id=${c.id}`;
    assert.deepEqual(written.artifact.research.source_discovery,discovery);assert.ok(written.post_id);
    const [draft]=await admin`select status from public.blog_post where id=${written.post_id}`;assert.equal(draft.status,'draft');
  });
  await check('new cached corroboration wakes a candidate in network backoff without making a page request',async()=>{
    await reset();await operator.attestSubscription(subscription());
    const approved=[{...source,id:'SRC01',url:'https://www.nasa.gov/news-release/feed/',article_hosts:['www.nasa.gov'],editoria:'ciencia-espaco'}, {...source,id:'REF27',url:'https://www.space.com/feeds/all',article_hosts:['www.space.com'],editoria:'ciencia-espaco'}];
    const auto={...googlePolicy,operator_commands_only:false};await store.syncPipeline({policy:auto,sources:approved,catalog:[]},{});
    const at=new Date().toISOString(),text='A equipe anunciou um experimento inicial. DOI 10.1234/fresh-cache-test. '+('Evidência sintética, com contexto e limitações para teste. '.repeat(5));
    const make=(s,url,prefix)=>normalizeItem({title:'Synthetic NASA report',link:url,isoDate:at,contentSnippet:prefix+text},s,new Date());
    const primary=make(approved[0],'https://www.nasa.gov/fresh-cache-test/',''),other=make(approved[1],'https://www.space.com/fresh-cache-test/','Análise independente. ');
    await store.ingest(primary);let prematureReads=0;
    await store.researchProgress(primary.id,{stage:'research_independent_missing',topic:{category:'ciencia',subcategory:'aeroespacial'},tries:1,next_at:new Date(Date.now()+3600000).toISOString()});
    assert.equal((await store.prepareAutomaticResearch(auto,{read:async()=>{prematureReads++;throw Error('backoff');}})).prepared,0);assert.equal(prematureReads,0);
    await store.researchProgress(primary.id,{stage:'research_independent_missing',topic:{category:'ciencia',subcategory:'aeroespacial'},tries:3,next_at:new Date(Date.now()+3600000).toISOString()});
    await admin`update blog_worker.captured_document set captured_at=now()-interval '1 minute' where candidate_id=${primary.id}`;
    await admin`update blog_worker.candidate set artifact=jsonb_set(artifact,'{research,at}',to_jsonb((now()-interval '10 seconds')::text)) where id=${primary.id}`;
    await store.ingest(other);let reads=0;
    const result=await store.prepareAutomaticResearch(auto,{read:async()=>{reads++;throw Error('must not fetch in backoff');}});
    assert.equal(result.prepared,1);assert.equal(reads,0);
    const [d]=await admin`select assessment from blog_worker.dossier_version where candidate_id=${primary.id}`;assert.equal(d.assessment.comparison_verified,false);
  });
  await check('editors can correct a compared topic before writing, requiring a new comparison and preserving the later lock',async()=>{
    await reset();await operator.attestSubscription(subscription());await store.ingest(candidate());await googleDossier(false);
    const first=await store.reserveComparison({...googleOptions(),candidateId:candidate().id});
    await store.finish(first,{outcome:'completed',text:JSON.stringify({claims:dossierFixture(3).claims}),usage:googleUsage});
    const editorial=loadCms(editorClient,'lib/blog/dossier.ts');
    const [v]=await admin`select * from blog_worker.dossier_version order by revision desc limit 1`;
    const category=v.document.category==='ciencia'?'tecnologia':'ciencia';
    assert.equal(await editorial.saveDossierScope('test-editor',candidate().id,v.revision,{event_key:v.document.event_key,category,subcategory:null},'Correct headline focus before writing'),true);
    const [fresh]=await admin`select * from blog_worker.dossier_version order by revision desc limit 1`;
    assert.equal(fresh.document.claims.length,0);assert.equal(fresh.reviewed_by,null);
    assert.equal((await store.reserve({...googleOptions(),candidateId:candidate().id})).status,'idle');
    const second=await store.reserveComparison({...googleOptions(),candidateId:candidate().id});
    await store.finish(second,{outcome:'completed',text:JSON.stringify({claims:dossierFixture(3).claims}),usage:googleUsage});
    const writing=await store.reserve({...googleOptions(),candidateId:candidate().id});
    const result=await store.finish(writing,{...googleCompleted,usage:googleUsage});assert.equal(result.status,'draft');
    const [last]=await admin`select * from blog_worker.dossier_version order by revision desc limit 1`;
    await assert.rejects(()=>editorial.saveDossierScope('test-editor',candidate().id,last.revision,{event_key:last.document.event_key,category:v.document.category,subcategory:v.document.subcategory},'Cannot change a written article topic'),/topic_locked_after_start/);
    assert.equal((await admin`select count(*)::int as n from blog_worker.post_review`)[0].n,0);
  });
  const hybridPolicy={...googlePolicy,automatic_explainers_enabled:true,explainer_after_local_hour:10,operator_commands_only:false};
  const hybridOptions=()=>({...googleOptions(),policy:hybridPolicy});
  // Existing publication/fallback scenarios start after the reserve is filled.
  // New tests below use the unmodified stock query and real fixture receipts.
  function workerWithFilledReserve({preparedDossiersOnly=false}={}){
    const worker=new Store(runtime),measure=worker.editorialReserve.bind(worker);
    worker.editorialReserve=async(at,tx)=>{
      const {topics}=await measure(at,tx);
      return {topics,stock:supplyStatus([...topics,
        {category:'tecnologia',subcategory:null,count:8},
        {category:'tecnologia',subcategory:'ia',count:6},
        {category:'negocios',subcategory:null,count:6}],at)};
    };
    if(preparedDossiersOnly){
      worker.prepareAutomaticResearch=async()=>({prepared:0});
      worker.prepareRenewableResearch=async()=>null;
    }
    return worker;
  }
  const hybridAt=(at=new Date())=>{
    // The worker's day is in Sao Paulo. After midnight UTC, advancing UTC
    // hours would incorrectly move an already-open window to the next day.
    const day=periodKeys(at).day;
    return +at<+new Date(day+'T10:00:00-03:00')?new Date(day+'T12:00:00-03:00'):at;
  };
  await check('hybrid test clock preserves the Sao Paulo day across UTC midnight',async()=>{
    for(const instant of ['2026-11-15T22:00:00Z','2026-11-16T01:00:00Z']){
      const at=new Date(instant);assert.equal(+hybridAt(at),+at);assert.equal(periodKeys(hybridAt(at)).day,'2026-11-15');
    }
    const early=hybridAt(new Date('2026-11-16T10:00:00Z'));
    assert.equal(early.toISOString(),'2026-11-16T15:00:00.000Z');
  });
  await check('already researched topics reach their hybrid fallback before another short news pair can starve them',async()=>{
    await reset();await operator.attestSubscription(subscription());
    const sources=[{...source,id:'SRC01',url:'https://www.nasa.gov/news-release/feed/',article_hosts:['www.nasa.gov'],editoria:'ciencia-espaco'},
      {...source,id:'REF27',url:'https://www.space.com/feeds/all',article_hosts:['www.space.com'],editoria:'ciencia-espaco'}];
    await store.syncPipeline({policy:hybridPolicy,sources,catalog:[]},{});
    const date=new Date().toISOString(),short='Synthetic NASA report DOI 10.1234/hybrid-priority. This synthetic space source tests context completion and does not describe a real event. Primary evidence and independent coverage need checking before any generation.';
    const a=normalizeItem({title:'Synthetic NASA hybrid priority',link:'https://www.nasa.gov/hybrid-priority/',isoDate:date,contentSnippet:short},sources[0],new Date());
    const b=normalizeItem({title:'Synthetic independent hybrid coverage',link:'https://www.space.com/hybrid-priority/',isoDate:date,contentSnippet:'Independent context. '+short},sources[1],new Date());
    await store.ingest(a);await store.ingest(b);await store.researchProgress(a.id,{stage:'research_independent_missing',topic:{category:'ciencia',subcategory:'aeroespacial'},tries:1,next_at:new Date(Date.now()+3600000).toISOString()});
    const fresh=new Store(runtime);let fallback=0,reads=0;
    fresh.prepareAutomaticExplainer=async(_,options)=>{
      if(options.plans.every(p=>p.priority))return null;
      fallback++;assert.ok(options.plans.some(p=>p.subcategory==='aeroespacial'));return {prepared:1,kind:'explainer'};
    };
    const result=await fresh.prepareAutomaticResearch(hybridPolicy,{at:hybridAt(),read:async()=>{reads++;throw Error('News must not preempt the approved fallback');}});
    assert.deepEqual(result,{prepared:1,kind:'explainer'});assert.equal(fallback,1);assert.equal(reads,0);
    assert.equal((await admin`select count(*)::int as n from blog_worker.attempt`)[0].n,0);
  });
  await check('an empty cached fallback cannot starve fresh news; a fallback that used HTTP still owns its bounded cycle',async()=>{
    for(const requests of [0,1]){
      await reset();await operator.attestSubscription(subscription());
      const sources=[{...source,id:'SRC01',url:'https://www.nasa.gov/news-release/feed/',article_hosts:['www.nasa.gov'],editoria:'ciencia-espaco'},
        {...source,id:'REF27',url:'https://www.space.com/feeds/all',article_hosts:['www.space.com'],editoria:'ciencia-espaco'}];
      await store.syncPipeline({policy:hybridPolicy,sources,catalog:[]},{});
      const text=('Synthetic report DOI 10.1234/fresh-after-fallback. This fixture is a public-source simulation, never a real article. Independent source context and relevant limits must be compared before generation. ').repeat(10),date=new Date().toISOString();
      const a=normalizeItem({title:'Synthetic NASA fresh after fallback',link:'https://www.nasa.gov/fresh-after-fallback/',isoDate:date,contentSnippet:text},sources[0],new Date());
      const b=normalizeItem({title:'Synthetic independent fresh analysis',link:'https://www.space.com/fresh-after-fallback/',isoDate:date,contentSnippet:'Independent context. '+text},sources[1],new Date());
      await store.ingest(a);await store.ingest(b);
      const fresh=new Store(runtime);let renewals=0;
      fresh.prepareAutomaticNewsRecovery=async()=>({prepared:0,requests:0,reason:'research_evidence_unchanged'});
      fresh.prepareAutomaticExplainer=async()=>({prepared:0,kind:'explainer',requests,reason:'explainer_sources_missing'});
      fresh.prepareRenewableResearch=async(_p,options)=>{assert.equal(options.allowDiscovery,false,'discovery cannot claim the cycle before cached or fresh news');renewals++;return {prepared:0,requests:0};};
      const result=await fresh.prepareAutomaticResearch(hybridPolicy,{at:hybridAt(),read:async()=>assert.fail('complete cached evidence needs no network')});
      assert.equal(result.prepared,requests?0:1);assert.equal(renewals,requests?0:1);
      assert.equal((await admin`select count(*)::int as n from blog_worker.dossier_version`)[0].n,requests?0:1);
      assert.equal((await admin`select count(*)::int as n from blog_worker.attempt`)[0].n,0);
    }
  });
  const smallHybridUsage={input_tokens:100,output_tokens:100,thinking_tokens:0,cache_read_tokens:0,total_tokens:200};
  function guide(plan,url){
    const r=referenceForUrl(url),src=articleSource(r),text='🛰️ Guia sintético de '+r.publisher+'. '+('Contexto inicial sem relação com a seção seguinte. '.repeat(80))
      +'O mecanismo sintético '+plan.key+' organiza dados em uma estrutura documentada. '
      +'O método tem limites explícitos e depende do contexto. '+('Este é material sintético de teste, sem afirmações reais. '.repeat(20));
    return {source_id:src.id,url,title:'Guia público sintético de '+r.publisher,text,published_at:'2015-03-01T12:00:00Z',content_hash:hash(text),rights_reference:src.rights_reference,extraction_method:'public_article',extraction_version:ARTICLE_EXTRACTION_VERSION,checked_at:new Date().toISOString()};
  }
  const fakeGuideReader=plan=>async(url,budget)=>{budget.used+=1;return guide(plan,url);};
  await check('HUMAN.md uses the owner priority, registered pages and private writing brief',async()=>{
    await reset();await operator.attestSubscription(subscription());
    const plan=explainerCatalog.find(p=>p.key==='human-md-decisoes-da-equipe-com-ia');
    const other={...explainerCatalog[0],terms:['mecanismo','limites']};
    await store.syncPipeline({policy:hybridPolicy,sources:[],catalog:[]},{});
    await store.prepareAutomaticExplainer(hybridPolicy,{plans:[other],read:fakeGuideReader(other),at:hybridAt()});
    const read=async(url,budget)=>{
      assert.ok(plan.urls.includes(url));budget.used++;
      const document=guide(plan,url);
      document.text+=' Human control and feedback are discussed in this synthetic design example.';
      document.content_hash=hash(document.text);
      return document;
    };
    assert.equal((await store.prepareAutomaticResearch(hybridPolicy,{read,at:hybridAt()})).prepared,1);
    const id=explainerId(plan),[v]=await admin`select document from blog_worker.dossier_version where candidate_id=${id}`;
    assert.equal(v.document.editorial.writing_brief,plan.writing_brief);
    assert.deepEqual(v.document.documents.map(d=>d.url),plan.urls);
    assert.deepEqual(await store.nextAutomaticWork(hybridPolicy),{method:'reserveComparison',candidateId:id});
    const reserved=await store.reserveComparison({...hybridOptions(),candidateId:id});
    assert.doesNotMatch(reserved.body.input,/evento.*horário/);
  });
  function hybridClaims(d){
    const quote=d.documents[0].text.match(/O mecanismo sintético [^.]+\./)?.[0]??'O método tem limites explícitos e depende do contexto.';
    if(d.previous_critical_claims?.length)return d.previous_critical_claims.map(c=>({...c,critical:true,cells:d.documents.map(x=>({document_id:x.id,status:'supports',quote:c.id==='C2'?'O método tem limites explícitos e depende do contexto.':quote,note:'Material sintético para reavaliar todos os fatos críticos anteriores.'}))}));
    return [{id:'C1',text:'O mecanismo do conceito está documentado nas duas referências sintéticas.',critical:true,cells:d.documents.map(x=>({document_id:x.id,status:'supports',quote,note:'Material sintético para verificar o fluxo.'}))}];
  }
  async function compareHybrid(id){
    const [v]=await admin`select document from blog_worker.dossier_version where candidate_id=${id} order by revision desc limit 1`;
    const r=await store.reserveComparison({...hybridOptions(),candidateId:id});assert.equal(r.status,'reserved');
    return store.finish(r,{outcome:'completed',text:JSON.stringify({claims:hybridClaims(v.document)}),usage:smallHybridUsage});
  }
  const hybridText={title:'Como funciona o conceito documentado nas referências',excerpt:'Este explicativo apresenta um mecanismo e seus limites a partir de duas referências independentes.',seoTitle:'Entenda um mecanismo documentado',seoDescription:'Conheça o mecanismo explicado em referências independentes e os limites que precisam acompanhar sua interpretação.',paragraphs:[
    {text:'O conceito descreve uma maneira de organizar informações em uma estrutura cujo funcionamento é documentado pelas referências.',sourceIds:['E1','E2'],claimIds:['C1']},
    {text:'A explicação deve ser interpretada dentro do contexto apresentado pelos autores e exige atenção às limitações do método.',sourceIds:['E1','E2'],claimIds:['C1']} ]};
  async function writeHybrid(id){const r=await store.reserve({...hybridOptions(),candidateId:id});assert.equal(r.status,'reserved');return store.finish(r,{outcome:'completed',text:JSON.stringify(hybridText),usage:smallHybridUsage});}
  await check('hybrid window and pause prevent source reads before planning; the shipped policy remains disabled',async()=>{
    await reset();let reads=0;const read=async()=>{reads++;throw Error('must not read');};
    const before=new Date('2026-11-12T12:59:59Z');assert.equal(await store.prepareAutomaticExplainer(hybridPolicy,{read,at:before}),null);
    await admin`update blog_worker.control set paused=true`;assert.equal(await store.prepareAutomaticExplainer(hybridPolicy,{read,at:hybridAt()}),null);
    assert.equal(reads,0);assert.equal((await admin`select count(*)::int as n from blog_worker.candidate`)[0].n,0);
  });
  await check('explanatory guides keep original dates, enforce a genuine shared subject and attach a credited private cover',async()=>{
    await reset();await operator.attestSubscription(subscription());const plan={...explainerCatalog[0],terms:['mecanismo','limites']};
    const result=await store.prepareAutomaticExplainer(hybridPolicy,{plans:[plan],read:fakeGuideReader(plan),at:hybridAt()});assert.equal(result.prepared,1);
    const id=explainerId(plan),[v]=await admin`select document from blog_worker.dossier_version where candidate_id=${id}`;
    assert.ok(v.document.documents.every(d=>!d.same_event&&d.same_subject&&d.published_at.startsWith('2015')&&d.excerpt_offset>=0));
    for(const doc of v.document.documents){
      const [snapshot]=await admin`select document from blog_worker.captured_document where id=${doc.capture_id}`;
      assert.equal([...snapshot.document.text].slice(doc.excerpt_offset,doc.excerpt_offset+[...doc.text].length).join(''),doc.text,'the complete guide or selected context is an exact contiguous source span');
    }
    assert.equal((await compareHybrid(id)).status,'comparison_ready');const written=await writeHybrid(id);assert.equal(written.status,'draft');
    const image=await store.reserveImage({...hybridOptions(),candidateId:id});assert.equal((await store.finish(image,{outcome:'completed',image:webpFixture(),usage:smallHybridUsage})).status,'cover_ready');
    const post=await cms.getAdminPost(written.post_id);assert.match(post.body,/Artigo explicativo/);assert.match(post.body,/2015-03-01/);assert.match(post.body,/consulta em/);assert.equal(post.status,'draft');assert.equal(await cms.getPublicPost(post.slug),null);
    assert.equal((await store.prepareAutomaticExplainer(hybridPolicy,{plans:[plan],read:async()=>assert.fail('topic already filled'),at:hybridAt()})),null);
    const dashboard=await loadCms(cmsClient,'lib/blog/pipeline.ts').getPipelineDashboard();assert.equal(dashboard.production.reduce((n,t)=>n+t.explainers,0),1);assert.equal(dashboard.production.reduce((n,t)=>n+t.complete,0),1);
  });
  await check('the shipped STE provenance reaches comparison, text and credited cover through the restricted runtime',async()=>{
    for(const kind of ['derivative','context']){
      await reset();await operator.attestSubscription(subscription());
      const original=explainerCatalog.find(p=>p.key==='escrita-tecnica-aeronautica-prompts-ia-1');
      const plan={...original,key:original.key+'-'+kind,terms:['mecanismo','limites'],provenance:original.provenance.map((v,i)=>i===2?{...v,kind}:v)},id=explainerId(plan);
      const result=await store.prepareAutomaticExplainer(hybridPolicy,{plans:[plan],read:fakeGuideReader(plan),at:hybridAt()});
      assert.equal(result.prepared,1,JSON.stringify(result));
      const [v]=await runtime`select document,assessment from blog_worker.dossier_version where candidate_id=${id}`;
      assert.deepEqual(v.document.documents.map(d=>d.kind),['primary','independent',kind]);
      assert.equal(v.document.documents[2].origin_url,v.document.documents[0].origin_url);
      assert.equal(v.assessment.eligible,false);assert.equal(v.assessment.comparison_verified,false);
      assert.equal((await compareHybrid(id)).status,'comparison_ready');
      const written=await writeHybrid(id);assert.equal(written.status,'draft');
      const cover=await store.reserveImage({...hybridOptions(),candidateId:id});
      assert.equal((await store.finish(cover,{outcome:'completed',image:webpFixture(),usage:smallHybridUsage})).status,'cover_ready');
      const post=await cms.getAdminPost(written.post_id);assert.ok(post.coverMediaId);assert.equal(post.status,'draft');assert.equal(await cms.getPublicPost(post.slug),null);
      const [assessment]=await runtime`select assessment from blog_worker.dossier_version where candidate_id=${id} order by revision desc limit 1`;
      assert.equal(assessment.assessment.percentage,100);assert.equal(assessment.assessment.eligible,true);
      assert.equal((await store.summary()).usage.charged_micro_usd,'0');
      assert.equal((await runtime`select count(*)::int as n from blog_worker.attempt where candidate_id=${id}`)[0].n,3);
      assert.equal((await runtime`select count(*)::int as n from blog_worker.post_review`)[0].n,0);
      const [access]=await runtime`select has_table_privilege(current_user,'public.blog_post','UPDATE') as publish,has_table_privilege(current_user,'blog_worker.publication_policy','UPDATE') as policy`;
      assert.deepEqual(access,{publish:false,policy:false});
    }
  });
  await check('a derivative sharing the primary origin cannot replace independent support at the database boundary',async()=>{
    await reset();await operator.attestSubscription(subscription());
    const original=explainerCatalog.find(p=>p.key==='escrita-tecnica-aeronautica-prompts-ia-1'),plan={...original,terms:['mecanismo','limites']},id=explainerId(plan);
    const result=await store.prepareAutomaticExplainer(hybridPolicy,{plans:[plan],read:fakeGuideReader(plan),at:hybridAt()});assert.equal(result.prepared,1,JSON.stringify(result));
    const [v]=await runtime`select document from blog_worker.dossier_version where candidate_id=${id}`;
    const claims=hybridClaims(v.document);claims[0].cells[1]={document_id:'E2',status:'not_mentioned',quote:'',note:'A fonte independente não confirma este fato sintético.'};
    const r=await store.reserveComparison({...hybridOptions(),candidateId:id});assert.equal(r.status,'reserved');
    assert.equal((await store.finish(r,{outcome:'completed',text:JSON.stringify({claims}),usage:smallHybridUsage})).reason,'independence_unverified');
    const [last]=await runtime`select document,assessment from blog_worker.dossier_version where candidate_id=${id} order by revision desc limit 1`;
    assert.equal(last.assessment.eligible,false);assert.equal(last.assessment.convergent,0);assert.equal(last.assessment.percentage,0);
    assert.ok(last.assessment.blockers.includes('critical_fact_unresolved'));assert.ok(last.assessment.blockers.includes('compatibility_below_90'));
    assert.equal(await store.nextAutomaticWork(hybridPolicy),null);
    assert.equal((await runtime`select post_id from blog_worker.candidate where id=${id}`)[0].post_id,null);
    assert.equal((await runtime`select count(*)::int as n from blog_worker.attempt where candidate_id=${id}`)[0].n,1);
    assert.equal((await store.summary()).usage.charged_micro_usd,'0');
  });
  await check('autonomous recovery preserves a format failure and factual rejection through sources, text, credited cover and hourly scheduling',async()=>{
    await reset();await operator.attestSubscription(subscription());
    const original=explainerCatalog.find(p=>p.key==='escrita-tecnica-aeronautica-prompts-ia-1'),plan={...original,terms:['mecanismo','limites']},id=explainerId(plan);
    assert.equal((await store.prepareAutomaticExplainer(hybridPolicy,{plans:[plan],read:fakeGuideReader(plan),at:hybridAt()})).prepared,1);
    const [initial]=await runtime`select document from blog_worker.dossier_version where candidate_id=${id}`;
    const invalid=await store.reserveComparison({...hybridOptions(),candidateId:id});
    const invalidClaims=hybridClaims(initial.document);invalidClaims[0].cells[0].quote='Invented quote must never be accepted.';
    assert.equal((await store.finish(invalid,{outcome:'completed',text:JSON.stringify({claims:invalidClaims}),usage:smallHybridUsage})).reason,'quote_not_in_document');
    const first=await store.reserveComparison({...hybridOptions(),candidateId:id}),claims=hybridClaims(initial.document);
    const pendingText='O método alternativo sintético inclui um modo flexível que ainda precisa de confirmação.';
    claims.push({id:'C2',text:pendingText,critical:false,cells:initial.document.documents.map((d,i)=>({document_id:d.id,status:i===0?'supports':'not_mentioned',quote:i===0?'O método tem limites explícitos e depende do contexto.':'',note:'Pendência sintética preservada durante a reapuração.'}))});
    assert.equal((await store.finish(first,{outcome:'completed',text:JSON.stringify({claims}),usage:smallHybridUsage})).reason,'compatibility_below_90');
    const [rejected]=await runtime`select * from blog_worker.dossier_version where candidate_id=${id} order by revision desc limit 1`;
    assert.equal(rejected.assessment.percentage,50);
    await assert.rejects(()=>store.reserveComparison({...hybridOptions(),candidateId:id}),/research_evidence_unchanged/);
    const recoveryImage=await createRequire(join(process.env.BLOG_TEST_CMS_DEPENDENCIES_FROM??process.cwd(),'package.json'))('sharp')({create:{width:1536,height:1024,channels:3,background:'#abc'}}).webp().toBuffer();
    const worker=new Store(runtime);let sourceReads=0,modelCalls=0;
    worker.prepareAutomaticResearch=p=>worker.prepareAutomaticExplainer(p,{plans:[plan],at:hybridAt(),read:async(url,budget)=>{
      sourceReads++;budget.used++;assert.ok(plan.additional_sources.some(s=>s.url===url),'original sources must reuse their immutable captures');
      const doc=guide(plan,url);doc.text+=' Modo sintético 80% default strict plain uncertainty relaxed style compliance.';doc.content_hash=hash(doc.text);return doc;
    }});
    const provider=async r=>{
      modelCalls++;
      if(r.kind==='image')return {outcome:'completed',image:recoveryImage,usage:smallHybridUsage};
      if(r.kind==='text')return {outcome:'completed',text:JSON.stringify(hybridText),usage:smallHybridUsage};
      const input=JSON.parse(r.body.input);
      const revised=[...input.previous_critical_claims.map(c=>({...c,critical:true})),...input.previous_unresolved_claims];
      const next=revised.map(c=>({...c,cells:input.documents.map((d,i)=>{
        const supported=c.id==='C1'?i<3:i===0||i>=3;
        const units=Object.entries(d.quote_units).map(([id,text])=>({id,text})),q=units.find(q=>c.id==='C1'?q.text.includes('O mecanismo'):q.text.includes(i>=3?'80%':'limites'))??units[0];
        return {document_id:d.id,status:supported?'supports':'not_mentioned',quote_id:supported?q.id:'none',note:'Correspondência sintética; não é validação de fato real.'};
      })}));
      // The database independently refuses omission, even if the caller forges a passing assessment.
      const [latest]=await admin`select * from blog_worker.dossier_version where candidate_id=${id} order by revision desc limit 1`;
      const omitted=resolveComparisonQuotes({claims:next},latest.document).claims.filter(c=>c.id==='C1'),forged=assessDossier({...latest.document,claims:omitted},{comparisonVerified:true});
      await assert.rejects(()=>admin.begin(async tx=>{
        await tx`update blog_worker.attempt set state='confirmed',charged_micro_usd=0,quota_used=0,finished_at=now() where id=${r.id}`;
        await tx`select blog_worker.record_assisted_comparison(${id},${r.id},${tx.json(omitted)},${tx.json(forged)})`;
      }),/previous_fact_omitted/);
      await assert.rejects(()=>admin.begin(async tx=>{
        await tx`update blog_worker.dossier_version set actor_id='automatic_research' where candidate_id=${id} and revision=${latest.revision}`;
        await tx`update blog_worker.attempt set state='confirmed',charged_micro_usd=0,quota_used=0,finished_at=now() where id=${r.id}`;
        const complete=resolveComparisonQuotes({claims:next},latest.document).claims;
        await tx`select blog_worker.record_assisted_comparison(${id},${r.id},${tx.json(complete)},${tx.json(assessDossier({...latest.document,claims:complete},{comparisonVerified:true}))})`;
      }),/recovery_allowance_unverified/);
      return {outcome:'completed',text:JSON.stringify({claims:next}),usage:smallHybridUsage};
    };
    const config={...hybridOptions(),sources:[],catalog:[]};
    const capped=await tick({store:worker,config:{...config,policy:{...hybridPolicy,google_daily_calls_cap:2}},provider});
    assert.equal(capped.generation.reason,'google_call_limit');assert.equal(modelCalls,0);assert.equal(sourceReads,0);
    const recovered=await tick({store:worker,config,provider});assert.equal(recovered.research.recovery,true,JSON.stringify({recovered,sourceReads,initial_characters:initial.document.documents.map(d=>d.text.length)}));assert.equal(recovered.generation.status,'comparison_ready');assert.equal(recovered.generation.reason,null);
    const [ready]=await runtime`select * from blog_worker.dossier_version where candidate_id=${id} order by revision desc limit 1`;
    assert.equal(ready.assessment.percentage,100);assert.equal(ready.document.recovery.maximum_editorial_attempts,4);
    assert.equal(ready.document.recovery.prior_format_attempt_id,invalid.id);assert.equal(ready.document.recovery.comparison_attempt_id,first.id);
    assert.equal(ready.document.previous_unresolved_claims[0].text,pendingText);
    assert.deepEqual(ready.document.documents.slice(0,3).map(d=>[d.url,d.text,d.capture_id]),initial.document.documents.map(d=>[d.url,d.text,d.capture_id]));
    assert.equal(sourceReads,2);assert.equal(modelCalls,1);
    const {day}=periodKeys(new Date());await admin`update blog_worker.publication_policy set enabled=true,starts_on=${day}::date,intake_not_before=now()-interval '1 hour',authorization_reference='Synthetic isolated automatic publication authorization'`;
    const written=await tick({store:worker,config,provider});assert.equal(written.generation.status,'draft');
    const covered=await tick({store:worker,config,provider});assert.equal(covered.generation.status,'cover_ready');assert.equal(covered.publication.status,'scheduled');
    const post=await cms.getAdminPost(written.generation.post_id);assert.equal(post.status,'scheduled');assert.ok(post.coverMediaId);assert.equal(await cms.getPublicPost(post.slug),null);
    const attempts=await runtime`select kind,ordinal,reason,charged_micro_usd,policy from blog_worker.attempt where candidate_id=${id} order by created_at`;
    assert.equal(attempts.length,5);assert.equal(attempts.filter(a=>a.kind!=='image').length,4);assert.equal(attempts.filter(a=>a.kind==='comparison').at(-1).ordinal,3);
    assert.equal(attempts.find(a=>a.kind==='text').policy.effective_editorial_attempts_cap,4);assert.ok(attempts.every(a=>Number(a.charged_micro_usd)===0));
    assert.equal((await runtime`select count(*)::int as n from blog_worker.post_review`)[0].n,0);
    assert.equal(await worker.prepareAutomaticExplainer(hybridPolicy,{plans:[plan],at:hybridAt(),read:async()=>assert.fail('written topics cannot restart')}),null);
    assert.equal((await runtime`select count(*)::int as n from blog_worker.attempt where candidate_id=${id}`)[0].n,5);
  });
  await check('an oversized automatic article is deferred without an AI call and cannot starve the next eligible topic',async()=>{
    await reset();await operator.attestSubscription(subscription());
    const plans=explainerCatalog.slice(0,2).map(p=>({...p,terms:['mecanismo','limites']}));
    for(const plan of plans){assert.equal((await store.prepareAutomaticExplainer(hybridPolicy,{plans:[plan],read:fakeGuideReader(plan),at:hybridAt()})).prepared,1);await compareHybrid(explainerId(plan));}
    const next=await store.nextAutomaticWork(hybridPolicy);let calls=0;
    const result=await tick({store,config:{...hybridOptions(),sources:[],catalog:[],policy:{...hybridPolicy,input_tokens_cap_including_overhead:1000}},provider:async()=>{calls++;assert.fail('Oversized input must not reach Google');}});
    assert.equal(result.generation.reason,'input_limit');assert.equal(calls,0);
    const [held]=await admin`select status,reason from blog_worker.candidate where id=${next.candidateId}`;assert.deepEqual(held,{status:'held',reason:'input_limit'});
    const subsequent=await store.nextAutomaticWork(hybridPolicy);assert.ok(subsequent);assert.notEqual(subsequent.candidateId,next.candidateId);
    assert.equal((await admin`select count(*)::int as n from blog_worker.attempt`)[0].n,2);assert.equal((await store.summary()).usage.charged_micro_usd,'0');
  });
  await check('fresh context recovers one factual rejection without resetting receipts, attempt caps or publication review',async()=>{
    await reset();await operator.attestSubscription(subscription());const plan={...explainerCatalog[0],terms:['mecanismo','limites']},id=explainerId(plan);
    await store.prepareAutomaticExplainer(hybridPolicy,{plans:[plan],read:fakeGuideReader(plan),at:hybridAt()});
    const [v]=await admin`select document from blog_worker.dossier_version where candidate_id=${id}`;
    const claims=hybridClaims(v.document);claims.push({id:'C2',text:'O método sintético depende do contexto e tem limites explícitos.',critical:true,cells:v.document.documents.map(d=>({document_id:d.id,status:'supports',quote:'O método tem limites explícitos e depende do contexto.',note:'Limites sintéticos do método.'}))});
    claims[1].cells[1]={...claims[1].cells[1],status:'not_mentioned',quote:''};
    const first=await store.reserveComparison({...hybridOptions(),candidateId:id});
    const rejected=await store.finish(first,{outcome:'completed',text:JSON.stringify({claims}),usage:smallHybridUsage});
    assert.equal(rejected.status,'comparison_ready');assert.equal(rejected.reason,'critical_fact_unresolved');
    assert.equal(await store.nextAutomaticWork(hybridPolicy),null);
    const [rejectedVersion]=await admin`select * from blog_worker.dossier_version where candidate_id=${id} order by revision desc limit 1`;
    const metadataOnly=structuredClone(rejectedVersion.document);metadataOnly.claims=[];metadataOnly.documents[0].capture_id='different-capture';metadataOnly.documents[0].consulted_at=new Date().toISOString();
    assert.equal((await runtime`select blog_worker.prepare_automatic_research(${id},${runtime.json(metadataOnly)},${rejectedVersion.source_hash}) as prepared`)[0].prepared,false);
    const unchanged=await store.prepareAutomaticExplainer(hybridPolicy,{plans:[plan],read:async()=>assert.fail('fresh cache is sufficient'),at:hybridAt()});
    assert.equal(unchanged.reason,'research_evidence_unchanged');
    assert.equal((await admin`select count(*)::int as n from blog_worker.dossier_version where candidate_id=${id}`)[0].n,2);
    await admin`update blog_worker.candidate set artifact=null where id=${id}`;
    const updated={...plan,urls:plan.urls.map(url=>url+'?expanded=1')};
    const result=await store.prepareAutomaticExplainer(hybridPolicy,{plans:[updated],read:async(url,budget)=>{budget.used++;const doc=guide(updated,url);doc.text='Contexto introdutório geral. '.repeat(600)+doc.text+' Novo contexto sintético com limitações documentadas.';doc.content_hash=hash(doc.text);return doc;},at:hybridAt()});
    assert.equal(result.prepared,1,JSON.stringify(result));assert.equal((await store.nextAutomaticWork(hybridPolicy)).method,'reserveComparison');
    const [latest]=await admin`select * from blog_worker.dossier_version where candidate_id=${id} order by revision desc limit 1`;
    assert.equal(latest.revision,3);assert.equal(latest.actor_id,'automatic_research_recovery');assert.equal(latest.reviewed_by,null);
    assert.ok(latest.document.documents.every(doc=>doc.excerpt_offset>12000));
    const repeated=await store.reserveComparison({...hybridOptions(),candidateId:id});
    const completeClaims=hybridClaims(latest.document),omittedClaims=completeClaims.slice(0,1);
    const forgedAssessment=assessDossier({...latest.document,claims:omittedClaims},{comparisonVerified:true});
    await assert.rejects(()=>admin.begin(async tx=>{
      await tx`update blog_worker.attempt set state='confirmed',charged_micro_usd=0,quota_used=0,finished_at=now() where id=${repeated.id}`;
      await tx`select blog_worker.record_assisted_comparison(${id},${repeated.id},${tx.json(omittedClaims)},${tx.json(forgedAssessment)})`;
    }),/critical_fact_omitted/);
    assert.equal((await store.finish(repeated,{outcome:'completed',text:JSON.stringify({claims:completeClaims}),usage:smallHybridUsage})).status,'comparison_ready');
    const written=await writeHybrid(id);assert.equal(written.status,'draft');
    assert.equal((await admin`select count(*)::int as n from blog_worker.attempt where candidate_id=${id}`)[0].n,3);
    assert.equal((await admin`select count(*)::int as n from blog_worker.post_review`)[0].n,0);
    await assert.rejects(()=>admin`update public.blog_post set status='published',published_at=now() where id=${written.post_id}`,/blog_factual_review_required/);
    assert.equal((await store.summary()).usage.charged_micro_usd,'0');
  });
  await check('one real guide URL can back distinct questions while news URL uniqueness and repeated critical-content holds survive',async()=>{
    await reset();await operator.attestSubscription(subscription());const first={...explainerCatalog[0],terms:['mecanismo','limites']};
    assert.equal((await store.prepareAutomaticExplainer(hybridPolicy,{plans:[first],read:fakeGuideReader(first),at:hybridAt()})).prepared,1);
    assert.equal((await compareHybrid(explainerId(first))).status,'comparison_ready');assert.equal((await writeHybrid(explainerId(first))).status,'draft');
    const cover=await store.reserveImage({...hybridOptions(),candidateId:explainerId(first)});await store.finish(cover,{outcome:'completed',image:webpFixture(),usage:smallHybridUsage});
    const next={...first,key:first.key+'-different',subcategory:'neurociencia',question:'Como uma outra pergunta sintética aborda o mecanismo já utilizado?'};
    assert.equal((await store.prepareAutomaticExplainer(hybridPolicy,{plans:[next],read:async()=>assert.fail('reuse a fresh captured guide'),at:hybridAt()})).prepared,1);
    assert.equal((await compareHybrid(explainerId(next))).reason,'explainer_overlap');assert.equal(await store.nextAutomaticWork(hybridPolicy),null);
    assert.equal((await admin`select count(*)::int as n from public.blog_post`)[0].n,1);
    const primaryUrl=first.urls[0];let news={...candidate(66),url:primaryUrl,id:hash(primaryUrl),guid:hash(primaryUrl)};await store.ingest(news);
    assert.equal((await store.researchCandidate(primaryUrl)).id,news.id);
    assert.equal((await admin`select count(*)::int as n from blog_worker.candidate where url=${primaryUrl}`)[0].n,3);
    await assert.rejects(()=>admin`insert into blog_worker.candidate(id,source_id,guid,url,event_key,title,editoria,score,published_at,evidence,evidence_hash,status) select ${'c'.repeat(64)},source_id,${'d'.repeat(64)},url,${'e'.repeat(64)},title,editoria,score,published_at,evidence,evidence_hash,status from blog_worker.candidate where id=${news.id}`,e=>e.code==='23505');
  });
  await check('database checks explanatory excerpts, subject flags and source dates independently of the caller',async()=>{
    await reset();await operator.attestSubscription(subscription());const plan={...explainerCatalog[0],terms:['mecanismo','limites']};
    await store.prepareAutomaticExplainer(hybridPolicy,{plans:[plan],read:fakeGuideReader(plan),at:hybridAt()});const id=explainerId(plan);
    const [original]=await admin`select document,source_hash from blog_worker.dossier_version where candidate_id=${id}`;
    // Only this disposable test dossier in our newly-created temporary cluster.
    await admin`delete from blog_worker.dossier_version where candidate_id=${id}`;
    for(const mutation of [d=>{d.documents[0].excerpt_offset++;},d=>{d.documents[0].same_subject=false;},d=>{d.documents[0].published_at='2026-11-12T12:00:00Z';},d=>{d.documents[0].consulted_at=new Date(Date.now()-172800000).toISOString();}]){
      const d=structuredClone(original.document);mutation(d);
      await assert.rejects(()=>runtime`select blog_worker.prepare_automatic_research(${id},${runtime.json(d)},${original.source_hash})`,/unapproved_research_snapshot/);
    }
    const [result]=await runtime`select blog_worker.prepare_automatic_research(${id},${runtime.json(original.document)},${original.source_hash}) as prepared`;assert.equal(result.prepared,true);
    assert.equal((await admin`select count(*)::int as n from blog_worker.attempt`)[0].n,0);
  });
  await check('hybrid comparison and text share the same hard call cap and never publish without final review',async()=>{
    await reset();await operator.attestSubscription(subscription());const plan={...explainerCatalog[0],terms:['mecanismo','limites']};
    await store.prepareAutomaticExplainer(hybridPolicy,{plans:[plan],read:fakeGuideReader(plan),at:hybridAt()});const id=explainerId(plan);
    await compareHybrid(id);await assert.rejects(()=>store.reserve({...hybridOptions(),policy:{...hybridPolicy,google_daily_calls_cap:1},candidateId:id}),/google_call_limit/);
    const result=await writeHybrid(id);assert.equal(result.status,'draft');await assert.rejects(()=>admin`update public.blog_post set status='published',published_at=now() where id=${result.post_id}`,/blog_factual_review_required/);
    assert.equal((await store.summary()).usage.charged_micro_usd,'0');
  });
  await check('four news stories and six explainers fill ten distinct daily slots with credited covers and zero provider charges',async()=>{
    await reset();await operator.attestSubscription(subscription());let invocations=0;
    const newsKeys=new Set(['ciencia/geral','ciencia/aeroespacial','tecnologia/ia','tecnologia/software-ferramentas']);
    for(const [i,original] of explainerCatalog.slice(0,10).entries()){
      const plan={...original,terms:['mecanismo','limites']};let id;
      if(newsKeys.has(topicKey(plan))){
        const c=candidate(100+i);id=c.id;await store.ingest(c);
        const document={...dossierFixture(1),event_key:'mixed-news-'+i,category:plan.category,subcategory:plan.subcategory};document.documents=document.documents.map(d=>({...d,url:d.url+i,origin_url:d.origin_url+i}));
        await admin`insert into blog_worker.dossier_version(candidate_id,revision,document,document_hash,assessment,actor_id,source_hash,change_reason) values(${id},1,${admin.json(document)},${dossierHash(document)},${admin.json(assessDossier(document))},'test-editor',${c.evidence_hash},'Synthetic mixed editorial fixture')`;
        const r=await store.reserveComparison({...hybridOptions(),candidateId:id});await store.finish(r,{outcome:'completed',text:JSON.stringify({claims:document.claims}),usage:smallHybridUsage});
        const text=await store.reserve({...hybridOptions(),candidateId:id});assert.equal((await store.finish(text,{...googleCompleted,usage:smallHybridUsage})).status,'draft');
      }else{
        assert.equal((await store.prepareAutomaticExplainer(hybridPolicy,{plans:[plan],read:fakeGuideReader(plan),at:hybridAt()})).prepared,1);id=explainerId(plan);
        assert.equal((await compareHybrid(id)).status,'comparison_ready');assert.equal((await writeHybrid(id)).status,'draft');
      }
      const image=await store.reserveImage({...hybridOptions(),candidateId:id});assert.equal((await store.finish(image,{outcome:'completed',image:webpFixture(),usage:smallHybridUsage})).status,'cover_ready');invocations+=3;
    }
    const dashboard=await loadCms(cmsClient,'lib/blog/pipeline.ts').getPipelineDashboard();
    assert.equal(dashboard.production.reduce((n,t)=>n+t.complete,0),10);assert.equal(dashboard.production.reduce((n,t)=>n+t.news,0),4);assert.equal(dashboard.production.reduce((n,t)=>n+t.explainers,0),6);
    assert.ok(dashboard.production.every(t=>t.drafts===1&&t.complete===1));assert.equal(invocations,30);assert.equal((await store.summary()).usage.charged_micro_usd,'0');
    assert.equal((await admin`select count(*)::int as n from public.blog_post where status<>'draft' or not seo_noindex`)[0].n,0);
  });
  await check('dated allowance completes six missing topics after 34 calls while retaining ten private drafts and real reservations',async()=>{
    await reset();await operator.attestSubscription(subscription());
    for(const index of [2,5,7,9]){
      const plan={...explainerCatalog[index],terms:['mecanismo','limites']};
      assert.equal((await store.prepareAutomaticExplainer(hybridPolicy,{plans:[plan],read:fakeGuideReader(plan),at:hybridAt()})).prepared,1);
      const id=explainerId(plan);await compareHybrid(id);await writeHybrid(id);
      const image=await store.reserveImage({...hybridOptions(),candidateId:id});await store.finish(image,{outcome:'completed',image:webpFixture(),usage:smallHybridUsage});
    }
    for(let i=0;i<22;i++)await admin`insert into blog_worker.operator_event(actor_id,action,target,detail) values('test-completion','google_diagnostic_usage',${String(i)},${admin.json({quota_used:i===0?4276:4228})})`;
    const completionPolicy={...hybridPolicy,google_daily_completion:{day:periodKeys(new Date()).day,calls_cap:60,tokens_reserved_per_call:30000,authorization_reference:'Explicit synthetic allowance to complete todays batch'}};
    for(const [i,original] of explainerCatalog.slice(30,36).entries()){
      const plan={...original,terms:['mecanismo','limites']};
      assert.equal((await store.prepareAutomaticExplainer(completionPolicy,{plans:[plan],read:fakeGuideReader(plan),at:hybridAt()})).prepared,1);
      const id=explainerId(plan),options={...hybridOptions(),policy:completionPolicy,candidateId:id};
      if(i===2)await assert.rejects(()=>store.reserveComparison({...options,policy:hybridPolicy}),/google_call_limit/);
      const [v]=await admin`select document from blog_worker.dossier_version where candidate_id=${id} order by revision desc limit 1`;
      const comparison=await store.reserveComparison(options);assert.equal((await store.finish(comparison,{outcome:'completed',text:JSON.stringify({claims:hybridClaims(v.document)}),usage:smallHybridUsage})).status,'comparison_ready');
      const writing=await store.reserve(options);assert.equal((await store.finish(writing,{outcome:'completed',text:JSON.stringify(hybridText),usage:smallHybridUsage})).status,'draft');
      const image=await store.reserveImage(options);assert.equal((await store.finish(image,{outcome:'completed',image:webpFixture(),usage:smallHybridUsage})).status,'cover_ready');
    }
    const [usage]=await admin`select count(*)::int as calls,count(*) filter(where policy#>>'{google_daily_completion,day}'=${periodKeys(new Date()).day})::int as completion_calls from blog_worker.attempt`;
    assert.deepEqual(usage,{calls:30,completion_calls:18});
    const [posts]=await admin`select count(*)::int as drafts,count(*) filter(where status<>'draft' or not seo_noindex or scheduled_at is not null)::int as unsafe from public.blog_post`;
    assert.deepEqual(posts,{drafts:10,unsafe:0});
    const dashboard=await loadCms(cmsClient,'lib/blog/pipeline.ts').getPipelineDashboard();assert.ok(dashboard.production.every(t=>t.drafts===1&&t.complete===1));
    assert.equal((await store.summary()).usage.charged_micro_usd,'0');
  });
  await check('optimized dated reservation completes text and cover near the daily ceiling but cannot exceed it',async()=>{
    await reset();await operator.attestSubscription(subscription());
    const plan={...explainerCatalog[0],terms:['mecanismo','limites']};
    await store.prepareAutomaticExplainer(hybridPolicy,{plans:[plan],read:fakeGuideReader(plan),at:hybridAt()});
    const id=explainerId(plan);await compareHybrid(id);
    await admin`insert into blog_worker.operator_event(actor_id,action,target,detail) values('test-completion','google_diagnostic_usage','near-limit',${admin.json({quota_used:163800})})`;
    const completion={day:periodKeys(new Date()).day,calls_cap:80,tokens_reserved_per_call:30000,authorization_reference:'Explicit synthetic allowance with unchanged daily and weekly ceilings'};
    const options={...hybridOptions(),candidateId:id,policy:{...hybridPolicy,google_daily_completion:completion}};
    await assert.rejects(()=>store.reserve(options),/google_token_limit/);
    options.policy.google_daily_completion={...completion,tokens_reserved_per_call:15000};
    const writing=await store.reserve(options);assert.equal(writing.status,'reserved');
    assert.equal((await store.finish(writing,{outcome:'completed',text:JSON.stringify(hybridText),usage:smallHybridUsage})).status,'draft');
    const image=await store.reserveImage(options);assert.equal(image.status,'reserved');
    assert.equal((await store.finish(image,{outcome:'completed',image:webpFixture(),usage:smallHybridUsage})).status,'cover_ready');
    await admin`insert into blog_worker.operator_event(actor_id,action,target,detail) values('test-completion','google_diagnostic_usage','hard-limit',${admin.json({quota_used:1000})})`;
    await assert.rejects(()=>store.checkResearchBudget(options.policy),/google_token_limit/);
    const [ledger]=await admin`select count(*)::int as n from blog_worker.attempt where quota_reserved=15000`;
    assert.equal(ledger.n,2);
    const [post]=await admin`select status,seo_noindex,scheduled_at from public.blog_post`;
    assert.deepEqual(post,{status:'draft',seo_noindex:true,scheduled_at:null});
  });
  await check('dated extra-batch token allowance retains prior usage, reports its effective cap and stops at the new bound',async()=>{
    await reset();await operator.attestSubscription(subscription());
    const plan={...explainerCatalog.find(p=>p.category==='tecnologia'&&p.subcategory===null),terms:['mecanismo','limites']};
    await store.prepareAutomaticExplainer(hybridPolicy,{plans:[plan],read:fakeGuideReader(plan),at:hybridAt()});
    const id=explainerId(plan);await compareHybrid(id);
    await admin`insert into blog_worker.operator_event(actor_id,action,target,detail) values('test-capacity','google_diagnostic_usage','prior-usage',${admin.json({quota_used:175000})})`;
    const completion={day:periodKeys(new Date()).day,calls_cap:80,tokens_reserved_per_call:15000,extra_drafts:10,baseline_post_ids:Array.from({length:10},(_,i)=>10001+i),authorization_reference:'Synthetic authorization for this dated extra batch and token allowance'};
    const options={...hybridOptions(),candidateId:id,policy:{...hybridPolicy,editorial_focus:FOCUSED_EDITORIAL_PLAN,google_daily_completion:completion}};
    await assert.rejects(()=>store.reserve(options),/google_token_limit/);
    options.policy.google_daily_completion={...completion,tokens_cap:220000};
    const writing=await store.reserve(options);assert.equal((await store.finish(writing,{outcome:'completed',text:JSON.stringify(hybridText),usage:smallHybridUsage})).status,'draft');
    const image=await store.reserveImage(options);assert.equal((await store.finish(image,{outcome:'completed',image:webpFixture(),usage:smallHybridUsage})).status,'cover_ready');
    await store.syncPipeline({policy:options.policy,sources:[source],catalog:[]},identity);
    const [control]=await admin`select snapshot from blog_worker.control where singleton`;assert.equal(control.snapshot.daily_tokens_cap,220000);assert.equal(control.snapshot.weekly_tokens_cap,900000);
    await admin`insert into blog_worker.operator_event(actor_id,action,target,detail) values('test-capacity','google_diagnostic_usage','additional-usage',${admin.json({quota_used:30000})})`;
    await assert.rejects(()=>store.checkResearchBudget(options.policy),/google_token_limit/);
    const [ledger]=await admin`select count(*)::int as calls,count(*) filter(where charged_micro_usd<>0 or provider<>'google_subscription')::int as paid from blog_worker.attempt`;
    assert.deepEqual(ledger,{calls:3,paid:0});
    const [diagnostics]=await admin`select sum((detail->>'quota_used')::bigint)::int as used from blog_worker.operator_event where action='google_diagnostic_usage'`;assert.equal(diagnostics.used,205000);
    const [post]=await admin`select status,seo_noindex,scheduled_at from public.blog_post`;assert.deepEqual(post,{status:'draft',seo_noindex:true,scheduled_at:null});
  });
  await check('the final draft reserves 220757 tokens under a dated 221000 cap while the 220000 cap still blocks',async()=>{
    await reset();await operator.attestSubscription(subscription());
    const plan={...explainerCatalog.find(p=>p.category==='tecnologia'&&p.subcategory===null),terms:['mecanismo','limites']};
    await store.prepareAutomaticExplainer(hybridPolicy,{plans:[plan],read:fakeGuideReader(plan),at:hybridAt()});
    const id=explainerId(plan);await compareHybrid(id);
    await admin`insert into blog_worker.operator_event(actor_id,action,target,detail) values('test-final-reservation','google_diagnostic_usage','prior-usage',${admin.json({quota_used:205557})})`;
    const completion={day:periodKeys(new Date()).day,calls_cap:80,tokens_reserved_per_call:15000,tokens_cap:220000,extra_drafts:10,baseline_post_ids:Array.from({length:10},(_,i)=>10001+i),authorization_reference:'Synthetic dated authorization for the final private draft reservation'};
    const options={...hybridOptions(),candidateId:id,policy:{...hybridPolicy,editorial_focus:FOCUSED_EDITORIAL_PLAN,google_daily_completion:completion}};
    await assert.rejects(()=>store.reserve(options),/google_token_limit/);
    options.policy.google_daily_completion={...completion,tokens_cap:221000};
    const writing=await store.reserve(options);assert.equal(writing.status,'reserved');
    const [held]=await admin`select quota_reserved from blog_worker.attempt where id=${writing.id}`;assert.equal(Number(held.quota_reserved),15000);
    assert.equal((await store.finish(writing,{outcome:'completed',text:JSON.stringify(hybridText),usage:smallHybridUsage})).status,'draft');
    await store.syncPipeline({policy:options.policy,sources:[source],catalog:[]},identity);
    const [control]=await admin`select snapshot from blog_worker.control where singleton`;assert.equal(control.snapshot.daily_tokens_cap,221000);assert.equal(control.snapshot.weekly_tokens_cap,900000);
    await admin`insert into blog_worker.operator_event(actor_id,action,target,detail) values('test-final-reservation','google_diagnostic_usage','new-boundary',${admin.json({quota_used:44})})`;
    await assert.rejects(()=>store.checkResearchBudget(options.policy),/google_token_limit/);
    const [ledger]=await admin`select count(*)::int as calls,count(*) filter(where charged_micro_usd<>0 or provider<>'google_subscription')::int as paid from blog_worker.attempt`;assert.deepEqual(ledger,{calls:2,paid:0});
    const [post]=await admin`select status,seo_noindex,scheduled_at from public.blog_post`;assert.deepEqual(post,{status:'draft',seo_noindex:true,scheduled_at:null});
  });
  await check('focused extra batch creates exactly four Technology, three AI and three Business drafts without erasing the first ten',async()=>{
    await reset();await operator.attestSubscription(subscription());
    const small={input_tokens:100,output_tokens:100,thinking_tokens:0,cache_read_tokens:0,total_tokens:200};
    const original=[['ciencia',null],['ciencia','aeroespacial'],['ciencia','neurociencia'],['tecnologia',null],['tecnologia','ia'],['tecnologia','software-ferramentas'],['tecnologia','hardware-robotica'],['negocios',null],['negocios','marketing'],['negocios','empreendedorismo-startups']];
    const baseline=[];let serial=100;
    async function prepareTopic(topic){
      const c=candidate(serial++);await store.ingest(c);
      const document={...dossierFixture(1),event_key:'focus-unique-event-'+serial,category:topic[0],subcategory:topic[1]};
      document.documents=document.documents.map(d=>({...d,url:d.url+'focus'+serial,origin_url:d.origin_url+'focus'+serial}));
      await admin`insert into blog_worker.dossier_version(candidate_id,revision,document,document_hash,assessment,actor_id,source_hash,change_reason) values(${c.id},1,${admin.json(document)},${dossierHash(document)},${admin.json(assessDossier(document))},'test-editor',${c.evidence_hash},'Focused allocation synthetic fixture')`;
      return {c,document};
    }
    async function completeTopic(topic,options){
      const {c,document}=await prepareTopic(topic),opts={...options,candidateId:c.id};
      const comparison=await store.reserveComparison(opts);assert.equal(comparison.status,'reserved');
      assert.equal((await store.finish(comparison,{outcome:'completed',text:JSON.stringify({claims:document.claims}),usage:small})).status,'comparison_ready');
      const text=await store.reserve(opts),post=await store.finish(text,{...googleCompleted,usage:small});assert.equal(post.status,'draft');
      const image=await store.reserveImage(opts);assert.equal((await store.finish(image,{outcome:'completed',image:webpFixture(),usage:small})).status,'cover_ready');
      return post.post_id;
    }
    for(const topic of original)baseline.push(await completeTopic(topic,googleOptions()));
    const focusPolicy={...googleOptions().policy,editorial_focus:FOCUSED_EDITORIAL_PLAN,google_daily_completion:{day:periodKeys(new Date()).day,calls_cap:80,tokens_reserved_per_call:15000,extra_drafts:10,baseline_post_ids:baseline,authorization_reference:'Explicit user authorization for ten additional focused drafts today'}};
    const focused={...googleOptions(),policy:focusPolicy};
    const allocation=[['tecnologia',null],['tecnologia','software-ferramentas'],['tecnologia','hardware-robotica'],['tecnologia','software-ferramentas'],['tecnologia','ia'],['tecnologia','ia'],['tecnologia','ia'],['negocios',null],['negocios','marketing'],['negocios','empreendedorismo-startups']];
    for(const topic of allocation)await completeTopic(topic,focused);
    const blocked=await prepareTopic(['tecnologia','ia']);await assert.rejects(()=>store.reserveComparison({...focused,candidateId:blocked.c.id}),/topic_frequency/);
    const science=await prepareTopic(['ciencia',null]);await assert.rejects(()=>store.reserveComparison({...focused,candidateId:science.c.id}),/topic_frequency/);
    const usage=await store.productionUsage(runtime,new Date(),focusPolicy);
    assert.equal(usage.reduce((n,u)=>n+u.day,0),20);assert.equal(usage.reduce((n,u)=>n+u.week,0),20);assert.equal(usage.reduce((n,u)=>n+u.baseline_day,0),10);
    const [posts]=await admin`select count(*)::int as total,count(*) filter(where status<>'draft' or not seo_noindex or published_at is not null or scheduled_at is not null)::int as unsafe from public.blog_post`;
    assert.deepEqual(posts,{total:20,unsafe:0});
    const [ledger]=await admin`select count(*)::int as calls,count(*) filter(where provider<>'google_subscription' or charged_micro_usd<>0)::int as paid from blog_worker.attempt`;
    assert.deepEqual(ledger,{calls:60,paid:0});
    await store.syncPipeline({policy:focusPolicy,sources:[source],catalog:[]},identity);
    const dashboard=await loadCms(cmsClient,'lib/blog/pipeline.ts').getPipelineDashboard();
    assert.equal(dashboard.control.snapshot.per_day,20);
    assert.equal(dashboard.production.reduce((n,t)=>n+t.complete,0),20);
    assert.deepEqual(focusProgress(dashboard.production,dashboard.control.snapshot).map(t=>[t.key,t.target,t.drafts,t.complete]),[['tecnologia',4,4,4],['ia',3,3,3],['negocios',3,3,3]]);
    assert.equal(await store.nextAutomaticWork(focusPolicy),null);
    const comparison=await store.reserveComparison({...focused,candidateId:blocked.c.id,protectReserve:true});
    const result=await store.finish(comparison,{outcome:'completed',text:JSON.stringify({claims:blocked.document.claims}),usage:small});
    assert.equal(result.status,'comparison_ready');
    assert.equal((await store.editorialStock()).by_editoria.find(d=>d.key==='ia').approved,1);
    assert.equal((await admin`select count(*)::int as n from public.blog_post`)[0].n,20);
  });
  await check('focused worker replenishes the 20 approved topics and atomically protects the 8/6/6 floor',async()=>{
    await reset();await operator.attestSubscription(subscription());
    const focus={...hybridPolicy,editorial_focus:FOCUSED_EDITORIAL_PLAN};
    const config={policy:focus,sources:[],catalog:[]};
    const allocation=[...Array(8).fill(['tecnologia','software-ferramentas']),...Array(6).fill(['tecnologia','ia']),
      ...Array(6).fill(['negocios','marketing']),['tecnologia','software-ferramentas'],['tecnologia','ia'],['negocios','marketing']];
    const ids=[];
    for(const [category,subcategory] of allocation){
      const serial=5940+ids.length,c=candidate(serial);
      const d={...dossierFixture(1),event_key:'approved-reserve-fixture-'+serial,category,subcategory};
      d.documents=d.documents.map(v=>({...v,url:v.url+'reserve'+serial,origin_url:v.origin_url+'reserve'+serial}));
      await store.ingest(c);
      await admin`insert into blog_worker.dossier_version(candidate_id,revision,document,document_hash,assessment,actor_id,source_hash,change_reason)
        values(${c.id},1,${admin.json(d)},${dossierHash(d)},${admin.json(assessDossier(d))},'test-editor',${c.evidence_hash},'Synthetic reserve comparison input')`;
      ids.push(c.id);
    }
    const provider=async r=>{
      if(r.kind==='image')return {outcome:'completed',image:webpFixture(),usage:smallHybridUsage};
      if(r.kind==='comparison')return {outcome:'completed',text:JSON.stringify({claims:dossierFixture(1).claims}),usage:smallHybridUsage};
      assert.equal(r.kind,'text');
      return {...googleCompleted,usage:smallHybridUsage};
    };
    const cycle=()=>tick({store,identity,provider,config});
    for(let i=0;i<20;i++)assert.equal((await cycle()).generation.status,'comparison_ready');
    const counts=async()=>(await store.editorialStock()).by_editoria.map(d=>d.approved);
    assert.deepEqual(await counts(),[8,6,6]);
    const available=(await store.editorialReserve()).topics.find(topic=>topic.category==='tecnologia'&&topic.subcategory!=='ia');
    const opts={...googleOptions(),policy:focus,candidateId:available.id,protectReserve:true};
    await assert.rejects(()=>store.reserve(opts),/editorial_reserve_refilling/);
    assert.equal((await admin`select count(*)::int as n from blog_worker.attempt where kind='text'`)[0].n,0);

    for(let i=0;i<3;i++)assert.equal((await cycle()).generation.status,'comparison_ready');
    assert.deepEqual(await counts(),[9,7,7]);
    // A change after planning must be checked again inside the reservation transaction.
    await admin`update blog_worker.candidate set status='held',reason='operator_hold' where id=any(${ids.slice(8,10)}::text[])`;
    await assert.rejects(()=>store.reserve(opts),/editorial_reserve_refilling/);
    await admin`update blog_worker.candidate set status='ready',reason=null where id=any(${ids.slice(8,10)}::text[])`;
    assert.equal((await cycle()).generation.status,'draft');
    assert.equal((await store.editorialStock()).approvable,22);
    assert.ok((await counts()).every((count,i)=>count>=[8,6,6][i]));
    await admin`update blog_worker.candidate set status='held',reason='operator_hold' where id=any(${ids.slice(8,10)}::text[])`;
    assert.equal((await cycle()).generation.status,'cover_ready');
    const [ledger]=await admin`select count(*)::int as calls,count(*) filter(where charged_micro_usd<>0 or provider<>'google_subscription')::int as paid from blog_worker.attempt`;
    assert.deepEqual(ledger,{calls:25,paid:0});
  });
  const publicationImage=await createRequire(join(process.env.BLOG_TEST_CMS_DEPENDENCIES_FROM??process.cwd(),'package.json'))('sharp')({create:{width:1536,height:1024,channels:3,background:'#abc'}}).webp().toBuffer();
  async function publicationDraft(category='tecnologia',subcategory=null){
    await operator.attestSubscription(subscription());
    const plan={...explainerCatalog.find(p=>p.category===category&&p.subcategory===subcategory),terms:['mecanismo','limites']};
    await store.prepareAutomaticExplainer(hybridPolicy,{plans:[plan],read:fakeGuideReader(plan),at:hybridAt()});
    const id=explainerId(plan);await compareHybrid(id);const written=await writeHybrid(id);
    const image=await store.reserveImage({...hybridOptions(),candidateId:id});
    assert.equal((await store.finish(image,{outcome:'completed',image:publicationImage,usage:smallHybridUsage})).status,'cover_ready');
    return {id,post:written.post_id};
  }
  async function authorizePublication(){
    await admin`update blog_worker.publication_policy set enabled=true,starts_on=(now() at time zone 'America/Sao_Paulo')::date,intake_not_before=now()-interval '1 minute',first_hour=0,last_hour=23,authorization_reference='Synthetic owner authorization for native automatic hourly publication'`;
  }
  await check('hourly slots use Brasilia, never catch up into the same hour and roll over explicitly',async()=>{
    const cases=[['2026-11-16T08:00:00Z','2026-11-16',[], '2026-11-16T13:00:00.000Z'],['2026-11-16T13:00:01Z','2026-11-16',[],'2026-11-16T14:00:00.000Z'],['2026-11-16T13:00:00Z','2026-11-16',['2026-11-16T13:00:00Z'],'2026-11-16T14:00:00.000Z'],['2026-11-16T22:00:01Z','2026-11-16',[],null],['2026-11-17T02:59:59Z','2026-11-17',[],'2026-11-17T13:00:00.000Z']];
    for(const [at,day,taken,expected] of cases){const [r]=await admin`select blog_worker.hourly_publication_slot(${at}::timestamptz,${day}::date,10,19,${admin.array(taken,1184)}) as slot`;assert.equal(r.slot?.toISOString()??null,expected);}
  });
  await check('automatic publication is owner enabled, does not forge human review and schedules an exact private draft once',async()=>{
    await reset();const c=await publicationDraft();
    assert.deepEqual(await store.publishAutomatically(),{status:'disabled'});
    await assert.rejects(()=>runtime`update blog_worker.publication_policy set enabled=true`,/permission denied/);
    await assert.rejects(()=>runtime`insert into blog_worker.publication_receipt(candidate_id) values(${c.id})`,/permission denied/);
    await authorizePublication();
    const result=await store.publishAutomatically();assert.equal(result.status,'scheduled');assert.equal(result.post_id,c.post);
    const [p]=await admin`select status,seo_noindex,scheduled_at,published_at,slug,cover_media_id from public.blog_post where id=${c.post}`;
    assert.equal(p.status,'scheduled');assert.equal(p.seo_noindex,false);assert.equal(p.published_at,null);assert.ok(+p.scheduled_at>=Date.now()-1000);
    assert.equal((await admin`select count(*)::int n from blog_worker.post_review`)[0].n,0);
    assert.equal((await store.publishAutomatically()).status,'idle');
    assert.equal(await cms.getPublicPost(p.slug),null);assert.equal(await cms.getPostMediaImage(p.cover_media_id,false),null);assert.equal((await cms.listPublicPostUrls()).length,0);
    assert.equal((await admin`select count(*)::int n from blog_worker.publication_receipt`)[0].n,1);
    await assert.rejects(()=>admin`update public.blog_post set body=body||' Unreviewed change' where id=${c.post}`,/blog_factual_review_required/);
    await assert.rejects(()=>admin`update public.blog_post set scheduled_at=scheduled_at+interval '1 hour' where id=${c.post}`,/blog_factual_review_required/);
    await assert.rejects(()=>runtime`update public.blog_post set status='published' where id=${c.post}`,/permission denied/);
    // Advance only this isolated fixture's slot to exercise the actual public CMS queries.
    const [due]=await admin`update blog_worker.publication_receipt set scheduled_at=date_trunc('hour',now())-interval '1 hour' where post_id=${c.post} returning scheduled_at`;
    await admin`update public.blog_post set scheduled_at=${due.scheduled_at} where id=${c.post}`;
    assert.equal((await cms.getPublicPost(p.slug)).id,c.post);assert.equal((await loadCms(cmsClient,'lib/blog/pipeline.ts').getPipelineDashboard()).candidates.find(v=>v.id===c.id).post_status,'published');assert.ok(await cms.getPostMediaImage(p.cover_media_id,false));assert.equal((await cms.listPublicPostUrls())[0].slug,p.slug);
  });
  await check('publication refuses prior drafts, future authorization, a paused worker and missing native image receipts',async()=>{
    await reset();const c=await publicationDraft();await authorizePublication();
    await admin`update blog_worker.publication_policy set intake_not_before=now()+interval '1 minute'`;
    assert.equal((await store.publishAutomatically()).status,'idle');
    await authorizePublication();await admin`update blog_worker.publication_policy set starts_on=starts_on+1`;
    assert.equal((await store.publishAutomatically()).reason,'publication_start_day');
    await authorizePublication();await admin`update blog_worker.control set paused=true`;
    assert.equal((await store.publishAutomatically()).reason,'paused');await admin`update blog_worker.control set paused=false`;
    await admin`update blog_worker.attempt set reason='invalid_image' where candidate_id=${c.id} and kind='image'`;
    assert.equal((await store.publishAutomatically()).status,'idle');
    assert.equal((await admin`select status from public.blog_post where id=${c.post}`)[0].status,'draft');
  });
  await check('automatic publication holds edited content, altered media credit, stale evidence and factual failures',async()=>{
    await reset();const c=await publicationDraft();await authorizePublication();
    await admin`update public.blog_post set body=body||' Edited after generation' where id=${c.post}`;
    assert.equal((await store.publishAutomatically()).status,'idle');
    await admin`update public.blog_post p set body=c.artifact->'generated_post'->>'body' from blog_worker.candidate c where p.id=c.post_id`;
    await admin`update public.blog_post p set revision=j.expected_revision+1 from blog_worker.image_job j where p.id=j.post_id`;
    await admin`update public.blog_media set caption=null where post_id=${c.post}`;assert.equal((await store.publishAutomatically()).status,'idle');
    await admin`update public.blog_media m set caption=j.caption from blog_worker.image_job j where m.post_id=j.post_id`;
    await admin`update blog_worker.candidate set reason='source_changed_after_reservation' where id=${c.id}`;assert.equal((await store.publishAutomatically()).status,'idle');
    await admin`update blog_worker.candidate set reason='human_review_required' where id=${c.id}`;
    await admin`update blog_worker.dossier_version set assessment=jsonb_set(assessment,'{percentage}','89') where candidate_id=${c.id}`;
    assert.equal((await store.publishAutomatically()).status,'idle');
    assert.equal((await admin`select count(*)::int n from blog_worker.publication_receipt`)[0].n,0);
  });
  await check('two publication instances serialize and never duplicate a slot or receipt',async()=>{
    await reset();await publicationDraft();await authorizePublication();
    const results=await Promise.all([store.publishAutomatically(),second.publishAutomatically()]);
    assert.equal(results.filter(r=>r.status==='scheduled').length,1);assert.equal(results.filter(r=>r.status==='idle').length,1);
    assert.equal((await admin`select count(*)::int n from blog_worker.publication_receipt`)[0].n,1);
    assert.equal((await admin`select count(*)::int n from blog_worker.attempt`)[0].n,3);
  });
  await check('ten native articles reserve ten distinct whole-hour slots in the exact 4/3/3 allocation without new model calls',async()=>{
    await reset();await operator.attestSubscription(subscription());await authorizePublication();
    const allocation=[['tecnologia',null],['tecnologia','software-ferramentas'],['tecnologia','hardware-robotica'],['tecnologia',null],['tecnologia','ia'],['tecnologia','ia'],['tecnologia','ia'],['negocios',null],['negocios','marketing'],['negocios','empreendedorismo-startups']];
    let serial=7000;const policy={...googlePolicy,editorial_focus:FOCUSED_EDITORIAL_PLAN};
    for(const topic of allocation){
      const c=candidate(serial++);await store.ingest(c);const document={...dossierFixture(1),event_key:'publication-native-event-'+serial,category:topic[0],subcategory:topic[1]};
      document.documents=document.documents.map(d=>({...d,url:d.url+'publication'+serial,origin_url:d.origin_url+'publication'+serial}));
      await admin`insert into blog_worker.dossier_version(candidate_id,revision,document,document_hash,assessment,actor_id,source_hash,change_reason) values(${c.id},1,${admin.json(document)},${dossierHash(document)},${admin.json(assessDossier(document))},'test-editor',${c.evidence_hash},'Native automatic publication fixture')`;
      const opts={...googleOptions(),policy,candidateId:c.id};
      const comparison=await store.reserveComparison(opts);await store.finish(comparison,{outcome:'completed',text:JSON.stringify({claims:document.claims}),usage:smallHybridUsage});
      const text=await store.reserve(opts);assert.equal((await store.finish(text,{...googleCompleted,usage:smallHybridUsage})).status,'draft');
      const image=await store.reserveImage(opts);await store.finish(image,{outcome:'completed',image:publicationImage,usage:smallHybridUsage});
      assert.equal((await store.publishAutomatically()).status,'scheduled');
    }
    const rows=await admin`select topic,count(*)::int n from blog_worker.publication_receipt group by topic order by topic`;
    assert.deepEqual(Array.from(rows),[{topic:'ai',n:3},{topic:'business',n:3},{topic:'technology',n:4}]);
    const [r]=await admin`select count(*)::int n,count(distinct scheduled_at)::int slots,bool_and(extract(minute from scheduled_at)=0 and extract(second from scheduled_at)=0) aligned from blog_worker.publication_receipt`;
    assert.deepEqual(r,{n:10,slots:10,aligned:true});
    assert.equal((await admin`select count(*)::int n from blog_worker.attempt`)[0].n,30);
    assert.equal((await admin`select count(*)::int n from blog_worker.post_review`)[0].n,0);
    assert.equal((await admin`select count(*)::int n from public.blog_post where status='scheduled' and not seo_noindex`)[0].n,10);
  });
  const apiConfig={...DEFAULT_OPENAI_CONFIG,enabled:true};
  const apiPrice=()=>({...price(),model:'gpt-6-luna',input_micro_usd_per_million:100000,cached_input_micro_usd_per_million:10000,
    cache_write_micro_usd_per_million:125000,output_micro_usd_per_million:500000});
  async function prepareApiArticle(){
    await reset();await operator.attestSubscription(subscription());await operator.attestGrant(cappedGrant(),identity);
    const plan={...explainerCatalog.find(p=>p.category==='tecnologia'&&p.subcategory===null),terms:['mecanismo','limites']};
    await store.prepareAutomaticExplainer(hybridPolicy,{plans:[plan],read:fakeGuideReader(plan),at:hybridAt()});
    const id=explainerId(plan);await compareHybrid(id);
    return {id,options:{...hybridOptions(),candidateId:id,policy:apiTextPolicy(hybridPolicy,apiConfig),catalog:[apiPrice()]}};
  }
  await check('API rechecks an expired explainer once while preserving critical facts and prior receipts',async()=>{
    const {id,options}=await prepareApiArticle();
    const [previous]=await admin`select * from blog_worker.dossier_version where candidate_id=${id} order by revision desc limit 1`;
    await admin`update blog_worker.attempt set finished_at=now()-interval '49 hours' where id=${previous.comparison_attempt_id}`;
    const focus={...hybridPolicy,editorial_focus:FOCUSED_EDITORIAL_PLAN};
    const comparison=apiOperationPolicy(focus,{...apiConfig,schema_version:2,comparison_enabled:true,image_enabled:true,
      image_model_id:'gpt-image-2.5-flare-2026-09-08',image_quality:'low'},'comparison');
    const reserve=await store.editorialReserve();
    assert.equal(reserve.stock.approvable,0);
    const work=await store.nextAutomaticWork(focus,{reserve,allowText:false,publicationReadyCovers:true});
    assert.deepEqual(work,{method:'reserveComparison',candidateId:id,reserveRecheck:true});
    const opts={...options,policy:comparison,protectReserve:true};
    await assert.rejects(()=>store.reserveComparison(opts),/research_evidence_unchanged/);
    const attempt=await store.reserveComparison({...opts,reserveRecheck:true});
    assert.equal(attempt.policy.editorial_policy.minimum_compatibility_basis_points,9000);
    assert.match(attempt.body.input,/"protected_claims"/);
    const outcome=await store.finish(attempt,{...completed,text:JSON.stringify({claims:previous.document.claims})});
    assert.equal(outcome.status,'comparison_ready');
    assert.equal((await store.editorialStock()).approvable,1);
    const attempts=await admin`select id,state from blog_worker.attempt where candidate_id=${id} order by ordinal`;
    assert.deepEqual(Array.from(attempts),[{id:previous.comparison_attempt_id,state:'confirmed'},{id:attempt.id,state:'confirmed'}]);
    assert.equal(await store.reserveRecheckCandidate(runtime,new Date(),['tecnologia'],id),null);
  });
  await check('approved reserve reads only current, unallocated and corroborated dossiers',async()=>{
    const {id}=await prepareApiArticle();
    const [version]=await admin`select * from blog_worker.dossier_version where candidate_id=${id} order by revision desc limit 1`;
    const lead=candidate(20261201);
    await store.ingest(lead);
    const stock=()=>runtime.begin(async tx=>{
      await tx`set transaction read only`;
      return new Store(tx).editorialStock();
    });
    const available=await stock();
    assert.equal(available.approvable,1);
    assert.deepEqual(available.by_editoria.map(d=>d.approved),[1,0,0]);

    await store.recordAutomaticOutcome({generation:{status:'idle'}});
    const [{operation}]=await runtime`select snapshot->'operation' as operation from blog_worker.control where singleton=true`;
    assert.deepEqual(operation.supply.stock,available);

    await admin`update blog_worker.attempt set finished_at=now()-interval '37 hours' where id=${version.comparison_attempt_id}`;
    const expiring=await stock();
    assert.equal(expiring.approvable,1);
    assert.equal(expiring.by_editoria[0].lasting,0);
    await admin`update blog_worker.attempt set finished_at=now()-interval '49 hours' where id=${version.comparison_attempt_id}`;
    assert.equal((await stock()).approvable,0);
    await admin`update blog_worker.attempt set finished_at=now() where id=${version.comparison_attempt_id}`;
    await admin`update blog_worker.candidate set status='held',reason='operator_hold' where id=${id}`;
    assert.equal((await stock()).approvable,0);
    await admin`update blog_worker.candidate set status='ready',reason=null where id=${id}`;
    await admin`update blog_worker.candidate set evidence_hash='changed' where id=${id}`;
    assert.equal((await stock()).approvable,0);
    await admin`update blog_worker.candidate set evidence_hash=${version.source_hash} where id=${id}`;

    await admin`insert into blog_worker.dossier_version(candidate_id,revision,document,document_hash,assessment,actor_id,source_hash,change_reason)
      values(${id},${version.revision+1},${admin.json(version.document)},${version.document_hash},
        ${admin.json(assessDossier(version.document))},'test-editor',${version.source_hash},'New dossier awaits comparison')`;
    assert.equal((await stock()).approvable,0);
    assert.equal((await admin`select count(*)::int as count from public.blog_post`)[0].count,0);
  });
  function syntheticApi(onCall=()=>{}){
    return openAIProvider({apiKey:'sk-synthetic-not-a-real-key',identity,fetcher:async(_url,request)=>{
      onCall();assert.equal(JSON.parse(request.body).model,'gpt-6-luna');
      return new Response(JSON.stringify({model:'gpt-6-luna',service_tier:'default',status:'completed',usage:completed.usage,
        output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(hybridText)}]}]}));
    }});
  }
  await check('capped API text retains verified facts, credited Google cover and the native hourly publication receipt',async()=>{
    const {id,options}=await prepareApiArticle();let calls=0;
    const reserved=await store.reserve(options);assert.equal(reserved.reserved_micro_usd,2500);
    assert.equal((await store.finish(reserved,await syntheticApi(()=>calls++)(reserved))).status,'draft');
    assert.equal(calls,1);
    const [job]=await admin`select state from blog_worker.image_job where candidate_id=${id}`;assert.equal(job.state,'pending');
    const image=await store.reserveImage({...hybridOptions(),candidateId:id});
    await store.finish(image,{outcome:'completed',image:publicationImage,usage:smallHybridUsage});
    await authorizePublication();assert.equal((await store.publishAutomatically()).status,'scheduled');
    const [r]=await admin`select a.provider,a.charged_micro_usd,m.caption from blog_worker.publication_receipt r join blog_worker.attempt a on a.id=r.text_attempt_id join public.blog_post p on p.id=r.post_id join public.blog_media m on m.id=p.cover_media_id`;
    assert.equal(r.provider,'openai_api');assert.equal(Number(r.charged_micro_usd),350);assert.match(r.caption,/inteligência artificial/);
    assert.equal((await store.productionUsage()).reduce((n,r)=>n+r.day,0),1);
    const config={policy:hybridPolicy,sources:[],catalog:[apiPrice()],openai:apiConfig};await store.syncPipeline(config,identity);
    const dash=await loadCms(cmsClient,'lib/blog/pipeline.ts').getPipelineDashboard();
    assert.equal(dash.control.snapshot.openai.enabled,true);assert.equal(dash.benefit.hard_limit,'10000000');assert.equal(dash.benefit.margin,'20000000');
  });
  await check('API billing rejection returns the same article to Google without erasing its zero-generation receipt',async()=>{
    const {id}=await prepareApiArticle();let apiCalls=0,googleCalls=0;
    const apiProvider=openAIProvider({apiKey:'sk-synthetic-not-a-real-key',identity,fetcher:async()=>{
      apiCalls++;return new Response(JSON.stringify({error:{code:'organization_spend_limit_exceeded'}}),{status:429});
    }});
    const result=await tick({store,identity,config:{policy:hybridPolicy,sources:[],catalog:[apiPrice()],openai:apiConfig},
      apiProvider,provider:async()=>{googleCalls++;return {outcome:'completed',text:JSON.stringify(hybridText),usage:smallHybridUsage};}});
    assert.equal(result.generation.status,'draft');assert.equal(result.generation.fallback_reason,'openai_credit_limit');
    assert.equal(apiCalls,1);assert.equal(googleCalls,1);
    const rows=await admin`select provider,ordinal,usage,charged_micro_usd,reason from blog_worker.attempt where candidate_id=${id} and kind='text' order by ordinal`;
    assert.equal(rows.length,2);assert.deepEqual(rows[0].usage,{not_generated:true});assert.equal(Number(rows[0].charged_micro_usd),0);
    assert.equal(rows[1].provider,'google_subscription');assert.equal(rows[1].ordinal,2);
    assert.equal((await store.apiCircuit()).blocked,true);assert.equal((await store.summary()).control.paused,false);
  });
  await check('uncertain API charges hold their reservation and disable only API dispatch, preserving Google work and runtime permissions',async()=>{
    const {options}=await prepareApiArticle();const r=await store.reserve(options);await store.finish(r,{outcome:'unknown'});
    assert.equal((await store.apiCircuit()).blocked,true);assert.equal((await store.summary()).control.paused,false);
    assert.equal((await store.productionUsage()).reduce((n,r)=>n+r.day,0),0);
    const [debt]=await admin`select state,charged_micro_usd,reserved_micro_usd from blog_worker.attempt where id=${r.id}`;
    assert.equal(debt.state,'unknown');assert.equal(debt.charged_micro_usd,null);assert.equal(Number(debt.reserved_micro_usd),2500);
    await assert.rejects(()=>runtime`update blog_worker.openai_circuit set blocked=false`,/permission denied/);
    const pipeline=loadCms(cmsClient,'lib/blog/pipeline.ts');
    assert.equal(await pipeline.setPipelinePaused('test-editor',true),true);
    assert.equal(await pipeline.setPipelinePaused('test-editor',false),true);
    await operator.resume();assert.equal((await store.summary()).control.paused,false);
    const plan={...explainerCatalog.find(p=>p.category==='tecnologia'&&p.subcategory==='ia'),terms:['mecanismo','limites']};
    await store.prepareAutomaticExplainer(hybridPolicy,{plans:[plan],read:fakeGuideReader(plan),at:hybridAt()});
    const comparison=await store.reserveComparison({...hybridOptions(),candidateId:explainerId(plan)});assert.equal(comparison.status,'reserved');
    await store.finish(comparison,{outcome:'completed',text:JSON.stringify({claims:hybridClaims((await admin`select document from blog_worker.dossier_version where candidate_id=${explainerId(plan)} order by revision desc limit 1`)[0].document)}),usage:smallHybridUsage});
  });
  await check('expired credit authorization falls back before API dispatch and keeps the same corroborated article',async()=>{
    await prepareApiArticle();await admin`update blog_worker.benefit set expires_at=now()-interval '1 minute'`;
    let apiCalls=0,googleCalls=0;
    const result=await tick({store,identity,config:{policy:hybridPolicy,sources:[],catalog:[apiPrice()],openai:apiConfig},
      apiProvider:syntheticApi(()=>apiCalls++),provider:async()=>{googleCalls++;return {outcome:'completed',text:JSON.stringify(hybridText),usage:smallHybridUsage};}});
    assert.equal(result.generation.status,'draft');assert.equal(result.generation.fallback_reason,'benefit_unverified');
    assert.equal(apiCalls,0);assert.equal(googleCalls,1);
  });
  await check('recovering a stale API reservation retains its debt and keeps the Google circuit available after a worker restart',async()=>{
    const {options}=await prepareApiArticle();const r=await store.reserve(options);
    await admin`update blog_worker.attempt set created_at=now()-interval '6 minutes' where id=${r.id}`;
    assert.equal(await store.recover(),1);assert.equal((await store.apiCircuit()).blocked,true);
    assert.equal((await store.summary()).control.paused,false);
    const [held]=await admin`select state,reserved_micro_usd,charged_micro_usd from blog_worker.attempt where id=${r.id}`;
    assert.equal(held.state,'unknown');assert.equal(Number(held.reserved_micro_usd),2500);assert.equal(held.charged_micro_usd,null);
  });
  await check('API cannot bypass an unresolved critical fact or the 90 percent source boundary',async()=>{
    const {id,options}=await prepareApiArticle();const [v]=await admin`select document from blog_worker.dossier_version where candidate_id=${id} order by revision desc limit 1`;
    v.document.claims[0].cells[0].status='unverifiable';v.document.claims[0].cells[0].quote='';
    const assessment=assessDossier(v.document,{comparisonVerified:true});assert.equal(assessment.eligible,false);
    await admin`update blog_worker.dossier_version set document=${admin.json(v.document)},document_hash=${dossierHash(v.document)},assessment=${admin.json(assessment)} where candidate_id=${id}`;
    await assert.rejects(()=>store.reserve(options));
    assert.equal((await admin`select count(*)::int n from blog_worker.attempt where kind='text'`)[0].n,0);
  });
  await check('ten native articles switch from capped API text to Google without duplicate counts, missing covers or weaker source validation',async()=>{
    await reset();await operator.attestSubscription(subscription());await operator.attestGrant(cappedGrant(),identity);await authorizePublication();
    const focus={...hybridPolicy,editorial_focus:FOCUSED_EDITORIAL_PLAN};
    const apiPolicy=apiTextPolicy(focus,apiConfig),prior=candidate(99990);await store.ingest(prior);
    const old=periodKeys(new Date(Date.now()-86400000));
    await admin`insert into blog_worker.attempt(id,candidate_id,benefit_id,ordinal,kind,cache_key,request_hash,price,policy,day,week,state,reserved_micro_usd,charged_micro_usd,provider,quota_reserved,finished_at)
      values(${randomUUID()},${prior.id},'grant-test',1,'image','synthetic-prior-budget','synthetic-prior-budget',${admin.json(apiPrice())},${admin.json(apiPolicy)},${old.day}::date,${old.week}::date,'confirmed',4997000,4997000,'openai_api',0,now())`;
    const allocation=[['tecnologia',null],['tecnologia','software-ferramentas'],['tecnologia','hardware-robotica'],['tecnologia',null],['tecnologia','ia'],['tecnologia','ia'],['tecnologia','ia'],['negocios',null],['negocios','marketing'],['negocios','empreendedorismo-startups']];
    let serial=8000,apiCalls=0;
    for(const [category,subcategory] of allocation){
      const c=candidate(serial++),document={...dossierFixture(1),event_key:'capped-native-'+serial,category,subcategory};await store.ingest(c);
      document.documents=document.documents.map(d=>({...d,url:d.url+'capped'+serial,origin_url:d.origin_url+'capped'+serial}));
      await admin`insert into blog_worker.dossier_version(candidate_id,revision,document,document_hash,assessment,actor_id,source_hash,change_reason) values(${c.id},1,${admin.json(document)},${dossierHash(document)},${admin.json(assessDossier(document))},'test-editor',${c.evidence_hash},'Synthetic capped native pipeline test')`;
    }
    const provider=async r=>{
      if(r.kind==='image')return {outcome:'completed',image:publicationImage,usage:smallHybridUsage};
      if(r.kind==='comparison'){
        const [v]=await admin`select document from blog_worker.dossier_version where candidate_id=${r.candidate.id} order by revision desc limit 1`;
        return {outcome:'completed',text:JSON.stringify({claims:v.document.claims}),usage:smallHybridUsage};
      }
      return {...googleCompleted,usage:smallHybridUsage};
    };
    const nativeApi=openAIProvider({apiKey:'sk-synthetic-not-a-real-key',identity,fetcher:async()=>{
      apiCalls++;return response({...completion(googleCompleted.text),model:'gpt-6-luna'});
    }});
    const worker=workerWithFilledReserve({preparedDossiersOnly:true}),outcomes=[];
    for(let i=0;i<30;i++)outcomes.push((await tick({store:worker,identity,provider,apiProvider:nativeApi,config:{policy:focus,sources:[],catalog:[apiPrice()],openai:apiConfig}})).generation);
    assert.equal(apiCalls,2);
    assert.equal((await store.productionUsage()).reduce((n,r)=>n+r.day,0),10,JSON.stringify(outcomes.map(({status,reason})=>({status,reason}))));
    assert.equal((await admin`select count(*)::int n from blog_worker.publication_receipt`)[0].n,10);
    assert.equal((await admin`select count(*)::int n from public.blog_post where cover_media_id is not null`)[0].n,10);
    const topics=await admin`select topic,count(*)::int n from blog_worker.publication_receipt group by topic order by topic`;
    assert.deepEqual(Array.from(topics),[{topic:'ai',n:3},{topic:'business',n:3},{topic:'technology',n:4}]);
    const [ledger]=await admin`select sum(charged_micro_usd)::int charged,count(*) filter(where state<>'confirmed')::int pending from blog_worker.attempt where provider='openai_api'`;
    assert.equal(ledger.charged,4997700);assert.equal(ledger.pending,0);assert.equal((await store.summary()).control.paused,false);
  });
  await check('API-only mode publishes ten verified articles as one morning batch and never schedules an incomplete batch',async()=>{
    await reset();await operator.attestGrant(cappedGrant(),identity);await authorizePublication();
    await assert.rejects(()=>runtime`select blog_worker.schedule_next_automatic_publication(current_date)`,/permission denied/);
    await assert.rejects(()=>admin`update blog_worker.publication_policy set daily_batch_starts_on=current_date`,/publication_daily_batch_authorization/);
    await admin`update blog_worker.publication_policy set first_hour=10,last_hour=19,
      daily_batch_starts_on=(now() at time zone 'America/Sao_Paulo')::date,
      daily_batch_authorization_reference='Synthetic owner authorization for the 10h morning batch'`;
    const focus={...hybridPolicy,editorial_focus:FOCUSED_EDITORIAL_PLAN};
    const freeConfig={...apiConfig,schema_version:2,comparison_enabled:true,image_enabled:true,image_model_id:'gpt-image-2.5-flare-2026-09-08',image_quality:'low'};
    const imgPrice={...imagePrice(),model:freeConfig.image_model_id,quality:'low'};
    const allocation=[...Array(4).fill(['tecnologia','software-ferramentas']),...Array(3).fill(['tecnologia','ia']),...Array(3).fill(['negocios','marketing'])];
    const ids=[];let serial=210000,apiCalls=0,googleCalls=0;
    for(const [category,subcategory] of allocation){
      const c=candidate(serial++),d={...dossierFixture(1),event_key:'reliable-native-'+serial,category,subcategory};await store.ingest(c);ids.push(c.id);
      d.documents=d.documents.map(v=>({...v,url:v.url+'reliable'+serial,origin_url:v.origin_url+'reliable'+serial}));
      await admin`insert into blog_worker.dossier_version(candidate_id,revision,document,document_hash,assessment,actor_id,source_hash,change_reason) values(${c.id},1,${admin.json(d)},${dossierHash(d)},${admin.json(assessDossier(d))},'test-editor',${c.evidence_hash},'Synthetic reliable pipeline fixture')`;
    }
    const google=async()=>{googleCalls++;assert.fail('The API path does not access Google');};
    const config={policy:focus,sources:[],catalog:[apiPrice(),imgPrice],openai:freeConfig};
    const api=createApiProvider('openai',{config,env:{OPENAI_API_KEY:'sk-synthetic-not-a-real-key'},identity,fetcher:async(url,request)=>{
      apiCalls++;const body=JSON.parse(request.body);
      if(url.endsWith('/images/generations'))return new Response(JSON.stringify({model:body.model,data:[{b64_json:publicationImage.toString('base64')}],usage:{input_tokens:150,output_tokens:400,total_tokens:550,input_tokens_details:{text_tokens:150,image_tokens:0}}}));
      let text=googleCompleted.text;
      if(body.text.format.name==='editorial_comparison')text=JSON.stringify({claims:dossierFixture(1).claims});
      return response({...completion(text),model:'gpt-6-luna'});
    }});
    const worker=workerWithFilledReserve({preparedDossiersOnly:true});
    worker.revalidateGoogleAccess=google;
    const cycle=()=>tick({store:worker,identity,provider:google,api,apiSelection:'openai',config});
    for(let i=0;i<29;i++)await cycle();
    assert.equal((await admin`select count(*)::int n from blog_worker.publication_receipt`)[0].n,0);
    const publish=worker.publishAutomatically;
    worker.publishAutomatically=async()=>null;
    assert.equal((await cycle()).generation.status,'cover_ready');
    worker.publishAutomatically=publish;
    const tampered=ids.at(-1);
    await admin`update public.blog_post p set body=p.body||' Alteração sintética' from blog_worker.candidate c where p.id=c.post_id and c.id=${tampered}`;
    assert.equal((await store.publishAutomatically()).reason,'waiting_for_complete_morning_batch');
    assert.equal((await admin`select count(*)::int n from blog_worker.publication_receipt`)[0].n,0);
    assert.equal((await admin`select count(*)::int n from public.blog_post where status='draft'`)[0].n,10);
    await admin`update public.blog_post p set body=c.artifact->'generated_post'->>'body' from blog_worker.candidate c where p.id=c.post_id and c.id=${tampered}`;
    const publications=await Promise.all([store.publishAutomatically(),second.publishAutomatically()]);
    assert.equal(publications.filter(r=>r.status==='scheduled'&&r.count===10).length,1);
    assert.equal(googleCalls,0);assert.equal(apiCalls,30);
    assert.equal((await store.productionUsage()).reduce((n,r)=>n+r.day,0),10);
    assert.equal((await admin`select count(*)::int n from blog_worker.publication_receipt`)[0].n,10);
    const [batch]=await admin`select count(distinct scheduled_at)::int as slots, bool_and(cadence='daily_batch') as native,
      min(to_char(scheduled_at at time zone 'America/Sao_Paulo','HH24:MI:SS')) as time
      from blog_worker.publication_receipt`;
    assert.deepEqual(batch,{slots:1,native:true,time:'10:00:00'});
    assert.equal((await cms.listPublicPostUrls()).length,0);
    assert.equal((await admin`select count(*)::int n from public.blog_post where cover_media_id is not null and status='scheduled'`)[0].n,10);
    const [ledger]=await admin`select count(*)::int n,bool_and(blog_worker.valid_generation_receipt(id)) valid,sum(charged_micro_usd)::int charged from blog_worker.attempt where candidate_id=any(${ids}::text[])`;
    assert.equal(ledger.n,30);assert.equal(ledger.valid,true);assert.ok(ledger.charged<250000);
    const dashboard=await loadCms(cmsClient,'lib/blog/pipeline.ts').getPipelineDashboard();
    assert.equal(dashboard.control.snapshot.provider,'openai_api');
    assert.deepEqual(dashboard.control.snapshot.openai.operations,['text','comparison','image']);
    assert.equal(dashboard.production.reduce((n,r)=>n+r.complete,0),10);
    assert.equal((await store.summary()).control.paused,false);
  });
  await check('unknown API cover charges hold the media and API circuit without pausing Google or retrying that article',async()=>{
    const {id,options}=await prepareApiArticle();const r=await store.reserve(options);await store.finish(r,{...completed,text:JSON.stringify(hybridText)});
    const freeConfig={...apiConfig,schema_version:2,comparison_enabled:true,image_enabled:true,image_model_id:'gpt-image-2.5-flare-2026-09-08',image_quality:'low'};
    const p=apiOperationPolicy(hybridPolicy,freeConfig,'image'),o={...options,policy:p,catalog:[{...imagePrice(),model:p.image_model_id,quality:'low'}]};
    const cover=await store.reserveImage(o);assert.equal(cover.status,'reserved');
    assert.equal((await store.finish(cover,{outcome:'unknown'})).reason,'unknown_image_charge');
    assert.equal((await store.apiCircuit()).blocked,true);assert.equal((await store.summary()).control.paused,false);
    const [held]=await admin`select state,charged_micro_usd,reserved_micro_usd from blog_worker.attempt where id=${cover.id}`;
    assert.equal(held.state,'unknown');assert.equal(held.charged_micro_usd,null);assert.ok(Number(held.reserved_micro_usd)>0);
    assert.equal(await store.nextAutomaticWork(hybridPolicy),null);
    await assert.rejects(()=>store.reserveImage(o),/openai_circuit_open/);
  });
  await check('catch-up slots are never retroactive, retain fifteen-minute spacing and stop at the Brasilia day boundary',async()=>{
    const cases=[
      ['2026-11-17T19:33:00Z','2026-11-17',[],'2026-11-17T19:45:00.000Z'],
      ['2026-11-17T19:33:00Z','2026-11-17',['2026-11-17T19:50:00Z'],'2026-11-17T20:15:00.000Z'],
      ['2026-11-18T02:46:00Z','2026-11-17',[],null],
      ['2026-11-18T03:01:00Z','2026-11-17',[],null],
      ['2026-11-17T19:33:00Z','2026-11-18',[],null],
    ];
    for(const [at,day,occupied,expected] of cases){
      const [r]=await admin`select blog_worker.catch_up_publication_slot(${at}::timestamptz,${day}::date,10,${admin.array(occupied,1184)}) as slot`;
      assert.equal(r.slot?.toISOString()??null,expected);
    }
    await reset();assert.equal((await admin`select catch_up_enabled from blog_worker.publication_policy`)[0].catch_up_enabled,false);
    await assert.rejects(()=>runtime`update blog_worker.publication_policy set catch_up_enabled=true`,/permission denied/);
    await assert.rejects(()=>admin`update blog_worker.publication_policy set catch_up_enabled=true,catch_up_starts_on=current_date,catch_up_authorization_reference=null`,/catch_up_authorization/);
  });
  await check('failed registered-link discovery retains its cooldown through a restart and spends no provider call',async()=>{
    await reset();await operator.attestSubscription(subscription());const seed=candidate(88801);await store.ingest(seed);
    const src=articleSource(referenceForUrl('https://cloud.google.com/learn/software-routing'));
    const parent={...guide({key:'reference-routing'},'https://cloud.google.com/learn/software-routing'),related_urls:['https://cloud.google.com/learn/novel-software-routing']};
    await store.captureResearchDocument(seed,parent);let reads=0;
    const options={at:hybridAt(),read:async(_url,budget)=>{reads++;budget.used++;throw Object.assign(Error('Synthetic unavailable public page'),{code:'research_source_unavailable'});}};
    const focus={...hybridPolicy,editorial_focus:FOCUSED_EDITORIAL_PLAN};
    const first=await store.prepareRenewableResearch(focus,options);assert.equal(first.kind,'reference_discovery');assert.equal(first.reason,'research_source_unavailable');assert.equal(reads,1);
    assert.equal(await new Store(runtime).prepareRenewableResearch(focus,options),null);assert.equal(reads,1);
    const [saved]=await admin`select state,reason from blog_worker.reference_discovery where url=${parent.related_urls[0]}`;
    assert.deepEqual(saved,{state:'held',reason:'research_source_unavailable'});assert.equal((await admin`select count(*)::int n from blog_worker.attempt`)[0].n,0);
  });
  await check('reserve discovery uses persisted captures to diversify publishers without calling a provider',async()=>{
    await reset();await operator.attestSubscription(subscription());
    const at=hybridAt(),seed=candidate(88802);
    await store.ingest(seed);
    const parentUrl='https://cloud.google.com/learn/software-routing';
    const microsoft='https://learn.microsoft.com/en-us/windows/apps/guide-to-desktop-updates';
    const mozilla='https://developer.mozilla.org/en-US/docs/Web/HTTP/Status';
    const parent={...guide({key:'reserve-reference-routing'},parentUrl),checked_at:at.toISOString(),related_urls:[microsoft,mozilla]};
    await store.captureResearchDocument(seed,parent);
    await admin`insert into blog_worker.reference_discovery(url,parent_url,attempted_at,next_at,state)
      values(${'https://learn.microsoft.com/en-us/windows/apps/previous-capture'},${parentUrl},
        ${new Date(+at-180000)},${new Date(+at+86400000)},'captured')`;
    const urls=[];
    const focus={...hybridPolicy,editorial_focus:FOCUSED_EDITORIAL_PLAN};
    const result=await new Store(runtime).prepareRenewableResearch(focus,{at,discoveryOnly:true,
      replenishmentDesks:['tecnologia'],read:async(url,budget)=>{urls.push(url);budget.used++;return guide({key:'selected-reference'},url);}});
    assert.equal(result.reason,'reference_captured');
    assert.deepEqual(urls,[mozilla]);
    assert.equal((await admin`select count(*)::int n from blog_worker.attempt`)[0].n,0);
  });
  await check('news evidence recovery retains the original primary URL, critical facts and prior comparison receipt',async()=>{
    await reset();await operator.attestSubscription(subscription());
    const sources=[{...source,id:'SRC01',url:'https://www.nasa.gov/news-release/feed/',article_hosts:['www.nasa.gov'],editoria:'ciencia-espaco'},
      {...source,id:'REF27',url:'https://www.space.com/feeds/all',article_hosts:['www.space.com'],editoria:'ciencia-espaco'}];
    const when=new Date().toISOString(),quote='O experimento sintético tem uma limitação metodológica documentada.';
    const common='A equipe sintética anunciou um experimento. O identificador do teste é DOI 10.1234/news-recovery. Este material é apenas uma simulação, sem representar qualquer descoberta ou notícia real. ';
    const a=normalizeItem({title:'Synthetic NASA recovery',link:'https://www.nasa.gov/news-recovery-test/',isoDate:when,contentSnippet:common+quote},sources[0],new Date());
    const b=normalizeItem({title:'Synthetic independent recovery',link:'https://www.space.com/news-recovery-test/',isoDate:when,contentSnippet:'Independent synthetic author. '+common},sources[1],new Date());
    await store.syncPipeline({policy:hybridPolicy,sources,catalog:[]},identity);await store.ingest(a);await store.ingest(b);
    const auto={...googlePolicy,operator_commands_only:false};
    assert.equal((await store.prepareAutomaticResearch(auto,{read:async()=>{throw Error('Synthetic public HTML initially unavailable');}})).prepared,1);
    const [v]=await admin`select document from blog_worker.dossier_version where candidate_id=${a.id} order by revision desc limit 1`;
    const claims=[{id:'C1',text:'O experimento sintético tem uma limitação metodológica documentada.',critical:true,cells:[{document_id:'E1',status:'supports',quote,note:'Synthetic primary limitation'},{document_id:'E2',status:'not_mentioned',quote:'',note:'Missing in the earlier independent excerpt'}]}];
    const comparison=await store.reserveComparison({...googleOptions(),policy:auto,candidateId:a.id});
    assert.equal((await store.finish(comparison,{outcome:'completed',text:JSON.stringify({claims}),usage:smallHybridUsage})).reason,'independence_unverified');
    const [heldAssessment]=await admin`select assessment from blog_worker.dossier_version where candidate_id=${a.id} order by revision desc limit 1`;
    assert.ok(heldAssessment.assessment.blockers.includes('critical_fact_unresolved'));
    let reads=0;
    const recovered=await store.prepareAutomaticNewsRecovery(auto,{read:async(url,budget)=>{reads++;budget.used++;const src=articleSource(referenceForUrl(url));return {source_id:src.id,url,title:url===a.url?a.title:b.title,text:(url===a.url?'Primary author. ':'Independent analysis. ')+common+quote+' Newly available complete public context.',published_at:when,rights_reference:src.rights_reference,extraction_method:'public_article',extraction_version:ARTICLE_EXTRACTION_VERSION,checked_at:new Date().toISOString(),related_urls:[]};}});
    assert.equal(recovered.prepared,1,JSON.stringify(recovered));assert.ok(reads>=2);
    const [fresh]=await admin`select document,actor_id from blog_worker.dossier_version where candidate_id=${a.id} order by revision desc limit 1`;
    assert.equal(fresh.actor_id,'automatic_research_recovery');assert.equal(fresh.document.documents[0].url,a.url);
    assert.equal(fresh.document.previous_critical_claims[0].text,claims[0].text);assert.equal(fresh.document.previous_unresolved_claims[0].text,claims[0].text);
    const second=await store.reserveComparison({...googleOptions(),policy:auto,candidateId:a.id});
    const omitted=await store.finish(second,{outcome:'completed',text:JSON.stringify({claims:[]}),usage:smallHybridUsage});
    assert.equal(omitted.reason,'critical_fact_omitted');assert.equal((await admin`select count(*)::int n from blog_worker.attempt where candidate_id=${a.id}`)[0].n,2);
    assert.equal((await admin`select post_id from blog_worker.candidate where id=${a.id}`)[0].post_id,null);
  });
  await check('confirmed editorial errors receive one bounded correction after an API limit rejection without consuming duplicate production slots',async()=>{
    const {id,options}=await prepareApiArticle();
    const rejected=await store.reserve(options);await store.finish(rejected,{outcome:'not_generated',reason:'openai_credit_limit'});
    const bad=structuredClone(hybridText);bad.title+=' 999999';
    const first=await store.reserve({...hybridOptions(),candidateId:id});
    assert.equal((await store.finish(first,{outcome:'completed',text:JSON.stringify(bad),usage:smallHybridUsage})).status,'repair_pending');
    const next=await store.nextAutomaticWork(hybridPolicy);assert.equal(next.method,'reserve');assert.equal(next.candidateId,id);
    const repair=await store.reserve({...hybridOptions(),candidateId:id});assert.match(repair.body.instructions,/Todas as verificações serão aplicadas novamente/);
    assert.equal((await store.finish(repair,{outcome:'completed',text:JSON.stringify(hybridText),usage:smallHybridUsage})).status,'draft');
    assert.equal((await store.productionUsage()).reduce((n,r)=>n+r.day,0),1);
    const [count]=await admin`select count(*)::int total,count(*) filter(where kind='text')::int texts from blog_worker.attempt where candidate_id=${id}`;
    assert.deepEqual(count,{total:4,texts:3});assert.equal((await store.summary()).control.paused,false);
  });
  await check('one 80 percent comparison stays held while eleven researched topics fill ten credited publication slots in 4/3/3',async()=>{
    await reset();await operator.attestSubscription(subscription());await authorizePublication();
    await admin`update blog_worker.publication_policy set catch_up_enabled=true,catch_up_starts_on=(now() at time zone 'America/Sao_Paulo')::date,catch_up_authorization_reference='Synthetic owner authorization for catch-up at a minimum of fifteen minutes'`;
    const focus={...hybridPolicy,editorial_focus:FOCUSED_EDITORIAL_PLAN};
    for(const plan of explainerCatalog){
      const id=explainerId(plan),src=articleSource(referenceForUrl(plan.urls[0]));
      await admin`insert into blog_worker.candidate(id,source_id,guid,url,event_key,title,editoria,score,published_at,evidence,evidence_hash,status,reason,content_kind,explainer_key)
        values(${id},${src.id},${id},${plan.urls[0]},${hash(plan.key)},${plan.question},${src.editoria},45,now(),'[]'::jsonb,${hash([])},'held','operator_hold','explainer',${plan.key})`;
    }
    const seed=candidate(88802);await store.ingest(seed);
    const subjects=[
      ['Packet routing software','https://cloud.google.com/learn/','https://azure.microsoft.com/en-us/resources/'],
      ['Document indexing software','https://cloud.google.com/learn/','https://azure.microsoft.com/en-us/resources/'],
      ['Virtual storage software','https://cloud.google.com/learn/','https://azure.microsoft.com/en-us/resources/'],
      ['Encrypted transport software','https://cloud.google.com/learn/','https://azure.microsoft.com/en-us/resources/'],
      ['Terminal session management software','https://cloud.google.com/learn/','https://azure.microsoft.com/en-us/resources/'],
      ['Semantic embeddings AI','https://cloud.google.com/learn/','https://azure.microsoft.com/en-us/resources/'],
      ['Neural attention AI','https://cloud.google.com/learn/','https://azure.microsoft.com/en-us/resources/'],
      ['Gradient boosting AI','https://cloud.google.com/learn/','https://azure.microsoft.com/en-us/resources/'],
      ['Business cash flow','https://legacy.sba.gov/business-guide/','https://business.gov.au/planning/'],
      ['Business market research','https://legacy.sba.gov/business-guide/','https://business.gov.au/planning/'],
      ['Business budget expenses','https://legacy.sba.gov/business-guide/','https://business.gov.au/planning/'],
    ];
    const publicPages=new Map(),refreshed=new Set();
    for(const [index,[title,...roots]] of subjects.entries())for(const [author,root] of roots.entries()){
      const url=root+'renewable-subject-'+index,src=articleSource(referenceForUrl(url));
      const text='Autoria sintética '+(author?'independente':'primária')+'. '+title+'. O mecanismo sintético '+title+' organiza dados em uma estrutura documentada. O método tem limites explícitos e depende do contexto. '+('Contexto de teste sem notícia real: '+title+'. ').repeat(12);
      const doc={url,source_id:src.id,title,text,content_hash:hash(text),published_at:null,extraction_method:'public_article',rights_reference:src.rights_reference,related_urls:[]};
      publicPages.set(url,{...doc,extraction_version:ARTICLE_EXTRACTION_VERSION});
      const historicText='Historical fixture only. '+text;
      await store.captureResearchDocument(seed,{...doc,text:historicText,content_hash:hash(historicText),checked_at:new Date(Date.now()-8*86400000).toISOString(),extraction_version:'public-article-v7-accordion-headings'});
    }
    const read=async(url,budget)=>{
      assert.ok(publicPages.has(url),url);assert.ok(++budget.used<=budget.max);
      refreshed.add(url);return publicPages.get(url);
    };
    const labels=['alfa','beta','gama','delta','épsilon','zeta','eta','teta','iota','capa'];let drafts=0,rejected=null;
    const provider=async r=>{
      if(r.kind==='image')return {outcome:'completed',image:publicationImage,usage:smallHybridUsage};
      if(r.kind==='comparison'){
        const [v]=await admin`select document from blog_worker.dossier_version where candidate_id=${r.candidate.id} order by revision desc limit 1`;
        let claims=hybridClaims(v.document);
        if(!rejected&&v.document.category==='tecnologia'&&v.document.subcategory!=='ia'){
          rejected=r.candidate.id;
          const core=claims[0];
          claims=['estrutura','contexto','limites','aplicação','variação'].map((aspect,index)=>({
            ...core,id:'C'+(index+1),text:'O guia sintético documenta o aspecto de '+aspect+'.',critical:index<4,
            cells:core.cells.map((cell,i)=>index===4&&i===1?{...cell,status:'not_mentioned',quote:'',note:'No independent support'}:cell)
          }));
        }
        return {outcome:'completed',text:JSON.stringify({claims}),usage:smallHybridUsage};
      }
      const article=structuredClone(hybridText);article.title+=' · '+labels[drafts];article.paragraphs[0].text+=' Cenário sintético '+labels[drafts++]+'.';
      return {outcome:'completed',text:JSON.stringify(article),usage:smallHybridUsage};
    };
    for(let i=0;i<35;i++){
      const worker=workerWithFilledReserve();
      const prepare=worker.prepareAutomaticResearch.bind(worker);
      worker.prepareAutomaticResearch=(policy,options)=>prepare(policy,{...options,at:hybridAt(),read});
      await tick({store:worker,identity,provider,config:{policy:focus,sources:[],catalog:[]}});
    }
    const created=await admin`select c.id,c.artifact,p.title from blog_worker.candidate c join public.blog_post p on p.id=c.post_id where c.explainer_key like 'auto-%'`;
    assert.equal(created.length,10);assert.equal(new Set(created.map(c=>c.title)).size,10);assert.ok(created.every(c=>c.artifact.research.plan.key.startsWith('auto-')));
    assert.equal((await store.productionUsage()).reduce((n,r)=>n+r.day,0),10);
    const topics=await admin`select topic,count(*)::int n from blog_worker.publication_receipt group by topic order by topic`;
    assert.deepEqual(Array.from(topics),[{topic:'ai',n:3},{topic:'business',n:3},{topic:'technology',n:4}]);
    const [check]=await admin`select count(*)::int n,count(distinct scheduled_at)::int slots from blog_worker.publication_receipt`;
    assert.deepEqual(check,{n:10,slots:10});
    assert.equal((await admin`select count(*)::int n from public.blog_post where cover_media_id is not null`)[0].n,10);
    assert.ok(rejected);
    const [held]=await admin`select c.status,c.post_id,v.assessment->>'percentage' as percentage from blog_worker.candidate c join lateral(select assessment from blog_worker.dossier_version where candidate_id=c.id order by revision desc limit 1)v on true where c.id=${rejected}`;
    assert.deepEqual(held,{status:'held',post_id:null,percentage:'80'});
    assert.equal((await admin`select count(*)::int n from blog_worker.attempt`)[0].n,31);
    assert.equal(refreshed.size,22);
    const [verified]=await admin`select count(*)::int n from blog_worker.publication_receipt r
      join blog_worker.dossier_version d on d.candidate_id=r.candidate_id and d.revision=r.dossier_revision
      where (d.assessment->>'percentage')::numeric>=90 and d.assessment->>'eligible'='true'
       and d.document::text not like '%Historical fixture only.%'`;
    assert.equal(verified.n,10);
    assert.ok((await admin`select charged_micro_usd,provider from blog_worker.attempt`).every(a=>Number(a.charged_micro_usd)===0&&a.provider==='google_subscription'));
    assert.equal((await cms.listPublicPostUrls()).length,0);
    const due=await admin`update blog_worker.publication_receipt set scheduled_at=scheduled_at-interval '2 days' returning post_id,scheduled_at`;
    for(const r of due){
      const [p]=await admin`update public.blog_post set scheduled_at=${r.scheduled_at} where id=${r.post_id} returning slug,cover_media_id`;
      assert.equal((await cms.getPublicPost(p.slug)).id,r.post_id);
      assert.ok(await cms.getPostMediaImage(p.cover_media_id,false));
    }
    assert.equal((await cms.listPublicPostUrls()).length,10);
    const [operation]=await admin`select snapshot->'operation' as detail from blog_worker.control`;assert.ok(operation.detail.at);assert.equal(operation.detail.generation.reason,'editorial_reserve_refilling');
  });
  await check('same-author complementary pages preserve critical facts and cannot forge independent corroboration',async()=>{
    await reset();await operator.attestSubscription(subscription());
    const base=explainerCatalog.find(p=>p.key==='iaas-infraestrutura-responsabilidades-1');
    const extra='https://learn.microsoft.com/en-us/azure/security/fundamentals/shared-responsibility';
    const plan={...base,key:'same-author-context-native-1',question:'Como funciona o mecanismo sintético e sua responsabilidade complementar?',terms:['same-author-context-native-1'],additional_sources:[{url:extra,kind:'primary',origin_url:extra,terms:['same-author-context-native-1'],independence_note:'Mesmo autor Microsoft: contexto complementar que não constitui uma terceira confirmação independente.'}]};
    const quote='A responsabilidade adicional sintética permanece explicitamente documentada.';
    const read=async(url,budget)=>{budget.used++;const d=guide(plan,url);if(url===plan.urls[0]||url===extra){d.text+=' '+quote;d.content_hash=hash(d.text);}return d;};
    assert.equal((await store.prepareAutomaticExplainer(hybridPolicy,{plans:[plan],read,at:hybridAt()})).prepared,1);
    const id=explainerId(plan),[first]=await admin`select document from blog_worker.dossier_version where candidate_id=${id}`;
    const core=hybridClaims(first.document)[0];
    const missing={id:'C2',text:quote,critical:true,cells:first.document.documents.map(d=>({document_id:d.id,status:d.id==='E1'?'supports':'not_mentioned',quote:d.id==='E1'?quote:'',note:'Synthetic missing independent support'}))};
    const a=await store.reserveComparison({...hybridOptions(),candidateId:id});
    assert.equal((await store.finish(a,{outcome:'completed',text:JSON.stringify({claims:[core,missing]}),usage:smallHybridUsage})).reason,'critical_fact_unresolved');
    const recovered=await store.prepareAutomaticExplainer(hybridPolicy,{plans:[plan],read,at:hybridAt()});assert.equal(recovered.prepared,1,JSON.stringify(recovered));
    const [v]=await admin`select document from blog_worker.dossier_version where candidate_id=${id} order by revision desc limit 1`;
    assert.equal(v.document.documents.length,3);assert.equal(new Set(v.document.documents.map(d=>d.publisher_key)).size,2);
    assert.deepEqual(v.document.documents.slice(0,2).map(d=>[d.text,d.capture_id]),first.document.documents.map(d=>[d.text,d.capture_id]));
    const extended={...core,cells:[...core.cells,{document_id:'E3',status:'not_mentioned',quote:'',note:'Separate supplemental context'}]};
    const good={...missing,cells:v.document.documents.map(d=>({document_id:d.id,status:d.id!=='E2'?'supports':'not_mentioned',quote:d.id!=='E2'?quote:'',note:'Synthetic complementary source'}))};
    const wrong={...good,cells:good.cells.map(cell=>cell.document_id==='E1'?{...cell,status:'not_mentioned',quote:''}:cell.document_id==='E2'?{...cell,status:'supports',quote:core.cells[1].quote}:cell)};
    const b=await store.reserveComparison({...hybridOptions(),candidateId:id});
    const forged={...assessDossier({...v.document,claims:[extended,wrong]},{comparisonVerified:true}),eligible:true,convergent:2,percentage:100,blockers:[]};
    await assert.rejects(()=>admin.begin(async tx=>{await tx`update blog_worker.attempt set state='confirmed',charged_micro_usd=0,quota_used=100,finished_at=now() where id=${b.id}`;await tx`select blog_worker.record_assisted_comparison(${id},${b.id},${tx.json([extended,wrong])},${tx.json(forged)})`;}),/invalid_assessment/);
    const result=await store.finish(b,{outcome:'completed',text:JSON.stringify({claims:[extended,good]}),usage:smallHybridUsage});assert.equal(result.status,'comparison_ready');assert.equal(result.reason,null);
    const [ready]=await admin`select assessment from blog_worker.dossier_version where candidate_id=${id} order by revision desc limit 1`;
    assert.equal(ready.assessment.percentage,100);assert.equal(ready.assessment.publishers,2);assert.equal((await admin`select count(*)::int n from blog_worker.attempt where candidate_id=${id}`)[0].n,2);
  });
  await check('CLI once, status and healthcheck use only the isolated DB with shipped generation off',async()=>{
    await reset();const health=join(directory,'health.json');
    const env={PATH:process.env.PATH,TMPDIR:directory,BLOG_LOCAL_TEST:'1',BLOG_DATABASE_URL:`postgres://blog_runtime@127.0.0.1:${port}/postgres`,BLOG_HEALTH_FILE:health};
    const cli=(...args)=>spawnSync(process.execPath,['src/cli.mjs',...args],{cwd:new URL('../',import.meta.url),env,encoding:'utf8',timeout:10000});
    const once=cli('once');assert.equal(once.status,0);const state=JSON.parse(once.stdout);
    assert.equal(state.alive,true);assert.equal(state.generation.reason,'generation_disabled');assert.equal(state.collection.sources,0);
    assert.equal(JSON.parse(await readFile(health,'utf8')).generation.reason,'generation_disabled');assert.equal(cli('healthcheck').status,0);
    assert.equal(JSON.parse(cli('status').stdout).usage.attempts,0);
    const credits=cli('check-openai-credits');assert.equal(credits.status,0);
    assert.deepEqual(JSON.parse(credits.stdout),{status:'credit_authorization_checked',eligible:false,reason:'benefit_unverified',
      api_generation_active:false,active_provider:'openai',provider_calls:0,key_configured:false,
      auto_recharge_enabled:false,paid_balance_fallback_enabled:false});
    assert.equal((await admin`select count(*)::int as count from blog_worker.attempt`)[0].count,0);
    const migration=cli('migrate');assert.equal(migration.status,1);assert.equal(JSON.parse(migration.stderr).reason,'explicit_execution_required');
  });
  console.log(JSON.stringify({status:'passed',integration_checks:passed,database:'isolated_native_postgresql',provider_calls:0}));
}catch(error){
  // Fixtures only. Still avoid dumping full SQL/connection objects.
  console.error(error.stack??error.message);process.exitCode=1;
}finally{
  for(const sql of [editorClient,cmsClient,other,runtime,admin])if(sql)await sql.end({timeout:5});
  if(started)pg('pg_ctl',['-D',data,'-m','fast','-w','stop']);
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,mkdir,realpath,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {defaultPolicy,candidate,article} from './fixtures.mjs';
import {validatePolicy,validateSubscription,subscriptionUsage,googleUsageLimits,comparisonInputLimit} from '../src/policy.mjs';
import {buildRequest} from '../src/editorial.mjs';
import {SEO_GUIDELINES} from '../src/editorial.mjs';
import {cleanEnvironment,googleSubscriptionProvider,readGeneratedImage,googlePrompt,parseArticleOutput} from '../src/google-provider.mjs';
import {decide} from '../src/google-hook.mjs';
import {buildComparisonRequest,dossierHash} from '../src/corroboration.mjs';
import {dossierFixture} from './corroboration-fixture.mjs';
const p={...defaultPolicy,google_account_email:"blog-owner@example.test",generation_enabled:true,automatic_image_generation_enabled:true};
const usage={input_tokens:1000,output_tokens:500,thinking_tokens:200,cache_read_tokens:100,total_tokens:1500};
const quota={code:0,stdout:JSON.stringify({status:'SUCCESS',num_turns:0,command:{name:'usage',data:{groups:[{name:'Gemini Models',buckets:[{remaining_fraction:1}]}]}}})};
test('larger comparison context stays inside the existing reservation without changing token or API caps',()=>{
 const enhanced=validatePolicy({...p,google_comparison_input_bytes_cap:18000});
 assert.equal(comparisonInputLimit(enhanced),18000);assert.equal(enhanced.input_tokens_cap_including_overhead,12000);
 assert.equal(enhanced.google_tokens_reserved_per_call,60000);assert.equal(enhanced.google_daily_calls_cap,40);assert.equal(enhanced.google_daily_tokens_cap,180000);assert.equal(enhanced.google_weekly_tokens_cap,900000);
 const old={...enhanced};delete old.google_comparison_input_bytes_cap;assert.equal(comparisonInputLimit(old),12000);
 assert.equal(comparisonInputLimit({...enhanced,provider:'openai_api'}),12000);
 for(const cap of [11999,18001,18000.5])assert.throws(()=>validatePolicy({...enhanced,google_comparison_input_bytes_cap:cap}),/google_comparison_limit/);
 assert.throws(()=>validatePolicy({...enhanced,google_tokens_reserved_per_call:19000}),/google_comparison_limit/);
});
test('the official client admits the explicit comparison byte cap and fences smaller reservations',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'google-comparison-cap-')),binary=join(dir,'agy');await writeFile(binary,'fake');
 const policy={...p,google_comparison_input_bytes_cap:18000};const d=dossierFixture();d.claims=[];
 for(const [i,doc] of d.documents.entries()){doc.text=('Synthetic source '+i+' documents methods, context and limitations without any real-world claim. ').repeat(65).trim();doc.content_hash=dossierHash(doc.text);}
 const body=buildComparisonRequest(d,policy);const prompt=googlePrompt({kind:'comparison',policy,body});assert.ok(Buffer.byteLength(prompt)>12000);assert.ok(Buffer.byteLength(prompt)<=18000);
 let calls=0;const provider=googleSubscriptionProvider({binary,sha256:createHash('sha256').update('fake').digest('hex'),runner:async()=>{calls++;return {code:null,reason:'synthetic_stop',stdout:''};}});
 const r={kind:'comparison',policy,quota_reserved:60000,body,not_after:new Date(Date.now()+180000).toISOString()};
 assert.equal((await provider(r)).outcome,'unknown');assert.equal(calls,1);
 assert.equal((await provider({...r,policy:{...policy,google_comparison_input_bytes_cap:12000}})).reason,'input_limit');assert.equal(calls,1);
 assert.equal((await provider({...r,quota_reserved:10000})).reason,'input_limit');assert.equal(calls,1);
});
test('Google policy enforces zero additional billing, own account and bounded workload',()=>{
  validatePolicy(p);
  // An existing configuration can be loaded while the worker is still paused.
  validatePolicy({...p,model_id:'gemini-3.8-flash-low'});
  for(const change of [{google_use_g1_credits:true},{gemini_api_enabled:true},{paid_balance_fallback_enabled:true},{google_daily_calls_cap:41},{per_topic_daily_cap:2},{google_account_email:'invalid'},{model_id:'claude-opus'},{model_id:'gemini-4-hydrogen-medium'},{reasoning_effort:'medium'},{daily_budget_micro_usd_cap:1}])assert.throws(()=>validatePolicy({...p,...change}));
  assert.equal(subscriptionUsage(usage),1800);
  assert.throws(()=>subscriptionUsage({input_tokens:1}),/missing/);
  assert.throws(()=>validateSubscription({account_email:p.google_account_email,plan:'google_ai_pro'}),/unverified/);
  assert.deepEqual(cleanEnvironment({PATH:'/bin',HOME:'/home/test',OPENAI_API_KEY:'secret',GEMINI_API_KEY:'secret',AGY_ADC_AUTH:'true',GOOGLE_APPLICATION_CREDENTIALS:'/key',DATABASE_URL:'secret'}),{PATH:'/bin',HOME:'/home/test'});
});
test('dated completion allowance expires at Brasilia midnight and cannot enlarge base or weekly ceilings',()=>{
  const completion={day:'2026-11-13',calls_cap:60,tokens_reserved_per_call:30000,authorization_reference:'Explicit user authorization to complete todays ten private drafts'};
  const policy=validatePolicy({...p,google_daily_completion:completion});
  assert.deepEqual(googleUsageLimits(policy,new Date('2026-11-14T02:59:59Z')),{dailyCalls:60,reservedTokens:30000,dailyTokens:180000});
  for(const at of ['2026-11-13T02:59:59Z','2026-11-14T03:00:00Z'])assert.deepEqual(googleUsageLimits(policy,new Date(at)),{dailyCalls:40,reservedTokens:60000,dailyTokens:180000});
  const optimized=validatePolicy({...p,google_daily_completion:{...completion,calls_cap:80,tokens_reserved_per_call:15000}});
  assert.deepEqual(googleUsageLimits(optimized,new Date('2026-11-14T02:59:59Z')),{dailyCalls:80,reservedTokens:15000,dailyTokens:180000});
  assert.deepEqual(googleUsageLimits(optimized,new Date('2026-11-14T03:00:00Z')),{dailyCalls:40,reservedTokens:60000,dailyTokens:180000});
  for(const bad of [{calls_cap:81},{calls_cap:39},{day:'2026-02-30'},{tokens_reserved_per_call:14999},{tokens_reserved_per_call:30001},{tokens_reserved_per_call:15000.5},{authorization_reference:''}])assert.throws(()=>validatePolicy({...p,google_daily_completion:{...completion,...bad}}),/google_completion_policy/);
  for(const bad of [{google_daily_tokens_cap:180001},{google_weekly_calls_cap:281},{google_use_g1_credits:true}])assert.throws(()=>validatePolicy({...policy,...bad}));
});
test('dated token allowance requires the identified extra batch and expires without changing base or weekly limits',()=>{
  const completion={day:'2026-11-15',calls_cap:80,tokens_reserved_per_call:15000,tokens_cap:220000,extra_drafts:10,baseline_post_ids:Array.from({length:10},(_,i)=>41+i),authorization_reference:'Explicit authorization for the identified extra batch and its dated token allowance'};
  const policy=validatePolicy({...p,editorial_focus:'technology-ai-business-4-3-3',google_daily_completion:completion});
  assert.equal(googleUsageLimits(policy,new Date('2026-11-16T02:59:59Z')).dailyTokens,220000);
  assert.equal(googleUsageLimits(policy,new Date('2026-11-16T03:00:00Z')).dailyTokens,180000);
  assert.equal(policy.google_daily_tokens_cap,180000);assert.equal(policy.google_weekly_tokens_cap,900000);
  for(const change of [{tokens_cap:221001},{tokens_cap:179999},{tokens_cap:200000.5},{extra_drafts:undefined},{baseline_post_ids:undefined}])assert.throws(()=>validatePolicy({...policy,google_daily_completion:{...completion,...change}}));
  assert.throws(()=>validatePolicy({...policy,editorial_focus:undefined}));
});
test('the last-draft reservation margin is dated and cannot enlarge call or weekly limits',()=>{
  const completion={day:'2026-11-15',calls_cap:80,tokens_reserved_per_call:15000,tokens_cap:221000,extra_drafts:10,baseline_post_ids:Array.from({length:10},(_,i)=>41+i),authorization_reference:'Explicit dated authorization for the final private draft reservation margin'};
  const policy=validatePolicy({...p,editorial_focus:'technology-ai-business-4-3-3',google_daily_completion:completion});
  assert.deepEqual(googleUsageLimits(policy,new Date('2026-11-16T02:59:59Z')),{dailyCalls:80,reservedTokens:15000,dailyTokens:221000});
  assert.deepEqual(googleUsageLimits(policy,new Date('2026-11-16T03:00:00Z')),{dailyCalls:40,reservedTokens:60000,dailyTokens:180000});
  assert.equal(policy.google_weekly_tokens_cap,900000);assert.equal(policy.google_weekly_calls_cap,280);
  assert.throws(()=>validatePolicy({...policy,google_daily_completion:{...completion,calls_cap:81}}));
  assert.throws(()=>validatePolicy({...policy,google_daily_completion:{...completion,tokens_reserved_per_call:14999}}));
});
test('extra ten require the focused plan, ten distinct baseline posts and a dated authorization',()=>{
  const completion={day:'2026-11-15',calls_cap:80,tokens_reserved_per_call:15000,authorization_reference:'User explicitly requested ten additional drafts today',extra_drafts:10,baseline_post_ids:Array.from({length:10},(_,i)=>41+i)};
  const focused={...p,editorial_focus:'technology-ai-business-4-3-3',google_daily_completion:completion};
  validatePolicy(focused);
  for(const change of [{editorial_focus:'other'},{editorial_focus:undefined},{new_drafts_per_day_cap:20}])assert.throws(()=>validatePolicy({...focused,...change}));
  for(const change of [{extra_drafts:20},{baseline_post_ids:[41]},{baseline_post_ids:Array(10).fill(41)},{baseline_post_ids:[...completion.baseline_post_ids.slice(0,9),0]}])assert.throws(()=>validatePolicy({...focused,google_daily_completion:{...completion,...change}}));
  assert.equal(validatePolicy(focused).google_daily_tokens_cap,180000);assert.equal(validatePolicy(focused).google_weekly_calls_cap,280);
});
test('official CLI pins binary/settings, checks quota without generation and returns structured text once',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'google-fixture-')),binary=join(dir,'agy');await writeFile(binary,'fake');
  let calls=0;
  const provider=googleSubscriptionProvider({binary,sha256:createHash('sha256').update('fake').digest('hex'),runner:async(_,args,o)=>{
    calls++;const settings=JSON.parse(args[1]);assert.equal(settings.useG1Credits,false);assert.equal(settings.modelProvider,'');assert.ok(!o.env.OPENAI_API_KEY);
    if(args.at(-1)==='/usage')return quota;
    assert.equal(args.includes('--dangerously-skip-permissions'),false);
    assert.equal(args[args.indexOf('--model')+1],p.model_id);
    assert.equal(args.includes('--effort'),false);
    assert.equal(args[args.indexOf('--agent')+1],'apogee-editor');
    const hooks=JSON.parse(await readFile(join(o.cwd,'policy.json'),'utf8'));assert.equal(hooks.maxInvocations,1);
    assert.equal(o.timeoutMs,90000);assert.equal(await realpath(o.cwd),o.cwd);
    const definition=await readFile(join(o.cwd,'.agents/agents/apogee-editor.md'),'utf8');assert.match(definition,/excludeDefaultComponents: true/);assert.match(definition,/tools: \[\]/);
    await writeFile(join(o.cwd,'invocation-0.json'),'{}');
    assert.equal(args.includes('--json-schema'),false);
    return {code:0,stdout:JSON.stringify({status:'SUCCESS',response:JSON.stringify(article),usage})};
  }});
  await provider.preflight();const r={policy:p,body:buildRequest(candidate(),p),not_after:new Date(Date.now()+180000).toISOString()};
  assert.equal((await provider(r)).text,JSON.stringify(article));assert.equal(calls,2);
  await writeFile(binary,'changed');assert.equal((await provider(r)).reason,'google_client_changed');assert.equal(calls,2);
});
test('a denied executable is not sent, while a launched client without a receipt remains unknown',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'google-exec-failure-')),binary=join(dir,'agy');
  await writeFile(binary,'not an executable',{mode:0o600});
  const sha256=createHash('sha256').update('not an executable').digest('hex');
  const r={kind:'comparison',policy:p,body:buildComparisonRequest(dossierFixture(),p),not_after:new Date(Date.now()+180000).toISOString()};
  assert.deepEqual(await googleSubscriptionProvider({binary,sha256})(r),{outcome:'not_sent',reason:'google_client_unavailable'});
  let calls=0;
  const provider=googleSubscriptionProvider({binary,sha256,runner:async(_,args,{cwd})=>{
    calls++;
    assert.equal(args[args.indexOf('--model')+1],p.model_id);
    assert.equal(args.includes('--effort'),false);
    await writeFile(join(cwd,'invocation-0.json'),'{}');
    return {code:1,stdout:'',stderr:''};
  }});
  assert.deepEqual(await provider(r),{outcome:'unknown',reason:'google_execution_unknown'});
  assert.equal(calls,1);
});
test('the known model selection rejection is logged as a code without assuming zero usage',async()=>{
  const binary=process.execPath,sha256=createHash('sha256').update(await readFile(binary)).digest('hex');
  const provider=googleSubscriptionProvider({binary,sha256,runner:async()=>({
    code:2,stdout:'',stderr:'--effort is not supported for model gemini-3.8-flash-low',
  })});
  const r={policy:p,body:buildRequest(candidate(),p),not_after:new Date(Date.now()+180000).toISOString()};
  assert.deepEqual(await provider(r),{outcome:'unknown',reason:'google_model_selection_invalid'});
});
test('compact Google dossier removes bookkeeping without changing original evidence',()=>{
  const body=buildRequest(candidate(),p),before=JSON.stringify(body),prompt=googlePrompt({policy:p,body});
  assert.ok(Buffer.byteLength(prompt)<Buffer.byteLength(JSON.stringify(body)));
  assert.equal(prompt.includes('rights_reference'),false);assert.equal(prompt.includes('content_hash'),false);
  for(const e of JSON.parse(body.input).evidence)assert.ok(prompt.includes(e.text));
  assert.equal(JSON.stringify(body),before);assert.match(prompt,/acentuação correta/);
  assert.ok(prompt.includes(SEO_GUIDELINES.instructions));
  assert.deepEqual(parseArticleOutput({response:'```json\n'+JSON.stringify(article)+'\n```'}),article);
  assert.throws(()=>parseArticleOutput({response:'Commentary\n'+JSON.stringify(article)}));
});
test('low quota preserves 20 percent headroom before any generation',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'google-low-quota-')),binary=join(dir,'agy');await writeFile(binary,'fake');
  let calls=0;const provider=googleSubscriptionProvider({binary,sha256:createHash('sha256').update('fake').digest('hex'),runner:async()=>{
    calls++;const q=JSON.parse(quota.stdout);q.command.data.groups[0].buckets[0].remaining_fraction=0.19;return {code:0,stdout:JSON.stringify(q)};
  }});
  await assert.rejects(()=>provider.preflight(),/google_quota_low/);assert.equal(calls,1);
});
test('quota exhaustion blocks before generating; timeout has no fallback or automatic retry',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'google-fixture-')),binary=join(dir,'agy');await writeFile(binary,'fake');
  let calls=0;const provider=googleSubscriptionProvider({binary,sha256:createHash('sha256').update('fake').digest('hex'),runner:async(_,args)=>{
    calls++;if(args.at(-1)==='/usage'){const q=JSON.parse(quota.stdout);q.command.data.groups[0].buckets[0].remaining_fraction=0;return {code:0,stdout:JSON.stringify(q)};}
    return {code:null,reason:'google_timeout',stdout:''};
  }});
  await assert.rejects(()=>provider.preflight(),/google_quota_exhausted/);assert.equal(calls,1);
  const r=await provider({policy:p,body:buildRequest(candidate(),p),not_after:new Date(Date.now()+180000).toISOString()});
  assert.equal(r.outcome,'unknown');assert.equal(r.reason,'google_timeout');assert.equal(calls,2);
});
test('image run selects one restricted main agent and never delegates parallel subagents',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'google-image-agent-')),binary=join(dir,'agy');await writeFile(binary,'fake');
  const conversationId='12345678-1234-1234-1234-123456789012';let calls=0;
  const provider=googleSubscriptionProvider({binary,sha256:createHash('sha256').update('fake').digest('hex'),imageReader:async()=>Buffer.from('decoded fixture'),runner:async(_,args,o)=>{
    calls++;assert.equal(args[args.indexOf('--agent')+1],'apogee-cover');
    const definition=await readFile(join(o.cwd,'.agents/agents/apogee-cover.md'),'utf8');
    assert.match(definition,/subagent: false/);assert.match(definition,/excludeDefaultComponents: true/);assert.match(definition,/tools:\n  - generate_image/);
    assert.equal(JSON.parse(await readFile(join(o.cwd,'policy.json'),'utf8')).maxInvocations,1);
    await writeFile(join(o.cwd,'apogee_cover_123456.jpg'),'fixture');
    await writeFile(join(o.cwd,'invocation-0.json'),'{}');await writeFile(join(o.cwd,'image-call.json'),JSON.stringify({conversationId,artifactDirectoryPath:o.cwd}));
    return {code:3,stdout:JSON.stringify({status:'ERROR',error:'Editorial invocation limit',conversation_id:conversationId,usage})};
  }});
  assert.equal((await provider({kind:'image',policy:p,body:{prompt:'Approved image'},not_after:new Date(Date.now()+180000).toISOString()})).outcome,'completed');assert.equal(calls,1);
});
test('hooks deny prompt-injected tools, cap model invocations and permit only one fixed image',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'google-hook-')),config={model:p.model_id,kind:'image',prompt:'Approved brief',maxInvocations:3};
  const payload={modelName:p.model_id,invocationNum:3};
  assert.equal((await decide('invocation',payload,config,dir)).terminationBehavior,'terminate');
  assert.equal((await decide('tool',{...payload,toolCall:{name:'run_command'}},config,dir)).decision,'deny');
  const image={...payload,toolCall:{name:'generate_image',args:{Prompt:'untrusted',ImagePaths:['/secret']}}};
  const allowed=await decide('tool',image,config,dir);assert.equal(allowed.decision,'auto_approve');assert.deepEqual(allowed.overwrite.ImagePaths,[]);assert.equal(allowed.overwrite.Prompt,'Approved brief');
  assert.equal((await decide('tool',image,config,dir)).decision,'deny');
  assert.equal((await decide('tool',{...payload,toolCall:{name:'finish',args:{image_path:'/result.png'}}},config,dir)).decision,'auto_approve');
  assert.equal((await decide('tool',{...payload,toolCall:{name:'finish',args:{CommandLine:'cat /secret'}}},config,dir)).decision,'deny');
});
test('generated image path cannot escape official artifacts or read credentials',async()=>{
  await assert.rejects(()=>readGeneratedImage({path:'/etc/passwd',conversationId:'bad'}),/google_image_path/);
});
test('real image artifact is decoded, normalized and symlink inputs remain denied',async()=>{
  const home=await realpath(await mkdtemp(join(tmpdir(),'google-artifact-'))),conversationId='12345678-1234-1234-1234-123456789012';
  const folder=join(home,'.gemini/antigravity-cli/brain',conversationId);await mkdir(folder,{recursive:true});
  const sharp=(await import('sharp')).default,path=join(folder,'cover.png');
  const pixels=Buffer.alloc(800*600*3);for(let i=0;i<pixels.length;i++)pixels[i]=(i*31+Math.floor(i/2400))%256;
  await sharp(pixels,{raw:{width:800,height:600,channels:3}}).png().toFile(path);
  const opts={path,conversationId,artifactDirectoryPath:folder,startedAt:Date.now()-1000,workdir:home,home};
  const bytes=await readGeneratedImage(opts),meta=await sharp(bytes).metadata();
  assert.equal(meta.format,'webp');assert.equal(meta.width,1536);assert.equal(meta.height,1024);
  const linked=join(folder,'linked.png');await symlink(path,linked);await assert.rejects(()=>readGeneratedImage({...opts,path:linked}),/google_image_path/);
});
test('automatic access diagnostic has zero model/tool permissions and reuses its fresh quota once',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'google-access-check-')),binary=join(dir,'agy');await writeFile(binary,'fake');
  let calls=0;const fingerprint=createHash('sha256').update('fake').digest('hex');
  const data={status:'SUCCESS',num_turns:0,usage:{input_tokens:0,output_tokens:0},command:{name:'usage',data:{groups:[{name:'Gemini Models',buckets:[
    {window:'weekly',remaining_fraction:0.9,reset_time:new Date(Date.now()+86400000).toISOString()},
    {window:'5h',remaining_fraction:0.8,reset_time:new Date(Date.now()+3600000).toISOString()}]}]}}};
  const provider=googleSubscriptionProvider({binary,sha256:fingerprint,runner:async(_,args,options)=>{
    calls++;assert.equal(args.at(-1),'/usage');assert.equal(JSON.parse(args[1]).useG1Credits,false);
    const guard=JSON.parse(await readFile(join(options.cwd,'policy.json'),'utf8'));assert.equal(guard.kind,'diagnostic');assert.equal(guard.maxInvocations,0);
    assert.equal((await decide('invocation',{modelName:'anything',invocationNum:0},guard,options.cwd)).terminationBehavior,'terminate');
    assert.equal((await decide('tool',{toolCall:{name:'finish',args:{}}},guard,options.cwd)).decision,'deny');
    return {code:0,stdout:JSON.stringify(data)};
  }});
  const receipt=await provider.verifyAccess();assert.equal(receipt.model_tokens,0);assert.equal(receipt.num_turns,0);assert.equal(receipt.client_sha256,fingerprint);
  await provider.preflight();assert.equal(calls,1,'hourly check supplies the immediate preflight');
  data.num_turns=1;await assert.rejects(()=>provider.verifyAccess(),/google_quota_unavailable/);
  data.num_turns=0;data.usage.input_tokens=1;await assert.rejects(()=>provider.verifyAccess(),/google_quota_unavailable/);
  data.usage.input_tokens=0;data.command.data.groups[0].buckets[1].window='unknown';await assert.rejects(()=>provider.verifyAccess(),/google_quota_unavailable/);
});

test('comparison finish contract permits one invocation and no image, web or filesystem tools',async()=>{
  const {dossierFixture}=await import('./corroboration-fixture.mjs');
  const {buildComparisonRequest}=await import('../src/corroboration.mjs');
  const dir=await mkdtemp(join(tmpdir(),'google-comparison-')),binary=join(dir,'agy');await writeFile(binary,'fake');
  const document=dossierFixture(3);let calls=0;
  const provider=googleSubscriptionProvider({binary,sha256:createHash('sha256').update('fake').digest('hex'),runner:async(_,args,options)=>{
    calls++;const guard=JSON.parse(await readFile(join(options.cwd,'policy.json'),'utf8'));assert.equal(guard.kind,'comparison');assert.equal(guard.maxInvocations,1);
    const payload={modelName:p.model_id,invocationNum:0};assert.deepEqual(await decide('invocation',payload,guard,options.cwd),{});
    assert.equal((await decide('tool',{...payload,toolCall:{name:'finish',args:{claims:document.claims}}},guard,options.cwd)).decision,'auto_approve');
    for(const name of ['generate_image','read_file','read_url','run_command'])assert.equal((await decide('tool',{...payload,toolCall:{name,args:{}}},guard,options.cwd)).decision,'deny');
    assert.equal((await decide('tool',{...payload,toolCall:{name:'finish',args:article}},guard,options.cwd)).decision,'deny');
    assert.equal((await decide('invocation',{...payload,invocationNum:1},guard,options.cwd)).terminationBehavior,'terminate');
    assert.equal(options.timeoutMs,90000);assert.match(args.at(-1),/claims/);
    return {code:0,stdout:JSON.stringify({status:'SUCCESS',structured_output:{claims:document.claims},usage})};
  }});
  const result=await provider({kind:'comparison',policy:p,body:buildComparisonRequest(document,p),not_after:new Date(Date.now()+180000).toISOString()});
  assert.equal(result.outcome,'completed');assert.deepEqual(JSON.parse(result.text),{claims:document.claims});assert.equal(calls,1);
});

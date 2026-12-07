import {readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import postgres from 'postgres';
import {Blocked,fail} from './policy.mjs';
import {Store,migrate} from './store.mjs';
import {apiGenerationWindow,loadConfig,tick,heartbeat,healthy} from './worker.mjs';
import {apiProviderSelection,createApiProvider} from './api-provider.mjs';

export async function database(env,administrative=false) {
  const raw=env[administrative?'BLOG_MIGRATION_DATABASE_URL':'BLOG_DATABASE_URL'];
  if(!raw)fail('database_missing');
  const url=new URL(raw);
  if(!['postgres:','postgresql:'].includes(url.protocol)||!url.username||!url.pathname.slice(1))fail('database_invalid');
  const local=env.BLOG_LOCAL_TEST==='1'&&['127.0.0.1','localhost'].includes(url.hostname);
  const ca=env.BLOG_DATABASE_CA_CERT_FILE?await readFile(env.BLOG_DATABASE_CA_CERT_FILE,'utf8'):null;
  if(!local&&!ca)fail('database_ca_required');
  // Explicit TLS config: query-string SSL options cannot disable certificate validation.
  return postgres({host:url.hostname,port:Number(url.port||5432),username:decodeURIComponent(url.username),password:decodeURIComponent(url.password),
    database:url.pathname.slice(1),ssl:local?false:{ca,rejectUnauthorized:true},max:2,prepare:false,connect_timeout:10,idle_timeout:20});
}
async function main(env=process.env,args=process.argv.slice(2)) {
  const command=args[0]??'check',file=env.BLOG_HEALTH_FILE??'/tmp/apogee-blog-health.json';
  if(command==='healthcheck'){process.exitCode=await healthy(file)?0:1;return;}
  const directory=pathToFileURL(resolve(env.BLOG_CONFIG_DIR??fileURLToPath(new URL('../config/',import.meta.url)))+'/');
  const config=await loadConfig(directory);
  const apiSelection=apiProviderSelection(env.BLOG_API_PROVIDER??'openai');
  const generationWindow=apiGenerationWindow(env.BLOG_API_GENERATION_WINDOW);
  if(command==='check'){console.log(JSON.stringify({status:'configuration_valid',generation_enabled:config.policy.generation_enabled,api_provider:apiSelection,enabled_sources:config.sources.filter(s=>s.enabled).length,approved_prices:config.catalog.filter(p=>p.approved).length}));return;}
  if(!['run','once','status','check-openai-credits','migrate','attest-grant','attest-subscription','reconcile','correct-image-price','resume'].includes(command))fail('invalid_command');
  const admin=['migrate','attest-grant','attest-subscription','reconcile','correct-image-price','resume'].includes(command);
  if(admin&&!args.includes('--execute'))fail('explicit_execution_required');
  // The next chance to replenish may be the following morning.
  const sql=await database(env,admin),store=new Store(sql,{reserveReplenishBeforeMs:24*60*60*1000});
  try{
    if(command==='migrate'){console.log(JSON.stringify({status:await migrate(sql)}));return;}
    if(command==='status'){console.log(JSON.stringify(await store.summary()));return;}
    if(command==='resume'){console.log(JSON.stringify(await store.resume()));return;}
    const identity={organization_id:env.BLOG_OPENAI_ORGANIZATION_ID,project_id:env.BLOG_OPENAI_PROJECT_ID};
    if(command==='check-openai-credits'){
      const credit=await store.openAICreditStatus(identity),circuit=await store.apiCircuit(),key=env.BLOG_OPENAI_API_KEY??env.OPENAI_API_KEY;
      console.log(JSON.stringify({status:'credit_authorization_checked',...credit,
        api_generation_active:apiSelection==='openai'&&config.openai.enabled&&credit.eligible&&!circuit.blocked&&!!key,active_provider:apiSelection,provider_calls:0,
        key_configured:!!key,auto_recharge_enabled:false,paid_balance_fallback_enabled:false}));return;
    }
    if(command==='attest-grant'||command==='attest-subscription'||command==='reconcile'||command==='correct-image-price'){
      const at=args.indexOf('--file');if(at<0||!args[at+1])fail('grant_file_missing');
      const record=JSON.parse(await readFile(args[at+1],'utf8'));
      console.log(JSON.stringify(command==='attest-subscription'?await store.attestSubscription(record):command==='correct-image-price'?await store.correctImagePrice(record):command==='reconcile'?await store.reconcile(record):await store.attestGrant(record,identity)));return;
    }
    let stopped=false,wake;
    const stop=()=>{stopped=true;wake?.();};
    for(const signal of ['SIGTERM','SIGINT'])process.on(signal,stop);
    try{do{
      let state;
      try{
        const current=await loadConfig(directory);
        if(current.policy.provider!=='google_subscription')fail('invalid_editorial_policy');
        if(current.policy.automatic_explainers_enabled){
          const fallbackHour=Math.max(6,generationWindow.firstHour);
          current.policy={...current.policy,explainer_after_local_hour:Math.min(current.policy.explainer_after_local_hour,fallbackHour)};
        }
        const api=createApiProvider(apiSelection,{config:current,env,identity});
        state={component:'blog-worker',alive:true,...await tick({store,config:current,identity,api,apiSelection,generationWindow}),at:new Date().toISOString()};
      }catch(error){state={component:'blog-worker',at:new Date().toISOString(),alive:false,reason:error instanceof Blocked?error.code:'internal_error'};}
      await heartbeat(file,state);console.log(JSON.stringify(state));
      if(command==='once'||stopped)break;
      const progressed=['comparison_ready','draft','cover_ready'].includes(state.generation?.status)||state.research?.prepared>0;
      await new Promise(done=>{const timer=setTimeout(done,progressed?15000:60000);wake=()=>{clearTimeout(timer);done();};});
    }while(!stopped);}finally{for(const signal of ['SIGTERM','SIGINT'])process.off(signal,stop);}
  }finally{await sql.end({timeout:5});}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{await main();}catch(error){console.error(JSON.stringify({component:'blog-worker',status:'failed',reason:error instanceof Blocked?error.code:'internal_error'}));process.exitCode=1;}
}

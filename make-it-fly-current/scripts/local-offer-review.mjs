// Run through the global npm queue. Owns an isolated native PostgreSQL and dev server.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { randomBytes, randomUUID } from "node:crypto";
import { readFile,writeFile } from "node:fs/promises";
import { hashPassword } from "better-auth/crypto";
import { nativeCommunityDatabase } from "../tests/helpers/community-native-db.mjs";
import { migrateCommunityAccess } from "./community-access-migrate.mjs";
import { migrateMemberToolbox } from "./member-toolbox-migrate.mjs";
import { migrateMemberDeliverables } from "./member-deliverables-migrate.mjs";
import { migrateMemberBenefits } from "./member-benefits-migrate.mjs";
import { migrateMonthlyDetails } from "./monthly-detail-migrate.mjs";
import { seedBenefitsReview } from "./seed-benefits-review.mjs";
import { starterTrack, starterModule, starterActivities } from "../content/member-starter.mjs";
const instance=process.env.APOGEE_REVIEW_INSTANCE??'offer-completion';
if(!/^[a-z0-9-]{1,64}$/.test(instance))throw Error('Instância de revisão inválida.');
const statePath=`/private/tmp/apogee-${instance}-review-state.json`;
const port=Number(process.env.APOGEE_REVIEW_PORT??3472);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Porta de revisão inválida.');
const duration=Number(process.env.APOGEE_REVIEW_DURATION_SECONDS ?? 0);
if(!Number.isInteger(duration)||duration<0||duration>900)throw Error('Duração de revisão inválida.');
if(['.env','.env.local','.env.development','.env.development.local'].some(f=>existsSync(new URL('../'+f,import.meta.url)))) throw Error('A prévia exige worktree sem arquivos dotenv.');
let previous;
try { previous=JSON.parse(await readFile(statePath,'utf8')); } catch(error) { if(error.code!=='ENOENT')throw error; }
const db=await nativeCommunityDatabase({directory:previous?.dir,preserve:true});
let server,closing=false;
async function close(code=0) {
  if(closing)return;closing=true;
  if(server && server.exitCode===null)server.kill('SIGTERM');
  await db.close();process.exit(code);
}
process.on('SIGTERM',()=>void close());process.on('SIGINT',()=>void close());
try {
  await migrateCommunityAccess(db.sql,{apply:true,expectedRole:'apogee_local'});
  await migrateMemberToolbox(db.sql,{apply:true,expectedRole:'apogee_local'});
  await migrateMemberDeliverables(db.sql,{apply:true,expectedRole:'apogee_local'});
  await migrateMemberBenefits(db.sql,{apply:true,expectedRole:'apogee_local'});
  await migrateMonthlyDetails(db.sql, { apply: true, expectedRole: 'apogee_local' });
  if (!(await db.sql`select to_regclass('public.member_team_progress') as relation`)[0].relation) {
    const progress = await readFile(new URL('../drizzle/0035_member_team_progress.sql', import.meta.url), 'utf8');
    await db.sql.begin(tx => tx.unsafe(progress));
  }
  const [products] = await db.sql`select 1 from information_schema.columns
    where table_schema='public' and table_name='store_drop_signup' and column_name='product_slugs'`;
  if (!products) {
    const ddl = await readFile(new URL("../drizzle/0026_store_drop_products.sql", import.meta.url), "utf8");
    await db.sql.begin(tx => tx.unsafe(ddl));
  }
  // The account menu reads the notification count on every signed-in page.
  // Only prepare the isolated, synthetic review database.
  for (const [table, migration] of [
    ["radar_preference", "0031_radar_preferences"],
    ["member_notification", "0034_member_notifications"],
  ]) {
    const [existing] = await db.sql`select to_regclass(${"public." + table}) as relation`;
    if (!existing.relation) {
      const ddl = await readFile(new URL(`../drizzle/${migration}.sql`, import.meta.url), "utf8");
      await db.sql.begin(tx => tx.unsafe(ddl));
    }
  }
  if(!db.resumed) {
  const password=await hashPassword('RevisaoLocal2026!');
  for(const username of ['revisaopendente','revisaolivre','revisaonove','revisaolimite','revisaoherdado','revisaolegado','revisaoanual','revisaocancelada','revisaoadmin','revisaoexpirado','revisaoreembolso']) {
    await db.sql`insert into "user"(id,name,email,email_verified,username,adult_declared) values(${username},'Pessoa Revisora',${username+'@example.test'},${username!=='revisaopendente'},${username},true)`;
    await db.sql`insert into account(id,account_id,provider_id,user_id,password) values(${username},${username},'credential',${username},${password})`;
    if(username!=='revisaopendente')await db.sql`insert into member_adult_review(user_id,status,reviewed_at,evidence_reference) values(${username},'approved',now(),'synthetic_local_review')`;
  }
  await db.sql`update "user" set role='admin' where id='revisaoadmin'`;
  await db.sql`insert into radar_free_event(user_id,opportunity_id,slot) values('revisaoherdado','radar-review-event-1',1)`;
  for (const [actor, count] of [['revisaonove', 9], ['revisaolimite', 10]]) {
    for (let index = 1; index <= count; index++) {
      await db.sql`insert into member_monthly_detail_unlock(user_id,area,period,item_id) values
        (${actor},'radar',date_trunc('month', now() at time zone 'America/Sao_Paulo')::date,${'radar-review-event-'+index}),
        (${actor},'beneficios',date_trunc('month', now() at time zone 'America/Sao_Paulo')::date,${'local-benefit-journey-'+index})`;
    }
  }
  await db.sql`insert into radar_legacy_access(user_id) values('revisaolegado')`;
  await db.sql`insert into community_subscription(id,user_id,customer_id,livemode,status,cancel_at_period_end) values('sub_LocalReview','revisaoanual','cus_LocalReview',false,'active',false)`;
  await db.sql`insert into community_invoice(id,subscription_id,amount,currency,period_start,period_end,status) values('in_LocalReview','sub_LocalReview',143880,'brl',now()-interval '1 day',now()+interval '1 year'-interval '1 day','paid')`;
  await db.sql`insert into community_subscription(id,user_id,customer_id,livemode,status,cancel_at_period_end) values('sub_CancelledReview','revisaocancelada','cus_CancelledReview',false,'active',true)`;
  await db.sql`insert into community_invoice(id,subscription_id,amount,currency,period_start,period_end,status) values('in_CancelledReview','sub_CancelledReview',143880,'brl',now()-interval '1 day',now()+interval '1 year'-interval '1 day','paid')`;
  for(const id of ['revisaoexpirado','revisaoreembolso']) {
    await db.sql`insert into community_subscription(id,user_id,customer_id,livemode,status,cancel_at_period_end) values(${'sub_'+id},${id},${'cus_'+id},false,'canceled',true)`;
    await db.sql`insert into community_invoice(id,subscription_id,amount,currency,period_start,period_end,status)
      values(${'in_'+id},${'sub_'+id},143880,'brl',now()-interval '1 year',${id==='revisaoexpirado' ? new Date(Date.now()-86400000).toISOString() : new Date(Date.now()+86400000).toISOString()},${id==='revisaoreembolso'?'refunded':'paid'})`;
  }
  const categoryIds=[];
  for(const [order,name,slug] of [[0,'Vídeo','video'],[1,'Imagem e design','imagem-e-design'],[2,'Áudio','audio'],[3,'Texto e pesquisa','texto-e-pesquisa'],[4,'Produtividade e automação','produtividade-e-automacao'],[5,'Programação','programacao']]) {
    const categoryId=randomUUID();
    categoryIds.push(categoryId);
    await db.sql`insert into member_tool_category(id,slug,name,status,sort_order,updated_by) values(${categoryId},${slug},${name},'published',${order},'revisaoadmin')`;
  }
  await db.sql`insert into member_tool(id,category_id,name,description,url,status,reviewed_at,reviewed_by,updated_by)
    values(${randomUUID()},${categoryIds[0]},'Google Flow','Criação de vídeos com inteligência artificial.','https://labs.google/fx/tools/flow','published',now(),'revisaoadmin','revisaoadmin')`;
  await db.sql`insert into member_learning_track(id,name,description,status,reviewed_by) values(${starterTrack.id},${starterTrack.name},${starterTrack.description},'published','revisaoadmin')`;
  await db.sql`insert into member_learning_module(id,track_id,name,description,deliverable,status,reviewed_by) values(${starterModule.id},${starterTrack.id},${starterModule.name},${starterModule.description},${starterModule.deliverable},'published','revisaoadmin')`;
  for(const [order,a] of starterActivities.entries()) await db.sql`insert into member_learning_activity(id,module_id,name,instructions,status,sort_order,reviewed_by) values(${a.id},${starterModule.id},${a.name},${a.instructions},'published',${order},'revisaoadmin')`;
  await db.sql`insert into member_learning_module(id,track_id,name,description,deliverable,status,sort_order,reviewed_by) values('proximos-modulos',${starterTrack.id},'Próximos módulos','Conteúdos dependem de revisão editorial.','A definir após revisão.','preparing',1,'revisaoadmin')`;
  await db.sql.unsafe(await readFile(new URL('../sql/community-contacts.sql',import.meta.url),'utf8'));
  await db.sql`insert into forum_category(slug,name,description) values('boas-vindas','Boas-vindas','Compartilhe seu próximo passo e troque experiências. Não publique senhas, dados de clientes ou informações pessoais de terceiros.') on conflict(slug) do nothing`;
  }
  if(process.env.APOGEE_BENEFITS_REVIEW==='1') await seedBenefitsReview(db.sql,process.env.APOGEE_BENEFIT_DRAFT_MANIFEST);
  // Local-only published/draft fixtures exercise member Blog pagination and visibility.
  for (let index = 1; index <= 14; index++) {
    await db.sql`insert into blog_post(slug,title,excerpt,body,category,status,author_id,author_name,published_at)
      values(${'revisao-local-'+index},${'Artigo de revisão '+index},'Conteúdo sintético para validar a navegação do Blog.',
        'Este artigo existe apenas no ambiente local de testes.\n\nNavegue entre os temas e volte à lista pelo menu lateral.',
        ${index % 2 ? 'tecnologia' : 'ciencias'},'published','revisaoadmin','Revisão local',now()) on conflict(slug) do nothing`;
  }
  await db.sql`insert into blog_post(slug,title,excerpt,body,category,status,author_id,author_name)
    values('rascunho-local','Rascunho privado de revisão','Não publicado','PRIVATE_BLOG_DRAFT','tecnologia','draft','revisaoadmin','Revisão local') on conflict(slug) do nothing`;
  await writeFile(statePath,JSON.stringify({url:db.url,dir:db.dir,data:db.data,pid:process.pid}),{mode:0o600});

  // Inherit only execution settings; no production credentials or dotenv are copied.
  const inherited=Object.fromEntries(['PATH','HOME','TMPDIR','LANG','PG_BIN'].filter(k=>process.env[k]).map(k=>[k,process.env[k]]));
  const env={...inherited,NODE_OPTIONS:'--max-old-space-size=2048',NEXT_TELEMETRY_DISABLED:'1',NODE_ENV:'development',APOGEE_LOCAL_PREVIEW:'1',APOGEE_FUNCTIONAL_REVIEW:'1',APOGEE_BENEFITS_REVIEW:process.env.APOGEE_BENEFITS_REVIEW==='1'?'1':'0',
    DATABASE_URL:db.url,DATABASE_SSL_MODE:'disable',DATABASE_POOL_MAX:'2',BETTER_AUTH_URL:`http://127.0.0.1:${port}`,BETTER_AUTH_SECRET:randomBytes(32).toString('hex'),
    STRIPE_MODE:'test',STRIPE_SECRET_KEY:'',STRIPE_WEBHOOK_SECRET:'',COMMUNITY_BILLING_ENABLED:'false',RADAR_BILLING_ENABLED:'false',
    MEMBERS_EMAIL_ENABLED:'false',MEMBERS_RESEND_API_KEY:'',MEMBERS_SUPERVISED_REGISTRATION_ENABLED:'true',
    GOOGLE_CLIENT_ID:'',GOOGLE_CLIENT_SECRET:'',APOGEE_MCP_ENABLED:'true',RADAR_GOOGLE_CALENDAR_ENABLED:'false',
    RADAR_CALENDAR_PERSONAL_ENABLED:'true',RADAR_COLLECTIONS_ENABLED:'true',RADAR_COLLECTION_SHARING_ENABLED:'true',RADAR_COLLECTION_FOLLOWING_ENABLED:'true'};
  console.log(`Prévia isolada em http://127.0.0.1:${port}/previa/validacao; dados sintéticos; email e cobrança bloqueados.`);
  server=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','--webpack','-H','127.0.0.1','-p',String(port)],{env,stdio:'inherit'});
  // A bounded QA session exits normally and preserves its own database. The
  // final review omits this optional setting and stays available for the owner.
  if(duration)setTimeout(()=>void close(),duration*1000);
  server.on('exit',code=>void close(code??1));
} catch {console.error('Prévia funcional local não iniciada.');await close(1);}

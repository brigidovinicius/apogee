// Regression check against the dedicated local database and actual shared driver.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { opportunityLoader } from '../tests/helpers/load-opportunity-module.mjs';
const config=JSON.parse(await readFile(new URL('../../.local/radar-calendar/config.json',import.meta.url),'utf8'));
const url=new URL(config.DATABASE_URL);
assert.equal(url.hostname,'127.0.0.1');assert.equal(url.port,'48763');assert.equal(url.pathname,'/apogee_radar_calendar_local');
const sql=postgres(url.href,{ssl:false,prepare:false,max:1});
drizzle(sql); // Reproduce the production client's JSON serializer configuration.
const id='radar-local-storage-regression';
const other='radar-local-storage-isolation';
const created=[];
try {
  assert.equal((await sql`select marker from radar_local_environment`)[0].marker,'apogee-radar-calendar-local-v1');
  for(const user of [id,other]) {
    assert.equal((await sql`select id from "user" where id=${user}`).length,0,'Do not overwrite an existing account');
    await sql`insert into "user" (id,name,email,username) values (${user},'Teste de persistência',${user+'@radar.test'},${user.replaceAll('-','_')})`;
    created.push(user);
    await sql`insert into radar_legacy_access (user_id) values (${user})`;
  }
  const raw=(await sql`select payload from radar_local_catalogue where id='demo-olimpiada'`)[0].payload;
  const item=opportunityLoader()('lib/opportunities/radar-client.ts').toOpportunity(raw);
  const secondItem={...item,id:'radar-isolation'};
  let live=[item,secondItem];
  let memberId=id;
  const calendar=opportunityLoader({
    '@/lib/members/db':{getSql:()=>sql},
    '@/lib/members/dal':{getCurrentMember:async()=>({id:memberId,username:memberId,radarProfileRequired:false})},
    './radar-client':{listRadarOpportunities:async()=>live},
  })('lib/opportunities/personal-calendar.ts');
  process.env.RADAR_CALENDAR_PERSONAL_ENABLED='true';process.env.STRIPE_MODE='test';
  const state=()=>calendar.calendarSaveState([item.id,secondItem.id,item.id],'/membros/meu-calendario');
  const saves=await Promise.all([calendar.saveOpportunity(id,item.id,false),calendar.saveOpportunity(id,item.id,false)]);
  assert.deepEqual(saves.sort(),[false,true],'A duplicate submission must not count as a second save');
  assert.equal(await calendar.saveOpportunity(other,secondItem.id,false),true);
  let saved=await calendar.savedOpportunities(id);
  assert.equal(saved.length,1);
  assert.equal(saved[0].snapshot.id,item.id);
  assert.deepEqual((await state()).savedIds,[item.id]);
  await calendar.saveOpportunity(id,secondItem.id,true);
  assert.equal((await calendar.savedOpportunities(other))[0].removedAt,null,'One member cannot remove another member’s saved opportunity');
  await assert.rejects(calendar.saveOpportunity(id,'radar-missing',false),/indisponível/);
  await assert.rejects(calendar.saveOpportunity(id,'invalid',false),/inválida/);
  const edition=item.discovery.editions[0];
  const added={...item,discovery:{...item.discovery,editions:[{...edition,stages:[...edition.stages,{...edition.stages[1],id:'extra',name:'Matrícula',kind:'enrollment'}]}]}};
  live=[added,secondItem];
  assert.equal(await calendar.saveOpportunity(id,item.id,false),false);
  saved=await calendar.savedOpportunities(id);
  assert.equal(saved.length,1);
  assert.deepEqual(saved[0].snapshot.discovery.editions[0].stages,added.discovery.editions[0].stages);
  await calendar.saveOpportunity(id,item.id,true);
  assert.ok((await calendar.savedOpportunities(id))[0].removedAt);
  assert.deepEqual((await state()).savedIds,[]);
  live=[item,secondItem];
  assert.equal(await calendar.saveOpportunity(id,item.id,false),true);
  saved=await calendar.savedOpportunities(id);
  assert.equal(saved.length,1);
  assert.equal(saved[0].removedAt,null);
  assert.deepEqual(saved[0].snapshot.discovery.editions[0].stages,edition.stages);
  assert.deepEqual((await state()).savedIds,[item.id]);
  process.env.RADAR_CALENDAR_PERSONAL_ENABLED='false';
  assert.equal((await state()).kind,'disabled');
  process.env.RADAR_CALENDAR_PERSONAL_ENABLED='true';
  await sql`delete from radar_legacy_access where user_id=${id}`;
  const revoked=await state();
  assert.equal(revoked.kind,'redirect');
  assert.equal(revoked.savedIds,undefined);
  memberId=other;
  assert.deepEqual((await state()).savedIds,[secondItem.id]);
  console.log('OK: saved opportunities, duplicate submissions, updated stages, removal, restoration, feature flag and access isolation in PostgreSQL.');
} finally {for(const user of created)await sql`delete from "user" where id=${user} and email=${user+'@radar.test'}`;await sql.end();}

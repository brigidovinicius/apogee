import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

test("profile answers accept bounded fields and cannot set administrative privileges", () => {
  const {parseMemberProfileAnswers:parse}=opportunityLoader()("lib/opportunities/radar-preferences.ts");
  const data=new FormData();
  data.set("shareImages","yes");
  data.set("can_manage_admins","true");
  assert.ok(!("adminSharing" in parse(data).settings));
  assert.ok(!("can_manage_admins" in parse(data).settings));
  data.set("employer"," example ");
  assert.equal(parse(data).settings.employer,"example");
  data.set("institution","x".repeat(101));
  assert.ok(parse(data).error);
});

test("production SQL counts members once, separates activity, checks live grants and audits access",async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  await db.exec(`create table "user"(id text primary key,role text,created_at timestamptz,
    blocked boolean default false,email_verified boolean default true,can_manage_admins boolean default false,
    name text,username text,email text,bio text,image text);
    create table radar_preference(user_id text primary key, settings jsonb);
    create table radar_saved_opportunity(user_id text,opportunity_id text,snapshot jsonb,removed_at timestamptz);
    create table radar_calendar_collection(id text,user_id text,archived_at timestamptz);
    create table radar_calendar_collection_item(collection_id text, opportunity_id text, title text);`);
  await db.exec(readFileSync(new URL("../drizzle/0032_member_activity.sql",import.meta.url),"utf8"));
  const sql=async (parts,...args)=>(await db.query(parts.map((s,i)=>i?"$"+i+s:s).join(""),args)).rows;
  sql.begin=(_,f)=>f(sql);
  let loggedIn=true;
  const gate={requireAdmin:async()=>{if(!loggedIn)throw Error("denied");return {id:"admin"};}};
  const mocks={"./access":gate,"@/lib/admin/access":gate,"@/lib/members/db":{getSql:()=>sql},"./db":{getSql:()=>sql},
    "@/lib/members/dal":{requireSignedInMember:async()=>({id:"one"})},
    "@/lib/opportunities/detail-access":{radarOpportunityDetail:async()=>({opportunity:{title:"Sample"}})},
    "@/lib/opportunities/radar-client":{listRadarOpportunities:async()=>[]},
    "@/lib/members/radar-onboarding":{radarProfileRequiredFor:()=>true},
    "next/cache":{revalidatePath:()=>{}}};
  const photo = "a".repeat(32);
  let mediaCalls = 0;
  mocks["@/lib/eventos/fotos"] = {
    PHOTO_ID:/^[a-f0-9]{32}$/, albumConfig:()=>({}), canAccessAlbum:()=>true,
    albumIdentity:()=>({}), albumError:(_,status)=>new Response(null,{status}),
    streamAlbumFile:response=>response,
    albumWorker:async (_,path)=>{
      mediaCalls++;
      return path==="/admin/saved" ? Response.json({items:[{id:photo,saved:1}]}) : new Response("fixture");
    },
  };
  const load=opportunityLoader(mocks);
  const {ActivityActions}=load("components/members/activity-actions.tsx");
  const controls = async (eventStartsAt) => renderToStaticMarkup(await ActivityActions({
    userId:"one", item:{id:"radar-a", eventStartsAt},
  }));
  const future = await controls("2099-12-31");
  assert.match(future,/Favoritar/);
  assert.doesNotMatch(future,/Participei/);
  assert.match(await controls("2020-01-01"),/Participei/);
  const {profileInsights}=load("lib/admin/profile-insights.ts");
  const {privateProfile, privateAttendance, privateRadar}=load("lib/admin/profile-detail.ts");
  const {openProfile}=load("lib/admin/profile-access.ts");
  const {updateActivity}=load("app/membros/minha-atividade/actions.ts");
  const {verifyCheckin}=load("app/admin/usuarios/perfis/[id]/actions.ts");
  process.env.APOGEE_RADAR_PROFILE_REQUIRED_FROM="2026-11-30T22:49:31Z";
  assert.equal((await profileInsights()).totals.members,0);
  await db.exec(`insert into "user"(id,role,created_at,can_manage_admins) values
    ('admin','admin',now(),true),('one','member','2026-11-30T22:49:31Z',false),('two','member','2026-11-28',false);
    insert into radar_preference values ('one','{"profiles":["student"],"interests":["ia","ia"],"workArea":"notWorking","course":" CS ","stage":"graduate"}');
    insert into radar_saved_opportunity values ('one','radar-a','{"title":"Sample"}',null),('two','radar-b','{}',now());
    insert into radar_calendar_collection values ('a','one',null),('b','one',null),('c','two',now());
    insert into radar_calendar_collection_item values ('a','radar-a','Sample'),('b','radar-a','Sample'),('c','radar-b','Old');`);
  await db.exec(`update radar_preference set settings=settings || '{"cityName":"not-in-scope","languages":{"en":"B2"}}'::jsonb`);
  const profile=(await privateProfile("one")).settings;
  assert.equal(profile.stage,"graduate");
  assert.deepEqual(profile.languages,{en:"B2"});
  assert.ok(!("cityName" in profile));
  assert.deepEqual((await privateProfile("two")).settings,{});
  assert.equal((await privateRadar("one")).items.length,1);
  assert.deepEqual((await privateRadar("two")).items,[]);
  assert.equal((await openProfile("one","image")).allowed,true);
  await updateActivity("radar-a","","favorite");
  await updateActivity("radar-a","","favorite");
  await updateActivity("radar-a","","attend");
  const active = await controls("2020-01-01");
  assert.match(active,/Retirar participação/);
  assert.match(active,/Remover dos favoritos/);
  const {totals,options,activity}=await profileInsights();
  assert.deepEqual([totals.members,totals.accounts,totals.basic,totals.complete,totals.empty,totals.after_basic],[2,3,1,1,1,1]);
  assert.equal(options.find(row=>row.label==="ia").n,1);
  assert.deepEqual([activity.pairs,activity.agenda,activity.collected,activity.favorites,activity.declared],[1,1,1,1,1]);
  assert.equal((await privateRadar("one")).items.length,1);
  const {memberPhotos}=load("lib/admin/profile-photos.ts");
  const {GET}=load("app/admin/usuarios/perfis/[id]/fotos/[photo]/route.ts");
  const view=()=>GET(new Request("https://example.test/photo"),{params:Promise.resolve({id:"one",photo})});
  assert.deepEqual((await memberPhotos("one")).items,[{id:photo,saved:1}]);
  assert.equal((await view()).status,200);
  assert.equal(mediaCalls,2);
  assert.equal((await db.query("select count(*)::int n from member_profile_access where area='image'")).rows[0].n,2);
  await db.exec(`update "user" set email_verified=false where id='admin'`);
  assert.equal((await privateProfile("one")).settings,null);
  assert.equal((await view()).status,403);
  await db.exec(`update "user" set email_verified=true where id='admin';update "user" set blocked=true where id='one'`);
  assert.equal((await privateRadar("one")).items,null);
  assert.equal((await view()).status,403);
  await db.exec(`update "user" set blocked=false where id='one'`);
  const record=(await privateAttendance("one")).records[0];
  const data=new FormData();
  await assert.rejects(verifyCheckin("one",record.id,true,data));
  data.set("reviewed","yes");
  await verifyCheckin("one",record.id,true,data);
  assert.equal((await profileInsights()).activity.confirmed,1);
  await verifyCheckin("one",record.id,false,data);
  await updateActivity("radar-a","","withdraw");
  await updateActivity("radar-a","","unfavorite");
  assert.equal((await profileInsights()).activity.favorites,0);
  assert.equal((await privateAttendance("one")).records.length,0);
  await db.exec(`update "user" set can_manage_admins=false where id='admin'`);
  assert.equal((await privateProfile("one")).settings,null);
  assert.equal((await privateRadar("one")).items,null);
  assert.equal((await privateAttendance("one")).records,null);
  assert.equal((await memberPhotos("one")).state,"restricted");
  assert.equal((await view()).status,403);
  assert.equal(mediaCalls,2);
  assert.ok((await db.query("select count(*)::int n from member_profile_access")).rows[0].n>=8);
  await db.exec(`update "user" set can_manage_admins=true,role='member' where id='admin'`);
  assert.equal(await openProfile("one","profile"),null);
  assert.equal((await view()).status,403);
  await db.exec(`update "user" set role='admin',blocked=true where id='admin'`);
  assert.equal(await openProfile("one","profile"),null);
  assert.equal((await view()).status,403);
  assert.equal(mediaCalls,2);
  loggedIn=false;
  await assert.rejects(profileInsights(),/denied/);
  await assert.rejects(privateRadar("one"),/denied/);
});

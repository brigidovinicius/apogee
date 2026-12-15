import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash, generateKeyPairSync, randomBytes, sign} from "node:crypto";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { isoCBOR } from "@simplewebauthn/server/helpers";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const origin="https://example.test";
const hash=data=>createHash("sha256").update(data).digest();
const b64=data=>Buffer.from(data).toString("base64url");

test("trap has a constant empty response, does not parse data, and bounds a burst of 10000",async t=>{
  const before={...process.env};
  t.after(()=>{process.env=before;});
  Object.assign(process.env,{APOGEE_SECURITY_MODE:"enforce",APOGEE_SECURITY_HMAC:"s".repeat(38),APPLICATION_HOSTING_PROVIDER:"caddy"});
  const writes=[];
  const load=opportunityLoader({"@/lib/members/db":{getSql:()=>async (_, ...values)=>writes.push(values)}});
  const route=load("app/api/internal/legacy-console/route.ts");
  const headers=new Headers({"x-apogee-client-ip":"192.0.2.8",authorization:"sensitive-test"});
  const request={url:origin+"/api/internal/legacy-console?x=sensitive-test",headers,
     get body(){throw Error("body read");}};
  const reply=await route.POST(request);
  assert.equal(reply.status,404);
  assert.equal(await reply.text(),"");
  assert.match(reply.headers.get("cache-control"),/no-store/);
  for(let i=0;i<9999;i++) await route.GET(request);
  assert.equal(writes.length,10);
  assert.ok(writes.every(values=>values[0]==="trap_hit"));
  await route.GET({url:origin+"/api/internal/config-denied",headers});
  assert.equal(writes.at(-1)[0],"config_denied");
  assert.doesNotMatch(JSON.stringify(writes),/sensitive-test|192\.0\.2/);
});

test("annual form refuses price, currency, quantities, duplicate fields and injected bodies",async()=>{
  const {fixedCheckout}=opportunityLoader()("lib/security/checkout.ts");
  const post=(query,body)=>new Request(origin+"/checkout"+query,{method:"POST",body});
  assert.equal(await fixedCheckout(post("?next=/membros","")),true);
  for(const query of ["?quantity=-1","?quantity=0","?quantity=1.5","?price=0","?currency=test","?next=a&next=b"])
    assert.equal(await fixedCheckout(post(query)),false);
  assert.equal(await fixedCheckout(post("",'{"discount":1}')),false);
});

test("JSON-LD round-trips as data and cannot close its element",()=>{
  const {safeJsonLd}=opportunityLoader()("lib/security/json-ld.ts");
  const input={title:"Arquivo </script> & Texto > Á"};
  const text=safeJsonLd(input);
  assert.doesNotMatch(text,/[<>&]/);
  assert.deepEqual(JSON.parse(text),input);
});

test("verified admin needs an independent approval, valid passkey and current live session",async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  const before={...process.env};
  t.after(()=>{process.env=before;});
  Object.assign(process.env,{APOGEE_SECURITY_MODE:"enforce",APOGEE_SECURITY_HMAC:"s".repeat(38)});
  await db.exec(`create table "user"(id text primary key,role text,blocked boolean default false,
    email_verified boolean default true,can_manage_admins boolean default false,email text);
    create table session(id text primary key,user_id text,expires_at timestamptz default now()+interval '30 days');
    create table member_invitation_event(id int);
    create table member_profile_access(id int);
    create table community_invoice(status text);
    create role apogee_app; create role apogee_forwarder; create role apogee_web_runtime;
    alter table "user" add column name text,add column image text,add column username text,add column bio text,
      add column adult_declared boolean,add column name_needs_confirmation boolean,add column updated_at timestamptz;
    create table member_invitation(issuer_id text,status text,role text,expires_at timestamptz,email text);
    insert into "user"(id,role) values ('one','admin'),('two','member');
    insert into session(id,user_id) values('session-one','one'),('session-two','two');`);
  const ddl=readFileSync(new URL("../sql/security.sql",import.meta.url),"utf8");
  await db.exec(ddl);
  await db.exec(ddl);
  await db.exec(readFileSync(new URL("../sql/security-runtime.sql",import.meta.url),"utf8"));
  await db.exec(readFileSync(new URL("../sql/security-grants.sql",import.meta.url),"utf8"));
  function tagged(conn) {
    const sql=async(parts,...params)=>(await conn.query(parts.map((s,i)=>i?"$"+i+s:s).join(""),params)).rows;
    sql.begin=fn=>db.transaction(tx=>fn(tagged(tx)));
    return sql;
  }
  const sql=tagged(db);
  const load=opportunityLoader({"@/lib/members/db":{getSql:()=>sql},"@/lib/members/mail":{applicationOrigin:()=>origin}});
  const {beginProof,finishProof}=load("lib/security/passkeys.ts");
  const {verifiedAdmin}=load("lib/security/grant.ts");
  const actor={id:"one",sessionId:"session-one"};
  assert.equal(await verifiedAdmin(actor),null);
  await assert.rejects(beginProof(actor,true,"0".repeat(64)));
  await assert.rejects(db.exec(`insert into "user"(id,role) values('new','admin')`));
  const code=randomBytes(32).toString("hex");
  await sql`insert into apogee_security.enrollment(member_id,digest,expires_at) values ('one',${hash(code).toString("hex")},now()+interval '5 minutes')`;
  const options=await beginProof(actor,true,code);
  await assert.rejects(beginProof(actor,true,code));
  const {privateKey,publicKey}=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
  const jwk=publicKey.export({format:"jwk"});
  const coords=s=>new Uint8Array(Buffer.from(s,"base64url"));
  const cose=isoCBOR.encode(new Map([[1,2],[3,-7],[-1,1],[-2,coords(jwk.x)],[-3,coords(jwk.y)]]));
  const id=randomBytes(32);
  const rp=hash("example.test");
  const authData=Buffer.concat([rp,Buffer.from([69,0,0,0,0]),Buffer.alloc(16),Buffer.from([0,32]),id,cose]);
  const att=isoCBOR.encode(new Map([["fmt","none"],["authData",new Uint8Array(authData)],["attStmt",new Map()]]));
  const base={type:"public-key",id:b64(id),rawId:b64(id),clientExtensionResults:{}};
  const registration={...base,response:{attestationObject:b64(att),
    clientDataJSON:b64(JSON.stringify({challenge:options.challenge,type:"webauthn.create",origin}))}};
  assert.equal(await finishProof(actor,registration,new Headers()),"registered");
  assert.equal(await verifiedAdmin(actor),null);
  const assertion=async(flags=5,site=origin)=>{
    const {challenge}=await beginProof(actor,false);
    const data=Buffer.from(JSON.stringify({challenge,type:"webauthn.get",origin:site}));
    const auth=Buffer.concat([rp,Buffer.from([flags,0,0,0,1])]);
    const sig=sign("sha256",Buffer.concat([auth,hash(data)]),privateKey);
    return {...base,response:{clientDataJSON:b64(data),authenticatorData:b64(auth),signature:b64(sig)}};
  };
  await assert.rejects(finishProof(actor,await assertion(1),new Headers()));
  await assert.rejects(finishProof(actor,await assertion(5,"https://other.test"),new Headers()));
  const proof=await assertion();
  assert.equal(await finishProof(actor,proof,new Headers()),"verified");
  await assert.rejects(finishProof(actor,proof,new Headers()));
  assert.ok(await verifiedAdmin(actor,true));
  assert.equal(await verifiedAdmin({...actor,sessionId:"session-two"}),null);
  await db.exec("update apogee_security.verified set verified_at=now()-interval '7 minutes'");
  assert.equal(await verifiedAdmin(actor,true),null);
  assert.ok(await verifiedAdmin(actor));
  await db.exec("update apogee_security.verified set last_seen=now()-interval '20 minutes'");
  assert.equal(await verifiedAdmin(actor),null);
  await db.exec(`update "user" set role='member' where id='one'`);
  assert.equal((await sql`select * from apogee_security.verified`).length,0);
  assert.equal((await sql`select * from apogee_security.admin_key where revoked_at is null`).length,0);
  assert.equal((await sql`select * from apogee_security.outbox where kind='role_changed'`).length,1);
  await db.exec("update apogee_security.outbox set delivered_at=now() where delivered_at is null");
  assert.equal(Number((await sql`select pending from apogee_security.queue_size`)[0].pending),0);
  await db.exec("update apogee_security.queue_size set pending=95000");
  await db.exec("insert into apogee_security.outbox(kind) values('config_denied'),('trap_hit')");
  const [pressure]=await sql`select pending,discarded from apogee_security.queue_size`;
  assert.equal(Number(pressure.pending),95001);
  assert.equal(Number(pressure.discarded),1);
  await db.exec("update apogee_security.queue_size set pending=100000");
  await assert.rejects(db.exec("insert into apogee_security.outbox(kind) values('export_started')"));
  await db.exec("insert into community_invoice(status) values('paid')");
  await db.exec("set role apogee_web_runtime");
  await db.exec(`update public."user" set name='Novo nome' where id='two'`);
  await assert.rejects(db.exec(`update public."user" set role='admin' where id='two'`),/Privileged role change denied/);
  await assert.rejects(db.exec(`update public."user" set can_manage_admins=true where id='two'`));
  await assert.rejects(db.exec(`alter table public."user" add column arbitrary text`));
  await assert.rejects(db.exec("update apogee_security.outbox set delivered_at=now()"));
  await assert.rejects(db.exec("delete from apogee_security.outbox"));
  await assert.rejects(db.exec("insert into apogee_security.enrollment default values"));
});

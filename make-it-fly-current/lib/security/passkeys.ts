import "server-only";
import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse,
  verifyRegistrationResponse, type RegistrationResponseJSON, type AuthenticationResponseJSON } from "@simplewebauthn/server";
import { getSql } from "@/lib/members/db";
import { applicationOrigin } from "@/lib/members/mail";

type Identity = { id: string; sessionId: string };

function site() {
  const origin = applicationOrigin();
  if (!["https://www.apogee.community", "https://localhost"].includes(origin)) throw Error("Origem indisponível");
  return { origin, rpID: new URL(origin).hostname };
}

function signingKey() {
  const secret = process.env.APOGEE_SECURITY_HMAC;
  if (!secret || !/^[0-9a-f]{64}$/.test(secret)) throw Error("Assinatura indisponível");
  return secret;
}

// Only the isolated setup flow writes these records. A test never grants an admin session.
function signedRecord(kind: "registered" | "tested", member: string, credential: string) {
  const id = randomUUID();
  const timestamp = new Date().toISOString();
  const signature = createHmac("sha256", signingKey())
    .update(JSON.stringify([id, timestamp, kind, member, credential])).digest("hex");
  return { id, timestamp, signature };
}

type Step = "issue" | "replace" | "prove";
type Receipt = { status:"registered" | "verified" | "candidate" }
  | { status:"issued"; codes:string[] }
  | { status:"confirmed" | "replaced"; event:string; recipient:string };

function codeDigest(member:string, raw:string) {
  const code=raw.replace(/[ -]/g,"").toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(code)) throw Error("Código indisponível");
  return createHmac("sha256",signingKey()).update(JSON.stringify(["recovery-v1",member,code])).digest("hex");
}

export async function confirmCodes({id,sessionId}:Identity,code:string):Promise<Receipt> {
  return getSql().begin(async tx=>{
    const [user] = await tx`select u.email from public."user" u join public.session s on s.user_id=u.id
      where u.id=${id} and s.id=${sessionId} and s.expires_at>now()
        and u.role='admin' and u.email_verified and not u.blocked for update of u,s`;
    if (!user) throw Error("Conta indisponível");
    const [entry] = await tx`select apogee_security.confirm_codes(${id},${sessionId},${codeDigest(id,code)}) as event`;
    return {status:"confirmed",event:String(entry.event),recipient:String(user.email)} as const;
  });
}

export async function beginProof({ id, sessionId }: Identity, register: boolean, code?: string, chosen?: string, step?:Step) {
  const { rpID } = site();
  signingKey();
  const sql = getSql();
  return sql.begin(async tx => {
    const [user] = await tx`select u.id, s.created_at > now()-interval '15 minutes' as fresh from public."user" u join public.session s on s.user_id=u.id
      where u.id=${id} and s.id=${sessionId} and s.expires_at>now()
        and u.role='admin' and u.email_verified and not u.blocked for update of u, s`;
    if (!user) throw Error("Conta indisponível");
    const keys = await tx`select credential_id from apogee_security.admin_key
      where member_id=${id} and revoked_at is null`;
    let credentials = keys.map(k=>({id:String(k.credential_id)}));
    if (step==="replace") {
      if (!user.fresh) throw Error("FreshLogin");
      if (!code || !register) throw Error("Código necessário");
    } else if (step==="prove") {
      const [candidate]=await tx`select credential_id from apogee_security.candidate(${id},${sessionId})`;
      if (!candidate) throw Error("Chave indisponível");
      chosen=String(candidate.credential_id);
    } else if (register) {
      if (!code || !/^[a-f0-9]{64}$/.test(code) || keys.length >= 6) throw Error("Aprovação necessária");
      const digest = createHash("sha256").update(code).digest("hex");
      const [approval] = await tx`delete from apogee_security.enrollment
        where member_id=${id} and digest=${digest} and expires_at>now() returning member_id`;
      if (!approval) throw Error("Aprovação inválida");
    } else if (!keys.length || (chosen && !credentials.some(k=>k.id===chosen))) throw Error("Chave indisponível");
    if (step==="issue") {
      const tested=await tx`select credential_id from apogee_security.admin_key
        where member_id=${id} and revoked_at is null and tested_at is not null`;
      if (!tested.length) throw Error("Teste a chave primeiro");
      credentials=tested.map(k=>({id:String(k.credential_id)}));
    }
    const options = register ? await generateRegistrationOptions({
      rpName:"Apogee", rpID, userID:new Uint8Array(createHash("sha256").update("admin:"+id).digest()),
      userName:"Apogee · Administração", excludeCredentials:credentials, attestationType:"none",
      authenticatorSelection:{userVerification:"required",residentKey:"preferred"},
    }) : await generateAuthenticationOptions({rpID,userVerification:"required",
      allowCredentials:chosen ? [{id:chosen}] : credentials});
    if (step==="replace") {
      await tx`select apogee_security.use_code(${id},${sessionId},${codeDigest(id,code!)},${options.challenge})`;
    }
    await tx`insert into apogee_security.challenge(session_id,member_id,purpose,nonce,expires_at,chosen,recovery_step)
      values (${sessionId},${id},${register?"register":"authenticate"},${options.challenge},
        now()+interval '2 minutes',${register?null:chosen||null},${step??null})
      on conflict(session_id) do update set nonce=excluded.nonce, purpose=excluded.purpose,
        member_id=excluded.member_id,expires_at=excluded.expires_at,chosen=excluded.chosen,recovery_step=excluded.recovery_step`;
    return options;
  });
}

export async function finishProof({ id, sessionId }: Identity, response: AuthenticationResponseJSON | RegistrationResponseJSON):Promise<Receipt> {
  const sql = getSql();
  const { origin, rpID } = site();
  // Consume the challenge even for invalid responses. Recheck the account before persisting.
  const [entry] = await sql`delete from apogee_security.challenge
    where session_id=${sessionId} and member_id=${id} and expires_at>now() returning nonce,purpose,chosen,recovery_step`;
  if (!entry || (entry.chosen && entry.chosen!==response.id)) throw Error("Desafio indisponível");
  const checks = {expectedOrigin:origin,expectedRPID:rpID,
    expectedChallenge:String(entry.nonce), requireUserVerification:true};
  return sql.begin(async (tx):Promise<Receipt> => {
    const [user] = await tx`select u.id,u.email from public."user" u join public.session s on s.user_id=u.id
      where u.id=${id} and s.id=${sessionId} and s.expires_at>now()
        and u.role='admin' and u.email_verified and not u.blocked for update of u, s`;
    if (!user) throw Error("Conta indisponível");
    if (entry.purpose === "register") {
      const result = await verifyRegistrationResponse({...checks, response:response as RegistrationResponseJSON});
      if (!result.verified || !result.registrationInfo?.userVerified) throw Error("Registro recusado");
      const {credential} = result.registrationInfo;
      if (entry.recovery_step==="replace") {
        await tx`select apogee_security.save_candidate(${id},${sessionId},${entry.nonce},${credential.id},
          ${Buffer.from(credential.publicKey)},${credential.counter}::bigint)`;
        return {status:"candidate"};
      }
      const [key] = await tx`insert into apogee_security.admin_key(member_id,credential_id,public_key,counter)
        select ${id},${credential.id},${Buffer.from(credential.publicKey)},${credential.counter}
        where (select count(*) from apogee_security.admin_key where member_id=${id} and revoked_at is null)<6
        returning credential_id`;
      if (!key) throw Error("Limite atingido");
      const record = signedRecord("registered", id, credential.id);
      await tx`insert into apogee_security.key_audit(id,occurred_at,kind,signature)
        values (${record.id},${record.timestamp},'registered',${record.signature})`;
      return {status:"registered"};
    }
    const [key] = entry.recovery_step==="prove"
      ? await tx`select * from apogee_security.candidate(${id},${sessionId}) where credential_id=${response.id}`
      : await tx`select credential_id,public_key,counter from apogee_security.admin_key
      where member_id=${id} and credential_id=${response.id} and revoked_at is null
        and (${entry.recovery_step==="issue"}::boolean is false or tested_at is not null)`;
    if (!key) throw Error("Fator indisponível");
    const result = await verifyAuthenticationResponse({...checks,response:response as AuthenticationResponseJSON,
      credential:{id:key.credential_id,publicKey:new Uint8Array(key.public_key),counter:Number(key.counter)}});
    if (!result.verified || !result.authenticationInfo.userVerified) throw Error("Confirmação recusada");
    if (entry.recovery_step==="prove") {
      const [promoted] = await tx`select apogee_security.promote_candidate(${id},${sessionId},${response.id},
        ${result.authenticationInfo.newCounter}::bigint) as event`;
      await tx`delete from public.session where user_id=${id} and id<>${sessionId}`;
      const proof=signedRecord("tested",id,response.id);
      await tx`insert into apogee_security.key_audit(id,occurred_at,kind,signature)
        values (${proof.id},${proof.timestamp},'tested',${proof.signature})`;
      return {status:"replaced",event:String(promoted.event),recipient:String(user.email)};
    }
    const [saved] = await tx`update apogee_security.admin_key set counter=${result.authenticationInfo.newCounter}, tested_at=now()
      where member_id=${id} and credential_id=${response.id} and revoked_at is null and counter=${key.counter}
      returning credential_id`;
    if (!saved) throw Error("Confirmação expirada");
    const record = signedRecord("tested", id, response.id);
    await tx`insert into apogee_security.key_audit(id,occurred_at,kind,signature)
      values (${record.id},${record.timestamp},'tested',${record.signature})`;
    if (entry.recovery_step==="issue") {
      const codes=Array.from({length:5},()=>randomBytes(16).toString("hex").toUpperCase().match(/.{4}/g)!.join("-"));
      const hashes=codes.map(raw=>codeDigest(id,raw));
      await tx`select apogee_security.stage_codes(${id},${sessionId},${response.id},${tx.array(hashes)}::text[])`;
      return {status:"issued",codes};
    }
    return {status:"verified"};
  });
}

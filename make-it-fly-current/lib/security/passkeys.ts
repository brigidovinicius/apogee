import "server-only";
import { createHash } from "node:crypto";
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse,
  verifyRegistrationResponse, type RegistrationResponseJSON, type AuthenticationResponseJSON } from "@simplewebauthn/server";
import { getSql } from "@/lib/members/db";
import { applicationOrigin } from "@/lib/members/mail";
import { audit } from "./events";

import type { Identity } from "./grant";

export async function beginProof(identity: Identity, register: boolean, code?: string) {
  const {id, sessionId} = identity;
  const sql = getSql();
  const rpID = new URL(applicationOrigin()).hostname;
  const keys = await sql`select credential_id from apogee_security.admin_key
    where member_id=${id} and revoked_at is null`;
  const credentials = keys.map(key=>({id:String(key.credential_id)}));
  if (register) {
    // Self-service first enrollment would allow anyone with the password to become an admin.
    if (!code || !/^[a-f0-9]{64}$/.test(code)) throw Error("Aprovação necessária");
    const hash = createHash("sha256").update(code).digest("hex");
    const [approval] = await sql`delete from apogee_security.enrollment
      where member_id=${id} and digest=${hash} and expires_at>now() returning member_id`;
    if (!approval || keys.length >= 6) throw Error("Aprovação inválida");
  } else if (!keys.length) throw Error("Fator necessário");
  const options = register ? await generateRegistrationOptions({
    rpName:"Apogee",rpID,userID:new Uint8Array(createHash("sha256").update("admin:"+id).digest()),
    userName:"Apogee · Administração",excludeCredentials:credentials,attestationType:"none",
    authenticatorSelection:{userVerification:"required",residentKey:"preferred"},
  }) : await generateAuthenticationOptions({rpID,userVerification:"required",allowCredentials:credentials});
  await sql`insert into apogee_security.challenge(session_id,member_id,purpose,nonce,expires_at)
    values (${sessionId},${id},${register?"register":"authenticate"},${options.challenge},now()+interval '2 minutes')
    on conflict(session_id) do update set nonce=excluded.nonce, purpose=excluded.purpose,
      member_id=excluded.member_id,expires_at=excluded.expires_at`;
  return options;
}

export async function finishProof(identity: Identity, response: AuthenticationResponseJSON | RegistrationResponseJSON, headers: Headers) {
  const {id, sessionId} = identity;
  const sql = getSql();
  // Burn even failed and concurrent attempts. One session cannot finish another's challenge.
  const [entry] = await sql`delete from apogee_security.challenge
    where session_id=${sessionId} and member_id=${id} and expires_at>now() returning nonce,purpose`;
  if (!entry) throw Error("Desafio indisponível");
  const expectedOrigin = applicationOrigin();
  const checks = {expectedOrigin, expectedRPID:new URL(expectedOrigin).hostname,
    expectedChallenge:String(entry.nonce), requireUserVerification:true};
  if (entry.purpose === "register") {
    const result = await verifyRegistrationResponse({...checks, response:response as RegistrationResponseJSON});
    if (!result.verified || !result.registrationInfo?.userVerified) throw Error("Registro recusado");
    const {credential} = result.registrationInfo;
    const [key] = await sql`insert into apogee_security.admin_key(member_id,credential_id,public_key,counter)
      select id,${credential.id},${Buffer.from(credential.publicKey)},${credential.counter} from public."user"
      where id=${id} and role='admin' and email_verified and not blocked returning credential_id`;
    if (!key) throw Error("Conta indisponível");
    return "registered";
  }
  const [key] = await sql`select credential_id,public_key,counter from apogee_security.admin_key
    where member_id=${id} and credential_id=${response.id} and revoked_at is null`;
  if (!key) throw Error("Fator indisponível");
  const result = await verifyAuthenticationResponse({...checks, response:response as AuthenticationResponseJSON,
    credential:{id:key.credential_id,publicKey:new Uint8Array(key.public_key),counter:Number(key.counter)}});
  if (!result.verified || !result.authenticationInfo.userVerified) throw Error("Confirmação recusada");
  const next = result.authenticationInfo.newCounter;
  await audit("admin_verified", {actor:id,headers});
  await sql.begin(async tx=>{
    const [saved] = await tx`update apogee_security.admin_key set counter=${next}
      where member_id=${id} and credential_id=${response.id} and revoked_at is null and counter=${key.counter}
      returning credential_id`;
    if (!saved) throw Error("Confirmação expirada");
    await tx`insert into apogee_security.verified(member_id,session_id,credential_id)
      values(${id},${sessionId},${response.id}) on conflict(session_id) do update set
      verified_at=now(),last_seen=now(),credential_id=excluded.credential_id,member_id=excluded.member_id`;
  });
  return "verified";
}

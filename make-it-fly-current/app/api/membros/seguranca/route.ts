import { getAuth } from "@/lib/members/auth";
import { getSql } from "@/lib/members/db";
import { applicationOrigin } from "@/lib/members/mail";
import { consumeRateLimit } from "@/lib/members/rate-limit";
import { readRequestBody } from "@/lib/request-body";
import { beginProof, finishProof } from "@/lib/security/passkeys";
import { observe } from "@/lib/security/events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function result(value:unknown, status = 200) {
  return Response.json(value,{status,headers:{"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"}});
}
export async function POST(request:Request) {
  const denied = () => result({error:"Confirmação indisponível ou expirada."},403);
  let actor: string | undefined;
  try {
    if (request.headers.get("origin")!==applicationOrigin() ||
      request.headers.get("sec-fetch-site")==="cross-site" ||
      request.headers.get("content-type")?.split(";")[0]!=="application/json") return denied();
    const session = await getAuth().api.getSession({headers:request.headers});
    if (!session) return denied();
    actor = session.user.id;
    if (!await consumeRateLimit("passkey:"+actor, 16, 300)) return result({error:"Aguarde alguns minutos."},429);
    const [member] = await getSql()`select id from public."user" where id=${actor}
      and role='admin' and email_verified and not blocked`;
    if (!member) return denied();
    const identity = {id:actor,sessionId:session.session.id};
    const data = JSON.parse((await readRequestBody(request,32768)).toString("utf8"));
    if (data.action==="authenticate" || data.action==="register")
      return result(await beginProof(identity,data.action==="register",data.code));
    if (data.action==="finish" && typeof data.response?.id==="string")
      return result({status:await finishProof(identity,data.response,request.headers)});
    if (data.action==="lock") {
      await getSql()`delete from apogee_security.verified where session_id=${identity.sessionId} and member_id=${actor}`;
      await observe("session_revoked",{actor});
      return result({status:"locked"});
    }
  } catch {
    await observe("factor_failed",{actor,headers:request.headers});
  }
  return denied();
}

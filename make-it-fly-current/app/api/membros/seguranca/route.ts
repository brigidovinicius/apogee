import { getAuth } from "@/lib/members/auth";
import { applicationOrigin } from "@/lib/members/mail";
import { consumeRateLimit } from "@/lib/members/rate-limit";
import { readRequestBody } from "@/lib/request-body";
import { beginProof, finishProof } from "@/lib/security/passkeys";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function result(value:unknown, status = 200) {
  return Response.json(value,{status,headers:{"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"}});
}
export async function POST(request:Request) {
  const denied = () => result({error:"Confirmação indisponível ou expirada."},403);
  try {
    if (request.headers.get("origin")!==applicationOrigin() ||
      request.headers.get("sec-fetch-site")==="cross-site" ||
      request.headers.get("content-type")?.split(";")[0]!=="application/json") return denied();
    const session = await getAuth().api.getSession({headers:request.headers});
    if (!session) return denied();
    const id = session.user.id;
    if (!await consumeRateLimit("passkey:"+id, 16, 300)) return result({error:"Aguarde alguns minutos."},429);
    const identity = {id,sessionId:session.session.id};
    const data = JSON.parse((await readRequestBody(request,32768)).toString("utf8"));
    if (data.action==="register" && typeof data.code==="string") return result(await beginProof(identity,true,data.code));
    if (data.action==="authenticate" && (data.chosen===undefined || typeof data.chosen==="string"))
      return result(await beginProof(identity,false,undefined,data.chosen));
    if (data.action==="finish" && typeof data.response?.id==="string")
      return result({status:await finishProof(identity,data.response)});
  } catch { /* Keep credentials and request details out of logs. */ }
  return denied();
}

import { getAuth } from "@/lib/members/auth";
import { applicationOrigin, sendMemberMail } from "@/lib/members/mail";
import { consumeRateLimit } from "@/lib/members/rate-limit";
import { readRequestBody } from "@/lib/request-body";
import { beginProof, finishProof, confirmCodes } from "@/lib/security/passkeys";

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
    if (data.action==="issue") return result(await beginProof(identity,false,undefined,undefined,"issue"));
    if (data.action==="replace" && typeof data.code==="string") {
      if (!await consumeRateLimit("key-recovery:"+id,5,300)) return result({error:"Aguarde alguns minutos."},429);
      return result(await beginProof(identity,true,data.code,undefined,"replace"));
    }
    if (data.action==="prove") return result(await beginProof(identity,false,undefined,undefined,"prove"));
    if (data.action==="register" && typeof data.code==="string") return result(await beginProof(identity,true,data.code));
    if (data.action==="authenticate" && (data.chosen===undefined || typeof data.chosen==="string"))
      return result(await beginProof(identity,false,undefined,data.chosen));
    const receipt = data.action==="finish" && typeof data.response?.id==="string"
      ? await finishProof(identity,data.response)
      : data.action==="confirm" && typeof data.code==="string"
        ? await confirmCodes(identity,data.code) : null;
    if (!receipt) return denied();
    if (receipt.status==="issued") return result({status:receipt.status,codes:receipt.codes});
    if ("recipient" in receipt) {
      const replaced=receipt.status==="replaced";
      let accepted=true;
      try {
        await sendMemberMail({
          to:receipt.recipient,key:"admin-recovery-"+receipt.event,
          subject:replaced?"Apogee · Chave administrativa substituída":"Apogee · Códigos de recuperação confirmados",
          text:(replaced?"Uma nova chave foi testada. As anteriores foram desativadas e as outras sessões encerradas."
            :"Um novo conjunto de códigos de recuperação foi confirmado. Os códigos anteriores perderam a validade.")
            +" Caso não reconheça esta alteração, avise imediatamente o responsável pela Apogee pelo canal habitual. Nunca envie códigos por mensagem.",
        });
      } catch {
        console.error("[admin-recovery] aviso ao titular não confirmado");
        accepted=false;
      }
      return result({status:receipt.status,accepted});
    }
    return result({status:receipt.status});
  } catch (error) {
    if (error instanceof Error && error.message==="FreshLogin") return result({error:"Entre novamente."},409);
  }
  return denied();
}

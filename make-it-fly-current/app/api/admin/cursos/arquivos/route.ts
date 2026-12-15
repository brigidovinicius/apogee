import { ZodError } from "zod";
import { getMemberFromHeaders } from "@/lib/members/dal";
import { readRequestBody, RequestBodyError, UPLOAD_BODY_TIMEOUT_MS } from "@/lib/request-body";
import { LibraryError, manage, savePart } from "@/lib/courses/library";
import { partSize } from "@/lib/courses/catalog";

export const runtime = "nodejs";

function reply(status: number, value: object) {
  return Response.json(value,{ status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const host = request.headers.get("host") ?? "";
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  const origin = local ? "http://" + host : "https://www.apogee.community";
  if ((!local && host !== "www.apogee.community") || request.headers.get("origin") !== origin) {
    return reply(403,{error:"Origem inválida."});
  }
  // Uploads are API requests. Never redirect a POST body to the login or profile form.
  const admin = await getMemberFromHeaders(request.headers);
  if (!admin) return reply(401,{error:"Entre novamente para continuar."});
  if (admin.role !== "admin") return reply(403,{error:"Somente administradores podem enviar aulas."});
  try {
    const type = request.headers.get("content-type")?.split(";")[0];
    if (type === "application/json") {
      const body = await readRequestBody(request,16384);
      return reply(200, await manage(admin.id, JSON.parse(body.toString("utf8"))));
    }
    if (type === "application/octet-stream") {
      const params = new URL(request.url).searchParams;
      const part = params.get("part") ?? "";
      if (!/^\d{1,4}$/.test(part)) return reply(400,{error:"Parte inválida."});
      const payload = await readRequestBody(request,partSize,UPLOAD_BODY_TIMEOUT_MS);
      await savePart(admin.id,params.get("id") ?? "",Number(part),request.headers.get("x-part-sha256") ?? "",payload);
      return reply(200,{saved:true});
    }
    return reply(415,{error:"Formato inesperado."});
  } catch (error) {
    if (error instanceof LibraryError || error instanceof RequestBodyError) return reply(error.status,{error:error.message});
    if (error instanceof ZodError || error instanceof SyntaxError) {
      return reply(400,{error:"Confira o título, o número da aula, o tamanho e o tipo de arquivo."});
    }
    return reply(503,{error:"O armazenamento está indisponível. Tente novamente."});
  }
}

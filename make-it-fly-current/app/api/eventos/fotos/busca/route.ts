import { officeSearch } from "@/lib/eventos/busca";
import { OUT_OF_OFFICE } from "@/lib/eventos/catalogo";
import { PHOTO_ID, PRIVATE, albumError, albumMember, requestAlbum } from "@/lib/eventos/fotos";
import { applicationOrigin } from "@/lib/members/mail";

async function read(request: Request, acknowledge: boolean) {
  const config = requestAlbum(request);
  if (!config?.selfie || config.slug !== OUT_OF_OFFICE.slug) return albumError("not_found", 404);
  try {
    const ticket = request.headers.get("x-apogee-ticket") ?? "";
    if (acknowledge && (request.headers.get("origin") !== applicationOrigin() || !PHOTO_ID.test(ticket))) {
      return albumError("forbidden", 403);
    }
    const member = await albumMember(request.headers, config);
    if (!member) return albumError("forbidden", 403);
    return Response.json(await officeSearch(member.id, acknowledge ? ticket : undefined), { headers: PRIVATE });
  } catch {
    return albumError("unavailable", 503);
  }
}

export function GET(request: Request) {
  return read(request, false);
}

export function PATCH(request: Request) {
  return read(request, true);
}

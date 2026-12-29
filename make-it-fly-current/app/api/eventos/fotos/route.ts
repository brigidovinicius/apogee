import { applicationOrigin } from "@/lib/members/mail";
import { RequestBodyError, UPLOAD_BODY_TIMEOUT_MS, readRequestBody } from "@/lib/request-body";
import { MAX_SELFIE_BYTES, OUT_OF_OFFICE, SELFIE_CONSENT, WORKSHOP } from "@/lib/eventos/catalogo";
import { parseSearch } from "@/lib/eventos/busca";
import { PRIVATE, requestAlbum, albumError, albumIdentity, albumMember, albumWorker, photoLinks } from "@/lib/eventos/fotos";

const SEARCH_TIMEOUT_MS = 195_000;
const SEARCH_ERRORS = new Set(["no_face", "multiple_faces", "invalid_image", "invalid_size",
  "invalid_format", "not_enrolled", "consent_required", "not_found", "busy", "rate_limit", "search_timeout"]);

export async function GET(request: Request) {
  const config = requestAlbum(request);
  if (!config) return albumError("not_found", 404);
  try {
    const member = await albumMember(request.headers, config);
    if (!member) return albumError("forbidden", 403);
    const response = await albumWorker(config, "/saved", { headers: albumIdentity(config, member.id) });
    if (response.status === 404) return albumError("not_found", 404);
    if (!response.ok) return albumError("unavailable", 503);
    const result = await response.json();
    const photos = photoLinks(result.ids, config.slug);
    if (config.slug === OUT_OF_OFFICE.slug && config.selfie) {
      const latest = new Set(Array.isArray(result.latest) ? result.latest : []);
      const previous = new Set(Array.isArray(result.previous) ? result.previous : []);
      for (const photo of photos) {
        if (latest.has(photo.id)) photo.match = "latest";
        else if (previous.has(photo.id)) photo.match = "previous";
      }
    }
    return Response.json({ photos }, { headers: PRIVATE });
  } catch {
    return albumError("unavailable", 503);
  }
}

export async function POST(request: Request) {
  const config = requestAlbum(request);
  if (!config?.selfie) return albumError("not_found", 404);
  try {
    if (request.headers.get("origin") !== applicationOrigin()) return albumError("forbidden", 403);
    const member = await albumMember(request.headers, config);
    if (!member) return albumError("forbidden", 403);
    if (request.headers.get("x-apogee-consent") !== SELFIE_CONSENT) return albumError("consent_required", 400);
    const type = request.headers.get("content-type");
    if (type !== "image/jpeg" && type !== "image/png") return albumError("invalid_format", 415);
    const modes = new URL(request.url).searchParams.getAll("modo");
    if (modes.length && (modes.length !== 1 || modes[0] !== "validar" || config.slug !== WORKSHOP.slug)) {
      return albumError("not_found", 404);
    }
    const validateOnly = modes.length === 1;
    const background = config.slug === OUT_OF_OFFICE.slug && request.headers.get("prefer") === "respond-async";
    const body = await readRequestBody(request, MAX_SELFIE_BYTES, UPLOAD_BODY_TIMEOUT_MS);
    if (!body.length) return albumError("invalid_size", 400);

    let response: Response;
    try {
      response = await albumWorker(config, validateOnly ? "/validate" : "/search", { method: "POST", body, headers: {
        ...albumIdentity(config, member.id), "Content-Type": type, "X-Album-Consent": SELFIE_CONSENT,
        ...(background ? { Prefer: "respond-async" } : {}),
      } }, validateOnly ? 95_000 : SEARCH_TIMEOUT_MS);
    } finally {
      body.fill(0);
    }
    const result = await response.json();
    if (!response.ok) return SEARCH_ERRORS.has(result.error)
      ? albumError(result.error, response.status) : albumError("unavailable", 503);

    if (background && response.status === 202) {
      const search = parseSearch(result);
      if (search.state !== "queued" && search.state !== "processing") return albumError("unavailable", 503);
      return Response.json({ search }, { status: 202, headers: PRIVATE });
    }
    if (validateOnly) return result.validated === true
      ? Response.json({ validated: true }, { headers: PRIVATE }) : albumError("unavailable", 503);
    return Response.json({ photos: photoLinks(result.ids, config.slug) }, { headers: PRIVATE });
  } catch (error) {
    if (error instanceof RequestBodyError) {
      return albumError(error.status === 413 ? "invalid_size" : error.status === 408 ? "upload_timeout" : "invalid_image", error.status);
    }
    return albumError("unavailable", 503);
  }
}

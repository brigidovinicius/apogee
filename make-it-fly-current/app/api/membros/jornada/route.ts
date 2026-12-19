import { consumeMeasurement } from "@/lib/behavior";
import { validReading } from "@/lib/cta-contract";
import { getMemberFromHeaders } from "@/lib/members/dal";
import { journeyEnabled, storeReading } from "@/lib/members/journey";
import { applicationOrigin } from "@/lib/members/mail";
import { readRequestBody, RequestBodyError } from "@/lib/request-body";

export const runtime = "nodejs";
const reply = (status: number) => new Response(null, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(request: Request) {
  try {
    const h = request.headers;
    if (!journeyEnabled() || h.get("dnt") === "1" || h.get("sec-gpc") === "1") return reply(204);
    if (h.get("origin") !== applicationOrigin() || (h.has("sec-fetch-site") && h.get("sec-fetch-site") !== "same-origin") ||
        h.get("x-apogee-measurement") !== "member-v1") return reply(403);
    if (h.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return reply(415);
    if (!consumeMeasurement(request)) return reply(429);
    const reading: unknown = JSON.parse((await readRequestBody(request, 4096)).toString("utf8"));
    if (!validReading(reading)) return reply(400);
    if (reading.page === "grok_offer" && process.env.APOGEE_GROK_BEHAVIOR_ENABLED !== "true") return reply(204);
    const member = await getMemberFromHeaders(h);
    if (!member || member.role !== "member") return reply(204);
    await storeReading(member.id, reading);
    return reply(204);
  } catch (error) {
    return reply(error instanceof RequestBodyError ? error.status : error instanceof SyntaxError ? 400 : 503);
  }
}

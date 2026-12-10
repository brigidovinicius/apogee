import { CatalogueError, publishCatalogue, PublicationRequestConflict } from "@/lib/official-sources/catalogue-management";
import { readLimitedBody, secretMatches } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };
const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const allowedFields = new Set([
  "id", "version", "actor", "title", "institution", "officialSourceId", "officialUrl",
  "benefitType", "applicantType", "applicationRoute", "opportunityStatus", "deadlineAt",
  "deadlinePrecision", "eventStartsAt", "stateCode", "cityName", "requirementsText",
  "amountText", "evidenceExcerpt", "isCourse", "nationallyEligible", "categories", "discovery",
]);

function json(body: object, status: number) {
  return Response.json(body, { status, headers });
}

export async function POST(request: Request) {
  const expected = process.env.RADAR_ACADEMICO_PUBLICATION_API_TOKEN;
  const authorization = request.headers.get("authorization");
  if (!expected || expected.length < 32 || [process.env.RADAR_ACADEMICO_ADMIN_API_TOKEN, process.env.RADAR_ACADEMICO_API_TOKEN,
    process.env.CRON_SECRET].includes(expected) || !authorization?.startsWith("Bearer ") ||
    !secretMatches(authorization.slice(7), expected)) return json({ status: "unauthorized" }, 401);

  const requestId = request.headers.get("Idempotency-Key");
  if (!requestId || !uuidV4.test(requestId)) return json({ status: "invalid_request" }, 400);
  let input: unknown;
  try { input = JSON.parse((await readLimitedBody(request, 160_000)).toString("utf8")); }
  catch { return json({ requestId, status: "invalid_request" }, 400); }
  if (!input || typeof input !== "object" || Array.isArray(input)) return json({ requestId, status: "invalid_request" }, 400);
  const fields = input as Record<string, unknown>;
  if (Object.keys(fields).some((key) => !allowedFields.has(key)) ||
    (fields.id === null ? fields.version !== null : typeof fields.id !== "string" || !Number.isSafeInteger(fields.version))) {
    return json({ requestId, status: "invalid_request" }, 400);
  }
  try {
    const result = await publishCatalogue(requestId.toLowerCase(), fields.id === null ? "POST" : "PATCH", fields);
    return json({ requestId, status: "applied", id: result.id }, 200);
  } catch (error) {
    if (error instanceof PublicationRequestConflict) return json({ requestId, status: "request_conflict" }, 409);
    if (error instanceof CatalogueError) return json({ requestId, status: "rejected", reason: error.status === 409 || error.status === 404 ? "stale" : "invalid" }, error.status);
    return json({ requestId, status: "unavailable" }, 503);
  }
}

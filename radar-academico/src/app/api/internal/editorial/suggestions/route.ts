import { candidateUrl } from "@/lib/discovery/documents";
import { getEditorialLeadState, submitEditorialLead } from "@/lib/discovery/editorial-intake";
import { readLimitedBody, secretMatches } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const headers = { "Cache-Control": "no-store" };

function authorized(request: Request) {
  const expected = process.env.RADAR_ACADEMICO_INTAKE_API_TOKEN;
  const authorization = request.headers.get("authorization");
  return Boolean(expected && expected.length >= 32 && ![
    process.env.RADAR_ACADEMICO_PUBLICATION_API_TOKEN, process.env.RADAR_ACADEMICO_ADMIN_API_TOKEN,
    process.env.RADAR_ACADEMICO_API_TOKEN, process.env.CRON_SECRET,
  ].includes(expected) && authorization?.startsWith("Bearer ") && secretMatches(authorization.slice(7), expected));
}

export async function POST(request: Request) {
  if (!authorized(request)) return Response.json({ status: "unauthorized" }, { status: 401, headers });
  const id = request.headers.get("Idempotency-Key");
  if (!id || !requestIdPattern.test(id)) return Response.json({ status: "invalid" }, { status: 400, headers });

  let input: Record<string, unknown>;
  try {
    input = JSON.parse((await readLimitedBody(request, 12_000)).toString("utf8"));
  } catch {
    return Response.json({ status: "invalid" }, { status: 400, headers });
  }
  const url = typeof input?.url === "string" ? candidateUrl(input.url) : null;
  const title = typeof input?.title === "string" ? input.title.trim() : "";
  if (!url || title.length < 5 || title.length > 180 || Object.keys(input).some(key => !["url", "title"].includes(key))) {
    return Response.json({ status: "invalid" }, { status: 400, headers });
  }
  try {
    const status = await submitEditorialLead(id.toLowerCase(), url, title);
    return Response.json({ requestId: id, status }, { status: status === "conflict" ? 409 : 200, headers });
  } catch {
    return Response.json({ status: "unavailable" }, { status: 503, headers });
  }
}

export async function GET(request: Request) {
  if (!authorized(request)) return Response.json({ status: "unauthorized" }, { status: 401, headers });
  const id = new URL(request.url).searchParams.get("id");
  if (!id || !requestIdPattern.test(id)) return Response.json({ status: "invalid" }, { status: 400, headers });
  try {
    const record = await getEditorialLeadState(id);
    return Response.json(record ? { requestId: id, ...record } : { status: "missing" },
      { status: record ? 200 : 404, headers });
  } catch {
    return Response.json({ status: "unavailable" }, { status: 503, headers });
  }
}

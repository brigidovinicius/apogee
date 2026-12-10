import "server-only";

import { editorialId } from "./forms";

function publicationToken() {
  const token = process.env.RADAR_ACADEMICO_PUBLICATION_API_TOKEN;
  return token && token.length >= 32 && ![
    process.env.RADAR_ACADEMICO_ADMIN_API_TOKEN,
    process.env.RADAR_ACADEMICO_API_TOKEN,
  ].includes(token) ? token : null;
}

export function radarPublicationAvailable() {
  return Boolean(publicationToken());
}

export async function sendRadarPublication(requestId: string, input: Record<string, unknown>) {
  const token = publicationToken();
  if (!token) return { status: "pending" as const };
  try {
    const response = await fetch("http://radar-academico:3000/api/internal/editorial/publication", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "Idempotency-Key": requestId },
      body: JSON.stringify(input),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    const result = await response.json() as { requestId?: string; status?: string; id?: string; reason?: string };
    if (result.requestId !== requestId) return { status: "pending" as const };
    if (response.status === 200 && result.status === "applied" && typeof result.id === "string" && editorialId.test(result.id) &&
      (!input.id || input.id === result.id)) return { status: "applied" as const, id: result.id };
    if ([400, 404, 409].includes(response.status) && result.status === "rejected") {
      return { status: "rejected" as const, stale: result.reason === "stale" };
    }
  } catch {
    // The Radar may have committed after the request timed out. Retry the same identifier.
  }
  return { status: "pending" as const };
}

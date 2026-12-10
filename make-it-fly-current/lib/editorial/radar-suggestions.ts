import "server-only";

const route = "http://radar-academico:3000/api/internal/editorial/suggestions";

function intakeToken() {
  const token = process.env.RADAR_ACADEMICO_INTAKE_API_TOKEN;
  return token && token.length >= 32 && ![
    process.env.RADAR_ACADEMICO_API_TOKEN, process.env.RADAR_ACADEMICO_ADMIN_API_TOKEN,
    process.env.RADAR_ACADEMICO_PUBLICATION_API_TOKEN,
  ].includes(token) ? token : null;
}

export function radarSuggestionsAvailable() {
  return Boolean(intakeToken());
}

export async function sendRadarSuggestion(id: string, fields: { url: string; title: string }) {
  const token = intakeToken();
  if (!token) return "pending";
  try {
    const response = await fetch(route, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "Idempotency-Key": id },
      body: JSON.stringify(fields),
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(6000),
    });
    const result = await response.json();
    if (response.status === 400 && result.status === "invalid") return "invalid";
    if (response.ok && result.requestId === id && (result.status === "queued" || result.status === "needs_source")) return result.status as "queued" | "needs_source";
  } catch {
    // A retry keeps the same request ID and never creates a second lead.
  }
  return "pending";
}

export async function getRadarSuggestionState(id: string) {
  const token = intakeToken();
  if (!token) return null;
  try {
    const response = await fetch(`${route}?id=${encodeURIComponent(id)}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(6000),
    });
    const result = await response.json();
    if (response.ok && result.requestId === id && ["queued", "processing", "blocked", "processed", "scheduled", "published"].includes(result.state)) {
      return { state: String(result.state), reason: typeof result.reason === "string" ? result.reason : null };
    }
  } catch {
    // The local suggestion remains available if the Radar is unreachable.
  }
  return null;
}

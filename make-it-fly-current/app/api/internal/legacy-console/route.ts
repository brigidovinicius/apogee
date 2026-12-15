import { observe } from "@/lib/security/events";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Reserved only for detection. Never accept credentials, redirect, reflect text or parse bodies.
async function refuse(request: Request) {
  const path = new URL(request.url).pathname;
  await observe(path === "/api/internal/legacy-console" ? "trap_hit" : "config_denied", { headers: request.headers });
  return new Response(null, { status: 404, headers: {
    "Cache-Control": "private, no-store", "X-Robots-Tag":"noindex, nofollow", "Referrer-Policy":"no-referrer",
  } });
}
export { refuse as GET, refuse as HEAD, refuse as POST, refuse as PUT, refuse as PATCH, refuse as DELETE, refuse as OPTIONS };

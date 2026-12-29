import { getMemberFromHeaders } from "@/lib/members/dal";
import { unreadCount } from "@/lib/recommendations/inbox";
import { officeSearch } from "@/lib/eventos/busca";

export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const site = request.headers.get("sec-fetch-site");
  if ((site && site !== "same-origin") || request.headers.get("x-apogee-notifications") !== "1") {
    return new Response(null, { status: 403, headers });
  }
  try {
    const member = await getMemberFromHeaders(request.headers);
    if (!member) return new Response(null, { status: 401, headers });
    const [count, search] = await Promise.all([
      unreadCount(member.id), officeSearch(member.id).catch(() => null),
    ]);
    const pending = search?.state === "queued" || search?.state === "processing";
    const unread = count + (search && search.state !== "idle" && search.unread ? 1 : 0);
    return Response.json(pending ? { unread, photoPending: true } : { unread }, { headers });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}

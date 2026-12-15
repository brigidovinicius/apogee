import { getMemberFromHeaders } from "@/lib/members/dal";
import { unreadCount } from "@/lib/recommendations/inbox";

export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const site = request.headers.get("sec-fetch-site");
  if ((site && site !== "same-origin") || request.headers.get("x-apogee-notifications") !== "1") {
    return new Response(null, { status: 403, headers });
  }
  try {
    const member = await getMemberFromHeaders(request.headers);
    if (!member) return new Response(null, { status: 401, headers });
    return Response.json({ unread: await unreadCount(member.id) }, { headers });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}

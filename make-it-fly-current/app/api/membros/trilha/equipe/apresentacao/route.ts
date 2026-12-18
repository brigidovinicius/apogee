import { presentationHeaders } from "@/lib/deliverables/presentation-headers";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { courseAccess } from "@/lib/billing/course-store";
import { communityAccess } from "@/lib/billing/community-store";
import { getMemberFromHeaders } from "@/lib/members/dal";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const headers = {
    "Cache-Control": "private, no-store",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
    "Content-Type": "text/plain; charset=utf-8",
    "Content-Security-Policy": "default-src 'none'; sandbox",
  };
  const deny = (status: number) => new Response(null, { status, headers });
  try {
    const member = await getMemberFromHeaders(request.headers);
    if (!member) return deny(401);
    if (member.role !== "admin" &&
        !(await communityAccess(member.id, process.env.STRIPE_MODE !== "test")).active &&
        await courseAccess(member.id) !== "granted") return deny(403);
    // Deliver the original document verbatim, isolated from the member workspace.
    // Keep the plain response for readers opened before this release.
    const content = await readFile(join(process.cwd(), "content/learning/out-of-office.html"), "utf8");
    if (new URL(request.url).searchParams.get("exibir") === "1") {
      return new Response(content, { headers: {
        ...headers,
        "Content-Type": "text/html; charset=utf-8",
        ...presentationHeaders,
      } });
    }
    return new Response(content, { headers });
  } catch {
    return deny(503);
  }
}

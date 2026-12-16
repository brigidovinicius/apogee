import { COURSE_SLUG, courseAccess } from "@/lib/billing/course-store";
import { communityAccess } from "@/lib/billing/community-store";
import { storedMedia } from "@/lib/courses/stream";
import { courseMaterial } from "@/lib/billing/course-material";
import { privateMediaResponse } from "@/lib/deliverables/private-media";
import { getMemberFromHeaders } from "@/lib/members/dal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ slug: string; asset: string }> };

async function serve(request: Request, context: Context) {
  const headers = new Headers({
    "Cache-Control": "private, no-store, no-transform",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
    "Content-Security-Policy": "default-src 'none'; sandbox",
  });
  const deny = (status: number) => new Response(null, { status, headers });
  const { slug, asset } = await context.params;
  if (slug !== COURSE_SLUG) return deny(404);
  const member = await getMemberFromHeaders(request.headers);
  if (!member) return deny(401);
  const admin = member.role === "admin";
  const stored = /^[0-9a-f-]{36}$/.test(asset);
  if (new URL(request.url).searchParams.get("trilha") === "1") {
    if (!stored) return deny(404);
    if (!admin && !(await communityAccess(member.id, process.env.STRIPE_MODE !== "test")).active) return deny(403);
    return storedMedia(request, headers, asset, "track");
  }
  if (!admin && await courseAccess(member.id) !== "granted") return deny(403);
  if (stored) return storedMedia(request, headers, asset, admin ? "admin" : "buyer");
  const material = await courseMaterial(asset);
  if (!material) return deny(404);
  const video = material.type === "video/mp4";
  headers.set("Content-Type", material.type);
  if (!video) headers.set("Content-Disposition", `attachment; filename="${asset}"`);
  return privateMediaResponse(request, headers, material.content, video);
}

export { serve as GET, serve as HEAD };

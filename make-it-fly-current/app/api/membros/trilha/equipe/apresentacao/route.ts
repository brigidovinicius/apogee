import { withActionModel } from "@/lib/action-model";
import { guestDeadline } from "@/lib/deliverables/event-presentation";
import { projection } from "@/lib/deliverables/projection";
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
    // Keep the original document and legacy text endpoint separate from the projector controls.
    const content = await readFile(join(process.cwd(), "content/learning/out-of-office.html"), "utf8");
    const params = new URL(request.url).searchParams;
    if (params.get("exibir") === "1") {
      const mode = params.get("modo");
      let document = content;
      if (mode === "slides" || mode === "leitura") {
        const dir = join(process.cwd(), "content/learning");
        let player = await readFile(join(dir, "out-of-office-player.html"), "utf8");
        if (Date.now() < guestDeadline) {
          const code = await readFile(join(dir, "out-of-office-qr.svg"), "utf8");
          player = player.replace("<!-- event-qr -->", () => code);
        }
        document = await withActionModel(projection(content, player));
      }
      return new Response(document, { headers: {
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

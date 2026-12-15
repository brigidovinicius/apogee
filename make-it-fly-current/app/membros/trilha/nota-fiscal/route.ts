import { educationTracks } from "@/lib/deliverables/education-tracks";
import { invoicePublished } from "@/lib/deliverables/invoice-package";
import { deliverableMember } from "@/lib/deliverables/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function openLesson() {
  const { access } = await deliverableMember(educationTracks.implementacao.href);
  const headers = new Headers({ "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" });
  if (!access.allowed) return new Response(null, { status: 403, headers });
  if (!await invoicePublished()) return new Response(null, { status: 404, headers });
  headers.set("Location", "/membros/trilha/nota-fiscal/aula");
  return new Response(null, { status: 307, headers });
}

export { openLesson as GET, openLesson as HEAD };

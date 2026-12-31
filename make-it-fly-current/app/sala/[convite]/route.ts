import { withActionModel } from "@/lib/action-model";
import { getMemberFromHeaders } from "@/lib/members/dal";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { eventInvitation, guestDeadline } from "@/lib/deliverables/event-presentation";
import { projection } from "@/lib/deliverables/projection";
import { guestPresentationHeaders } from "@/lib/deliverables/presentation-headers";

export const dynamic = "force-dynamic";

const headers = {
  ...guestPresentationHeaders,
  "Cache-Control": "private, no-store",
  "Content-Type": "text/html; charset=utf-8",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "X-Content-Type-Options": "nosniff",
};

// A valid invitation and an active platform session are both required.
// Never creates a member session or grants access to exercises or progress.
export async function GET(request: Request, { params }: { params: Promise<{ convite: string }> }) {
  const { convite } = await params;
  if (!eventInvitation(convite)) return new Response(null, { status: 404, headers });
  if (Date.now() >= guestDeadline) {
    return new Response(await withActionModel(`<!doctype html><html lang=pt-BR><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Out of Office</title><style>[data-ap-action-model="A"],[data-ap-action-model="B"]{--ap-action-radius:999px}</style><body style="background:#f8f3e7;color:#0e2747;font:20px system-ui;padding:8vw"><h1>Out of Office</h1><p>O acesso do evento terminou.</p><a href="/membros" style="display:inline-block;padding:15px 20px;border-radius:var(--ap-action-radius,13px);background-color:#303cee;color:#ffffff;font:600 16px/24px Arial,sans-serif;text-decoration:none">Ir para a comunidade</a></body></html>`), { status: 410, headers });
  }
  const member = await getMemberFromHeaders(request.headers);
  if (!member) {
    const next = encodeURIComponent("/sala/" + convite);
    return new Response(null, { status: 307, headers: { ...headers, Location: "/membros/entrar?next=" + next } });
  }
  const dir = join(process.cwd(), "content/learning");
  const [source, player] = await Promise.all([
    readFile(join(dir, "out-of-office.html"), "utf8"),
    readFile(join(dir, "out-of-office-player.html"), "utf8"),
  ]);
  return new Response(await withActionModel(projection(source, player)), { headers });
}

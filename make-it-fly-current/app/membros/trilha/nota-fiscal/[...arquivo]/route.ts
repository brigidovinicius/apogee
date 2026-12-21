import { canOpenChapter } from "@/lib/deliverables/implementation-access";
import { privateMediaResponse } from "@/lib/deliverables/private-media";
import { createHash } from "node:crypto";
import { extname } from "node:path";
import { invoiceAsset } from "@/lib/deliverables/invoice-package";
import { deliverableMember } from "@/lib/deliverables/store";
import { educationTracks } from "@/lib/deliverables/education-tracks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ arquivo: string[] }> };
const types = new Map(Object.entries({
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ttf": "font/ttf",
  ".woff2": "font/woff2",
  ".mp4": "video/mp4",
  ".vtt": "text/vtt; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
}));

async function serve(request: Request, context: Context) {
  const { member, access } = await deliverableMember(educationTracks.implementacao.href);
  const headers = new Headers({
    "Cache-Control": "private, no-store, no-transform",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'",
  });
  if (!access.allowed || !canOpenChapter(3, member.role)) return new Response(null, { status: 403, headers });

  const segments = (await context.params).arquivo;
  const key = segments.join("/");
  const page = key === "aula";
  const ext = extname(key);
  const type = page ? types.get(".html") : types.get(ext);
  if (!type || ext === ".html" || segments.some(part => part.includes("/"))) {
    return new Response(null, { status: 404, headers });
  }
  let content = await invoiceAsset(page ? "index.html" : key);
  if (!content) return new Response(null, { status: 404, headers });
  if (page) {
    const scope = createHash("sha256").update("apogee:invoice:" + member.id).digest("hex");
    // Adapt only the controls of the verified lesson. Preserve the video hit area and the source package.
    const controls = `<style>
      body :is(.icon-button, .account, .speed, .btn.copy, .fold.section-title) {
        color: #fffdf7; background: #46648c; border-color: #46648c;
      }
      body :is(.icon-button, .account, .speed, .btn.copy, .fold.section-title):hover {
        color: #fffdf7; background: #324f78;
      }
      body :is(.icon-button, .speed, .btn.copy, .fold.section-title):focus-visible {
        outline: 3px solid #1a3574; outline-offset: 3px;
      }
    </style>`;
    content = Buffer.from(content.toString("utf8")
      .replace("__APOGEE_SCOPE__", scope)
      .replace("</head>", controls + "</head>"));
  }
  headers.set("Content-Type", type);
  if (key.startsWith("materiais/")) headers.set("Content-Disposition", "attachment");

  return privateMediaResponse(request, headers, content, ext === ".mp4");
}

export { serve as GET, serve as HEAD };

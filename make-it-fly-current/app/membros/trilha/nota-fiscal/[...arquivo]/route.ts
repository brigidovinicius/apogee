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

function videoRange(value: string, size: number) {
  const parts = /^bytes=(\d*)-(\d*)$/i.exec(value);
  if (!parts || (!parts[1] && !parts[2])) return null;
  const start = parts[1] ? Number(parts[1]) : Math.max(0, size - Number(parts[2]));
  const end = parts[1] && parts[2] ? Math.min(size - 1, Number(parts[2])) : size - 1;
  return start <= end ? { start, end } : null;
}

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
  if (!access.allowed) return new Response(null, { status: 403, headers });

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
    content = Buffer.from(content.toString("utf8").replace("__APOGEE_SCOPE__", scope));
  }
  headers.set("Content-Type", type);
  if (key.startsWith("materiais/")) headers.set("Content-Disposition", "attachment");

  let status = 200;
  if (ext === ".mp4") {
    headers.set("Accept-Ranges", "bytes");
    const range = request.headers.get("range");
    if (range !== null) {
      const size = content.length;
      const bounds = videoRange(range, size);
      if (!bounds) {
        headers.set("Content-Range", "bytes */" + size);
        return new Response(null, { status: 416, headers });
      }
      status = 206;
      headers.set("Content-Range", "bytes " + bounds.start + "-" + bounds.end + "/" + size);
      content = content.subarray(bounds.start, bounds.end + 1);
    }
  }
  headers.set("Content-Length", String(content.length));
  return new Response(request.method === "HEAD" ? null : new Uint8Array(content), { status, headers });
}

export { serve as GET, serve as HEAD };

import { readRequestBody, UPLOAD_BODY_TIMEOUT_MS } from "@/lib/request-body";
import { requireAdmin } from "@/lib/members/dal";
import { PACKAGE_SIZE, publishInvoice, unpublishInvoice } from "@/lib/deliverables/invoice-package";

export const runtime = "nodejs";

function back(result: "invalido" | "erro" | "ok") {
  return new Response(null, {
    status: 303,
    headers: {
      Location: "/admin/trilha?pacote=" + result + "#nota-fiscal",
      "Cache-Control": "private, no-store",
    },
  });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  const local = host && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  if (!host || (local ? origin !== "http://" + host :
    host !== "www.apogee.community" || origin !== "https://www.apogee.community")) {
    return new Response(null, { status: 403 });
  }
  await requireAdmin("/admin/trilha");
  const type = request.headers.get("content-type") ?? "";
  const upload = /^multipart\/form-data(;|$)/i.test(type);
  if (!upload && !/^application\/x-www-form-urlencoded(;|$)/i.test(type)) return back("invalido");

  let form: FormData;
  try {
    const body = await readRequestBody(request, upload ? PACKAGE_SIZE + 16384 : 1024, UPLOAD_BODY_TIMEOUT_MS);
    form = await new Response(body, { headers: { "Content-Type": type } }).formData();
  } catch {
    return back("invalido");
  }
  try {
    if (!upload && form.get("acao") === "ocultar") {
      await unpublishInvoice();
    } else {
      const file = form.get("pacote");
      if (!upload || form.get("acao") !== "publicar" || !file || typeof file === "string" ||
          file.size !== PACKAGE_SIZE || !await publishInvoice(Buffer.from(await file.arrayBuffer()))) {
        return back("invalido");
      }
    }
    return back("ok");
  } catch {
    console.error("Falha ao atualizar o pacote privado da trilha.");
    return back("erro");
  }
}

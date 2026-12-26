import { isUnsubscribeToken, unsubscribeRecommendations } from "@/lib/recommendations/mail-unsubscribe";
import { NOTIFICATION_SETTINGS, UNSUBSCRIBE_HEADERS } from "@/lib/recommendations/types";

const invalid = "Este link não é válido. Use o e-mail mais recente ou abra suas preferências na Apogee.";

// No scripts, session cookie, external resources, analytics or token interpolation.
// A normal form submits to the current URL. Link scanners may safely GET or HEAD it.
function page(title: string, message: string, confirm = false, status = 200) {
  return new Response(`<!doctype html>
<html lang="pt-BR" data-ap-interface data-ap-theme="sistema">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} | Apogee</title>
  <link rel="stylesheet" href="/design-system/apogee.css">
  <style>
    body { margin:0; font:1rem/1.55 var(--ap-font); }
    main { max-width:33rem; margin:12vh auto; padding:0 1.25rem; }
    h1 { font-size:1.75rem; line-height:1.2; letter-spacing:-.025em; text-wrap:balance; }
    p { margin-block:1rem 1.5rem; color:var(--ap-muted); }
  </style>
</head>
<body data-ap-section data-ap-standalone>
  <main>
    <h1>${title}</h1>
    <p>${message}</p>
    ${confirm
      ? '<form method="post"><button type="submit" data-ap-button="primary" name="List-Unsubscribe" value="One-Click">Cancelar e-mails de recomendações</button></form>'
      : `<a data-ap-button="secondary" href="${NOTIFICATION_SETTINGS}">Gerenciar preferências</a>`}
  </main>
</body>
</html>`, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      ...UNSUBSCRIBE_HEADERS,
    },
  });
}

export function GET(request: Request) {
  if (!isUnsubscribeToken(new URL(request.url).searchParams.get("token"))) return page("Link inválido", invalid, false, 400);
  return page("Cancelar e-mails de recomendações?", "Você deixará de receber sugestões da Apogee por e-mail. As notificações na plataforma e os demais e-mails da sua conta continuarão como estão.", true);
}

// RFC 8058 clients may post either form encoding. Bound the anonymous body even
// when the sender doesn't provide a Content-Length.
async function confirmed(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (!/^(application\/x-www-form-urlencoded|multipart\/form-data)(;|$)/i.test(contentType)) return false;
  const reader = request.body?.getReader();
  if (!reader) return false;
  const buffer = new Uint8Array(4096);
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (length + value.length > buffer.length) {
      await reader.cancel();
      return false;
    }
    buffer.set(value, length);
    length += value.length;
  }
  const data = await new Response(buffer.slice(0, length), { headers: { "Content-Type": contentType } }).formData();
  return data.get("List-Unsubscribe") === "One-Click";
}

export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get("token");
  if (!isUnsubscribeToken(token) || !await confirmed(request).catch(() => false)) {
    return page("Não foi possível confirmar", invalid, false, 400);
  }
  try {
    if (!await unsubscribeRecommendations(token)) return page("Link inválido", invalid, false, 400);
    return page("E-mails de recomendações cancelados", "Suas notificações na plataforma e os demais e-mails da sua conta continuam como estavam.");
  } catch {
    return page("Não foi possível cancelar agora", "Tente novamente em alguns minutos.", true, 503);
  }
}

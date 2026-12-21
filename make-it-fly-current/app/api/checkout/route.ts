export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = {
  "Cache-Control": "no-store, max-age=0",
  "Content-Type": "text/html; charset=utf-8",
  "Content-Security-Policy": "default-src 'none'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
};

export async function GET() {
  return new Response('<!doctype html><html lang="pt-BR" data-ap-interface data-ap-theme="sistema"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Make It Fly</title><link rel="stylesheet" href="/design-system/apogee.css"></head><body data-ap-standalone><main><h1>Make It Fly</h1><p>O acesso automático ao ingresso foi encerrado.</p><form action="/comunidade" method="get"><button type="submit" data-ap-button="primary">Conhecer a comunidade</button></form></main></body></html>', { status: 410, headers });
}

export async function HEAD() {
  return new Response(null, { status: 405, headers: { Allow: "GET", "Cache-Control": "no-store" } });
}

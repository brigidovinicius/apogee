import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

// Checagem otimista: só confere se existe cookie de sessão. A validação real
// acontece no servidor (lib/members/dal.ts) em cada página e action.
const PUBLIC_MEMBER_PATHS = new Set(["/membros/entrar", "/membros/cadastro", "/membros/convite", "/membros/entrar/google/concluir", "/membros/esqueci-senha", "/membros/redefinir-senha", "/membros/integracoes/mcp/entrar", "/membros/suporte", "/membros/beneficios/voucher-openai"]);

function protectedResponse(request:NextRequest) {
  if (process.env.NODE_ENV !== "production") return NextResponse.next();
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const policy = `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'; script-src-attr 'none'; object-src 'none'; base-uri 'self'; report-uri /api/security/csp`;
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  headers.set("x-nonce", nonce);
  const response = NextResponse.next({request:{headers}});
  response.headers.set("Content-Security-Policy-Report-Only", policy);
  response.headers.set("Cache-Control","private, no-store");
  return response;
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (PUBLIC_MEMBER_PATHS.has(pathname)) return protectedResponse(request);

  if (!getSessionCookie(request)) {
    if (pathname === "/membros/beneficios") return NextResponse.redirect(new URL(`/beneficios${search}`, request.url));
    const login = new URL("/membros/entrar", request.url);
    const anchor = pathname === "/membros/integracoes/mcp" && request.nextUrl.searchParams.get("provedor") === "claude" ? "#claude" : "";
    login.searchParams.set("next", pathname + search + anchor);
    return NextResponse.redirect(login);
  }
  return protectedResponse(request);
}

export const config = {
  matcher: ["/membros", "/membros/:path*", "/admin", "/admin/:path*"],
};

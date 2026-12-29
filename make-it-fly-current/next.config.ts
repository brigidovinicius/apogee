import { guestPresentationHeaders, presentationHeaders } from "./lib/deliverables/presentation-headers";
import { teamLessonHeaders, teamLessonPath } from "./lib/deliverables/team-lesson";
import type { NextConfig } from "next";
import { UNSUBSCRIBE_HEADERS } from "./lib/recommendations/types";
import { OUT_OF_OFFICE_PHOTOS, WORKSHOP_MEDIA_PATH, WORKSHOP_REFERENCES_PATH } from "./lib/eventos/catalogo";
import { FIRST_DEPLOY_GUIDE } from "./lib/deliverables/first-deploy-guide";

const guideRoutes = [FIRST_DEPLOY_GUIDE.href, FIRST_DEPLOY_GUIDE.memberHref];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Links de convite/verificação contêm segredos transitórios; omitir dos logs dev.
  logging: { incomingRequests: { ignore: [/^\/sala\//, /\/recomendacoes\/cancelar/, /\/api\/comunidade\/assinatura\/retorno/, /\/api\/eventos\//, /\/api\/integracoes\/google-agenda\/callback/, /\/meu-calendario\//, /\/colecoes\//, /\/membros\/convite/, /\/membros\/(cadastro|entrar|esqueci-senha|redefinir-senha)/, /\/api\/auth\/(verify-email|reset-password|callback)/, /\/membros\/integracoes\/mcp/, /\/api\/auth\/(?:admin\/)?oauth2\//] } },
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      ...(process.env.APOGEE_LOCAL_PREVIEW === "1" ? [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] : []),
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
      ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
    ] }, {
      source: teamLessonPath,
      headers: Object.entries(teamLessonHeaders).map(([key, value]) => ({ key, value })),
    }, {
      source: "/api/membros/trilha/equipe/apresentacao",
      has: [{ type: "query", key: "exibir", value: "1" }],
      headers: Object.entries(presentationHeaders).map(([key, value]) => ({ key, value })),
    }, {
      source: "/sala/:convite",
      headers: Object.entries(guestPresentationHeaders).map(([key, value]) => ({ key, value })),
    }, {
      source: "/recomendacoes/cancelar",
      headers: Object.entries(UNSUBSCRIBE_HEADERS).map(([key, value]) => ({ key, value })),
    }, { source: "/api/:path*", headers: [
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
    ] }, { source: "/pesquisas/:path*", headers: [
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
      { key: "Cache-Control", value: "private, no-store" },
    ] }, ...["/membros/eventos/:path*", "/api/eventos/:path*", `${WORKSHOP_REFERENCES_PATH}/:path*`].map(source => ({
      source, headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "Cache-Control", value: "private, no-store" },
      ],
    })), ...guideRoutes.map(source => ({ source, headers: [
      { key: "Cache-Control", value: "private, no-store" },
    ] })), ...[WORKSHOP_MEDIA_PATH, OUT_OF_OFFICE_PHOTOS.href].map(source => ({ source, headers: [
      { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
    ] })), ...["/api/comunidade/assinatura/retorno", "/comunidade/ativar", "/membros/ativar-assinatura", "/colecoes/:path*", "/membros/colecoes/:path*", "/membros/esqueci-senha", "/membros/redefinir-senha", "/api/auth/reset-password/:path*", "/api/auth/verify-email", "/api/integracoes/google-agenda/callback", "/membros/integracoes/mcp/:path*", "/api/auth/oauth2/:path*"].map(source => ({
      source, headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "Cache-Control", value: "no-store" },
      ],
    })), {
      // Only the generated public derivatives have content hashes in their filenames.
      source: "/media/community/optimized/:file",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    }, ...["mobile", "desktop"].map(device => ({
      // Versioned clips are never overwritten after publication.
      source: `/media/earth-v2/earth-${device}-scroll-v3.mp4`,
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    }))];
  },
  // Gera um servidor Node enxuto para o container da VPS. Os assets públicos
  // são copiados pelo Dockerfile conforme a documentação de self-hosting.
  output: "standalone",
  // The tracer also follows development imports that webpack prunes in production.
  outputFileTracingExcludes: {
    "/*": ["./lib/opportunities/review-catalogue.ts", "./components/community/offer-preview.tsx"],
  },
  outputFileTracingIncludes: {
    [teamLessonPath]: ["./content/learning/equipe-ia.html"],
    "/api/membros/trilha/equipe/apresentacao": [
      "./content/learning/out-of-office.html",
      "./content/learning/out-of-office-player.html",
      "./content/learning/out-of-office-qr.svg",
    ],
    "/sala/\\[convite\\]": [
      "./content/learning/out-of-office.html",
      "./content/learning/out-of-office-player.html",
    ],
    ...Object.fromEntries(guideRoutes.map(route => [route, [
      "./content/learning/first-deploy.spacesheep.html",
      "./app/fonts/public-sans-variable-latin.woff2",
      "./app/fonts/apogee-editorial-latin-400.woff2",
    ]])),
  },
  // The loopback preview runs next start from this checkout, not a container bundle.
  ...(process.env.APOGEE_LOCAL_PREVIEW === "1" ? { output: undefined, devIndicators: false } : {}),
  ...(process.env.APOGEE_FUNCTIONAL_REVIEW === "1" ? {
    devIndicators: false,
    allowedDevOrigins: ["127.0.0.1", ...(process.env.APOGEE_REVIEW_HOST ? [process.env.APOGEE_REVIEW_HOST] : [])],
  } : {}),
  // Preserve the approved landing's CSS output during promotion to the root.
  experimental: {
    cssChunking: false,
    ...(process.env.APOGEE_LOCAL_PREVIEW === "1" ? {
      cpus: 1,
      webpackBuildWorker: true,
      webpackMemoryOptimizations: true,
      preloadEntriesOnStart: false,
    } : {}),
  },
  // Em desenvolvimento, a montagem dupla do Canvas pelo StrictMode
  // faz a cena da Lua perder o contexto WebGL.
  reactStrictMode: false,
  // Limita a raiz do Turbopack ao diretório do projeto.
  turbopack: {
    root: process.cwd(),
  },
  // A imagem de produção é construída em uma camada limpa, sem reutilizar
  // `.next/cache`. Mantemos o cache de desenvolvimento, mas evitamos gravar
  // o cache persistente do Webpack em cada build de produção.
  webpack(config, { dev }) {
    if (config.cache && !dev) config.cache = { type: "memory" };
    if (dev && process.env.APOGEE_FUNCTIONAL_REVIEW === "1") config.cache = { type: "memory", maxGenerations: 1 };
    return config;
  },
  // Make It Fly is archived, preserving its source and assets for future use.
  async redirects() {
    return [
      { source: "/radar", destination: "/oportunidades", permanent: true },
      { source: "/makeitfly/:path*", destination: "/comunidade", permanent: false },
      { source: "/participar", destination: "/comunidade", permanent: false },
    ];
  },
};

export default nextConfig;

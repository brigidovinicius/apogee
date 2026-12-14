import type { NextConfig } from "next";
import { WORKSHOP_MEDIA_PATH, WORKSHOP_REFERENCES_PATH } from "./lib/eventos/catalogo";
import { FIRST_DEPLOY_GUIDE } from "./lib/deliverables/first-deploy-guide";

const guideRoutes = [FIRST_DEPLOY_GUIDE.href, FIRST_DEPLOY_GUIDE.memberHref];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Links de convite/verificação contêm segredos transitórios; omitir dos logs dev.
  logging: { incomingRequests: { ignore: [/\/api\/comunidade\/assinatura\/retorno/, /\/api\/eventos\//, /\/api\/integracoes\/google-agenda\/callback/, /\/meu-calendario\//, /\/colecoes\//, /\/membros\/convite/, /\/membros\/(cadastro|entrar|esqueci-senha|redefinir-senha)/, /\/api\/auth\/(verify-email|reset-password|callback)/, /\/membros\/integracoes\/mcp/, /\/api\/auth\/(?:admin\/)?oauth2\//] } },
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      ...(process.env.APOGEE_LOCAL_PREVIEW === "1" ? [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] : []),
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
      ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
    ] }, { source: "/api/:path*", headers: [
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
    ] })), { source: WORKSHOP_MEDIA_PATH, headers: [
      { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
    ] }, ...["/api/comunidade/assinatura/retorno", "/comunidade/ativar", "/membros/ativar-assinatura", "/colecoes/:path*", "/membros/colecoes/:path*", "/membros/esqueci-senha", "/membros/redefinir-senha", "/api/auth/reset-password/:path*", "/api/auth/verify-email", "/api/integracoes/google-agenda/callback", "/membros/integracoes/mcp/:path*", "/api/auth/oauth2/:path*"].map(source => ({
      source, headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "Cache-Control", value: "no-store" },
      ],
    })), ...["mobile", "desktop"].map(device => ({
      // Versioned clips are never overwritten after publication.
      source: `/media/earth-v2/earth-${device}-scroll-v3.mp4`,
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    }))];
  },
  // Gera um servidor Node enxuto para o container da VPS. Os assets públicos
  // são copiados pelo Dockerfile conforme a documentação de self-hosting.
  output: "standalone",
  outputFileTracingIncludes: Object.fromEntries(guideRoutes.map(route => [route, [
    "./content/learning/first-deploy.spacesheep.html",
    "./app/fonts/inter-variable-latin.woff2",
    "./app/fonts/instrument-serif-latin-400-normal.woff2",
  ]])),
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
  // Desliga o double-mount do StrictMode em dev: ele monta/desmonta o Canvas
  // do react-three-fiber duas vezes, o que perde o contexto WebGL e deixa a
  // LUA invisivel so no `next dev` (no build de producao isso nao acontece —
  // por isso ela aparecia na Vercel, mas nao localmente).
  reactStrictMode: false,
  // Fixa a raiz do workspace para o Turbopack nao subir ate o diretorio home.
  // process.cwd() e a raiz do projeto tanto local quanto no build da Vercel.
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
      {
        source: "/",
        has: [{ type: "host", value: "makeitfly.vercel.app" }],
        destination: "/comunidade",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;

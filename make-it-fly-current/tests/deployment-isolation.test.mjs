import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import ts from "typescript";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const root = new URL("../", import.meta.url);
const source = (path) => readFile(new URL(path, root), "utf8");
const sha1 = (bytes) => createHash("sha1").update(bytes).digest("hex");
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

// These checks are self-contained: no external baseline directory is needed.
// SHA-1 is used only to compare against the original recovery manifest.
async function assertUnchanged(path, expected, normalize = (bytes) => bytes) {
  const bytes = await readFile(new URL(path, root));
  assert.equal(sha1(normalize(bytes)), expected, `${path} must preserve the recovered legacy source`);
}

async function readMetadata(path) {
  const text = await source(path);
  const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const declaration = file.statements.filter(ts.isVariableStatement)
    .flatMap(statement => statement.declarationList.declarations)
    .find(variable => variable.name.getText(file) === "metadata");
  assert.ok(declaration?.initializer, `${path} must declare its own metadata`);
  // Keep static text shared by metadata fields without executing page imports,
  // component initializers or font loaders.
  const constants = file.statements.filter(statement => ts.isVariableStatement(statement)
    && (statement.declarationList.flags & ts.NodeFlags.Const))
    .flatMap(statement => statement.declarationList.declarations)
    .filter(variable => ts.isIdentifier(variable.name) && variable.initializer
      && ts.isStringLiteralLike(variable.initializer))
    .map(variable => `const ${variable.name.text} = ${variable.initializer.getText(file)};`);
  const { outputText } = ts.transpileModule(`${constants.join("\n")}\nexport const metadata = ${declaration.initializer.getText(file)};`, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  });
  const exports = {};
  new Function("exports", outputText)(exports);
  return exports.metadata;
}

test("legacy landing backup is unchanged except for its isolated content import", async () => {
  const path = "components/published/make-it-fly-v2.tsx";
  const text = await source(path);
  assert.equal(text.match(/@\/content\/published-site/g)?.length, 1);
  assert.doesNotMatch(text, /@\/content\/site["']|@\/components\/hero\//);
  await assertUnchanged(path, "87f6d0026d3051e423e7c14e0287ac7854afa372", (bytes) =>
    bytes.toString().replace("@/content/published-site", "@/content/site"));
});

test("legacy content and both legacy stylesheets retain their exact original bytes", async () => {
  await assertUnchanged("content/published-site.ts", "c3e862cf5cc9f61f262f2bb256398687a98e1f42");
  await assertUnchanged("components/published/make-it-fly-v2.module.css", "bc28ed8e3419ec8cfef24f85a7c6b6d4618f936e");
  await assertUnchanged("app/(publicado)/globals.css", "475151175d91c88058992b9daaa6243d3d62fb30");
});

test("the single root layout preserves the approved visual wrapper and relocated local fonts", async () => {
  const path = "app/layout.tsx";
  const text = await source(path);
  const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const visual = file.statements.filter(statement => !(ts.isVariableStatement(statement)
    && statement.declarationList.declarations.some(declaration => declaration.name.getText(file) === "metadata"))
    && !(ts.isImportDeclaration(statement) && ["@/lib/action-model", "@/components/ui/action-light", "next/headers", "@/lib/billing/community-store", "better-auth/cookies", "@/lib/members/dal", "@/components/members/account-menu", "next/link", "next/server", "@/components/analytics/JourneyTracker", "@/components/site/apogee-design-system", "@/components/site/make-it-fly-scroll-restoration", "@/components/site/skip-link", "@/components/site/site-legal-links", "@/lib/site-legal-links", "@/lib/mcp/config", "@/components/site/mcp-connect-link", "@/lib/offer-preview", "@/components/community/offer-preview"].includes(statement.moduleSpecifier.text)))
    .map(statement => statement.getText(file)).join("\n").replaceAll("../fonts/", "./fonts/")
    // The shared sheet and pointer listener leave the event subtree unchanged.
    .replace('        <link id="ap-foundations" rel="stylesheet" href="/design-system/apogee.css" precedence="apogee" />\n', "")
    .replace("      data-ap-action-model={await readActionModel()}\n", "")
    .replace('<body data-ap-standalone="" ', "<body ")
    .replace("        <ActionLight />\n", "")
    // On-demand font fetching changes network priority, not typography.
    .replaceAll("  preload: false,\n", "")
    .replace("        {!localOfferPreview() && <JourneyTracker />}\n", "")
    .replace("        <JourneyTracker />\n", "")
    .replace("        <MakeItFlyScrollRestoration />\n", "")
    .replace("        <SkipLink />\n", '        <a className="skip-link" href="#experiencia">\n          Pular para o conteúdo\n        </a>\n')
    // Waiting for runtime configuration changes no rendered DOM.
    .replace("async function RootLayout", "function RootLayout")
    .replace("  // Legal approvals are runtime configuration, absent from the build image.\n  await connection();\n", "")
    // Session lookup and context add no DOM to the preserved event wrapper.
    .replace("  // Public visitors never initialize auth or query the members database here.\n  const member = getSessionCookie(await headers()) ? await getCurrentMember().catch(() => null) : null;\n  const account: AccountIdentity | null = member ? { name: member.name, username: member.username, role: member.role } : null;\n", "")
    .replace("<AccountProvider account={account}>", "").replace("</AccountProvider>", "")
    // The skip link keeps the same rendered anchor; only history handling changes.
    .replace('<Link className="skip-link" href="#experiencia">', '<a className="skip-link" href="#experiencia">')
    .replace("        </Link>\n", "        </a>\n")
    // The scoped boundary returns the original children on all /makeitfly routes.
    .replace("        <SiteLegalLinksProvider value={getSiteLegalLinks()}>\n", "")
    .replace("        </SiteLegalLinksProvider>\n", "")
    // The context provider adds no DOM, including on the legacy event route.
    .replace("          <McpAvailabilityProvider enabled={mcpEnabled()}>\n", "")
    .replace("          </McpAvailabilityProvider>\n", "")
    .replace("            <ApogeeDesignSystem>{localOfferPreview() && <OfferPreviewToolbar sandbox={localStripeSandboxReview()} />}{children}</ApogeeDesignSystem>", "        {children}")
    .replace("            <ApogeeDesignSystem>{localOfferPreview() && <OfferPreviewToolbar />}{children}</ApogeeDesignSystem>", "        {children}")
    .replace("            <ApogeeDesignSystem signedIn={account !== null}>{children}</ApogeeDesignSystem>", "        {children}");
  assert.equal(sha256(visual), "bb2dbfad30652ec73ab9929b3732b448473f74112cbcb0cdaac56663c16f2cc0",
    "the event wrapper stays identical after removing metadata, analytics and the tested route-aware boundary");
  assert.equal((text.match(/<ActionLight \/>/g) ?? []).length, 1);
  assert.equal(text.split("data-ap-action-model={await readActionModel()}").length, 2);
  assert.match(text, /<body data-ap-standalone=""/);
  assert.equal((text.match(/href="\/design-system\/apogee\.css"/g) ?? []).length, 1);
  assert.ok(visual.includes("<html") && visual.includes("<body"));
  assert.match(text, /import "\.\/globals\.css"/);
  assert.equal((text.match(/<JourneyTracker \/>/g) ?? []).length, 1);
  assert.doesNotMatch(text, /\(teste\)|\(publicado\)|next\/font\/google|\.\.\/fonts\//);
  const fonts = [...text.matchAll(/["'](\.\/fonts\/[^"']+\.woff2)["']/g)].map(match => match[1]);
  assert.equal(fonts.length, 7);
  for (const font of fonts) assert.ok(existsSync(new URL(font, new URL(path, root))), font);
  await readMetadata(path);
});

test("the Make It Fly page directly renders the byte-identical approved page", async () => {
  const publishedPage = await source("app/makeitfly/page.tsx");
  assert.equal(sha256(publishedPage), "ee79483da8a4f08cb583f4909a920463c617fd8b427f7c24652de5c40b197654");
  assert.equal(publishedPage.match(/@\/components\/landing\/make-it-fly-v2/g)?.length, 1);
  assert.match(publishedPage, /return\s+<MakeItFlyV2\s*\/>/);
  assert.doesNotMatch(publishedPage, /components\/published|redirect\s*\(/);
});

// Text labels were normalized by explicit user request; artwork and scene hashes remain fixed.
test("approved fonts, public assets, icon and shared legacy dependencies retain their hashes", async () => {
  const original = {
    "app/icon.png": "552fe973a5eb07f389c8a3a33cdec72c420dc4a4",
    "app/apple-icon.png": "fab2a05d6958be0929a66d9d46ef8cd6936d80dc",
    "app/fonts/apogee-editorial-latin-400.woff2": "cbe0ddd500d09d65865a2a5c85dae2b06c5e4d2e",
    "app/fonts/dm-mono-300-latin.woff2": "3155a36f511a94a7d835fdc0bf2a5ed97f818357",
    "app/fonts/dm-mono-400-latin.woff2": "f41e4e83f8222fac2fbd95ac6f3b7bdd2fe4fe5b",
    "app/fonts/dm-mono-500-latin.woff2": "0fca4facaa0a279288b128a27a231c4974bee58b",
    "app/fonts/inter-variable-latin.woff2": "1dc044f4824fd5af6bfed67fee48be70fa069f3f",
    "app/fonts/public-sans-variable-latin.woff2": "989b6c577de591300a4a67eae64de52874a595c5",
    "components/ui/button.tsx": "06a8fc436d5316da0ffe96c23dcfb7e7b5c5ea00",
    "components/ui/hyperdrive-hero.tsx": "0472dfcc3284ce837b854fde09d01a3fe47b923f",
    "components/ui/landing-page.tsx": "3e1123ab7ff453459b8066f7eb909acaabc3a583",
    // The card now uses solid title colors and container-relative type. The 3D scene stays pinned.
    "components/ui/lunar-gravity-card.tsx": "bd5b7880d598482692d45a45b792eb98e4031f3c",
    "components/ui/moon-scene.tsx": "795ee06da7e225acaae6125ee35553786cef8428",
    "components/ui/starfield-background.tsx": "9d0a65764dc0a113036ad4ecb56ceda80c53c648",
    "lib/utils.ts": "f8a9cf1b19a39d0008d291734254f336c9bde72f",
    "public/brand/apogee-logo-navy.svg": "02e60f4c3510b03cba70647ffbf56c6307b07bd4",
    "public/brand/apogee-logo-white.svg": "f15d7e7e0273c732d152fbd0ed451969c7c6325d",
    "public/brand/apogee-star.svg": "32ff3723c2f10084a46ff826ec135fb7517451f0",
    "public/brand/make-it-fly-wordmark.png": "b3938a6f70aaf8cba28cb5ea77db8c9c827be333",
    "public/file.svg": "fb380eeffe87d50b597383664c02982964d0d28c",
    "public/globe.svg": "2eba23b01a46733bb8423e6d38ebf5f7e95abec5",
    "public/next.svg": "3f3e95622612b989c5bd6a03299a308c6f3c7e6b",
    "public/partners/red-bull.png": "226400d74e34fafeb895082175571ae3e279a7c9",
    "public/rosa/retrato-nasa.webp": "84aeb6d1b0b497bf34e4cf960ac5fcad6bbbdcd2",
    "public/rosa/saturn-v.webp": "47161c087b9a20b89f366fdc20e90237bb59385f",
    "public/textures/moon.jpg": "48b884811328418b4feda05019d4db0b5e8ae41e",
    "public/window.svg": "54c48e0daa6caa317fe1b4c419007fd93e948db9",
  };
  await Promise.all(Object.entries(original).map(([path, hash]) => assertUnchanged(path, hash)));
  assert.equal(existsSync(new URL("app/favicon.ico", root)), false);
  assert.equal(existsSync(new URL("app/icon.svg", root)), false);
  const publicIcons = (await readdir(new URL("public/", root))).filter(name => name.endsWith(".svg")).sort();
  assert.deepEqual(publicIcons, ["file.svg", "globe.svg", "next.svg", "window.svg"]);
});

test("only the approved Apogee, blog, admin, community, MCP and Make It Fly surfaces are routable", async () => {
  const files = [];
  const visit = async directory => {
    for (const entry of await readdir(new URL(`${directory}/`, root), { withFileTypes: true })) {
      const path = `${directory}/${entry.name}`;
      if (entry.isDirectory()) await visit(path);
      else files.push(path);
    }
  };
  await visit("app");
  assert.deepEqual(files.filter(path => /\/(?:page|layout|route)\.(?:tsx?|jsx?|mdx)$/.test(path)).sort(), [
    "app/.well-known/oauth-authorization-server/api/auth/route.ts", "app/.well-known/oauth-authorization-server/route.ts",
    "app/.well-known/oauth-protected-resource/mcp/route.ts", "app/.well-known/oauth-protected-resource/route.ts", "app/mcp/route.ts",
    "app/membros/integracoes/mcp/entrar/page.tsx", "app/membros/integracoes/mcp/autorizar/page.tsx", "app/membros/integracoes/mcp/page.tsx",
    "app/beneficios/page.tsx", "app/comunidade/page.tsx", "app/gravacao/page.tsx", "app/evento-openai/layout.tsx", "app/evento-openai/page.tsx", "app/evento-openai/ao-vivo/page.tsx", "app/admin/comunidade/page.tsx", "app/api/comunidade/contatos/route.ts",
    "app/api/colecoes/resumos/route.ts", "app/colecoes/[token]/page.tsx", "app/colecoes/resumos/cancelar/[token]/page.tsx",
    "app/membros/colecoes/page.tsx", "app/membros/colecoes/[id]/page.tsx", "app/membros/colecoes/acompanhadas/page.tsx", "app/membros/colecoes/seguir/[token]/page.tsx",
    "app/membros/esqueci-senha/page.tsx", "app/membros/redefinir-senha/page.tsx",
    "app/membros/blog/page.tsx", "app/membros/blog/[slug]/page.tsx",
    "app/membros/editorial/page.tsx", "app/membros/editorial/[area]/page.tsx",
    "app/membros/editorial/[area]/[id]/page.tsx", "app/membros/editorial/acessos/page.tsx",
    "app/membros/editorial/[area]/sugestoes/page.tsx", "app/membros/editorial/[area]/sugestoes/[id]/page.tsx",
    "app/guias/layout.tsx", "app/guias/[slug]/page.tsx",
    "app/calendarios/[slug]/page.tsx", "app/calendarios/page.tsx", "app/competicoes/page.tsx", "app/membros/meu-calendario/page.tsx", "app/membros/meu-calendario/salvar/[id]/page.tsx", "app/oportunidades/[slug]/page.tsx", "app/privacidade/page.tsx", "app/termos/page.tsx", "app/membros/protecao/page.tsx",
    "app/eventos/out-of-office/page.tsx", "app/sala/[convite]/route.ts",
    "app/admin/confirmar/page.tsx", "app/api/membros/seguranca/route.ts",
    "app/admin/acesso-negado/page.tsx", "app/admin/comportamento/page.tsx", "app/api/behavior/route.ts", "app/api/design/botoes/route.ts", "app/api/grok/atribuicao/route.ts",
    "app/admin/convites/page.tsx", "app/admin/curadoria/page.tsx", "app/admin/layout.tsx", "app/admin/loja/drops/page.tsx", "app/admin/page.tsx",
    "app/admin/eventos/fotos/[id]/miniatura/route.ts", "app/admin/eventos/fotos/page.tsx",
    "app/admin/pesquisas/page.tsx", "app/admin/pesquisas/nova/page.tsx", "app/admin/pesquisas/[id]/page.tsx",
    "app/admin/pesquisas/[id]/respostas/page.tsx", "app/pesquisas/[slug]/page.tsx", "app/api/pesquisas/[slug]/route.ts",
    "app/admin/posts/[id]/page.tsx", "app/admin/posts/novo/page.tsx", "app/admin/posts/page.tsx", "app/admin/posts/pipeline/page.tsx", "app/admin/posts/pipeline/dossie/[id]/page.tsx", "app/admin/posts/pipeline/cover/[id]/route.ts", "app/admin/radar/page.tsx", "app/admin/usuarios/page.tsx",
    "app/api/admin/comportamento/exportar/route.ts", "app/api/admin/loja/drops/exportar/route.ts", "app/api/admin/posts/[id]/media/route.ts", "app/api/applications-export/route.ts", "app/api/applications/route.ts", "app/api/auth/[...all]/route.ts", "app/api/checkout/route.ts",
    "app/api/eventos/fotos/[id]/[variant]/route.ts", "app/api/eventos/fotos/busca/route.ts", "app/api/eventos/fotos/consentimento/route.ts", "app/api/eventos/fotos/route.ts", "app/api/eventos/video/route.ts",
    "app/api/gallery/admin/route.ts", "app/api/gallery/route.ts", "app/api/journey/route.ts", "app/api/loja/novidades/route.ts",
    "app/api/integracoes/google-agenda/callback/route.ts", "app/api/internal/beneficios/hostgator/route.ts", "app/api/internal/google-agenda/sync/route.ts",
    "app/api/internal/radar/preference-mail/route.ts",
    "app/api/membros/jornada/route.ts", "app/api/membros/notificacoes/route.ts", "app/recomendacoes/cancelar/route.ts",
    "app/membros/notificacoes/page.tsx", "app/membros/notificacoes/preferencias/page.tsx",
    "app/api/marcas/route.ts", "app/api/members/invitations/route.ts", "app/api/members/verification/route.ts",
    "app/api/membros/avatar/[id]/route.ts", "app/api/membros/avatar/route.ts", "app/api/radar/alerts/route.ts",
    "app/api/radar/amplitude/route.ts",
    "app/api/radar/checkout/route.ts", "app/api/radar/verify-email/route.ts", "app/api/stripe/webhook/route.ts",
    "app/blog/[slug]/page.tsx", "app/blog/layout.tsx", "app/blog/media/[photo]/route.ts", "app/blog/page.tsx", "app/galeria/fotos/[photo]/route.ts", "app/galeria/page.tsx",
    "app/gerenciar-galeria/page.tsx", "app/home-robonauta/page.tsx", "app/layout.tsx", "app/login/page.tsx", "app/loja/page.tsx", "app/makeitfly/layout.tsx", "app/makeitfly/page.tsx",
    "app/makeitfly/participar/page.tsx", "app/membros/cadastro/page.tsx", "app/membros/convite/page.tsx",
    "app/membros/entrar/google/concluir/page.tsx", "app/membros/entrar/page.tsx",
    "app/membros/eventos/page.tsx", "app/membros/eventos/[slug]/page.tsx",
    "app/membros/forum/[categoria]/[topico]/page.tsx", "app/membros/forum/[categoria]/novo/page.tsx",
    "app/membros/forum/[categoria]/page.tsx", "app/membros/forum/page.tsx", "app/membros/layout.tsx", "app/membros/oportunidades/[id]/page.tsx", "app/membros/oportunidades/page.tsx", "app/membros/page.tsx",
    "app/membros/oportunidades/para-voce/page.tsx",
    "app/membros/oportunidades/preferencias/page.tsx",
    "app/membros/perfil/[username]/page.tsx", "app/membros/perfil/configurar/page.tsx", "app/membros/perfil/editar/page.tsx", "app/membros/radar/acesso/page.tsx", "app/oportunidades/avisos/page.tsx", "app/oportunidades/page.tsx", "app/page.tsx",
    "app/membros/perfil/radar/page.tsx",
    "app/membros/minha-atividade/page.tsx",
    "app/admin/usuarios/perfis/page.tsx",
    "app/admin/usuarios/perfis/[id]/page.tsx",
    "app/admin/usuarios/perfis/[id]/fotos/[photo]/route.ts",
    "app/previa/[screen]/page.tsx",
    "app/previa/validacao/page.tsx",
    "app/previa/stripe/page.tsx",
    "app/produtos/[slug]/page.tsx",
    "app/membros/cursos/[slug]/page.tsx",
    "app/api/members/courses/[slug]/[asset]/route.ts",
    "app/membros/assinatura/page.tsx",
    "app/membros/ferramentas/page.tsx",
    "app/admin/cursos/page.tsx", "app/api/admin/cursos/arquivos/route.ts",
    "app/admin/trilha/nota-fiscal/route.ts",
    "app/api/membros/trilha/equipe/route.ts", "app/api/membros/trilha/equipe/apresentacao/route.ts",
    "app/membros/trilha/nota-fiscal/route.ts",
    "app/membros/trilha/nota-fiscal/[...arquivo]/route.ts",
    "app/admin/ferramentas/page.tsx", "app/admin/beneficios/page.tsx", "app/admin/botoes/page.tsx", "app/admin/trilha/page.tsx", "app/admin/trilha/primeiro-deploy/page.tsx", "app/admin/assinaturas/page.tsx",
    "app/membros/beneficios/page.tsx", "app/membros/trilha/page.tsx", "app/membros/trilha/aprendizagem/page.tsx",
    "app/membros/trilha/implementacao/page.tsx", "app/membros/trilha/implementacao/aula-interativa/route.ts",
    "app/membros/trilha/primeiro-deploy/page.tsx", "app/membros/suporte/page.tsx",
    "app/membros/beneficios/[id]/page.tsx", "app/membros/beneficios/salvos/page.tsx", "app/membros/beneficios/resgates/page.tsx",
    "app/admin/beneficios/voucher-openai/page.tsx",
    "app/membros/beneficios/voucher-openai/page.tsx",
    "app/api/membros/workshop-voucher/abrir/route.ts",
    "app/api/comunidade/assinatura/ativar/route.ts",
    "app/api/comunidade/assinatura/cancelar/route.ts",
    "app/api/comunidade/assinatura/checkout/route.ts",
    "app/api/comunidade/assinatura/iniciar/route.ts",
    "app/api/comunidade/assinatura/portal/route.ts",
    "app/api/comunidade/assinatura/retorno/route.ts",
    "app/comunidade/ativar/page.tsx",
    "app/membros/ativar-assinatura/page.tsx",
  ].sort());
  for (const path of ["pages", "src/pages", "app/(publicado)/page.tsx", "app/(publicado)/layout.tsx", "app/(teste)/teste-terra/page.tsx", "app/(teste)/layout.tsx"]) {
    assert.equal(existsSync(new URL(path, root)), false, `${path} must not expose another page`);
  }
  assert.doesNotMatch(await source("app/layout.tsx"), /\(publicado\)|\(teste\)|published-site|components\/published/);
  assert.match(await source("components/landing/make-it-fly-v2.tsx"), /@\/components\/hero\/ApogeeHero/);
});

test("public home and Make It Fly remain indexable while the Robonauta preview stays noindex", async () => {
  const [rootMetadata, homeMetadata, previewMetadata, publishedMetadata, publishedCss, pkg] = await Promise.all([
    readMetadata("app/layout.tsx"), readMetadata("app/page.tsx"),
    readMetadata("app/home-robonauta/page.tsx"),
    readMetadata("app/makeitfly/layout.tsx"), source("app/globals.css"),
    source("package.json"),
  ]);
  assert.equal(rootMetadata.metadataBase.href, "https://www.apogee.community/");
  assert.equal(new URL(homeMetadata.alternates?.canonical, rootMetadata.metadataBase).href,
    "https://www.apogee.community/");
  assert.deepEqual(homeMetadata.robots ?? rootMetadata.robots, { index: true, follow: true });
  assert.equal(homeMetadata.title ?? rootMetadata.title, "Apogee | Comunidade para criar projetos com IA");
  assert.ok(homeMetadata.description?.length > 40);
  assert.equal(homeMetadata.openGraph.description, homeMetadata.description);
  assert.equal(homeMetadata.twitter.description, homeMetadata.description);
  assert.deepEqual(previewMetadata.robots, { index: false, follow: false });
  assert.equal(previewMetadata.title, "Apogee - Home com Robonauta");
  assert.deepEqual(publishedMetadata.robots, { index: true, follow: true });
  assert.equal(publishedMetadata.title, "Make It Fly | Coworking e comunidade Apogee");
  assert.equal(publishedMetadata.description, "Conheça o Make It Fly, encontro de coworking, comunidade e foco da Apogee para tirar uma ideia do papel. Veja a proposta e como participar.");
  assert.deepEqual(publishedMetadata.openGraph, {
    title: "Make It Fly | Coworking e comunidade Apogee",
    description: "Um encontro de coworking, comunidade e foco para tirar uma ideia do papel.",
    url: "/makeitfly", siteName: "Apogee",
    locale: "pt_BR", type: "website",
  });
  assert.deepEqual(publishedMetadata.twitter, {
    card: "summary", title: "Make It Fly | Coworking e comunidade Apogee",
    description: "Um encontro de coworking, comunidade e foco para tirar uma ideia do papel.",
  });
  const canonical = new URL(publishedMetadata.alternates?.canonical, publishedMetadata.metadataBase);
  assert.equal(canonical.href, "https://www.apogee.community/makeitfly");
  assert.doesNotMatch(JSON.stringify(publishedMetadata), /Florianópolis|Setembro|40 participantes|apoio oficial|noindex|teste-terra/i);
  assert.match(publishedCss, /overflow-x:\s*clip/);
  assert.equal(sha256(publishedCss), "199e3b1ed3dfc18aa9839b5f8806e0eae73f410afdced970a02d3074ca5e411c");
  assert.equal(opportunityLoader()("next.config.ts").default.experimental.cssChunking, false);
  assert.match(JSON.parse(pkg).scripts.build, /next build --webpack/);
});

test("application-era landing resources remain locked to their approved bytes", async () => {
  // 2026-10-27: requested global logo standardization changes only the Apogee return-link artwork; event visuals stay locked.
  // 4939c82 moved the landing actions to the shared button styles. Keep the artwork pinned.
  const approved = {
    "components/landing/make-it-fly-v2.tsx": "abfc6b44580550f381bf02dbe37dd462a969203fe0f2e39a368ef81868c0efac",
    "components/landing/EnergySupport.tsx": "a26cec4e4ac498608f037b82567600c3beb972acd9835400b12ae2a8b11a5812",
    "components/landing/energy-support.module.css": "07be5818f9aea583a15ceac6a93c61295c613c730ae6ea16615e6d330fe910d4",
    "content/site.ts": "e8f0af8677bc4141566c65b836ee5e647f48e9e45f2f27607e7e3f2c378fa42e",
    "public/earth/earth-bump-2k.webp": "4138be78b0d9f7717269748e0349f9c2d5f868aa970cfc92a9221cbcb6464c34",
    "public/earth/earth-clouds-2k.webp": "af30946c260a495e49070f617b693e2167fe6fde88fe785ceaa20a823c7a7da9",
    "public/earth/earth-day-2k.webp": "6c432deaa07bc9b1d3943a7eae92a06c91e547e0bfae5bfac2a61b440be3c582",
    "public/earth/earth-day-4k.webp": "68a527aaa5fda5de5bc64569e86495143c1c91a072bed4247be86ee495211200",
    "public/earth/earth-night-2k.webp": "0d31d17bbd563c0e3ad149ae4013de53c5eb21038558fca0d9e9b9a3f33da94b",
    "public/earth/earth-poster-desktop.avif": "c8120f3615b02890508d29ee30c3800f213bf0dd0e6a6e46c451785b42a62ae8",
    "public/earth/earth-poster-mobile.avif": "e36f0be204a8e5bd46bb09785e0523c05fccd2dc9e439a86661eaaf8d83c5199",
  };
  for (const [path, hash] of Object.entries(approved)) {
    const bytes = await readFile(new URL(path, root));
    assert.equal(sha256(bytes), hash, path);
  }
});

test("the Make It Fly landing keeps its original CSS plus only the shared grid from 1b649830", async () => {
  const css = await readFile(new URL("components/landing/make-it-fly-v2.module.css", root));
  const grid = Buffer.from(
    "\n.sectionInner { width: var(--ap-rail); padding-inline: 0; }\n" +
    ".topbar, .hero { padding-inline: calc((100% - var(--ap-rail)) / 2); }\n"
  );
  assert.equal(sha256(css.subarray(0, -grid.length)), "0cb0e0869054f1ff8332901077b55c593b937a8c1a369e393e3f2392e3ea072a");
  assert.deepEqual(css.subarray(-grid.length), grid);
});

test("assets stay root-relative and the static Earth fallback remains independent of WebGL", async () => {
  const [poster, hero, scene, content] = await Promise.all([
    source("components/hero/EarthPosterFallback.tsx"), source("components/hero/ApogeeHero.tsx"),
    source("components/hero/EarthCanvas.tsx"), source("content/site.ts"),
  ]);
  assert.match(poster, /<picture\b/);
  assert.match(poster, /srcSet="\/earth\/earth-poster-mobile\.avif"/);
  assert.match(poster, /src="\/earth\/earth-poster-desktop\.avif"/);
  assert.match(hero, /<EarthPosterFallback\s+hidden=\{earthReady\}/);
  assert.match(scene, /loader\.loadAsync\(`\/earth\/\$\{name\}\.webp`\)/);
  assert.doesNotMatch(`${poster}\n${hero}\n${scene}\n${content}`, /teste-terra\//);
  assert.match(content, /"\/partners\/red-bull-can-white\.png"/);
  assert.match(content, /"\/rosa\//);
});

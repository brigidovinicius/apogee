import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("institutional shell is reused by the first public and member routes", async () => {
  const [home, preview, homeContent, opportunities, membersLayout, header, footer] = await Promise.all([
    source("app/page.tsx"),
    source("app/home-robonauta/page.tsx"),
    source("components/home/apogee-home.tsx"),
    source("app/oportunidades/page.tsx"),
    source("app/membros/layout.tsx"),
    source("components/site/site-header.tsx"),
    source("components/site/site-footer.tsx"),
  ]);

  assert.match(home, /import \{ EditorialHome \} from "@\/components\/home\/editorial-home"/);
  assert.match(home, /<EditorialHome \/>/);
  for (const route of [preview]) {
    assert.match(route, /import \{ ApogeeHome \} from "@\/components\/home\/apogee-home"/);
    assert.match(route, /<ApogeeHome \/>/);
  }

  const editorial = await source("components/home/editorial-home.tsx");
  assert.match(editorial, /<CreationScene \/>/);
  assert.match(editorial, /<McpConnectionStrip\b/);
  assert.match(editorial, /member \? "\/membros" : "\/membros\/cadastro"/);
  assert.match(editorial, /!member && <Link data-ap-button="secondary" href=\{COMMUNITY_PLANS_PATH\}[^>]+>Comparar planos/);
  assert.match(editorial, /member \? "Minha comunidade" : actionLabels\.register/);
  assert.match(editorial, /data-ap-button="primary"[^>]*href=\{entryHref\}/);
  assert.doesNotMatch(editorial, /Fazer Parte|COMMUNITY_SIGNUP_PATH/);
  assert.doesNotMatch(editorial, /href="\/calendarios\/hackathons"|href="\/comunidade#trilha"/);
  assert.match(editorial, /\/loja#title-\$\{product\.slug\}/);
  const scene = await source("components/home/creation/creation-scene.tsx");
  assert.doesNotMatch(scene, /data-pause|Ativar movimento|Pausar movimento|O próximo salto é seu/);
  assert.match(scene, /data-star=""[\s\S]*data-ap-signature=""[^>]*>Building<br \/>the future<\/span>/);
  assert.doesNotMatch(editorial, /HomeRadar|CommunityResourceCards|href="#radar"|Sem cartão|href="\/blog"/);
  assert.match(editorial, /<main id="experiencia" tabIndex=\{-1\}>/);
  assert.doesNotMatch(editorial, /^["']use client["']|DEMO_OPPORTUNITIES|localStorage|Prévia local/);
  const earth = await source("components/home/earth-radar/earth-radar-preview.tsx");
  assert.match(earth, /<SiteFooter \/>/);
  assert.match(earth, /<main id="experiencia" tabIndex=\{-1\}>/);
  assert.doesNotMatch(earth, /DEMO_OPPORTUNITIES|localStorage|Prévia local/);

  for (const route of [editorial, homeContent, opportunities]) {
    assert.match(route, /<SiteHeader/);
    assert.match(route, /<SiteFooter/);
  }
  assert.match(membersLayout, /<SiteHeader current="members" compact/);
  assert.match(membersLayout, /aria-label="Ajuda e termos"/);
  assert.match(membersLayout, /href="\/privacidade"/);
  assert.match(membersLayout, /href="\/termos"/);

  assert.match(homeContent, /<SiteHeader current="home" tone="light" \/>/);
  assert.match(homeContent, /<Robonauta \/>/);
  assert.match(homeContent, /<main id="experiencia" tabIndex=\{-1\}>/);
  assert.doesNotMatch(homeContent, /^["']use client["']/);

  assert.match(header, /<SiteMobileNavigation>/);
  assert.match(footer, /aria-label="Navegação do rodapé"/);
  assert.match(opportunities, /memberHref=\{memberRadarLoginHref\(params\)\}/);
});

test("shell keeps keyboard focus and mobile motion behavior in shared styles", async () => {
  const styles = await source("components/site/site-shell.module.css");

  assert.match(styles, /\.header a:focus-visible/);
  const actions = await source("public/design-system/apogee.css");
  assert.match(await source("components/site/site-mobile-navigation.tsx"), /<summary data-ap-button="secondary" aria-controls=/);
  assert.match(actions, /\[data-ap-button\][^{]*:focus-visible\s*\{[^}]*outline: var\(--ap-focus-width\) solid var\(--ap-focus\)/);
  assert.match(actions, /--ap-focus-width: 3px;/);
  assert.match(styles, /@media \(max-width: 700px\)/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(styles, /--apogee-control-min-height/);
});

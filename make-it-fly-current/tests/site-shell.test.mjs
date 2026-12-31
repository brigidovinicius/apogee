import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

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
  assert.doesNotMatch(editorial, /COMMUNITY_SIGNUP_PATH/);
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

test("home pairs Conhecer a comunidade with the offer and Minha comunidade with the paid member workspace", async () => {
  const empty = () => null;
  const member = { id: "demo", role: "member" };
  const lookups = [];
  let session, access, cookie;
  const load = opportunityLoader({
    "next/headers": { headers: async () => new Headers() },
    "better-auth/cookies": { getSessionCookie: () => cookie },
    "@/lib/members/dal": { getCurrentMember: async () => {
      assert.ok(cookie);
      return session;
    } },
    "@/lib/billing/community-store": { communityAccess: async (id, live) => {
      lookups.push([id, live]);
      if (access instanceof Error) throw access;
      return access;
    } },
    "@/components/site/site-header": { SiteHeader: empty },
    "@/components/site/site-footer": { SiteFooter: empty },
    "@/components/site/mcp-connect-link": { McpConnectionStrip: empty },
    "@/components/site/red-bull-support": { RedBullSupport: empty },
    "./collection-carousel": { BenefitsCarousel: empty, CollectionCarousel: ({ children }) => children },
    "./creation/creation-scene": { CreationScene: empty },
    "@/lib/store/products": { products: [
      { slug: "camiseta", name: "Camiseta", photos: [{ src: "/sample.webp", alt: "Camiseta", width: 320, height: 240 }] },
    ] },
    "next/image": { default: empty, __esModule: true },
  });
  const { EditorialHome } = load("components/home/editorial-home.tsx");
  for (const [token, account, plan, destination] of [
    [null, null, null, "/comunidade"],
    ["expired", null, null, "/comunidade"],
    ["valid", member, { active: false, requiresEmailVerification: false }, "/comunidade"],
    ["valid", member, { active: true }, "/membros"],
    ["valid", member, { active: false, requiresEmailVerification: true }, "/membros"],
    ["valid", { ...member, role: "admin" }, { active: false }, "/comunidade"],
    ["valid", { ...member, role: "admin" }, { active: true }, "/membros"],
    ["valid", member, new Error("unavailable"), "/comunidade"],
  ]) {
    cookie = token;
    session = account;
    access = plan;
    const html = renderToStaticMarkup(await EditorialHome());
    assert.deepEqual(lookups.splice(0), plan ? [[member.id, process.env.STRIPE_MODE !== "test"]] : []);
    assert.match(html, /<a data-ap-button="secondary" href="\/loja#title-camiseta" aria-label="Ver peça · Camiseta">Ver peça/);
    const intro = html.split('aria-labelledby="home-title"')[1].split("</section>")[0];
    const primary = intro.match(/<a [^>]*data-ap-button="primary"[^>]*>([^<]*)/);
    assert.ok(primary, `missing community button for ${token}`);
    assert.equal(primary[1].trim(), destination === "/membros" ? "Minha comunidade" : "Conhecer a comunidade");
    assert.ok(primary[0].includes(`href="${destination}"`), primary[0]);
    assert.equal(intro.includes('href="/comunidade#planos">Comparar planos'), !account);
  }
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

test("the first choice reserves its measured height and releases it when dismissed", (t) => {
  const load = opportunityLoader({
    react: { useState: () => [false, () => {}], useSyncExternalStore: () => "ask" },
    "next/navigation": {}, "./behavior-client": {}, "./cta-observer": {}, "./grok-behavior": {},
  });
  const { BehaviorPreferences } = load("components/analytics/BehaviorTracker.tsx");
  assert.equal(BehaviorPreferences({}).props.ref, undefined);
  let resize, disconnected = false;
  const previous = { window: globalThis.window, ResizeObserver: globalThis.ResizeObserver };
  t.after(() => {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[name];
      else globalThis[name] = value;
    }
  });
  globalThis.window = Object.assign(new EventTarget(), { innerHeight: 568 });
  globalThis.ResizeObserver = class {
    constructor(callback) { resize = callback; }
    observe() {}
    disconnect() { disconnected = true; }
  };
  const values = new Map();
  const style = { setProperty: values.set.bind(values), removeProperty: values.delete.bind(values) };
  const buttons = { offsetHeight: 44 };
  const panel = {
    ownerDocument: { body: { style } }, offsetHeight: 109,
    querySelector: name => name === "summary" ? { offsetHeight: 44 } : buttons,
    toggleAttribute(name, enabled) { this[name] = enabled; },
  };
  const unmount = BehaviorPreferences({ docked: true }).props.ref(panel);
  assert.equal(values.get("--ap-notice-height"), "109px");
  panel.offsetHeight = 255;
  resize();
  assert.equal(values.get("--ap-notice-height"), "255px");
  assert.equal(panel["data-inline"], false);
  buttons.offsetHeight = 230;
  resize();
  assert.equal(panel["data-inline"], true);
  window.innerHeight = 844;
  window.dispatchEvent(new Event("resize"));
  assert.equal(panel["data-inline"], false);
  unmount();
  window.dispatchEvent(new Event("resize"));
  assert.equal(values.size, 0);
  assert.ok(disconnected);
});

test("both dropdowns reserve only a fixed notice and keep all links scrollable", async () => {
  const consent = await source("components/analytics/behavior.module.css");
  const shell = await source("components/site/site-shell.module.css");
  assert.match(consent, /@media \(min-height: 34rem\)[\s\S]*?body\):has\(\.panel\[data-docked\]:not\(\[data-inline\]\)\)\s*\{\s*--ap-fixed-notice: var\(--ap-notice-height,/);
  assert.match(shell, /\.mobileNavigation nav, \.moreNavigation nav\s*\{[^}]*--menu-space[^}]*- var\(--ap-fixed-notice, 0px\)[^}]*overflow-y: auto/);
});

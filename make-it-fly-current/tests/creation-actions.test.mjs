import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const folder = "components/home/creation/";
const css = read(folder + "creation-scene.module.css");
const buttons = read("public/design-system/apogee.css");

test("the star is an inline illustration with a transparent, keyboard accessible target", () => {
  const images = ["human", "bronze-index", "bronze-palm"];
  const load = opportunityLoader({
    "./motion": { startHands: "" },
    "next/image": ({src, alt, crossOrigin}) => createElement("img", {src:src.src, alt, crossOrigin}),
    ...Object.fromEntries(images.map(name => ["@/public/media/creation/" + name + ".webp", {src:"/assets/" + name + ".webp"}])),
  });
  const html = renderToStaticMarkup(createElement(load(folder + "creation-scene.tsx").CreationScene));
  assert.match(html, /<button[^>]+aria-label="[^"]+estrela[^"]*"[^>]+data-star=""[^>]*><span data-star-mark=""><svg/);
  assert.equal(html.match(/<img /g)?.length, 3);
  for (const name of images) {
    const file = "/assets/" + name + ".webp";
    assert.ok(html.includes('src="' + file + '"'));
    assert.ok(html.includes('url(&quot;' + file + '&quot;)'));
  }
  assert.equal(html.match(/<img [^>]*crossOrigin="anonymous"/gi)?.length, 3);
  assert.doesNotMatch(html + css, /machine\.webp|apogee-star\.svg|\.wave\b|\.halo\b/);
  assert.match(css, /\.stage \.star \{[^}]*border-radius: 0;[^}]*background: transparent;[^}]*box-shadow: none;/);
  assert.match(css, /\.star:focus-visible/);
  assert.match(buttons, /:where\(button, summary\):where\(:not\([^)]*\[data-star\]/);
});

test("loading the page alone does not start the WebGL enhancement", () => {
  const motion = read(folder + "motion.ts");
  assert.match(motion, /if \(interactive && !requestedMaterial\) prepareLight\(\)/);
  assert.doesNotMatch(motion, /requestIdleCallback|setTimeout\(prepareLight/);
  assert.match(css, /prefers-reduced-motion: no-preference[^{}]*\{\s*\.stage\[data-texture\] \.fissures/);
});

test("public and private actions share size, shape and wrapping, including both community plans", () => {
  assert.match(buttons, /--ap-control-height: max\(44px, 2.75rem\)/);
  assert.match(buttons, /min-inline-size: var\(--ap-control-height\)/);
  assert.match(buttons, /font: var\(--ap-action-font, var\(--ap-control-font\)\)/);
  assert.match(buttons, /white-space: normal;\s*overflow-wrap: anywhere/);
  assert.equal(read("components/community/community-plans.tsx").match(/data-ap-size="large"/g)?.length, 2);
  assert.doesNotMatch(read("app/membros/trilha/implementacao/team.module.css"), /--ap-secondary-fill:\s*transparent/);
  assert.match(read("components/site/share-button.tsx"), /data-ap-button="secondary"/);
  assert.match(read("components/admin/behavior-filters.tsx"), /data-ap-button="primary"/);
});

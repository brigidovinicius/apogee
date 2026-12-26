import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const sheet = name => readFileSync(new URL("../public/design-system/" + name + ".css", import.meta.url), "utf8");
const tokens = new Map([...sheet("apogee").matchAll(/--ap-([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value]));
function color(name, theme) {
  const resolve = value => value.replace(/var\(--ap-([\w-]+)\)/g, (_, ref) => resolve(tokens.get(ref)));
  const value = resolve(tokens.get(name));
  const pair = value.match(/^light-dark\((#[\da-f]{6}),\s*(#[\da-f]{6})\)$/i);
  const hex = pair ? pair[theme === "light" ? 1 : 2] : value;
  assert.match(hex, /^#[\da-f]{6}$/i, name + " needs an opaque color");
  return hex;
}
function luminance(hex) {
  const [r, g, b] = hex.slice(1).match(/../g).map(pair => {
    const channel = parseInt(pair, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

for (const theme of ["light", "dark"]) {
  test("button fill and label contrast on " + theme + " surfaces", () => {
    for (const state of ["primary-fill", "primary-hover", "primary-pressed", "secondary-fill", "secondary-hover", "secondary-pressed", "checkout-fill", "checkout-hover", "checkout-pressed", "destructive", "destructive-hover", "destructive-pressed"]) {
      const fill = color(state, theme);
      const ink = color(state.split("-")[0] + "-ink", theme);
      assert.ok(contrast(fill, ink) >= 4.5, state + " label");
      for (const surface of ["canvas", "section", "surface", "frost", "card-fill"]) {
        assert.ok(contrast(fill, color(surface, theme)) >= 3, state + " on " + surface);
      }
    }
  });
}

test("community cards and plan controls use the shared secondary fill", () => {
  for (const css of [sheet("apogee"), sheet("interface"), sheet("identidade")]) {
    for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!/data-ap-button=["']?secondary/.test(selectors)) continue;
      assert.doesNotMatch(body, /background(?:-color)?:\s*(?:transparent|var\(--ap-(?:surface|canvas|section|frost|card-fill)\))/);
    }
  }
  assert.match(sheet("interface"), /benefits_card__[^{}]*a:not\(:where\(\[data-ap-button\], \[data-ap-chip\]\)\)/);
  assert.match(sheet("apogee"), /\[data-ap-button=secondary\][^{]*\{[^}]*background:\s*var\(--ap-secondary-fill\)/);
});

test("the member payment button follows its card theme, independent of the public annual plan", () => {
  assert.doesNotMatch(sheet("identidade"), /subscription_annualCard__[^{}]*data-ap-button="checkout"/);
});

test("local link colors preserve button labels and fixed navy sections use dark controls", () => {
  const css = path => readFileSync(new URL("../" + path + ".module.css", import.meta.url), "utf8");
  const benefits = css("components/benefits/benefits");
  assert.match(benefits, /\.textLink,\.back,[^{}]*:not\(:where\(\[data-ap-button\], \[data-ap-chip\]\)\)/);
  assert.match(css("app/privacidade/privacy"), /\.page\s*\{[^}]*color-scheme:\s*dark/);
  assert.match(css("components/opportunities/opportunities"), /\.noticePage\s*\{[^}]*color-scheme:\s*dark/);
  assert.match(css("components/gallery/gallery"), /\.gallerySection\s*\{[^}]*color-scheme:\s*dark/);
});

test("fixed surfaces keep their button scheme regardless of the device theme", () => {
  const css = path => readFileSync(new URL("../" + path + ".module.css", import.meta.url), "utf8");
  assert.match(css("components/opportunities/calendar"), /\.page\s*\{[^}]*color-scheme:\s*light/);
  assert.match(css("components/gallery/gallery"), /\.page\s*\{[^}]*color-scheme:\s*light/);
  assert.match(css("app/membros/trilha/implementacao/setup"), /\.stage\s*\{[^}]*color-scheme:\s*dark/);
  assert.match(css("components/members/locked-member-area"), /\.notice\s*\{[^}]*color-scheme:\s*dark/);
  assert.match(sheet("interface"), /header\[data-tone\] nav a:not\(\[data-ap-button\]\)/);
  assert.doesNotMatch(css("components/home/journal-home"), /\.integrationStrip button\s*\{[^}]*background:/);
});

for (const theme of ["light", "dark"]) {
  test("glass tints preserve text and edge contrast in " + theme, () => {
    for (const role of ["secondary", "chip", "icon", "disclosure"]) {
      assert.ok(contrast(color("glass-ink", theme), color("glass-" + role, theme)) >= 4.5);
    }
    for (const layer of ["canvas", "section", "surface", "frost"]) {
      assert.ok(contrast(color("glass-edge", theme), color(layer, theme)) >= 3);
    }
    const [r, g, b] = color("checkout-fill", theme).slice(1).match(/../g).map(value => parseInt(value, 16));
    assert.ok(g > r && g > b);
  });
}

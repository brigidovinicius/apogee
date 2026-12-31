import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const read = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const { stepCard } = opportunityLoader()("components/home/benefit-scroll.ts");

test("benefits scroll one snap at a time and release on the partial last card", () => {
  for (const limit of [560, 1244]) {
    const row = {
      children: [0, 330, 660, 990, 1320].map(offsetLeft => ({ offsetLeft })),
      clientWidth: 1640 - limit,
      scrollWidth: 1640,
      scrollLeft: 0,
      scrollTo({ left }) { this.scrollLeft = left; },
    };
    const positions = [0, 330, 660, 990].filter(x => x < limit).concat(limit);
    for (const target of positions.slice(1).concat(limit)) {
      stepCard(row, 1);
      assert.equal(row.scrollLeft, target);
    }
    for (const target of positions.slice(0, -1).reverse().concat(0)) {
      stepCard(row, -1);
      assert.equal(row.scrollLeft, target);
    }
  }
});

test("both pixel fields meet the signature and the benefits in the same ink", () => {
  const palette = read("public/design-system/apogee.css");
  const fill = palette.match(/--ap-ultramarine: (#[a-f0-9]{6});/)[1];
  for (const [name, columns] of [["land", 45], ["mobile", 13]]) {
    const artwork = read("public/design-system/estudo/" + name + ".svg");
    assert.ok(artwork.includes('viewBox="0 0 ' + columns * 32 + ' 768"'));
    assert.ok(artwork.toLowerCase().includes('fill="' + fill + '"'));
    assert.doesNotMatch(artwork, /<script|href="https?:/);
  }
  assert.match(read("components/home/creation/creation-scene.module.css"), /\.creditBand::before\s*\{[^}]*var\(--ap-ultramarine\)/);
  assert.match(read("public/design-system/identidade.css"), /#comunidade\s*\{[^}]*var\(--ap-ultramarine\)/);
});

test("an unavailable canvas context never blocks the hand animation", () => {
  const { pixelField } = opportunityLoader()("components/home/creation/pixels.ts");
  const old = globalThis.document;
  try {
    const canvas = { getContext() { return null; } };
    globalThis.document = { createElement() { return canvas; } };
    assert.equal(pixelField(canvas, assert.fail, new AbortController().signal), undefined);
  } finally {
    if (old === undefined) delete globalThis.document;
    else globalThis.document = old;
  }
});

test("a fragment settling 3 px beyond the center still takes one touch per step", () => {
  const { watchBenefitGestures } = opportunityLoader()("components/home/benefit-scroll.ts");
  const listeners = {};
  const overrides = {
    window: {
      innerHeight: 840, scrollY: 713, location: { hash: "#comunidade" },
      matchMedia: () => ({ matches: false, addEventListener() {} }),
      addEventListener(name, fn) { listeners[name] = fn; },
      scrollTo({ top }) { this.scrollY = top; },
    },
    innerHeight: 840, document: { body: {} }, Element: class {},
    ResizeObserver: class { observe() {} disconnect() {} },
  };
  const originals = Object.keys(overrides).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]);
  Object.assign(globalThis, overrides);
  const panel = { id: "comunidade", getBoundingClientRect: () => ({ top: 157 }) };
  panel.firstElementChild = panel;
  const row = {
    getBoundingClientRect: () => ({ top: 257, bottom: 677, height: 420 }),
    children: [0, 300, 600].map(offsetLeft => ({ offsetLeft })),
    scrollWidth: 900, clientWidth: 300, scrollLeft: 0,
    scrollTo({ left }) { this.scrollLeft = left; },
  };
  let unwatch;
  try {
    unwatch = watchBenefitGestures(row, panel);
    for (const expected of [300, 600, 600]) {
      let consumed = false;
      const gesture = clientY => ({
        target: null, touches: [{ clientX: 80, clientY }],
        cancelable: true, preventDefault() { consumed = true; },
      });
      const before = row.scrollLeft;
      listeners.touchstart(gesture(540));
      listeners.touchmove(gesture(490));
      listeners.touchmove(gesture(415));
      listeners.touchend();
      assert.equal(row.scrollLeft, expected);
      assert.equal(consumed, before < 600);
    }
  } finally {
    unwatch?.();
    for (const [key, old] of originals) {
      if (old) Object.defineProperty(globalThis, key, old);
      else delete globalThis[key];
    }
  }
});

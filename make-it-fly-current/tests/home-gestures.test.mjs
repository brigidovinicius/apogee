import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const { benefitStartupScript, watchBenefitGestures } = opportunityLoader()("components/home/benefit-scroll.ts");

// The row is centered at document Y=700. The final snap is a partial card.
function gallery(t, { reduced = false, smooth = false, height = 800, early = false, reload = false } = {}) {
  const win = new EventTarget();
  const row = new EventTarget();
  let now = 10000;
  const calls = [];
  Object.assign(win, {
    scrollY: 700, innerHeight: height, location: { pathname: "/", search: "", hash: "" },
    history: { state: { route: "home" }, scrollRestoration: "auto", replaceState(state) { this.state = state; } },
    requestAnimationFrame(callback) { this.frame = callback; },
    matchMedia: () => Object.assign(new EventTarget(), { matches: reduced }),
    scrollTo({ top }) { this.scrollY = top; },
  });
  Object.assign(row, {
    getBoundingClientRect: () => ({ top: 900 - win.scrollY, bottom: 1350 - win.scrollY, height: 450 }),
    children: [0, 300, 600, 900].map(offsetLeft => ({ offsetLeft })),
    scrollLeft: 0, scrollWidth: 1200, clientWidth: 400,
    scrollTo({ left, behavior }) {
      if (behavior !== "instant") calls.push(left);
      if (!smooth || behavior === "instant") this.scrollLeft = left;
    },
  });
  const panel = { id: "comunidade", getBoundingClientRect: () => ({ top: 850 - win.scrollY }) };
  panel.firstElementChild = panel;
  const mocks = {
    window: win, innerHeight: height, document: { body: {}, readyState: reload ? "interactive" : "complete" }, Element: class {},
    ResizeObserver: class { observe() {} disconnect() {} },
  };
  for (const [key, value] of Object.entries(mocks)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    globalThis[key] = value;
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original);
      else delete globalThis[key];
    });
  }
  t.mock.method(performance, "now", () => now);
  if (reload) t.mock.method(performance, "getEntriesByType", () => [{ type: "reload" }]);
  let cleanup;
  function hydrate() { cleanup = watchBenefitGestures(row, panel); }
  if (early) {
    win.history.state = null;
    win.scrollY = 0;
    panel.querySelector = selector => selector === "#home-benefits-track" ? row : null;
    mocks.document.currentScript = { parentElement: panel };
    runInNewContext(benefitStartupScript(), { ...mocks, AbortController, performance });
  } else hydrate();
  function dispose() { cleanup?.(); }
  t.after(dispose);
  function emit(type, props = {}) {
    const event = Object.assign(new Event(type, { cancelable: true }), props);
    return !win.dispatchEvent(event);
  }
  function wheel(deltaY, dt = 200, options = {}) {
    now += dt;
    return emit("wheel", { deltaY, deltaX: 0, deltaMode: 0, ...options });
  }
  function touch(type, x, y) {
    return emit(type, { touches: x == null ? [] : [{ clientX: x, clientY: y }] });
  }
  return { win, row, calls, emit, wheel, touch, hydrate, dispose, advance(ms) { now += ms; } };
}

test("the first wheel reaches the gallery before hydration and both ends release", t => {
  const { win, row, wheel, calls, hydrate, dispose, emit } = gallery(t, { early: true, reduced: true });
  assert.equal(wheel(1400), true);
  assert.equal(win.scrollY, 700);
  assert.equal(row.scrollLeft, 0);
  for (const dir of [1, -1]) {
    for (let i = 0; i < 3; i++) assert.equal(wheel(dir * 120), true);
    assert.equal(wheel(dir * 120), false);
  }
  assert.deepEqual(calls, [300, 600, 800, 600, 300, 0]);
  win.history.state = { route: "home" };
  hydrate();
  win.history.state = null;
  win.location.hash = "#eventos";
  emit("hashchange");
  assert.deepEqual(win.history.state, { route: "home" });
  dispose();
  assert.equal(wheel(120), false);
});

test("a gesture during reload wins over the old position only until the first frame after pageshow", t => {
  const { win, wheel, hydrate, emit } = gallery(t, { early: true, reload: true });
  assert.equal(win.history.scrollRestoration, "auto");
  assert.equal(wheel(80), false);
  assert.equal(win.history.scrollRestoration, "auto");
  assert.equal(wheel(1250), true);
  hydrate();
  emit("pageshow");
  assert.equal(win.history.scrollRestoration, "manual");
  assert.equal(win.scrollY, 700);
  win.frame();
  assert.equal(win.history.scrollRestoration, "auto");
});

test("leaving early restores the original history policy without overriding a manual setting", t => {
  const { win, emit, hydrate, dispose } = gallery(t, { early: true, reload: true });
  hydrate();
  emit("keydown", { key: "PageDown" });
  assert.equal(win.history.scrollRestoration, "manual");
  emit("pagehide");
  assert.equal(win.history.scrollRestoration, "auto");
  win.history.scrollRestoration = "manual";
  emit("keydown", { key: "PageDown" });
  dispose();
  assert.equal(win.history.scrollRestoration, "manual");
});

test("hydration preserves a moving card, the wheel burst and a quick reversal", t => {
  const { win, row, calls, wheel, hydrate } = gallery(t, { early: true, smooth: true });
  assert.equal(wheel(950), true);
  assert.equal(wheel(160), true);
  row.scrollLeft = 100;
  hydrate();
  assert.equal(wheel(100, 30), true);
  assert.deepEqual(calls, [300]);
  assert.equal(wheel(-120, 35), true);
  assert.deepEqual(calls, [300, 0]);
  assert.equal(win.scrollY, 700);
  assert.equal(wheel(-120), false);
});

test("a vertical swipe starting before hydration finishes on the same controller", t => {
  const { touch, win, hydrate, emit } = gallery(t, { early: true });
  touch("touchstart", 80, 500);
  touch("touchmove", 80, 300);
  hydrate();
  touch("touchend");
  win.scrollY = 1150;
  emit("scroll");
  assert.equal(win.scrollY, 700);
});

test("a sustained stream of wheel events advances one snap at a time and exits both ends", t => {
  const { calls, wheel } = gallery(t);
  for (const dir of [1, -1]) {
    let released = false;
    for (let i = 0; i < 40; i++) {
      if (!wheel(dir * 60, 50)) { released = true; break; }
    }
    assert.equal(released, true);
  }
  assert.deepEqual(calls, [300, 600, 800, 600, 300, 0]);
});

test("a new gesture uses the destination even mid-animation, including rapid reversal", t => {
  const { calls, wheel, row } = gallery(t, { smooth: true });
  wheel(100);
  row.scrollLeft = 119;
  wheel(100);
  row.scrollLeft = 240;
  wheel(-100, 25);
  wheel(-100);
  assert.equal(wheel(-100), false);
  assert.equal(row.scrollLeft, 0);
  assert.deepEqual(calls, [300, 600, 300, 0]);
});

test("benefit gestures request animated steps in both directions even with reduced motion", t => {
  const { row, wheel, emit, touch } = gallery(t, { reduced: true });
  const scroll = t.mock.method(row, "scrollTo");
  for (const direction of [1, -1]) {
    wheel(120 * direction);
    emit("keydown", { key: direction > 0 ? "PageDown" : "PageUp" });
    touch("touchstart", 140, 300);
    touch("touchmove", 140, 300 - 80 * direction);
    touch("touchend");
  }
  assert.deepEqual(scroll.mock.calls.map(call => call.arguments[0]),
    [300, 600, 800, 600, 300, 0].map(left => ({ left, behavior: "smooth" })));
});

test("reduced motion keeps the sequence, each swipe advances only once and then releases", t => {
  const { touch, calls, win } = gallery(t, { reduced: true });
  for (const dir of [1, -1]) {
    for (let i = 0; i < 4; i++) {
      touch("touchstart", 120, 350);
      assert.equal(touch("touchmove", 120, 350 - dir * 50), i < 3);
      touch("touchmove", 120, 350 - dir * 180);
      touch("touchend");
    }
  }
  assert.deepEqual(calls, [300, 600, 800, 600, 300, 0]);
  assert.equal(win.scrollY, 700);
});

test("taps, horizontal swipes, cancellation and history never pull the document back", t => {
  const { win, touch, emit } = gallery(t);
  for (const action of ["tap", "horizontal", "touchcancel", "popstate", "pagehide"]) {
    win.scrollY = 0;
    emit("scroll");
    touch("touchstart", 250, 350);
    if (action === "horizontal") touch("touchmove", 40, 345);
    else if (action !== "tap") touch("touchmove", 250, 180);
    if (action === "touchcancel") touch(action);
    else touch("touchend");
    if (action === "popstate" || action === "pagehide") emit(action);
    win.scrollY = 1400;
    emit("scroll");
    assert.equal(win.scrollY, 1400, action);
  }
});

test("native home fragments retain the route on Back without rewriting other entries", t => {
  const { win, emit, dispose } = gallery(t);
  const entry = win.history.state;
  const replace = t.mock.method(win.history, "replaceState");
  for (const hash of ["#eventos", "#experiencia", "#integracoes-ia"]) {
    win.location.hash = hash;
    win.history.state = null;
    emit("hashchange");
    assert.deepEqual(replace.mock.calls.at(-1)?.arguments, [entry, ""]);
    assert.equal(win.history.state, entry);
    assert.equal(win.location.hash, hash);
  }
  win.history.state = { custom: true };
  emit("hashchange");
  win.history.state = null;
  win.location.pathname = "/comunidade";
  emit("hashchange");
  win.location.pathname = "/";
  win.location.search = "?outra=1";
  emit("hashchange");
  win.location.search = "";
  dispose();
  emit("hashchange");
  assert.equal(replace.mock.callCount(), 3);
});

test("a flick arriving from above centers the gallery without skipping the first card", t => {
  const { win, row, emit, touch } = gallery(t);
  win.scrollY = 0;
  emit("scroll");
  touch("touchstart", 50, 500);
  touch("touchmove", 50, 210);
  touch("touchend");
  win.scrollY = 1000;
  emit("scroll");
  assert.equal(win.scrollY, 700);
  assert.equal(row.scrollLeft, 0);
});

test("holding a key cannot stall at a card, and unmount removes interception", t => {
  const { emit, calls, advance, wheel, dispose } = gallery(t);
  const down = () => emit("keydown", { key: "ArrowDown", repeat: true });
  assert.equal(down(), true);
  for (let i = 0; i < 8; i++) { advance(100); assert.equal(down(), true); }
  advance(100);
  assert.equal(down(), false);
  assert.deepEqual(calls, [300, 600, 800]);
  dispose();
  assert.equal(wheel(-100), false);
});

test("page keys stop at the gallery even when the browser advances almost a full viewport", t => {
  const { win, emit, row } = gallery(t, { height: 900 });
  // The stop moves up 50px with the taller viewport.
  win.scrollY = 1470;
  row.scrollLeft = 800;
  assert.equal(emit("keydown", { key: "PageUp" }), true);
  assert.equal(win.scrollY, 650);
  assert.equal(row.scrollLeft, 800);
  assert.equal(emit("keydown", { key: "PageUp" }), true);
  assert.equal(row.scrollLeft, 600);
  win.scrollY = 0;
  row.scrollLeft = 0;
  assert.equal(emit("keydown", { key: "PageDown" }), true);
  assert.equal(win.scrollY, 650);
});

test("short viewports leave the page alone", t => {
  const { wheel, calls, dispose } = gallery(t, { height: 400 });
  assert.equal(wheel(1000), false);
  dispose();
  assert.equal(wheel(800), false);
  assert.deepEqual(calls, []);
});

test("wheel inertia, zoom, native gestures and key presses do not skip snaps", t => {
  const { wheel, calls, emit } = gallery(t);
  assert.equal(wheel(50, 200, { ctrlKey: true }), false);
  assert.equal(wheel(50, 200, { shiftKey: true }), false);
  assert.equal(wheel(12, 200, { deltaX: 40 }), false);
  for (const delta of [90, 65, 45, 30, 25, 15, 9, 5, 3, 2, 1]) wheel(delta, 40);
  assert.deepEqual(calls, [300]);
  for (const key of ["PageDown", "ArrowDown", "PageDown", "PageUp"]) emit("keydown", { key });
  assert.deepEqual(calls, [300, 600, 800, 600]);
});

test("pixel readback is bounded by the grid, skipped for static artwork and released after playback", async t => {
  const { pixelField } = opportunityLoader()("components/home/creation/pixels.ts");
  const reads = [], frames = [];
  const sheet = {
    getContext: () => ({
      drawImage() {},
      getImageData(x, y, width, height) {
        reads.push([width, height]);
        return { data: new Uint8ClampedArray(width * height * 4) };
      },
    }),
  };
  const canvas = {
    style: {},
    getContext: () => ({
      clearRect() {}, fillRect() {}, drawImage(...args) { frames.push(args.length); },
    }),
  };
  const mocks = {
    document: { createElement: () => sheet }, devicePixelRatio: 2, Image: class { async decode() {} },
  };
  for (const [key, value] of Object.entries(mocks)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    globalThis[key] = value;
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original);
      else delete globalThis[key];
    });
  }
  const field = pixelField(canvas, () => {}, new AbortController().signal);
  for (const width of [1440, 390, 320]) {
    field.resize({ width, height: 550 });
    await Promise.resolve();
    if (width !== 320) field.paint(600);
    field.paint(Infinity);
    assert.equal(sheet.width, 0);
    assert.equal(frames.at(-1), 5);
    const count = frames.length;
    field.paint(Infinity);
    assert.equal(frames.length, count);
  }
  assert.deepEqual(reads, [[45, 24], [13, 24]]);
});

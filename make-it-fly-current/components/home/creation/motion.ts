import { pixelField } from "./pixels";
import { paintRedBullFrame } from "@/components/site/red-bull-motion";

const clamp = (value: number) => Math.min(1, Math.max(0, value));
function ease(value: number) {
  const p = clamp(value);
  return p * p * (3 - 2 * p);
}
const approachMs = 950;
const pulseMs = 820;

// The HTML can paint well before hydration on mobile. Only the initial approach
// runs early. Native animations leave the server markup intact for React.
export const startHands = `
  (() => {
    const stage = document.currentScript.parentElement;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches || !stage.animate) return;
    Promise.all(Array.from(stage.querySelectorAll("img"), img => img.decode())).then(() => {
      if (!stage.isConnected || stage.closest("[data-creation-journey][data-ready]") || reduced.matches ||
          document.hidden || window.scrollY || stage.getBoundingClientRect().top >= innerHeight) return;
      const scale = stage.querySelector("[data-plane]").getBoundingClientRect().width / 1536;
      const edge = stage.querySelector("[data-star-mark]").offsetWidth * .47;
      function move(selector, offset) {
        stage.querySelector(selector).animate({ transform: "translateX(" + offset + "px)" }, {
          id: "apogee-approach", duration: ${approachMs}, fill: "forwards",
          easing: "cubic-bezier(.33333, 0, .66667, 1)"
        });
      }
      move("[data-skin]", Math.max(0, 50 * scale - edge));
      move("[data-metal]", -Math.max(0, 41 * scale - edge));
    }).catch(() => { /* mountCreation also handles missing images. */ });
  })();
`;

type Material = ReturnType<typeof import("./material").createApogeeMaterial>;

// Setting a custom property on a scene invalidates inherited styles throughout it.
function setNumber(element: HTMLElement, property: string, value: number) {
  const next = value.toFixed(3);
  if (element.style.getPropertyValue(property) !== next) element.style.setProperty(property, next);
}

export function mountCreation(journey: HTMLDivElement) {
  const home = journey.closest<HTMLElement>("[data-creation-home]")!;
  const stage = journey.querySelector<HTMLElement>("[data-stage]")!;
  const layers = stage.querySelector<HTMLElement>("[data-creation-layers]")!;
  const paper = home.querySelector<HTMLElement>("[data-opening-paper]");
  const plane = stage.querySelector<HTMLElement>("[data-plane]")!;
  const skin = plane.querySelector<HTMLElement>("[data-skin]")!;
  const metal = plane.querySelector<HTMLElement>("[data-metal]")!;
  const finger = metal.querySelector<HTMLElement>("[data-finger]")!;
  const canvas = stage.querySelector("canvas")!;
  const star = stage.querySelector<HTMLButtonElement>("[data-star]")!;
  const early = [skin, metal].flatMap(hand => hand.getAnimations?.() ?? [])
    .filter(animation => animation.id === "apogee-approach");
  const signature = journey.querySelector<HTMLElement>("[data-ap-signature]")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const abort = new AbortController();
  const events = { signal: abort.signal };
  const field = paper && journey.querySelector<HTMLCanvasElement>("[data-pixels]");
  const pixels = field ? pixelField(field, schedule, abort.signal) : undefined;
  const sections = Array.from(home.querySelectorAll<HTMLElement>("[data-home-scene]"), node => ({
    node, energy: node.querySelector<HTMLElement>("[data-energy-stage]"), top: 0, height: 1, stageHeight: 0,
  }));
  let frame = 0, inView = false, dirtyLayout = true, lastScroll = NaN, lastTime = 0;
  let stageTop = 0, stageLeft = 0, start = 0, finish = 1, viewportHeight = 1, starHalfWidth = 0;
  let layerTop = 0, layerShift = 0;
  let layout = { width: 1, height: 1, left: 0, top: 0, scale: 1 };
  let pointer: { clientX: number; clientY: number } | null = null;
  let x = 0, y = 0, light = 0, targetX = 0, targetY = 0, targetLight = 0;
  let openedAt: number | null = null, tappedAt = -Infinity, painted = false;
  let frozenApproach: number | null = null;
  let shader: Material = null, requestedMaterial = false, interactive = false;

  function schedule() {
    if (!frame && !document.hidden && !abort.signal.aborted) frame = requestAnimationFrame(draw);
  }
  function measure(scroll: number) {
    const rect = stage.getBoundingClientRect(), art = plane.getBoundingClientRect();
    const bounds = layers.getBoundingClientRect();
    layerTop = layers.offsetTop;
    stageTop = rect.top + scroll;
    stageLeft = rect.left;
    viewportHeight = window.innerHeight;
    start = Math.max(0, stageTop - viewportHeight * .62);
    // The survey retains its short exit. Home uses the whole first screen.
    finish = paper ? stageTop + rect.height : stageTop + rect.height * .45;
    // Canvas, fingertips and star share a moving origin, including after a resize.
    layout = { width: bounds.width, height: bounds.height, left: art.left - bounds.left, top: art.top - bounds.top, scale: art.width / 1536 };
    starHalfWidth = star.querySelector<HTMLElement>("[data-star-mark]")!.offsetWidth / 2;
    for (const scene of sections) {
      const box = scene.node.getBoundingClientRect();
      scene.top = box.top + scroll;
      scene.height = box.height;
      scene.stageHeight = scene.energy?.offsetHeight ?? 0;
    }
    // Finish reading geometry before canvas writes can invalidate layout.
    pixels?.resize(rect);
    shader?.resize(rect.width, rect.height);
    dirtyLayout = false;
  }
  function updateSections(scroll: number) {
    for (const { node, energy, top, height, stageHeight } of sections) {
      const fromTop = top - scroll;
      if (!energy) {
        setNumber(node, "--scene", reduced.matches ? .5 : ease((viewportHeight - fromTop) / (viewportHeight + height)));
        continue;
      }
      const entry = Math.min(viewportHeight * .62, stageHeight * .66);
      const runway = Math.max(0, height - stageHeight);
      const p = reduced.matches ? 1 : clamp((entry - fromTop) / Math.max(1, entry + runway * .78));
      paintRedBullFrame(node, p);
    }
  }
  function prepareLight() {
    if (requestedMaterial || reduced.matches || !inView || document.hidden) return;
    requestedMaterial = true;
    import("./material").then(({ createApogeeMaterial }) => {
      if (abort.signal.aborted) return;
      if (!inView || document.hidden || reduced.matches) { requestedMaterial = false; return; }
      shader = createApogeeMaterial(canvas, schedule);
      shader?.resize(layout.width, layout.height);
      schedule();
    }).catch(() => { /* The painted masks also light the fingertips without WebGL. */ });
  }
  function draw(now: number) {
    frame = 0;
    if (document.hidden) return;
    // Cancel only inside the first paint that replaces the native transforms.
    // Otherwise a frame of the initial, separated hands can flash on hydration.
    if (early.length) {
      openedAt = reduced.matches ? -Infinity : now - Math.min(approachMs, Number(early[0].currentTime));
      for (const animation of early) animation.cancel();
      early.length = 0;
    }
    const scroll = window.scrollY;
    const moved = dirtyLayout || (!reduced.matches && lastScroll !== scroll);
    if (dirtyLayout) measure(scroll);
    const visible = scroll < stageTop + layout.height && scroll + viewportHeight > stageTop;
    if (inView && !visible) {
      if (openedAt !== null) openedAt = -Infinity;
      frozenApproach = null;
      resetPointer();
    }
    inView = visible;
    if (inView && pointer) {
      targetX = (pointer.clientX - stageLeft) / layout.width * 2 - 1;
      targetY = (pointer.clientY + scroll - stageTop - layerTop - layerShift) / layout.height * 2 - 1;
      targetLight = ease(1 - Math.hypot(targetX, targetY * layout.height / layout.width) / .59);
      pointer = null;
    }
    if (moved) updateSections(scroll);
    lastScroll = scroll;
    const quiet = reduced.matches;
    // A static scene needs one paint even after history restores below it.
    if (!inView && !quiet) return;
    const progress = quiet ? 0 : clamp((scroll - start) / Math.max(1, finish - start));
    const depth = paper ? progress * (layout.width <= 760 ? .5 : 1) : 0;
    // Also clear stale offsets when motion was disabled off screen.
    if (paper && (moved || (quiet && layerShift !== 0))) {
      layerShift = 48 * depth;
      setNumber(layers, "--layer-shift", layerShift);
      setNumber(paper, "--paper-shift", 100 * depth);
    }
    if (openedAt === null && (painted || quiet || progress > .04)) {
      openedAt = quiet || progress > .04 ? -Infinity : now;
    }
    if (openedAt !== null && Number.isFinite(openedAt)) {
      if (progress > .025 && frozenApproach === null && now < openedAt + approachMs) {
        frozenApproach = Math.max(0, (lastTime || now) - openedAt);
      } else if (progress <= .025 && frozenApproach !== null) {
        openedAt = now - frozenApproach;
        frozenApproach = null;
      }
    }
    const elapsed = frozenApproach ?? (openedAt === null ? 0 : now - openedAt);
    pixels?.paint(quiet ? Infinity : elapsed);
    const intro = quiet ? 1 : ease(elapsed / approachMs);
    const openingAge = openedAt === null || quiet || progress > .025 ? Infinity : elapsed - approachMs;
    const age = Math.min(openingAge >= 0 ? openingAge : Infinity, now - tappedAt);
    const pulse = ease(age / 110) * (1 - ease((age - 110) / (pulseMs - 110)));
    const end = ease(progress / .96);
    const fade = 1 - ease((progress - .66) / .30);
    const factor = quiet ? 1 : 1 - Math.exp(-Math.min(now - lastTime || 17, 64) / 44);
    lastTime = now;
    x += (targetX - x) * factor;
    y += (targetY - y) * factor;
    light += (targetLight - light) * factor;
    const energy = Math.max(light, pulse * (quiet ? .45 : 1)) * fade;
    const spread = Math.min(118, Math.max(36, layout.width * .09));
    const travel = paper ? 0 : (layout.width * .56 + 26) * end;
    const pull = (1 - intro) * spread * (1 - end);
    const drift = quiet ? 0 : x * (1 - end);
    // The painted tips are at x=718 and x=809. Land on the edges of the official star.
    const contact = paper ? intro : quiet ? 0 : intro * (1 - end);
    const reachLeft = Math.max(0, 50 * layout.scale - starHalfWidth * .94) * contact;
    const reachRight = Math.max(0, 41 * layout.scale - starHalfWidth * .94) * contact;
    const sx = -travel - 80 * depth - pull + reachLeft + drift * 2, sy = quiet ? 0 : -y * 2;
    const mx = travel + 112 * depth + pull - reachRight + drift * 6, my = quiet ? 0 : y * 3;
    const wrist = drift * 1.1, angle = quiet ? 0 : -light * 1.2;
    skin.style.transform = `translate3d(${sx}px,${sy}px,0) rotate(${-drift * .5}deg)`;
    metal.style.transform = `translate3d(${mx}px,${my}px,0) rotate(${wrist}deg)`;
    finger.style.transform = `rotate(${angle}deg)`;
    setNumber(signature, "--signature-offset", quiet ? 0 : 1 - ease((progress - .025) / .5));
    setNumber(stage, "--arms", fade);
    setNumber(stage, "--light", energy);
    setNumber(stage, "--dusk", ease((progress - .53) / .47));
    setNumber(stage, "--front", Math.max(progress, pulse * .36));
    setNumber(stage, "--wave", quiet ? 0 : clamp(age / pulseMs));
    setNumber(stage, "--release", quiet ? 0 : pulse * fade);
    stage.toggleAttribute("data-relief", !quiet && Boolean(shader?.hasRelief));
    if (!quiet && shader?.hasRelief && energy > .002) {
      const human = new DOMMatrix().translate(sx, sy).rotate(-drift * .5);
      const machine = new DOMMatrix().translate(mx, my).rotate(wrist);
      const jx = (966 - 1536 * .86) * layout.scale, jy = (440 - 1024 * .45) * layout.scale;
      shader.draw(layout, [human, machine, machine.translate(jx, jy).rotate(angle).translate(-jx, -jy)], energy);
    } else { shader?.clear(); }
    // The first pulse uses the already decoded hand masks. WebGL is for interaction.
    if (!quiet && (intro > 0 || progress > 0) && !stage.hasAttribute("data-texture")) {
      stage.setAttribute("data-texture", "");
    }
    if (interactive && !requestedMaterial) prepareLight();
    if ((!quiet && openedAt !== null && frozenApproach === null && elapsed < approachMs + pulseMs) || now - tappedAt < pulseMs ||
      Math.abs(light - targetLight) + Math.abs(x - targetX) + Math.abs(y - targetY) > .002) schedule();
  }

  function resetPointer() { pointer = null; targetX = 0; targetY = 0; targetLight = 0; schedule(); }
  const resize = new ResizeObserver(() => { dirtyLayout = true; schedule(); });
  for (const node of [home, journey, stage, plane, ...sections.map(s => s.node)]) resize.observe(node);
  if (paper) resize.observe(paper);
  if (!early.length) {
    Promise.all(Array.from(stage.querySelectorAll("img"), img => img.decode().catch(() => {})))
      .then(() => { painted = true; schedule(); });
  }
  star.disabled = false;
  journey.dataset.ready = "";
  window.addEventListener("scroll", () => { if (!reduced.matches) schedule(); }, { ...events, passive: true });
  window.addEventListener("resize", () => { dirtyLayout = true; schedule(); }, events);
  reduced.addEventListener("change", () => { if (reduced.matches) { openedAt = -Infinity; frozenApproach = null; } dirtyLayout = true; resetPointer(); }, events);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { cancelAnimationFrame(frame); frame = 0; }
    else { dirtyLayout = true; schedule(); }
  }, events);
  stage.addEventListener("pointermove", event => {
    if (!reduced.matches && event.pointerType !== "touch") { interactive = true; pointer = { clientX: event.clientX, clientY: event.clientY }; schedule(); }
  }, events);
  stage.addEventListener("pointerleave", resetPointer, events);
  star.addEventListener("focus", () => { interactive = true; targetLight = .65; schedule(); }, events);
  star.addEventListener("blur", resetPointer, events);
  star.addEventListener("click", () => { interactive = true; tappedAt = performance.now(); schedule(); }, events);
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault(); shader?.dispose(); shader = null; stage.removeAttribute("data-relief"); schedule();
  }, events);
  canvas.addEventListener("webglcontextrestored", () => { requestedMaterial = false; schedule(); }, events);
  return () => {
    abort.abort(); resize.disconnect(); cancelAnimationFrame(frame); stage.removeAttribute("data-texture");
    for (const animation of early) animation.cancel();
    shader?.dispose(); delete journey.dataset.ready;
  };
}

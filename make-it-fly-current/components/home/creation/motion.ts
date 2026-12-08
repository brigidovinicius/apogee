const clamp = (value: number) => Math.min(1, Math.max(0, value));
const ease = (value: number) => { const p = clamp(value); return p * p * (3 - 2 * p); };
const timing = { damping: 80, touch: 1450, retreatEnd: .96 };
type Material = NonNullable<ReturnType<typeof import("./material").createApogeeMaterial>>;

export function mountCreation(journey: HTMLDivElement) {
  const home = journey.closest<HTMLElement>("[data-creation-home]")!;
  const stage = journey.querySelector<HTMLElement>("[data-stage]")!;
  const plane = stage.querySelector<HTMLElement>("[data-plane]")!;
  const canvas = stage.querySelector("canvas")!;
  const star = stage.querySelector<HTMLButtonElement>("[data-star]")!;
  const sceneFrame = journey.querySelector<HTMLElement>("[data-creation-frame]")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const abort = new AbortController();
  const events = { signal: abort.signal };
  const sections = Array.from(home.querySelectorAll<HTMLElement>("[data-home-scene]"));
  const energyStage = home.querySelector<HTMLElement>("[data-energy-stage]");
  const visible = new Set<HTMLElement>();
  let hasEntered = false;
  let inView = false, frame = 0, last = 0, needsLayout = true;
  let shader: Material | null = null, loading = false;
  let x = 0, y = 0, proximity = 0, targetX = 0, targetY = 0, targetLight = 0;
  let activation = -Infinity;
  let layout = { width: 1, height: 1, left: 0, top: 0, scale: 1 };
  function schedule() {
    if (!frame && !document.hidden && !abort.signal.aborted) frame = requestAnimationFrame(draw);
  }
  function measure() {
    const rect = stage.getBoundingClientRect(), art = plane.getBoundingClientRect();
    layout = { width: rect.width, height: rect.height, left: art.left - rect.left, top: art.top - rect.top, scale: art.width / 1536 };
    if (rect.width && rect.height) shader?.resize(rect.width, rect.height);
    needsLayout = false;
  }
  function updateScene(scene: HTMLElement) {
    const box = scene.getBoundingClientRect();
    const travel = clamp((innerHeight - box.top) / (innerHeight + box.height));
    scene.style.setProperty("--scene", ease(travel).toFixed(4));
    if (energyStage && scene === energyStage.parentElement) {
      const stageHeight = energyStage.offsetHeight;
      const runway = Math.max(0, box.height - stageHeight);
      const start = Math.min(innerHeight * .49, stageHeight * .52);
      const progress = clamp((start - box.top) / Math.max(1, start + runway * .84));
      // Settle each element in turn, then hold the lit can at center through the last part of the pin.
      scene.style.setProperty("--first-offset", (1 - ease((progress - .02) / .88)).toFixed(4));
      scene.style.setProperty("--second-offset", (1 - ease((progress - .12) / .82)).toFixed(4));
      scene.style.setProperty("--can-offset", (1 - ease((progress - .14) / .86)).toFixed(4));
      scene.style.setProperty("--spot", ease((progress - .27) / .73).toFixed(4));
    }
  }
  function draw(now: number) {
    frame = 0;
    visible.forEach(updateScene);
    if (!inView || document.hidden) return;
    if (needsLayout) measure();
    const bounds = journey.getBoundingClientRect();
    const quiet = reduced.matches;
    const pin = parseFloat(getComputedStyle(sceneFrame).top) || 0;
    const storyTop = bounds.top + window.scrollY;
    const start = Math.max(0, storyTop - innerHeight * .62);
    const finish = storyTop + bounds.height - sceneFrame.offsetHeight - pin;
    const progress = clamp((window.scrollY - start) / Math.max(1, finish - start));
    const signatureEntry = ease((progress - .07) / .53);
    journey.style.setProperty("--signature-offset", (1 - signatureEntry).toFixed(4));
    const end = ease(progress / timing.retreatEnd);
    const fade = quiet ? 1 - end : 1 - ease((progress - .66) / .30);
    const factor = quiet ? 1 : 1 - Math.exp(-Math.min(now - last || 17, 50) / timing.damping);
    last = now;
    x += (targetX - x) * factor;
    y += (targetY - y) * factor;
    proximity += (targetLight - proximity) * factor;
    const age = now - activation;
    const impulse = ease(age / 130) * (1 - ease((age - 130) / (timing.touch - 130)));
    const level = Math.max(proximity, impulse * (quiet ? .6 : 1)) * fade;
    const travel = (quiet ? 24 : layout.width * .53 + 26) * end;
    const drift = quiet ? 0 : x * (1 - end);
    const reach = quiet ? 0 : level;
    const skin = new DOMMatrix().translate(-travel + drift * 2 + reach * 5, quiet ? 0 : -y * 2).rotate(-drift * .55);
    const steel = new DOMMatrix().translate(travel + drift * 7 - reach * 7, quiet ? 0 : y * 4).rotate(drift * 1.3);
    const angle = quiet ? 0 : -level * 1.8;
    const jointX = (966 - 1536 * .86) * layout.scale, jointY = (440 - 1024 * .45) * layout.scale;
    const digit = steel.translate(jointX, jointY).rotate(angle).translate(-jointX, -jointY);
    const css = stage.style;
    css.setProperty("--skin", skin.toString());
    css.setProperty("--metal", steel.toString());
    css.setProperty("--digit", angle.toFixed(3) + "deg");
    css.setProperty("--arms", fade.toFixed(3));
    css.setProperty("--light", level.toFixed(3));
    const dusk = ease((progress - .53) / .47).toFixed(3);
    css.setProperty("--dusk", dusk);
    journey.style.setProperty("--exit", dusk);
    css.setProperty("--front", (Math.max(progress, impulse * .36) * 110).toFixed(2) + "%");
    css.setProperty("--wave", (quiet ? 0 : clamp(age / timing.touch)).toFixed(3));
    css.setProperty("--release", (quiet ? 0 : impulse).toFixed(3));
    stage.toggleAttribute("data-relief", Boolean(shader?.hasRelief));
    shader?.draw(progress, layout, [skin, steel, digit], level * .9, level);
    if (age < timing.touch || Math.abs(proximity - targetLight) + Math.abs(x - targetX) + Math.abs(y - targetY) > .002) schedule();
  }
  function material() {
    if (loading || !inView || shader || document.hidden || abort.signal.aborted) return;
    loading = true;
    import("./material").then(({ createApogeeMaterial }) => {
      if (!abort.signal.aborted && inView && !document.hidden) {
        shader = createApogeeMaterial(canvas, schedule);
        needsLayout = true;
        schedule();
      }
    }).catch(() => {}).finally(() => { loading = false; });
  }
  function resetPointer() { targetX = 0; targetY = 0; targetLight = 0; schedule(); }
  function enterScene() {
    if (!inView || document.hidden) return;
    if (!hasEntered) {
      hasEntered = true;
      activation = performance.now();
    }
    material();
    schedule();
  }
  star.disabled = false;
  journey.dataset.ready = "";
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const node = entry.target as HTMLElement;
      if (node === stage) {
        inView = entry.isIntersecting;
        if (inView) enterScene(); else resetPointer();
      } else if (entry.isIntersecting) visible.add(node);
      else { visible.delete(node); updateScene(node); }
    }
    schedule();
  });
  [stage, ...sections].forEach(node => observer.observe(node));
  const resize = new ResizeObserver(() => { needsLayout = true; schedule(); });
  resize.observe(sceneFrame); resize.observe(stage); resize.observe(plane);
  window.addEventListener("scroll", schedule, { ...events, passive: true });
  window.addEventListener("resize", schedule, events);
  reduced.addEventListener("change", () => { needsLayout = true; resetPointer(); }, events);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { cancelAnimationFrame(frame); frame = 0; }
    else { needsLayout = true; enterScene(); schedule(); }
  }, events);
  stage.addEventListener("pointermove", event => {
    if (event.pointerType === "touch") return;
    const bounds = stage.getBoundingClientRect();
    targetX = (event.clientX - bounds.left) / bounds.width * 2 - 1;
    targetY = (event.clientY - bounds.top) / bounds.height * 2 - 1;
    targetLight = ease(1 - Math.hypot(targetX, targetY * bounds.height / bounds.width) / .59);
    schedule();
  }, events);
  stage.addEventListener("pointerleave", resetPointer, events);
  star.addEventListener("focus", () => { targetLight = .65; schedule(); }, events);
  star.addEventListener("blur", resetPointer, events);
  star.addEventListener("click", () => { activation = performance.now(); schedule(); }, events);
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault(); shader?.dispose(); shader = null; stage.removeAttribute("data-relief"); schedule();
  }, events);
  canvas.addEventListener("webglcontextrestored", material, events);
  return () => {
    abort.abort(); observer.disconnect(); resize.disconnect(); cancelAnimationFrame(frame); shader?.dispose();
    delete journey.dataset.ready;
  };
}

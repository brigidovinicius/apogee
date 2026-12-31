// The page pauses at the gallery only for directional scrolling. Links, focus
// navigation, browser history and the scrollbar keep their normal destinations.
export function watchBenefitGestures(row: HTMLDivElement, panel: HTMLElement) {
  // A browser fragment can settle a few CSS pixels beyond the measured center.
  const alignmentTolerance = 5;
  let stop: number | null = null;
  let lastY = window.scrollY;
  let wheelUntil = 0;
  let wheelDirection = 0;
  let touch: { x: number; y: number; consumed: boolean; startedHere: boolean } | null = null;
  let momentumUntil = 0;
  let held = false;

  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  function measure() {
    const centered = atStop();
    lastY = window.scrollY;
    const heading = panel.firstElementChild ?? row;
    const top = heading.getBoundingClientRect().top;
    const bounds = row.getBoundingClientRect();
    const height = bounds.bottom - top;
    const middle = height <= innerHeight ? top + height / 2 : bounds.top + bounds.height / 2;
    // Short viewports and reduced motion keep native vertical navigation.
    stop = !calm.matches && bounds.height <= innerHeight && row.scrollWidth > row.clientWidth + 2
      ? Math.max(0, Math.round(lastY + middle - innerHeight / 2))
      : null;
    if (centered) center();
  }

  function followAnchor() {
    if (window.location.hash === "#" + panel.id) center();
  }

  function atStop() {
    return stop !== null && Math.abs(window.scrollY - stop) <= alignmentTolerance;
  }

  function canMove(direction: number) {
    return direction > 0
      ? row.scrollLeft < row.scrollWidth - row.clientWidth - 2
      : row.scrollLeft > 2;
  }

  function reachesStop(direction: number, distance: number) {
    if (stop === null) return false;
    const remaining = (stop - window.scrollY) * direction;
    return remaining >= -alignmentTolerance && remaining <= Math.max(alignmentTolerance, distance) && canMove(direction);
  }

  function center() {
    if (stop === null) return;
    lastY = stop;
    window.scrollTo({ top: stop, behavior: "instant" });
  }

  // A flick can cross the entire section after the finger leaves the screen.
  function onScroll() {
    const y = window.scrollY;
    const before = lastY;
    lastY = y;
    if (stop === null || (!touch && performance.now() > momentumUntil)) return;
    if (held) {
      if (!atStop()) {
        momentumUntil = performance.now() + 140;
        center();
      }
      return;
    }
    const crossed = (before < stop - 1 && y >= stop - 1) || (before > stop + 1 && y <= stop + 1);
    if (crossed && canMove(y - before)) {
      if (touch) touch.consumed = true;
      held = true;
      momentumUntil = performance.now() + 140;
      center();
    }
  }

  function onWheel(event: WheelEvent) {
    if (stop === null || event.ctrlKey || event.shiftKey || event.defaultPrevented ||
        Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
    if (event.target instanceof Element && event.target.closest("dialog,[aria-modal=true]")) return;
    momentumUntil = 0;
    const direction = Math.sign(event.deltaY);
    const now = performance.now();
    const continuing = atStop() && direction === wheelDirection && now < wheelUntil;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
    if (!continuing && !reachesStop(direction, Math.abs(event.deltaY) * unit)) return;

    event.preventDefault();
    // A trackpad delivers a burst of wheel events, including an inertial tail.
    wheelUntil = now + 180;
    wheelDirection = direction;
    if (continuing) return;
    if (atStop()) stepCard(row, direction);
    else center();
  }

  function onTouchStart(event: TouchEvent) {
    momentumUntil = 0;
    held = false;
    const point = event.touches[0];
    const inDialog = event.target instanceof Element && event.target.closest("dialog,[aria-modal=true]");
    touch = event.touches.length === 1 && !inDialog
      ? { x: point.clientX, y: point.clientY, consumed: false, startedHere: atStop() }
      : null;
  }

  function onTouchMove(event: TouchEvent) {
    if (!touch || event.touches.length !== 1 || !atStop() || event.defaultPrevented) return;
    const point = event.touches[0];
    const dy = touch.y - point.clientY;
    if (Math.abs(dy) <= Math.abs(touch.x - point.clientX)) return;
    if (!touch.consumed && !canMove(dy)) return;
    if (event.cancelable) event.preventDefault();
    if (touch.consumed || Math.abs(dy) < 14) return;
    touch.consumed = true;
    held = true;
    if (!touch.startedHere) { center(); return; }
    stepCard(row, Math.sign(dy));
  }

  function onTouchEnd() {
    momentumUntil = touch ? performance.now() + (held ? 140 : 1100) : 0;
    touch = null;
  }

  function onKey(event: KeyboardEvent) {
    if (stop === null || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target;
    if (target instanceof Element && target.closest("input,textarea,select,[contenteditable],dialog,[aria-modal=true]")) return;
    if (event.key === " " && target instanceof Element && target.closest("button")) return;
    const down = event.key === "ArrowDown" || event.key === "PageDown" || (event.key === " " && !event.shiftKey);
    const up = event.key === "ArrowUp" || event.key === "PageUp" || (event.key === " " && event.shiftKey);
    if (!down && !up) return;
    momentumUntil = 0;
    const direction = down ? 1 : -1;
    const distance = event.key.startsWith("Arrow") ? 40 : window.innerHeight * .875;
    if (!reachesStop(direction, distance)) return;
    event.preventDefault();
    if (event.repeat) return;
    if (atStop()) stepCard(row, direction);
    else center();
  }

  const controller = new AbortController();
  const { signal } = controller;
  const resize = new ResizeObserver(measure);
  calm.addEventListener("change", measure, { signal });
  resize.observe(panel);
  resize.observe(document.body);
  resize.observe(row);
  window.addEventListener("resize", measure, { signal });
  window.addEventListener("hashchange", followAnchor, { signal });
  window.addEventListener("scroll", onScroll, { signal, passive: true });
  window.addEventListener("wheel", onWheel, { signal, passive: false });
  window.addEventListener("touchstart", onTouchStart, { signal, passive: true });
  window.addEventListener("touchmove", onTouchMove, { signal, passive: false });
  window.addEventListener("touchend", onTouchEnd, { signal });
  window.addEventListener("touchcancel", onTouchEnd, { signal });
  window.addEventListener("keydown", onKey, { signal });
  measure();
  // The browser may have resolved the fragment before hydration.
  if (Math.abs(panel.getBoundingClientRect().top) < 64) followAnchor();
  return () => {
    resize.disconnect();
    controller.abort();
  };
}

export function stepCard(row: HTMLDivElement, direction: number) {
  const limit = row.scrollWidth - row.clientWidth;
  const positions = Array.from(row.children, card => Math.min(limit, (card as HTMLElement).offsetLeft));
  const target = direction > 0
    ? positions.find(left => left > row.scrollLeft + 2) ?? limit
    : positions.reverse().find(left => left < row.scrollLeft - 2) ?? 0;
  row.scrollTo({ left: target });
}

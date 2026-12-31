type BenefitRow = HTMLDivElement & { apogeeGestures?: ReturnType<typeof mountGestures> };

// The first scroll can arrive before the client bundle. Serialize only these
// self-contained functions, never content or request data. React adopts the
// existing listeners so a swipe or transition can span hydration.
export function benefitStartupScript() {
  return `(() => {
    const panel = document.currentScript.parentElement;
    const row = panel.querySelector("#home-benefits-track");
    if (row && !row.apogeeGestures) {
      row.apogeeGestures = (${mountGestures})(row, panel, ${stepCard});
    }
  })();`;
}

export function watchBenefitGestures(row: BenefitRow, panel: HTMLElement) {
  // Client-side navigations don't execute the initial HTML script.
  const gestures = row.apogeeGestures ?? mountGestures(row, panel, stepCard);
  delete row.apogeeGestures;
  gestures.hydrate();
  return gestures.dispose;
}

// Only a directional gesture can pause the page. Focus, history, links and
// the scrollbar must remain free to move past the gallery.
function mountGestures(row: HTMLDivElement, panel: HTMLElement, moveCard: typeof stepCard) {
  const alignmentTolerance = 5;
  let stop: number | null = null;
  let limit = 0;
  let capture: AbortController | undefined;
  let lastY = window.scrollY;
  let wheel: { direction: number; start: number; last: number; peak: number } | null = null;
  let touch: { x: number; y: number; direction: number; consumed: boolean; startedHere: boolean } | null = null;
  let momentum: { direction: number; until: number } | null = null;
  let keyUntil = 0;
  let pending: { left: number; until: number } | null = null;

  function reset() {
    wheel = touch = momentum = pending = null;
    keyUntil = 0;
    lastY = window.scrollY;
  }

  function measure() {
    const centered = atStop();
    lastY = window.scrollY;
    const heading = panel.firstElementChild ?? row;
    const top = heading.getBoundingClientRect().top;
    const bounds = row.getBoundingClientRect();
    const height = bounds.bottom - top;
    const middle = height <= innerHeight ? top + height / 2 : bounds.top + bounds.height / 2;
    const nextLimit = row.scrollWidth - row.clientWidth;
    // The document can grow below the row while the first card is moving.
    if (limit !== nextLimit) pending = null;
    limit = nextLimit;
    // Never trap a card taller than the available viewport.
    stop = bounds.height <= innerHeight && limit > 2
      ? Math.max(0, Math.round(lastY + middle - innerHeight / 2))
      : null;
    // Avoid blocking native wheel and touch scrolling on short screens.
    if (stop === null) {
      capture?.abort();
      capture = undefined;
      reset();
    } else if (!capture) {
      capture = new AbortController();
      const options = { signal: capture.signal, passive: false };
      window.addEventListener("wheel", onWheel, options);
      window.addEventListener("touchmove", onTouchMove, options);
    }
    if (centered && !atStop()) center();
  }

  let homeEntry = window.history?.state;
  const { pathname, search } = window.location;
  function followAnchor() {
    reset();
    // Native fragment jumps can create a null history entry. The app router
    // ignores that entry on Back, leaving the next page under the home URL.
    // Keep the browser's fragment and position, and only fill missing state.
    if (homeEntry != null && window.history.state === null &&
        window.location.pathname === pathname && window.location.search === search) {
      window.history.replaceState(homeEntry, "");
    }
    if (window.location.hash === "#" + panel.id) center();
  }

  function atStop() {
    return stop !== null && Math.abs(window.scrollY - stop) <= alignmentTolerance;
  }

  // Land on the previous destination before starting another step or
  // releasing the page. Otherwise quick inputs can skip a half-shown card.
  function finishStep() {
    const target = pending;
    pending = null;
    if (target && performance.now() < target.until && Math.abs(row.scrollLeft - target.left) > 2) {
      row.scrollTo({ left: target.left, behavior: "instant" });
    }
  }

  function canMove(direction: number) {
    return direction > 0 ? row.scrollLeft < limit - 2 : row.scrollLeft > 2;
  }

  // During reload the browser can restore the old Y just after pageshow,
  // undoing a scroll that we handled with preventDefault. Only give an
  // actual gallery gesture priority and leave Back/Forward restoration alone.
  let restoring = false;
  function resumeRestoration() {
    if (!restoring) return;
    restoring = false;
    window.history.scrollRestoration = "auto";
  }

  function acceptGesture(direction: number | null) {
    if (document.readyState !== "complete" && window.history?.scrollRestoration === "auto" &&
        (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type === "reload") {
      window.history.scrollRestoration = "manual";
      restoring = true;
      window.addEventListener("pageshow", () => window.requestAnimationFrame(resumeRestoration), { signal, once: true });
    }
    if (direction === null) return center();
    const left = moveCard(row, direction, "smooth");
    pending = { left, until: performance.now() + 500 };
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

  // Catch one crossing during a vertical flick, including after finger-up.
  // A tap or a horizontal swipe must never arm scroll restoration.
  function onScroll() {
    const y = window.scrollY;
    const before = lastY;
    lastY = y;
    if (stop === null || (!touch && !momentum)) return;
    if (momentum && performance.now() >= momentum.until) momentum = null;
    if (touch?.consumed) {
      if (!atStop()) center();
      return;
    }
    const direction = touch?.direction ?? momentum?.direction;
    if (!direction || (y - before) * direction <= 0) return;
    if ((stop - before) * direction > 0 && (stop - y) * direction <= 0 && canMove(direction)) {
      if (touch) touch.consumed = true;
      momentum = null;
      acceptGesture(null);
    }
  }

  function onWheel(event: WheelEvent) {
    if (stop === null || event.ctrlKey || event.shiftKey || event.defaultPrevented || !event.cancelable) return;
    if (Math.abs(event.deltaX) >= Math.abs(event.deltaY)) { reset(); return; }
    if (event.target instanceof Element && event.target.closest("dialog,[aria-modal=true]")) return;
    momentum = null;
    const direction = Math.sign(event.deltaY);
    const now = performance.now();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
    const distance = Math.abs(event.deltaY) * unit;
    const aligned = atStop();
    if (aligned && wheel && wheel.direction === direction && now - wheel.last < 120) {
      // Bound the pause from the first event, not from the end of a stream.
      // Ignore a decreasing inertial tail, but let sustained input progress.
      const elapsed = now - wheel.start;
      const tail = distance < wheel.peak * .25 && elapsed < 600;
      if (elapsed < 300 || tail) {
        wheel.last = now;
        wheel.peak = Math.max(wheel.peak, distance);
        event.preventDefault();
        return;
      }
    }
    if (aligned) finishStep();
    if (!reachesStop(direction, distance)) { wheel = null; return; }
    event.preventDefault();
    wheel = { direction, start: now, last: now, peak: distance };
    acceptGesture(aligned ? direction : null);
  }

  function onTouchStart(event: TouchEvent) {
    wheel = touch = momentum = null;
    if (stop === null || event.touches.length !== 1 || (window.visualViewport?.scale ?? 1) > 1) return;
    if (event.target instanceof Element && event.target.closest("dialog,[aria-modal=true]")) return;
    const point = event.touches[0];
    touch = { x: point.clientX, y: point.clientY, direction: 0, consumed: false, startedHere: atStop() };
  }

  function onTouchMove(event: TouchEvent) {
    if (!touch || event.touches.length !== 1 || event.defaultPrevented) return;
    if (touch.consumed) {
      if (event.cancelable) event.preventDefault();
      return;
    }
    const point = event.touches[0];
    const dx = point.clientX - touch.x;
    const dy = touch.y - point.clientY;
    if (!touch.direction && Math.abs(dx) >= 8 && Math.abs(dx) >= Math.abs(dy)) { reset(); return; }
    if (Math.abs(dy) <= Math.abs(dx)) return;
    if (Math.abs(dy) >= 8) touch.direction = Math.sign(dy);
    if (!atStop()) return;
    if (Math.abs(dy) >= 14) finishStep();
    if (!canMove(dy)) return;
    if (event.cancelable) event.preventDefault();
    if (Math.abs(dy) < 14) return;
    touch.consumed = true;
    acceptGesture(touch.startedHere ? touch.direction : null);
  }

  function onTouchEnd() {
    if (touch?.direction && !touch.consumed && !touch.startedHere) {
      momentum = { direction: touch.direction, until: performance.now() + 900 };
    }
    touch = null;
  }

  function onKey(event: KeyboardEvent) {
    if (stop === null || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target;
    if (target instanceof Element && target.closest("input,textarea,select,[contenteditable],dialog,[aria-modal=true]")) return;
    if (event.key === " " && target instanceof Element && target.closest("button")) return;
    wheel = momentum = null;
    const down = event.key === "ArrowDown" || event.key === "PageDown" || (event.key === " " && !event.shiftKey);
    const up = event.key === "ArrowUp" || event.key === "PageUp" || (event.key === " " && event.shiftKey);
    if (!down && !up) { pending = null; return; }
    const direction = down ? 1 : -1;
    // Page keys and Space can scroll nearly a full viewport on desktop.
    const distance = event.key.startsWith("Arrow") ? 40 : window.innerHeight;
    if (event.repeat && atStop() && performance.now() < keyUntil) {
      event.preventDefault();
      return;
    }
    if (atStop()) finishStep();
    if (!reachesStop(direction, distance)) return;
    event.preventDefault();
    keyUntil = performance.now() + 300;
    acceptGesture(atStop() ? direction : null);
  }

  const controller = new AbortController();
  const { signal } = controller;
  const resize = new ResizeObserver(measure);
  resize.observe(panel);
  resize.observe(document.body);
  resize.observe(row);
  window.addEventListener("resize", measure, { signal });
  window.addEventListener("hashchange", followAnchor, { signal });
  for (const event of ["popstate", "pagehide", "touchcancel", "click"]) {
    window.addEventListener(event, reset, { signal });
  }
  window.addEventListener("pagehide", resumeRestoration, { signal });
  window.addEventListener("click", resumeRestoration, { signal, capture: true });
  window.addEventListener("scroll", onScroll, { signal, passive: true });
  window.addEventListener("touchstart", onTouchStart, { signal, passive: true });
  window.addEventListener("touchend", onTouchEnd, { signal, passive: true });
  window.addEventListener("keydown", onKey, { signal });
  measure();
  // The browser may have resolved the fragment before hydration.
  if (Math.abs(panel.getBoundingClientRect().top) < 64) followAnchor();
  return {
    hydrate() {
      // The app router creates its history entry after the HTML script runs.
      homeEntry = window.history?.state ?? homeEntry;
    },
    dispose() {
      resumeRestoration();
      capture?.abort();
      resize.disconnect();
      controller.abort();
    },
  };
}

export function stepCard(row: HTMLDivElement, direction: number, behavior: ScrollBehavior = "auto") {
  const limit = row.scrollWidth - row.clientWidth;
  const from = row.scrollLeft;
  const positions = Array.from(row.children, card => Math.min(limit, (card as HTMLElement).offsetLeft));
  const target = direction > 0
    ? positions.find(left => left > from + 2) ?? limit
    : positions.reverse().find(left => left < from - 2) ?? 0;
  row.scrollTo({ left: target, behavior });
  return target;
}

"use client";

import { useEffect } from "react";

// A single listener for the entire document, including dynamically loaded pages.
// Only the local horizontal position of the highlight is used, once per frame.
export function ActionLight() {
  useEffect(() => {
    const enabled = matchMedia("(any-hover: hover) and (prefers-reduced-motion: no-preference) and (prefers-reduced-transparency: no-preference) and (prefers-contrast: no-preference) and (forced-colors: none)");
    let active: HTMLElement | null = null;
    let x = 0;
    let frame = 0;
    function clear() {
      cancelAnimationFrame(frame);
      frame = 0;
      active?.style.removeProperty("--ap-glint-x");
      active = null;
    }
    function paint() {
      frame = 0;
      if (!active?.isConnected) return;
      const { left, width } = active.getBoundingClientRect();
      if (width) active.style.setProperty("--ap-glint-x", Math.round(100 * (x - left) / width) + "%");
    }
    function move(event: PointerEvent) {
      const item = event.pointerType === "mouse" && event.target instanceof Element
        ? event.target.closest<HTMLElement>("[data-ap-button], [data-ap-chip], [data-ap-disclosure]") : null;
      if (item !== active) clear();
      if (!item) return;
      active = item;
      x = event.clientX;
      if (!frame) frame = requestAnimationFrame(paint);
    }
    function update() {
      clear();
      document.removeEventListener("pointermove", move);
      if (enabled.matches) document.addEventListener("pointermove", move, { passive: true });
    }
    update();
    enabled.addEventListener("change", update);
    document.addEventListener("pointerleave", clear);
    window.addEventListener("blur", clear);
    return () => {
      clear();
      enabled.removeEventListener("change", update);
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", clear);
      window.removeEventListener("blur", clear);
    };
  }, []);
  return null;
}

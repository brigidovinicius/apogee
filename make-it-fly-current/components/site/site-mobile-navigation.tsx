"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import styles from "./site-shell.module.css";

export function SiteMobileNavigation({ children, more = false }: { children: ReactNode; more?: boolean }) {
  const details = useRef<HTMLDetailsElement>(null);
  const navigationId = useId();

  useEffect(() => {
    const element = details.current;
    if (!element) return;
    const dismissOutside = (event: Event) => {
      if (event.target instanceof Node && !element.contains(event.target)) element.open = false;
    };
    const dismissWithEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !element.open) return;
      event.preventDefault();
      element.open = false;
      element.querySelector("summary")?.focus();
    };
    const panel = element.querySelector("nav");
    if (!panel) return;
    const positionMenu = () => {
      if (!element.open) return;
      const viewport = window.visualViewport;
      const bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
      const remaining = bottom - panel.getBoundingClientRect().top - 12;
      panel.style.setProperty("--menu-space", `${Math.max(0, Math.floor(remaining))}px`);
    };
    const header = element.closest("header");
    const resize = new ResizeObserver(positionMenu);
    if (header) resize.observe(header);
    // Native toggle can fire after paint, leaving a stale height on rotation.
    const opening = new MutationObserver(() => {
      if (element.open) positionMenu();
      else panel.style.removeProperty("--menu-space");
    });
    opening.observe(element, { attributes: true, attributeFilter: ["open"] });
    positionMenu();
    window.visualViewport?.addEventListener("resize", positionMenu);
    window.visualViewport?.addEventListener("scroll", positionMenu);
    const dismissHidden = () => {
      if (!element.getClientRects().length) element.open = false;
      else positionMenu();
    };
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    document.addEventListener("keydown", dismissWithEscape);
    window.addEventListener("resize", dismissHidden);
    window.addEventListener("scroll", positionMenu, { passive: true });
    return () => {
      resize.disconnect();
      opening.disconnect();
      window.visualViewport?.removeEventListener("resize", positionMenu);
      window.visualViewport?.removeEventListener("scroll", positionMenu);
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
      document.removeEventListener("keydown", dismissWithEscape);
      window.removeEventListener("resize", dismissHidden);
      window.removeEventListener("scroll", positionMenu);
    };
  }, []);

  return <details ref={details} suppressHydrationWarning className={more ? styles.moreNavigation : styles.mobileNavigation}>
    <summary data-ap-button="secondary" aria-controls={navigationId}>{more ? "Explorar" : "Menu"}</summary>
    <nav data-ap-panel="" data-ap-popup="menu" id={navigationId} aria-label={more ? "Explorar a Apogee" : "Navegação móvel"} onClick={(event) => {
      if (event.target instanceof Element && event.target.closest("a[href]") && details.current) details.current.open = false;
    }}>{children}</nav>
  </details>;
}

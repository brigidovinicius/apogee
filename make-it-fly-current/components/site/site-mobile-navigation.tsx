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
    const positionMenu = () => {
      const panel = element.querySelector("nav");
      if (!panel || !element.open || more) return;
      const height = window.visualViewport?.height ?? window.innerHeight;
      const remaining = height - panel.getBoundingClientRect().top - 12;
      panel.style.setProperty("--menu-space", `${Math.max(80, Math.floor(remaining))}px`);
    };
    element.addEventListener("toggle", positionMenu);
    window.visualViewport?.addEventListener("resize", positionMenu);
    const dismissHidden = () => {
      if (!element.getClientRects().length) element.open = false;
      else positionMenu();
    };
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    document.addEventListener("keydown", dismissWithEscape);
    window.addEventListener("resize", dismissHidden);
    return () => {
      element.removeEventListener("toggle", positionMenu);
      window.visualViewport?.removeEventListener("resize", positionMenu);
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
      document.removeEventListener("keydown", dismissWithEscape);
      window.removeEventListener("resize", dismissHidden);
    };
  }, [more]);

  return <details ref={details} suppressHydrationWarning className={more ? styles.moreNavigation : styles.mobileNavigation}>
    <summary data-ap-button="secondary" aria-controls={navigationId}>{more ? "Explorar" : "Menu"}</summary>
    <nav data-ap-panel="" id={navigationId} aria-label={more ? "Explorar a Apogee" : "Navegação móvel"} onClick={(event) => {
      if (event.target instanceof Element && event.target.closest("a[href]") && details.current) details.current.open = false;
    }}>{children}</nav>
  </details>;
}

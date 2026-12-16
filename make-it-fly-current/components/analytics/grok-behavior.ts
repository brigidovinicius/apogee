import { GROK_ZONES, type BehaviorEvent } from "@/lib/behavior-contract";
import { flushBehavior, trackBehavior } from "./behavior-client";

// Mark short elements so that even a section taller than a phone screen is measurable.
const areas: Record<typeof GROK_ZONES[number], [string, string?]> = {
  hero: ["[data-grok-intro]", "h1"],
  team: ["#equipe > section:first-child", "p"],
  demo: ["#equipe > section:last-child", "button[aria-pressed]"],
  about: ["#sobre", "h2"],
  contents: ["#conteudo", "h2"],
  offer: ["#oferta", "[data-grok-price]"],
  faq: ["#duvidas", "h2"],
  footer: ["footer"],
};

export function observeGrokOffer(device: BehaviorEvent["device"]) {
  const root = document.querySelector<HTMLElement>("[data-course-offer]");
  if (!root) return;
  const seen = new Set<string>();
  const report = (event: "grok_view" | "grok_click" | "grok_static", target: string) => {
    const key = event + "/" + target;
    if (seen.has(key)) return;
    seen.add(key);
    trackBehavior(event, target, "grok_offer", device);
  };
  const markers = new Map<Element, string>();
  const zones = new Map<Element, string>();
  for (const name of GROK_ZONES) {
    const [selector, anchor] = areas[name];
    const area = root.querySelector(selector);
    if (!area) continue;
    zones.set(area, name);
    markers.set((anchor && area.querySelector(anchor)) || area, name);
  }
  const buttons = new Map<Element, string>();
  for (const button of root.querySelectorAll("a[data-ap-button=checkout]")) {
    const name = button.closest("#oferta") ? "buy_card" : button.closest("header") ? "buy_header" : "buy_hero";
    markers.set(button, name);
    buttons.set(button, name);
  }
  const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(entries => {
    if (document.visibilityState !== "visible") return;
    for (const entry of entries) {
      const name = markers.get(entry.target);
      if (name && entry.isIntersecting && entry.intersectionRatio >= 0.5) {
        report("grok_view", name);
        observer?.unobserve(entry.target);
      }
    }
  }, { threshold: 0.5 });
  const observe = () => {
    observer?.disconnect();
    if (document.visibilityState !== "visible") return;
    if (!buttons.size) report("grok_view", "unavailable");
    for (const [marker, name] of markers) if (!seen.has("grok_view/" + name)) observer?.observe(marker);
  };
  const click = (event: MouseEvent) => {
    const el = event.target;
    if (!event.isTrusted || event.defaultPrevented || !(el instanceof Element) || el.closest("[data-measurement-choice]")) return;
    if (event.type === "auxclick" && (event.button !== 1 || !el.closest("a"))) return;
    const anchor = el.closest("a");
    const button = anchor && buttons.get(anchor);
    for (const [zone, name] of zones) {
      if (!zone.contains(el)) continue;
      // A tap on plain content is a clue, not evidence of an error.
      if (el.closest("a, button, summary")) report("grok_click", name);
      else if (window.getSelection()?.isCollapsed !== false) report("grok_static", name);
      break;
    }
    if (button) {
      // A deliberate activation can precede the observer's first callback.
      report("grok_view", button);
      report("grok_click", button);
      report("grok_click", "buy_any");
      void flushBehavior();
    } else if (el.closest("[data-grok-subscriber]")) {
      report("grok_click", "subscriber");
      void flushBehavior();
    }
  };
  const toggle = (event: Event) => {
    const detail = event.target;
    if (detail instanceof HTMLDetailsElement && detail.open && detail.dataset.grokOpen) {
      report("grok_click", detail.dataset.grokOpen);
    }
  };
  observe();
  document.addEventListener("visibilitychange", observe);
  root.addEventListener("click", click);
  root.addEventListener("auxclick", click);
  root.addEventListener("toggle", toggle, true);
  return () => {
    observer?.disconnect();
    document.removeEventListener("visibilitychange", observe);
    root.removeEventListener("click", click);
    root.removeEventListener("auxclick", click);
    root.removeEventListener("toggle", toggle, true);
  };
}

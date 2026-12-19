import type { BehaviorEvent } from "@/lib/behavior-contract";
import { surfaces, type CtaEvent, type Reading } from "@/lib/cta-contract";
import { behaviorAllowed, flushBehavior, trackBehavior } from "./behavior-client";
import { markersFor } from "./cta-markers";

function inFront(element: Element, box: DOMRect) {
  const x = (Math.max(0, box.left) + Math.min(innerWidth, box.right)) / 2;
  const y = (Math.max(0, box.top) + Math.min(innerHeight, box.bottom)) / 2;
  return element.contains(document.elementFromPoint(x, y));
}

export function observeCallsToAction(page: BehaviorEvent["page"], device: BehaviorEvent["device"], grant: string | null) {
  if (!Object.hasOwn(surfaces, page) || typeof IntersectionObserver === "undefined") return;
  const markers = markersFor(page, surfaces[page].actions);
  const controls = new Map<Element, string>();
  const visible = new Set<Element>();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting && entry.intersectionRatio >= 0.5) visible.add(entry.target);
      else visible.delete(entry.target);
    }
  }, { threshold: 0.5 });
  let zones: [string, Element][] = [];
  let dirty = true;
  function discover() {
    dirty = false;
    zones = [];
    for (const [name, selector] of markers.zones) {
      const el = document.querySelector(selector);
      if (el) zones.push([name, el]);
    }
    const next = new Map<Element, string>();
    for (const [key, selector] of markers.controls) {
      for (const el of document.querySelectorAll(selector)) {
        if (!next.has(el) && !el.closest("[data-measurement-choice]")) next.set(el, key);
      }
    }
    for (const el of controls.keys()) {
      if (!next.has(el)) { observer.unobserve(el); visible.delete(el); controls.delete(el); }
    }
    for (const [el, key] of next) {
      if (!controls.has(el)) observer.observe(el);
      controls.set(el, key);
    }
  }
  const changes = new MutationObserver(() => { dirty = true; });
  changes.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["open","data-behavior-action","href"] });
  const seen = new Set<string>();
  const visibleSince = new Map<string, number>();
  const path: string[] = [], pauses: string[] = [], impressions: string[] = [], clicks: string[] = [];
  let view = grant && crypto.randomUUID?.();
  let revision = 0, lastSaved = -1, active = 0, depth = 0, previous = performance.now();
  let last = "", candidate = "", since = 0, ended = false;
  function once(event: CtaEvent, key: string) {
    const id = event + "/" + key;
    if (seen.has(id)) return false;
    seen.add(id);
    trackBehavior(event, key, page, device);
    return true;
  }
  function save() {
    if (!view || !grant || !behaviorAllowed() || (!path.length && !impressions.length) || revision >= 10000) return;
    const reading: Reading = {
      grant, view, revision: ++revision, page, seconds: Math.min(7200, Math.floor(active / 1000)),
      depth, path, pauses, impressions, clicks,
    };
    lastSaved = active;
    void fetch("/api/membros/jornada", {
      method: "POST", credentials: "same-origin", referrerPolicy: "no-referrer", cache: "no-store",
      redirect: "error", keepalive: true, headers: { "Content-Type": "application/json", "X-Apogee-Measurement": "member-v1" },
      body: JSON.stringify(reading),
    }).catch(() => {});
  }
  function focused() {
    return document.visibilityState === "visible" && document.hasFocus() && behaviorAllowed() && !ended;
  }
  function section() {
    // Prefer the nested region under the reading line, then the largest visible area.
    // A tall section may never reach 35% intersection on a phone.
    let winner = "", score = 0;
    const present = new Set<string>();
    const line = innerHeight * 0.45;
    for (const [name, el] of zones) {
      const box = el.getBoundingClientRect();
      const height = Math.min(box.bottom, innerHeight) - Math.max(0, box.top);
      if (height < Math.min(innerHeight * 0.15, box.height / 2) || height <= 0 || box.right <= 0 || box.left >= innerWidth) continue;
      if (!inFront(el, box)) continue;
      present.add(name);
      if (!visibleSince.has(name)) visibleSince.set(name, active);
      if (active - visibleSince.get(name)! >= 500) once("zone_view", name);
      // The opening text and animation can occupy the same viewport.
      const intro = page === "home" && name === "opening" && height >= box.height * 0.6;
      const weight = name === "waitlist" ? 4 : intro ? 3 : box.top <= line && box.bottom > line ? 2 : height / innerHeight;
      if (weight > score) { score = weight; winner = name; }
    }
    for (const name of visibleSince.keys()) if (!present.has(name)) visibleSince.delete(name);
    return winner;
  }
  function sample() {
    const now = performance.now(), elapsed = Math.min(now - previous, 500);
    previous = now;
    if (!focused()) { candidate = ""; visibleSince.clear(); return; }
    if (dirty) discover();
    active += elapsed;
    once("reading_start", "view");
    const height = document.documentElement.scrollHeight - innerHeight;
    depth = Math.max(depth, Math.min(100, height > 0 ? Math.round(scrollY / height * 100) : 100));
    const current = section();
    if (current !== candidate) { candidate = current; since = active; }
    if (current && active - since >= 500 && current !== last) {
      last = current;
      path.push(current);
      if (path.length > 40) path.shift();
    }
    if (current && active - since >= 5000 && once("zone_pause", current)) pauses.push(current);
    for (const el of visible) {
      const name = controls.get(el);
      if (!name || !el.isConnected || el.matches(':disabled,[aria-disabled=true]') || seen.has("cta_view/" + name)) continue;
      if (inFront(el, el.getBoundingClientRect()) && once("cta_view", name)) impressions.push(name);
    }
    if ((lastSaved < 0 && active >= 1000) || active - lastSaved >= 15000) save();
  }
  function click(event: MouseEvent) {
    if (!event.isTrusted || !focused() || !(event.target instanceof Element) ||
        (event.type === "auxclick" && (event.button !== 1 || !event.target.closest("a")))) return;
    if (dirty) discover();
    for (let el: Element | null = event.target; el; el = el.parentElement) {
      const key = controls.get(el);
      if (!key || el.matches(':disabled,[aria-disabled=true]')) continue;
      if (el.matches("summary") && el.closest("details[open]")) return;
      // A keyboard activation or quick tap can precede the first observer callback.
      once("reading_start", "view");
      if (once("cta_view", key)) impressions.push(key);
      if (once("cta_click", key)) {
        once("reading_action", "view");
        clicks.push(key);
        save();
        void flushBehavior();
      }
      break;
    }
  }
  function pause() {
    visibleSince.clear();
    candidate = "";
    previous = performance.now();
    if (!ended && document.visibilityState === "hidden") { save(); void flushBehavior(); }
  }
  function finish() {
    if (ended) return;
    ended = true;
    if (last && behaviorAllowed()) {
      once("last_zone", last);
      if (!clicks.length) once("last_quiet", last);
    }
    save();
    void flushBehavior();
  }
  function restore(event: PageTransitionEvent) {
    if (!event.persisted) return;
    // Back/forward cache restores a frozen component without running its effect again.
    // The prior departure was final. Start a fresh reading without replaying old signals.
    seen.clear();
    visibleSince.clear();
    path.length = pauses.length = impressions.length = clicks.length = 0;
    view = grant && crypto.randomUUID?.();
    revision = active = depth = since = 0;
    lastSaved = -1;
    last = candidate = "";
    previous = performance.now();
    ended = false;
    dirty = true;
  }
  sample();
  const timer = window.setInterval(sample, 250);
  document.addEventListener("click", click, true);
  document.addEventListener("auxclick", click, true);
  document.addEventListener("visibilitychange", pause);
  window.addEventListener("blur", pause);
  window.addEventListener("focus", pause);
  window.addEventListener("pagehide", finish);
  window.addEventListener("pageshow", restore);
  return () => {
    window.clearInterval(timer);
    observer.disconnect();
    changes.disconnect();
    document.removeEventListener("click", click, true);
    document.removeEventListener("auxclick", click, true);
    document.removeEventListener("visibilitychange", pause);
    window.removeEventListener("blur", pause);
    window.removeEventListener("focus", pause);
    window.removeEventListener("pagehide", finish);
    window.removeEventListener("pageshow", restore);
    finish();
  };
}

import { pilotId, pilotPages, type PilotEvent } from "@/lib/pilot-contract";
import { behaviorAllowed, behaviorDevice, setMeasuredForm, subscribeBehavior } from "./behavior-client";
import { createPilotReading } from "./pilot-reading";

// One pending, allowlisted transition in this document only. Never store a route or a visitor key.
let transition: { from: string; to: string; until: number } | undefined;
export function forgetTransition() { transition = undefined; }
export function pilotLocationAllowed() {
  return ![...new URLSearchParams(location.search).keys()].some(k =>
    /token|invite|convite|secret|password|senha|signature|session|email|code|grant|preview/i.test(k));
}
function destination(link: HTMLAnchorElement) {
  if (link.origin !== location.origin) return link.protocol === "https:" ? "external" : null;
  const path = link.pathname;
  return pilotId(path) ?? ({
    "/oportunidades":"radar", "/membros/oportunidades":"radar", "/beneficios":"benefits",
    "/membros/beneficios":"benefits", "/membros/eventos":"events", "/loja":"store",
    "/membros/meu-calendario":"calendar", "/membros/trilha/implementacao":"track", "/membros/trilha/aprendizagem":"track",
  } as Record<string,string>)[path];
}
function eligible(el: Element) {
  return el.isConnected && !el.closest(':disabled,[aria-disabled=true],[hidden],[inert],[aria-hidden=true],[data-measurement-choice]');
}
function visible(el: Element, control: boolean) {
  if (!eligible(el)) return false;
  const r = el.getBoundingClientRect();
  const x = Math.max(r.left,0), y = Math.max(r.top,0);
  const w = Math.min(innerWidth, r.right) - x, h = Math.min(innerHeight, r.bottom) - y;
  if (w <= 0 || h <= 0 || (control && w*h < r.width*r.height / 2)) return false;
  const style = getComputedStyle(el);
  if (style.visibility !== "visible" || style.opacity === "0") return false;
  return el.contains(document.elementFromPoint(x+w/2, y+h/2));
}

export function observePilot(page: string) {
  const origin = transition;
  forgetTransition();
  if (!behaviorAllowed() || !pilotLocationAllowed() || pilotId(location.pathname) !== page) return;
  const spec = pilotPages[page];
  let pending: PilotEvent[] = [], timer: number | undefined, stopped = false;
  let device = behaviorDevice();
  function bindForm() {
    if (page === "P036" || page === "P043") setMeasuredForm({page,device,
      allowed:()=>!stopped && pilotLocationAllowed() && pilotId(location.pathname) === page});
  }
  bindForm();
  const permitted = () => !stopped && behaviorAllowed();
  const focused = () => permitted() && document.visibilityState === "visible" && document.hasFocus() &&
    pilotLocationAllowed() && pilotId(location.pathname) === page;
  function discard() {
    pending = [];
    window.clearTimeout(timer);
    timer = undefined;
  }
  function flush() {
    if (!permitted()) return discard();
    window.clearTimeout(timer);
    timer = undefined;
    while (pending.length) {
      const events = pending.splice(0,20);
      void fetch("/api/behavior", {
        method:"POST", headers:{"Content-Type":"application/json","X-Apogee-Measurement":"allow-v2"},
        credentials:"omit", referrerPolicy:"no-referrer", cache:"no-store", redirect:"error", keepalive:true,
        body:JSON.stringify({events}),
      }).catch(() => {});
    }
  }
  function enqueue(event: PilotEvent) {
    if (!permitted()) return;
    pending.push(event);
    if (pending.length >= 20) flush();
    else if (timer === undefined) timer = window.setTimeout(flush, 850);
  }
  let reading = createPilotReading(page, device, enqueue);
  reading.open(origin?.to === page && origin.until >= performance.now() ? origin.from : "unknown");
  const controls = new Map<Element,string>();
  const exposed = new Set<string>();
  let zones: [string,Element][] = [];
  let dirty = true, previous: number | undefined, suspended = false;
  const onlyOpening = page === "P045";
  const changes = spec.minimal ? null : new MutationObserver(() => { dirty = true; });
  changes?.observe(document.body,{childList:true,subtree:true,attributes:true,
    attributeFilter:["href","open","disabled","data-tool-list","data-pilot-lesson","data-pilot-signal","data-pilot-start"]});
  function discover() {
    dirty = false;
    controls.clear(); zones = [];
    for (const [key,[,selector]] of Object.entries(spec.sections)) {
      const el = document.querySelector(selector);
      if (el) { zones.push([key,el]); reading.present(key); }
    }
    for (const [key,[,selector]] of Object.entries(spec.actions)) {
      for (const el of document.querySelectorAll(selector)) if (!controls.has(el)) controls.set(el,key);
    }
  }
  function interrupt() { previous = undefined; reading.interrupt(); }
  function sample() {
    if (onlyOpening) return;
    if (suspended || !focused()) { interrupt(); return; }
    if (dirty) discover();
    if (spec.minimal) {
      const form = document.querySelector("form[data-pilot-auth]");
      if (form?.querySelector('button[type=submit]:enabled')) reading.signal("available");
      if (form?.querySelector('[role=alert],[aria-invalid=true]')) reading.signal("error");
      return;
    }
    const now = performance.now();
    if (previous !== undefined && now - previous > 750) interrupt();
    const sections: string[] = [];
    let primary = "", distance = Infinity;
    for (const [key, el] of zones) if (visible(el,false)) {
      sections.push(key);
      const r = el.getBoundingClientRect();
      const d = Math.abs((Math.max(0,r.top)+Math.min(innerHeight,r.bottom))/2 - innerHeight*.45);
      if (d <= distance) { primary = key; distance = d; }
    }
    const height = document.documentElement.scrollHeight - innerHeight;
    reading.tick(now, previous === undefined ? 0 : now - previous, sections, primary, height > 0 ? scrollY * 100 / height : null);
    previous = now;
    for (const [el,key] of controls) if (!exposed.has(key) && visible(el,true)) {
      reading.expose(key); exposed.add(key);
    }
    for (const el of document.querySelectorAll("[data-pilot-signal]")) {
      if (visible(el,false)) reading.signal(el.getAttribute("data-pilot-signal")!);
    }
  }
  function action(event: Event) {
    const el = event.target;
    if (suspended || !event.isTrusted || !(el instanceof Element) || !focused() || !eligible(el)) return;
    if (spec.minimal) {
      if (event.type === "input" && el.closest("[data-pilot-auth]")) reading.signal("start");
      if (event.type === "submit" && el.matches("form[data-pilot-auth]")) {
        reading.signal("start"); reading.signal("submit");
      }
      if (event.type === "click" && el.closest("[data-pilot-google]")) reading.signal("google");
      return;
    }
    if (event.type === "input") return;
    // A quick activation after regaining focus can precede the next 250 ms sample.
    if (previous === undefined) sample();
    if (event.type === "auxclick" && ((event as MouseEvent).button !== 1 || !el.closest("a"))) return;
    if (dirty) discover();
    if (event.type === "submit") {
      if (!(el instanceof HTMLFormElement)) return;
      const submit = el.querySelector('button[type=submit]');
      if (!submit || !eligible(submit)) return;
      const key = controls.get(submit);
      if (key === "annual.pay" && !event.defaultPrevented && !el.querySelector(":invalid")) {
        reading.checkout(); flush();
      } else if (key === "filter.apply") reading.act(key);
      return;
    }
    let marked: string | undefined;
    for (let node: Element | null = el; node && !marked; node = node.parentElement) marked = controls.get(node);
    if (event.type === "playing") {
      if (marked === "player.first") reading.act(marked);
      if (el.closest("[data-pilot-course]")) reading.signal("playing");
      return;
    }
    if (marked && (marked.startsWith("faq.") || marked.startsWith("contents.")) && el.closest("details[open]")) return;
    if (marked && marked !== "annual.pay" && marked !== "player.first") reading.act(marked);
    const link = el.closest("a[href]");
    if (!(link instanceof HTMLAnchorElement)) return;
    forgetTransition();
    const to = destination(link);
    if (!to || to === page || (to === "external" && !marked)) return;
    reading.navigate(to);
    if (event instanceof MouseEvent && event.button === 0 && !event.metaKey && !event.ctrlKey &&
        !event.shiftKey && !event.altKey && (!link.target || link.target === "_self") && Object.hasOwn(pilotPages,to)) {
      transition = {from:page, to, until: performance.now()+10000};
    }
  }
  function copyResult(event: Event) {
    if (!suspended && focused() && page === "P048") reading.signal(event.type === "apogee:copied" ? "copied" : "manual");
  }
  function finish() {
    if (suspended) return;
    suspended = true;
    if (page === "P036" || page === "P043") setMeasuredForm();
    if (pilotId(location.pathname) === page) forgetTransition();
    if (permitted()) { reading.end(); flush(); } else discard();
  }
  function resume(event: PageTransitionEvent) {
    if (!event.persisted || !suspended || !permitted() || !pilotLocationAllowed()) return;
    forgetTransition(); interrupt();
    device = behaviorDevice();
    bindForm();
    reading = createPilotReading(page, device, enqueue);
    exposed.clear(); suspended = false; dirty = true;
    reading.open("unknown"); sample();
  }
  function visibility() { interrupt(); if (document.hidden) flush(); else sample(); }
  const unsubscribe = subscribeBehavior(() => {
    if (!behaviorAllowed()) {
      stopped = true; forgetTransition(); discard();
      if (page === "P036" || page === "P043") setMeasuredForm();
    }
  });
  const events = onlyOpening ? [] : spec.minimal ? ["click","submit","input"] : ["click","submit","auxclick","playing"];
  for (const name of events) document.addEventListener(name, action, true);
  if (page === "P048") {
    window.addEventListener("apogee:copied",copyResult);
    window.addEventListener("apogee:manual",copyResult);
  }
  window.addEventListener("pagehide",finish);
  window.addEventListener("pageshow",resume);
  if (!spec.minimal) window.addEventListener("blur",interrupt);
  document.addEventListener("visibilitychange",visibility);
  const clock = onlyOpening ? undefined : window.setInterval(sample,250);
  sample();
  return () => {
    finish(); unsubscribe(); changes?.disconnect();
    if (clock !== undefined) window.clearInterval(clock);
    for (const name of events) document.removeEventListener(name,action,true);
    window.removeEventListener("apogee:copied",copyResult);
    window.removeEventListener("apogee:manual",copyResult);
    window.removeEventListener("pagehide",finish);
    window.removeEventListener("pageshow",resume);
    window.removeEventListener("blur",interrupt);
    document.removeEventListener("visibilitychange",visibility);
  };
}

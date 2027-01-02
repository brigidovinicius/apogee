import { armCalendarReceipt } from "./calendar-receipt";
import { acceptsCalendarResult } from "@/lib/journey-actions";
import { modelId, pageModels } from "@/lib/page-contract";
import { contentCode, contentId, contentPages } from "@/lib/content-contract";
import { pilotId, pilotPages, type PilotEvent } from "@/lib/pilot-contract";
import { behaviorAllowed, behaviorDevice, setMeasuredForm, subscribeBehavior, currentSample, trafficHeaders } from "./behavior-client";
import { campaignFrom, grokSignals, grokVariant } from "@/lib/grok-campaign";
import { createPilotReading } from "./pilot-reading";

// One pending, allowlisted transition in this document only. Never store a route or a visitor key.
let transition: { from: string; to: string; until: number } | undefined;
let nextModel:typeof transition;
export function forgetTransition() { transition = undefined; nextModel=undefined; }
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
const excluded = ':disabled,[aria-disabled=true],[hidden],[inert],[data-measurement-choice],[data-ap-consent],[data-no-measurement]';
function eligible(el: Element) {
  return el.isConnected && !el.closest(excluded + ',[aria-hidden=true]');
}
// Only fixed kinds of semantic controls. Never inspect text, values, coordinates,
// private link parameters or button IDs. A plain tap on a container is not an action.
function sharedNavigation(el:Element) {
  if (!el.closest("a[href],summary,button[aria-expanded]")) return;
  if (el.closest("header[data-tone]")) return "other.header";
  if (el.closest('aside[aria-label="Menu de membros"]')) return "other.members";
  if (el.closest("footer")) return "other.footer";
}
function otherControl(el:Element) {
  const anchor=el.closest("a[href]");
  if (anchor) return anchor.hasAttribute("download") ? "other.download" : "other.link";
  if (el.closest("summary")) return el.closest("details[open]") ? "other.close" : "other.open";
  if (el.closest('button,[role=button],[role=tab],input[type=button]')) return "other.button";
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

// Wait for the approved server-rendered marker, including streamed route transitions.
// The pathname is compared locally only. It is never part of an event.
export function observeContent(page:string, pathname:string) {
  if (!behaviorAllowed() || !pilotLocationAllowed() || contentId(pathname)!==page) return;
  let stop: (() => void) | undefined;
  const expected=pathname.replace(/\/$/,"");
  const waiting=new MutationObserver(start);
  function start(){
    if(stop || !behaviorAllowed() || location.pathname.replace(/\/$/,"")!==expected) return;
    for (const root of document.querySelectorAll("[data-cj-page]")){
      if (root.getAttribute("data-cj-path")!==expected || root.getAttribute("data-cj-page")!==page)continue;
      const item=root.getAttribute("data-cj-item");
      if (!contentCode(item)) continue;
      waiting.disconnect();
      stop=observePilot(page,item,root);
      break;
    }
  }
  waiting.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["data-cj-item","data-cj-path"]});
  start();
  return ()=>{waiting.disconnect();stop?.();};
}

// Classify the entry point in memory only. The list keeps its existing analytics.
export function watchArticleEntry(){
  function click(event:MouseEvent){
    forgetTransition();
    if(!behaviorAllowed() || !pilotLocationAllowed() || !event.isTrusted || event.button!==0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
    const link=event.target.closest("a[href]");
    if(!(link instanceof HTMLAnchorElement) || link.origin!==location.origin || (link.target && link.target!=="_self"))return;
    const to=contentId(link.pathname);
    const from=link.closest("[data-cj-post]")?.getAttribute("data-cj-post");
    if(to && (from==="featured" || from==="list"))transition={from,to,until:performance.now()+10000};
  }
  document.addEventListener("click",click,true);
  return ()=>document.removeEventListener("click",click,true);
}

function sourceModel(path:string){
  const id=modelId(path);
  if(id)return pageModels[id].minimal ? null : id;
  if(contentId(path))return "post";
  switch(path.replace(/\/$/,"")){
    case "":return "home";
    case "/comunidade":return "community";
    case "/membros":return "members";
    default:return null;
  }
}

// Keep only a short-lived pair of allowed route categories in this document.
export function watchModelEntry(pathname:string){
  const from=sourceModel(pathname);
  if(!from)return;
  function click(event:MouseEvent){
    nextModel=undefined;
    if(!behaviorAllowed() || location.pathname!==pathname || !pilotLocationAllowed() || !event.isTrusted ||
      event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !(event.target instanceof Element))return;
    const link=event.target.closest("a[href]");
    if(!(link instanceof HTMLAnchorElement) || link.origin!==location.origin || link.hasAttribute("download") ||
      (link.target && link.target!=="_self"))return;
    const to=modelId(link.pathname);
    if(to && !pageModels[to].minimal && from!==to)nextModel={from:from!,to,until:performance.now()+10000};
  }
  document.addEventListener("click",click,true);
  const unsubscribe=subscribeBehavior(()=>{if(!behaviorAllowed())nextModel=undefined;});
  return ()=>{document.removeEventListener("click",click,true);unsubscribe();};
}

export function observeModel(page:string,pathname:string){
  if(!behaviorAllowed() || !pilotLocationAllowed() || modelId(pathname)!==page)return;
  const spec=pageModels[page];
  // These lists share a shell with a loading or error state. Wait for the actual list.
  const marked=spec.path.includes("[") || ["P003","P019","P034"].includes(page);
  const selector=marked ? '[data-journey-page="'+page+'"]' :
    spec.path.startsWith("/membros/") ? "#conteudo-membro" : "main#experiencia";
  let stop:(()=>void)|undefined;
  const waiting=new MutationObserver(start);
  function start(){
    if(stop || location.pathname!==pathname || !behaviorAllowed() || !pilotLocationAllowed())return;
    const root=document.querySelector(selector);
    if(!root)return;
    waiting.disconnect();
    stop=observePilot(page,undefined,root,selector);
  }
  waiting.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["data-journey-page"]});
  start();
  return ()=>{waiting.disconnect();stop?.();};
}

export function observePilot(page: string, item?:string, root:Document|Element=document, selector?:string) {
  const model=pageModels[page];
  const origin = model ? nextModel : transition;
  forgetTransition();
  const content = item !== undefined;
  const initial = location.pathname;
  if (!behaviorAllowed() || !pilotLocationAllowed() || (model ? modelId(initial) : content ? contentId(initial) : pilotId(initial)) !== page) return;
  const spec = model ?? (content ? contentPages[page] : pilotPages[page]);
  let pending: PilotEvent[] = [], timer: number | undefined, stopped = false;
  let device = behaviorDevice();
  let traffic = currentSample();
  function bindForm() {
    if (page === "P036" || page === "P043") setMeasuredForm({page,device,
      allowed:()=>!stopped && pilotLocationAllowed() && pilotId(location.pathname) === page});
  }
  bindForm();
  const permitted = () => !stopped && behaviorAllowed();
  const focused = () => permitted() && document.visibilityState === "visible" && document.hasFocus() &&
    pilotLocationAllowed() && location.pathname === initial;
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
        method:"POST", headers:{"Content-Type":"application/json",...trafficHeaders(traffic),"X-Apogee-Measurement":model?"allow-v4":content?"allow-v3":"allow-v2"},
        credentials:"omit", referrerPolicy:"no-referrer", cache:"no-store", redirect:"error", keepalive:true,
        body:JSON.stringify({events:content ? events.map(row=>({...row,item})) : events}),
      }).catch(() => {});
    }
  }
  function dispatchWhenReady(){
    timer=undefined;
    if(permitted() && traffic?.waiting()) timer=window.setTimeout(dispatchWhenReady,850);
    else flush();
  }
  function enqueue(event: PilotEvent) {
    if (!permitted()) return;
    pending.push(event);
    if (pending.length >= 20 && (!traffic?.waiting() || pending.length>=60)) flush();
    else if (timer === undefined) timer = window.setTimeout(dispatchWhenReady, 850);
  }
  function startReading() {
    const variant = page === "P024" ? grokVariant(campaignFrom(location.search)) : null;
    return createPilotReading(page, device, row => {
      enqueue(row);
      if (!variant) return;
      const target = variant + "." + row.event + "." + row.target;
      if (Object.hasOwn(grokSignals, target)) enqueue({page, device, event: "signal", target});
    });
  }
  let reading = startReading();
  reading.open(origin?.to === page && origin.until >= performance.now() ? origin.from : "unknown");
  const controls = new Map<Element,string>();
  const exposed = new Set<string>();
  let zones: [string,Element][] = [];
  let dirty = true, previous: number | undefined, suspended = false;
  const onlyOpening = page === "P045" || !!model?.minimal;
  const changes = spec.minimal ? null : new MutationObserver(() => { dirty = true; });
  function listen() {
    changes?.observe(root===document ? document.body : root,{childList:true,subtree:true,attributes:true,
      attributeFilter:["href","open","disabled","aria-pressed","aria-disabled","data-behavior-action","data-behavior-filter","data-calendar-view","data-journey-complete","data-tool-list","data-pilot-lesson","data-pilot-signal","data-pilot-start"]});
  }
  listen();
  // Same-path filter and month changes may replace the main element without remounting
  // the tracker. Reattach to the same model without generating a second opening.
  function screenAvailable() {
    if (!selector || root.isConnected!==false) return true;
    const replacement=document.querySelector(selector);
    if (!replacement) return false;
    changes?.disconnect(); root=replacement; dirty=true; interrupt(); listen();
    return true;
  }
  function discover() {
    dirty = false;
    controls.clear(); zones = [];
    for (const [key,[,selector]] of Object.entries(spec.sections)) {
      // A results list can span many cards. Keep the same section while scrolling past its first card.
      const matches = model ? root.querySelectorAll(selector) : [root.querySelector(selector)];
      for (const el of matches) if (el) { zones.push([key,el]); reading.present(key); }
    }
    for (const [key,[,selector]] of Object.entries(spec.actions)) {
      for (const el of root.querySelectorAll(selector)) if (!controls.has(el)) controls.set(el,key);
    }
  }
  function interrupt() { previous = undefined; reading.interrupt(); }
  function sample() {
    if (onlyOpening) return;
    if (suspended || !focused() || !screenAvailable()) { interrupt(); return; }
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
      if (!sections.includes(key)) sections.push(key);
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
    if (content || model) return;
    for (const el of document.querySelectorAll("[data-pilot-signal]")) {
      if (visible(el,false)) reading.signal(el.getAttribute("data-pilot-signal")!);
    }
  }
  function action(event: Event) {
    const target = event.target;
    if (suspended || !event.isTrusted || !(target instanceof Element) || !focused()) return;
    let el = target;
    // A pointer can land on the decorative mark inside an accessible control.
    // Keep the original target's opt-outs, then check the control and its ancestors.
    if (page === "P024" && event.type === "click" && el.closest('[data-icon][aria-hidden=true],svg[aria-hidden=true]')) {
      if (!el.isConnected || el.closest(excluded)) return;
      el = el.closest('button,a[href],summary') ?? el;
    }
    if (!eligible(el) || !screenAvailable()) return;
    if (spec.minimal) {
      if (event.type === "input" && el.closest("[data-pilot-auth]")) reading.signal("start");
      if (event.type === "submit" && el.matches("form[data-pilot-auth]")) {
        reading.signal("start"); reading.signal("submit");
      }
      if (event.type === "click" && el.closest("[data-pilot-google]")) reading.signal("google");
      return;
    }
    if (event.type === "input" || el.closest("form[data-pilot-auth]")) return;
    const shared = page!=="P047" && (event.type==="click" || event.type==="auxclick") ? sharedNavigation(el) : undefined;
    if (root!==document && !root.contains(el) && !shared) return;
    if (event.type === "change") {
      if (el.matches('form[data-behavior-filter] select,form[data-behavior-filter] input:is([type=checkbox],[type=radio])')) {
        if (previous === undefined) sample();
        reading.act("other.filter");
      }
      return;
    }
    // A quick activation after regaining focus can precede the next 250 ms sample.
    if (previous === undefined) sample();
    if (event.type === "auxclick" && ((event as MouseEvent).button !== 1 || !el.closest("a"))) return;
    if (dirty) discover();
    if (event.type === "submit") {
      if (!(el instanceof HTMLFormElement)) return;
      const submit = (event as SubmitEvent).submitter ?? el.querySelector('button[type=submit],input[type=submit],button:not([type])');
      if (submit && (!eligible(submit) || (root!==document && !root.contains(submit)))) return;
      const key = (submit && controls.get(submit)) || controls.get(el);
      if (key === "annual.pay") {
        if (!event.defaultPrevented && !el.querySelector(":invalid")) { reading.checkout(); flush(); }
        return;
      }
      if (page==="P047" && !key) return;
      reading.act(key ?? "other.submit");
      const operation=key?.split(".")[1];
      if ((operation==="save" || operation==="remove") && acceptsCalendarResult(page,operation+".ok")) {
        const owner=reading;
        armCalendarReceipt(el,answer=>{
          if (!permitted() || suspended || reading!==owner || location.pathname!==initial || !pilotLocationAllowed()) return;
          owner.result(operation+"."+answer);
          flush();
        });
      }
      return;
    }
    // Native submit controls also dispatch a submit event (including Enter).
    // Count an actual submission once, not the click plus the submission.
    if (el.closest('form button[type=submit], form button:not([type]), form input[type=submit], form input[type=image]')) return;
    let marked: string | undefined;
    for (let node: Element | null = el; node && !marked; node = node.parentElement) marked = controls.get(node);
    if (event.type!=="playing" && page!=="P047") {
      // Closing an expander isn't another opening of its primary action.
      if (el.closest("summary") && el.closest("details[open]")) marked="other.close";
      marked ??=shared ?? otherControl(el);
    }
    if (model) {
      if (event.type==="playing" || (!marked && page==="P047")) return;
      if (marked) reading.act(marked);
      const link=el.closest("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.hasAttribute("download") ||
        !["https:","http:"].includes(link.protocol)) return;
      if (link.origin!==location.origin) { if(marked)reading.navigate("external");return; }
      if(link.pathname===initial)return;
      const to=sourceModel(link.pathname);
      if(to && to!==page)reading.navigate(to);
      else if(!to && marked)reading.navigate("internal");
      return;
    }
    if (event.type === "playing") {
      if (marked === "player.first") reading.act(marked);
      if (el.closest("[data-pilot-course]")) reading.signal("playing");
      return;
    }
    if (marked && marked !== "annual.pay" && marked !== "player.first") reading.act(marked);
    const link = el.closest("a[href]");
    if (!(link instanceof HTMLAnchorElement)) return;
    transition=undefined;
    if(content){
      const same=link.origin===location.origin;
      if(same && link.pathname===initial)return;
      if(!root.contains(link) && !shared)return;
      const post=same && contentId(link.pathname);
      if(!same && link.protocol!=="https:" && link.protocol!=="http:")return;
      reading.navigate(!same?"external":post?"other":/^\/(membros\/)?blog\/?$/.test(link.pathname)?"index":"internal");
      if(post && event instanceof MouseEvent && event.button===0 && !event.metaKey && !event.ctrlKey &&
        !event.shiftKey && !event.altKey && (!link.target || link.target==="_self")){
        transition={from:"other",to:post,until:performance.now()+10000};
      }
      return;
    }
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
    if (location.pathname === initial) forgetTransition();
    if (permitted()) { reading.end(); flush(); } else discard();
  }
  function resume(event: PageTransitionEvent) {
    if (!event.persisted || !suspended || !permitted() || location.pathname!==initial || !pilotLocationAllowed()) return;
    forgetTransition(); interrupt();
    device = behaviorDevice();
    traffic = currentSample();
    bindForm();
    reading = startReading();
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
  const events = onlyOpening ? [] : spec.minimal ? ["click","submit","input"] : ["click","submit","auxclick","playing","change"];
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

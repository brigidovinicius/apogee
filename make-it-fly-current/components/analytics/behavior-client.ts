"use client";
import { behaviorPage, validBehaviorEvent, type BehaviorEvent, type BehaviorEventName } from "@/lib/behavior-contract";
export const BEHAVIOR_CHOICE_KEY = "apogee:behavior-choice:v1";
export const BEHAVIOR_CHOICE_EVENT = "apogee:behavior-choice";
let choice: "allow" | "deny" | null = null;
let enabled = false;
let authPilot = false;
// Hold only an undecided first batch, for at most 15 seconds. An activation
// before dispatch upgrades the entire opening, including the view. No IDs.
type Context = "webdriver" | "active" | "unknown";
type Sample = { read:()=>Context; waiting:()=>boolean; stop:()=>void };
let sample: Sample | undefined;
function evidence(wheel=false):Context {
  if (navigator.webdriver === true) return "webdriver";
  if (navigator.webdriver === false && (wheel || navigator.userActivation?.isActive) &&
      document.visibilityState === "visible" && document.hasFocus()) return "active";
  return "unknown";
}
export function beginTraffic(detailed=true) {
  if (!behaviorAllowed()) return;
  const until=performance.now()+15000;
  let signal=evidence(), frozen=false;
  const inputs=["pointerup","keydown","wheel"];
  const note=(event:Event)=>{
    if (!event.isTrusted || frozen || !behaviorAllowed()) return;
    const next=evidence(event.type==="wheel");
    if(next!=="unknown") {signal=next; stop();}
  };
  const stop=()=>{for(const key of inputs) window.removeEventListener(key,note,true);};
  if(detailed && signal==="unknown"){
    for(const key of inputs) window.addEventListener(key,note,{capture:true,passive:true});
  }
  const current:Sample={
    read(){
      if (!frozen) {
        if(signal==="unknown") signal=evidence();
        frozen=true;
        stop();
      }
      return signal;
    },
    waiting:()=>detailed && !frozen && signal==="unknown" && !document.hidden && performance.now()<until,
    stop,
  };
  sample=current;
  return () => {
    stop();
    if (sample===current) {
      void flushBehavior();
      sample=undefined;
    }
  };
}
export function trafficContext(){
  return sample && behaviorAllowed() ? sample.read() : undefined;
}
export const currentSample = () => sample;
export function trafficHeaders(context:Sample|undefined): Record<string,string> {
  const signal = context && behaviorAllowed() ? context.read() : undefined;
  return signal ? {"X-Apogee-Context":signal} : {};
}

type AuthScreen = "P036" | "P043";
let activeForm: {page: AuthScreen; device: BehaviorEvent["device"]; allowed: () => boolean} | undefined;
export function setMeasuredForm(scope?: typeof activeForm) { activeForm = scope; }
export function authMeasurement(page: AuthScreen) {
  if (!behaviorAllowed()) return;
  if (!authPilot) return page === "P036" ? behaviorDevice() : undefined;
  if (activeForm?.page === page && activeForm.allowed()) return "v2-" + activeForm.device;
}
let queue: BehaviorEvent[] = [];
let timer: number | undefined;
export function browserRefusesBehavior() {
  return typeof navigator !== "undefined" && (navigator.doNotTrack === "1" || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true);
}
export function readBehaviorChoice() {
  if (typeof window === "undefined") return null;
  try {
    const stored = localStorage.getItem(BEHAVIOR_CHOICE_KEY);
    choice = stored === "allow" || stored === "deny" ? stored : null;
  } catch { /* Choice remains in memory when storage is unavailable. */ }
  return choice;
}
export function configureBehavior(value: boolean, pilotEnabled = false) {
  authPilot = value && pilotEnabled;
  if (!authPilot) setMeasuredForm();
  const changed = enabled !== value;
  enabled = value;
  if (!value) clearBehaviorQueue();
  if (changed && typeof window !== "undefined") window.dispatchEvent(new Event(BEHAVIOR_CHOICE_EVENT));
}
export function getBehaviorSnapshot(): "pending" | "refused" | "allow" | "deny" | "ask" {
  if (!enabled) return "pending";
  if (browserRefusesBehavior()) return "refused";
  return readBehaviorChoice() ?? "ask";
}
export function subscribeBehavior(listener: () => void) {
  const notify = () => { if (!behaviorAllowed()) clearBehaviorQueue(); listener(); };
  const storage = (event: StorageEvent) => { if (event.key === BEHAVIOR_CHOICE_KEY || event.key === null) notify(); };
  window.addEventListener(BEHAVIOR_CHOICE_EVENT, notify);
  window.addEventListener("storage", storage);
  return () => { window.removeEventListener(BEHAVIOR_CHOICE_EVENT, notify); window.removeEventListener("storage", storage); };
}
export function behaviorAllowed() { return enabled && !browserRefusesBehavior() && readBehaviorChoice() === "allow"; }
export function behaviorDevice(): BehaviorEvent["device"] { return window.matchMedia("(max-width: 800px)").matches ? "mobile" : "desktop"; }
export function clearBehaviorQueue() {
  sample?.stop();
  sample = undefined;
  queue = [];
  if (timer !== undefined && typeof window !== "undefined") window.clearTimeout(timer);
  timer = undefined;
}
export function setBehaviorChoice(value: "allow" | "deny") {
  choice = value;
  try { localStorage.setItem(BEHAVIOR_CHOICE_KEY, value); } catch { /* No persistent tracking fallback. */ }
  if (value === "deny") clearBehaviorQueue();
  window.dispatchEvent(new Event(BEHAVIOR_CHOICE_EVENT));
}
export function trackBehavior(event: BehaviorEventName, target: string, page = typeof window === "undefined" ? null : behaviorPage(window.location.pathname), device?: BehaviorEvent["device"]) {
  if (!behaviorAllowed() || !page || (authPilot && page === "signup")) return;
  const item = { page, event, target, device: device ?? behaviorDevice() };
  if (!validBehaviorEvent(item) || queue.length >= 40) return;
  queue.push(item);
  if (queue.length >= 20 && (!sample?.waiting() || queue.length>=40)) void flushBehavior();
  else if (timer === undefined) timer = window.setTimeout(dispatchWhenReady, 1000);
}
function dispatchWhenReady(){
  timer=undefined;
  if(behaviorAllowed() && sample?.waiting()) timer=window.setTimeout(dispatchWhenReady, 1000);
  else void flushBehavior();
}
export async function flushBehavior() {
  if (!behaviorAllowed()) { clearBehaviorQueue(); return; }
  if (timer !== undefined) window.clearTimeout(timer);
  timer = undefined;
  if (!queue.length) return;
  const events = queue.splice(0, 20);
  if (queue.length) void flushBehavior();
  try {
    await fetch("/api/behavior", {
      method: "POST", headers: { "Content-Type": "application/json", "X-Apogee-Measurement": "allow-v1", ...trafficHeaders(sample) },
      credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store", redirect: "error", keepalive: true,
      body: JSON.stringify({ events }),
    });
  } catch { /* Best effort: never retry or interrupt a user flow. */ }
  if (queue.length && behaviorAllowed() && timer === undefined) timer = window.setTimeout(dispatchWhenReady, 1000);
}

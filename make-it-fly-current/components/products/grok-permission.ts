"use client";

import { browserRefusesBehavior } from "@/components/analytics/behavior-client";

// The existing positive expiry means granted. A negative expiry remembers a
// refusal for the same period, without a URL, click ID or visitor ID.
const storageKey = "apogee:grok-ads:v1";
const changed = "apogee:grok-ads-change";
const maxAge = 30 * 24 * 60 * 60 * 1000;
let storageFailed = false;

function decision() {
  if (typeof window === "undefined" || storageFailed || browserRefusesBehavior()) return null;
  try {
    const stored = window.localStorage.getItem(storageKey) ?? "";
    if (!/^-?[1-9]\d{12}$/.test(stored)) return 0;
    const until = Math.abs(Number(stored));
    const now = Date.now();
    return until > now && until <= now + maxAge ? Number(stored) : 0;
  } catch { return null; }
}

export function grokChoice() {
  const value = decision();
  return value === null ? "blocked" : value === 0 ? "ask" : value > 0 ? "allow" : "deny";
}

export function permissionExpiry() {
  return Math.max(0, decision() ?? 0);
}

export function setGrokPermission(allow: boolean) {
  if (allow && browserRefusesBehavior()) return false;
  try {
    window.localStorage.setItem(storageKey, String((allow ? 1 : -1) * (Date.now() + maxAge)));
    storageFailed = false;
  } catch {
    storageFailed = true;
    try { window.localStorage.removeItem(storageKey); } catch { /* Fail closed in this tab. */ }
  }
  window.dispatchEvent(new Event(changed));
  return grokChoice() === (allow ? "allow" : "deny");
}

export function watchGrokPermission(listener: () => void) {
  let timer: number | undefined;
  const refresh = () => {
    schedule();
    listener();
  };
  function schedule() {
    window.clearTimeout(timer);
    const until = Math.abs(decision() ?? 0);
    // setTimeout cannot represent 30 days in a single call.
    if (until) timer = window.setTimeout(refresh, Math.min(2_000_000_000, Math.max(1, until - Date.now())));
  }
  const storage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== storageKey) return;
    try {
      if (event.storageArea !== window.localStorage) return;
      storageFailed = false;
    } catch { storageFailed = true; }
    refresh();
  };
  schedule();
  window.addEventListener(changed, refresh);
  window.addEventListener("pageshow", refresh);
  window.addEventListener("storage", storage);
  window.addEventListener("focus", refresh);
  return () => {
    window.clearTimeout(timer);
    window.removeEventListener(changed, refresh);
    window.removeEventListener("pageshow", refresh);
    window.removeEventListener("storage", storage);
    window.removeEventListener("focus", refresh);
  };
}

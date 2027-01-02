"use client";

import { browserRefusesBehavior } from "@/components/analytics/behavior-client";

// Independent of the site's aggregate analytics preference. Only the expiry
// of an explicit grant is stored, never the URL, click ID or visitor ID.
const storageKey = "apogee:grok-ads:v1";
const changed = "apogee:grok-ads-change";
const maxAge = 30 * 24 * 60 * 60 * 1000;
let denied = false;

export function permissionExpiry() {
  if (typeof window === "undefined" || denied || browserRefusesBehavior()) return 0;
  try {
    const until = Number(window.localStorage.getItem(storageKey));
    const now = Date.now();
    return Number.isSafeInteger(until) && until > now && until <= now + maxAge ? until : 0;
  } catch { return 0; }
}

export function setGrokPermission(allow: boolean) {
  denied = !allow || browserRefusesBehavior();
  let saved = false;
  try {
    if (denied) window.localStorage.removeItem(storageKey);
    else window.localStorage.setItem(storageKey, String(Date.now() + maxAge));
    saved = true;
  } catch { denied = true; }
  window.dispatchEvent(new Event(changed));
  return saved && Boolean(permissionExpiry()) === allow;
}

export function watchGrokPermission(listener: () => void) {
  let timer: number | undefined;
  const refresh = () => {
    schedule();
    listener();
  };
  function schedule() {
    window.clearTimeout(timer);
    const until = permissionExpiry();
    // setTimeout cannot represent 30 days in a single call.
    if (until) timer = window.setTimeout(refresh, Math.min(2_000_000_000, Math.max(1, until - Date.now())));
  }
  const storage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== storageKey) return;
    try {
      if (event.storageArea !== window.localStorage) return;
      denied = false;
    } catch { denied = true; }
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

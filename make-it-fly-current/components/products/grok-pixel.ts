import { AI_TEAM_PRICE_CENTS, AI_TEAM_SLUG } from "@/content/products";
import { campaignFrom, validClick, grokDataset } from "@/lib/grok-campaign";
import { browserRefusesBehavior } from "@/components/analytics/behavior-client";

// Public ID, never the Conversions API credential. The SDK sees the URL and referrer.
const apogee = "https://www.apogee.community";
const path = "/produtos/" + AI_TEAM_SLUG;
const anchors = new Set(["", "#experiencia", "#oferta", "#sobre", "#duvidas", "#simular", "#equipe", "#conteudo", "#medicao-curso"]);
const adKeys = new Set(["utm_source","utm_medium","utm_campaign","utm_term","utm_content","utm_id","campaign_id","ad_id","adset_id","fbclid"]);

export function publicOfferUrl(href: string, referrer: string) {
  try {
    const url = new URL(href);
    if (url.origin !== apogee || url.pathname !== path || url.username || url.password || !anchors.has(url.hash)) return false;
    if (referrer) {
      const from = new URL(referrer);
      if (from.protocol !== "https:" || from.search || from.hash || from.username || from.password || ![path,"/"].includes(from.pathname)) return false;
    }
    const params = url.searchParams;
    if (!url.search) return true;
    const ad = campaignFrom(url.search);
    if (!ad && !(params.size === 1 && validClick(params.get("fbclid")))) return false;
    for (const [key,value] of params) {
      if (!adKeys.has(key) || params.getAll(key).length !== 1) return false;
      if (key === "fbclid" && !validClick(value)) return false;
      if (key === "utm_id" && value !== ad?.campaign) return false;
      if (!["utm_source","utm_medium","fbclid"].includes(key) && !/^[1-9][0-9]{4,23}$/.test(value)) return false;
    }
    return true;
  } catch { return false; }
}

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  loaded: boolean;
  version: string;
  push?: Fbq;
  disablePushState?: boolean;
};
type PixelWindow = Window & { fbq?: Fbq; _fbq?: Fbq };
let owned: Fbq | undefined;
let initialized = false;

function install() {
  const win = window as PixelWindow;
  if (owned && win.fbq === owned && win._fbq === owned) return owned;
  // Do not send this page's events to an unrelated installation.
  if (win.fbq || win._fbq) return;
  const fbq: Fbq = (...args) => {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue.push(args);
  };
  fbq.queue = [];
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.disablePushState = true;
  fbq.version = "2.0";
  win.fbq = win._fbq = owned = fbq;
  const sdk = document.createElement("script");
  sdk.async = true;
  sdk.referrerPolicy = "no-referrer";
  sdk.src = "https://connect.facebook.net/en_US/fbevents.js";
  sdk.onerror = () => {
    if (win.fbq !== fbq) return;
    fbq.queue.length = 0;
    delete win.fbq;
    if (win._fbq === fbq) delete win._fbq;
    owned = undefined;
    initialized = false;
    sdk.remove();
  };
  document.head.appendChild(sdk);
  return fbq;
}

export function grokPixelAllowed(id?: string) {
  return id === grokDataset && typeof window !== "undefined" && !browserRefusesBehavior()
    && publicOfferUrl(window.location.href, document.referrer);
}

// Only the enclosing offer may grant permission. Counts are scoped to this mount.
export function createGrokPixel(id?: string) {
  let active = false, viewed = false, started = false;
  const product = { content_ids: [AI_TEAM_SLUG], content_type: "product", currency: "BRL", value: AI_TEAM_PRICE_CENTS / 100 };
  function revoke() {
    if (!active) return;
    active = false;
    if (!owned) { viewed = started = false; return; }
    try {
      if (!owned.callMethod) {
        // A slow SDK must not replay a consent that has since been withdrawn.
        owned.queue.length = 0;
        initialized = viewed = started = false;
      } else owned("consent","revoke");
    } catch { /* Marketing must never block navigation or payment. */ }
  }
  function choose(allow: boolean) {
    if (!allow || !grokPixelAllowed(id)) return revoke();
    if (active && owned) return;
    try {
      const fbq = install();
      if (!fbq) return;
      active = true;
      fbq("consent","grant");
      if (!initialized) {
        fbq("set","autoConfig",false,id);
        fbq("init",id);
        initialized = true;
      }
      if (!viewed) {
        fbq("trackSingle",id,"PageView");
        fbq("trackSingle",id,"ViewContent",product);
        viewed = true;
      }
    } catch { revoke(); }
  }
  function checkout() {
    if (!grokPixelAllowed(id)) return revoke();
    if (!active || started || !owned) return;
    started = true;
    try { owned("trackSingle",id,"InitiateCheckout",product); } catch { revoke(); }
  }
  return { choose, checkout, revoke };
}

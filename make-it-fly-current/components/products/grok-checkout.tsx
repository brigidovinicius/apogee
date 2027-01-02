"use client";
import { createContext, useContext, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { behaviorDevice, getBehaviorSnapshot, subscribeBehavior } from "@/components/analytics/behavior-client";
import { campaignFrom } from "@/lib/grok-campaign";
import { createGrokPixel } from "./grok-pixel";
import { permissionExpiry, watchGrokPermission } from "./grok-permission";

const PixelContext = createContext<ReturnType<typeof createGrokPixel> | null>(null);

function permission() {
  // A disabled tracker (including an internal/admin visit) must stay disabled.
  const status = getBehaviorSnapshot();
  return status === "pending" || status === "refused" ? 0 : permissionExpiry();
}

export function GrokPixelScope({id,children}:{id?:string; children:ReactNode}) {
  const [pixel] = useState(() => createGrokPixel(id));
  useEffect(() => {
    if (!id) return;
    const refresh = () => pixel.choose(Boolean(permission()));
    const stop = watchGrokPermission(refresh);
    const stopSite = subscribeBehavior(refresh);
    refresh();
    window.addEventListener("pagehide", pixel.revoke);
    window.addEventListener("popstate", refresh);
    window.addEventListener("hashchange", refresh);
    return () => {
      stop();
      stopSite();
      window.removeEventListener("pagehide", pixel.revoke);
      window.removeEventListener("popstate", refresh);
      window.removeEventListener("hashchange", refresh);
      pixel.revoke();
    };
  }, [pixel, id]);
  return <PixelContext.Provider value={pixel}>{children}</PixelContext.Provider>;
}

export function GrokCheckout({url,className,children,meta}:{url:string;className:string;children:ReactNode;meta:boolean}){
  const [waiting,setWaiting]=useState(false);
  const busy=useRef(false);
  const pixel=useContext(PixelContext);

  async function purchase(e:MouseEvent<HTMLAnchorElement>){
    if(e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button!==0)return;
    if(busy.current){ e.preventDefault(); return; }
    const grant = permission();
    if (!grant) {
      pixel?.revoke();
      return;
    }
    pixel?.checkout();
    const search = location.search;
    const campaign = campaignFrom(search);
    if (!campaign) return;
    e.preventDefault();
    busy.current=true;
    setWaiting(true);
    const target=new URL(url);
    const timeout=new AbortController();
    const timer=window.setTimeout(()=>timeout.abort(),1800);
    try {
      const response=await fetch("/api/grok/atribuicao",{
        method:"POST",credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",cache:"no-store",
        signal:timeout.signal,headers:{"Content-Type":"application/json","X-Grok-Consent":"grok-v2",
          "X-Apogee-Context":navigator.webdriver?"webdriver":"active"},
        body:JSON.stringify({...campaign,click:meta?campaign.click:null,device:behaviorDevice()}),
      });
      if(response.status===200){
        const {reference}=await response.json();
        if(typeof reference === "string" && /^grk_[a-f0-9]{32}$/.test(reference) &&
            grant === permission() && location.search === search)
          target.searchParams.set("client_reference_id",reference);
      }
    } catch { /* Attribution must never prevent checkout. */ }
    finally { window.clearTimeout(timer); busy.current=false; setWaiting(false); }
    const link=document.createElement("a");
    link.href=target.href;
    link.referrerPolicy="no-referrer";
    link.click();
  }
  return <a href={url} className={className} data-ap-button="checkout" data-ap-size="large"
    aria-busy={waiting || undefined} onClick={purchase} referrerPolicy="no-referrer">
    {waiting?"Abrindo pagamento…":children}
  </a>;
}

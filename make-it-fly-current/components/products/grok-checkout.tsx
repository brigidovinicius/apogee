"use client";
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { behaviorDevice, getBehaviorSnapshot, setBehaviorChoice, subscribeBehavior } from "@/components/analytics/behavior-client";
import { campaignFrom } from "@/lib/grok-campaign";
import { createGrokPixel } from "./grok-pixel";
import { grokChoice, permissionExpiry, setGrokPermission, watchGrokPermission } from "./grok-permission";

const PixelContext = createContext<ReturnType<typeof createGrokPixel> | null>(null);

export function GrokNotice() {
  const site = useSyncExternalStore(subscribeBehavior, getBehaviorSnapshot, () => "pending");
  const ads = useSyncExternalStore(watchGrokPermission, grokChoice, () => "blocked");
  const [custom, setCustom] = useState(false);
  const [usage, setUsage] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [failed, setFailed] = useState(false);
  if (failed) return <p role="status">Não foi possível salvar a escolha. O Pixel continua desligado.</p>;
  if (site === "pending" || site === "refused" || ads !== "ask") return null;
  function choose(allowAds:boolean, allowUsage:boolean) {
    // A choice made elsewhere, including in another tab, takes precedence.
    if (grokChoice() !== "ask") return;
    if (!setGrokPermission(allowAds)) { setFailed(true); return; }
    if (site === "ask" && getBehaviorSnapshot() === "ask") setBehaviorChoice(allowUsage ? "allow" : "deny");
  }
  return <aside className="grok-notice" data-ap-consent="" data-ap-panel="" data-measurement-choice=""
    aria-label="Preferências de medição">
    <p>{site === "ask" ? "Podemos medir o uso do site e compartilhar visitas e compras com a Meta pelo Pixel e cookies?" :
        "Podemos usar o Pixel e cookies da Meta para medir visitas e compras deste curso?"}</p>
    <div className="grok-decisions">
      <button type="button" data-ap-button="secondary" aria-expanded={custom} aria-controls="grok-options"
        onClick={()=>setCustom(!custom)}>{custom ? "Voltar" : "Ajustar"}</button>
      {!custom && <>
        <button type="button" data-ap-button="secondary" onClick={()=>choose(false,false)}>Recusar</button>
        <button type="button" data-ap-button="secondary" onClick={()=>choose(true,true)}>Aceitar</button>
      </>}
    </div>
    <div id="grok-options" hidden={!custom}>
      {site === "ask" && <label><input type="checkbox" checked={usage} onChange={e=>setUsage(e.target.checked)} />
        Permitir contagens de visitas, cliques e tempo de leitura no site.</label>}
      <label><input type="checkbox" checked={marketing} onChange={e=>setMarketing(e.target.checked)} />
        Permitir cookies da Meta, vincular a compra ao anúncio e compartilhar a medição com a Meta. A escolha vale por até 30 dias.</label>
      <p>Você pode comprar de qualquer forma. O link de pagamento pode indicar a versão da oferta. Consulte ou altere suas escolhas em <a href="/privacidade#medicao-curso">Privacidade e medição</a>.</p>
      <button type="button" data-ap-button="secondary" onClick={()=>choose(marketing,usage)}>Salvar escolhas</button>
    </div>
  </aside>;
}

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

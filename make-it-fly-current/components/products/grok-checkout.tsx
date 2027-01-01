"use client";
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { behaviorDevice, browserRefusesBehavior, getBehaviorSnapshot, setBehaviorChoice, subscribeBehavior } from "@/components/analytics/behavior-client";
import { campaignFrom } from "@/lib/grok-campaign";

import { createGrokPixel, grokPixelAllowed } from "./grok-pixel";

const PixelContext = createContext<{id?: string; pixel: ReturnType<typeof createGrokPixel>} | null>(null);
export function GrokPixelScope({id,children}:{id?:string; children:ReactNode}) {
  const [value] = useState(() => ({id,pixel:createGrokPixel(id)}));
  useEffect(() => {
    if (!value.id) return;
    const {revoke} = value.pixel;
    const check = () => { if (!grokPixelAllowed(value.id)) revoke(); };
    window.addEventListener("pagehide",revoke);
    window.addEventListener("popstate",check);
    window.addEventListener("hashchange",check);
    return () => {
      window.removeEventListener("pagehide",revoke);
      window.removeEventListener("popstate",check);
      window.removeEventListener("hashchange",check);
      revoke();
    };
  },[value]);
  return <PixelContext.Provider value={value}>{children}</PixelContext.Provider>;
}

export function GrokCheckout({url,className,children,meta}:{url:string;className:string;children:ReactNode;meta:boolean}){
  const status=useSyncExternalStore(subscribeBehavior,getBehaviorSnapshot,()=>"pending");
  const [waiting,setWaiting]=useState(false);
  const opt=useRef<HTMLInputElement>(null);
  const busy=useRef(false);
  const tracking=useContext(PixelContext);
  const pixel=meta && grokPixelAllowed(tracking?.id);
  const eligible=status!=="pending" && status!=="refused";
  const campaign=eligible && typeof location!=="undefined"?campaignFrom(location.search):null;

  async function purchase(e:MouseEvent<HTMLAnchorElement>){
    // Preserve the verified Payment Link for JS-free checkout, refusals and transient failures.
    if(e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button!==0)return;
    if(busy.current){ e.preventDefault(); return; }
    tracking?.pixel.checkout();
    if(!campaign || !opt.current?.checked || browserRefusesBehavior())return;
    e.preventDefault();
    busy.current=true;
    setWaiting(true);
    const target=new URL(url);
    const timeout=new AbortController();
    const timer=window.setTimeout(()=>timeout.abort(),1800);
    try {
      const response=await fetch("/api/grok/atribuicao",{
        method:"POST",credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",cache:"no-store",
        signal:timeout.signal,headers:{"Content-Type":"application/json","X-Grok-Consent":"grok-v1",
          "X-Apogee-Context":navigator.webdriver?"webdriver":"active"},
        body:JSON.stringify({...campaign,click:meta?campaign.click:null,device:behaviorDevice()}),
      });
      if(response.status===200){
        const {reference}=await response.json();
        if(/^grk_[a-f0-9]{32}$/.test(reference) && opt.current?.checked && !browserRefusesBehavior())
          target.searchParams.set("client_reference_id",reference);
      }
    } catch { /* Attribution must never prevent checkout. */ }
    finally { window.clearTimeout(timer); busy.current=false; setWaiting(false); }
    // Preserve the no-referrer contract on the external hop.
    const link=document.createElement("a");
    link.href=target.href;
    link.referrerPolicy="no-referrer";
    link.click();
  }
  return <>
    {campaign && <div className="grok-choice" data-measurement-choice="">
      <label><input key={campaign.ad} type="checkbox" autoComplete="off" ref={opt}
        onChange={e=>tracking?.pixel.choose(pixel && e.currentTarget.checked)} />
        <span>Permito vincular esta compra ao anúncio na Apogee e na Stripe{pixel
          ? (campaign.click ? " e informar à Meta minha visita, o início do pagamento e a compra" : " e informar à Meta minha visita e o início do pagamento")
          : meta && campaign.click ? " e informar a conversão à Meta" : ""}. Opcional.</span>
      </label>
      <a href="#medicao-curso" onClick={()=>{
        const details=document.getElementById("medicao-curso")?.closest("details");
        if(details)details.open=true;
      }}>Como funciona</a>
    </div>}
    <a href={url} className={className} data-ap-button="checkout" data-ap-size="large"
      aria-busy={waiting || undefined} onClick={purchase} referrerPolicy="no-referrer">
      {waiting?"Abrindo pagamento…":children}
    </a>
  </>;
}

export function GrokPreferences({meta}:{meta:boolean}){
  const status=useSyncExternalStore(subscribeBehavior,getBehaviorSnapshot,()=>"pending");
  const tracking=useContext(PixelContext);
  if(status==="pending" || status==="refused")return null;
  const pixel=meta && grokPixelAllowed(tracking?.id);
  const campaign=campaignFrom(location.search);
  return <div className="grok-preferences" data-measurement-choice="">
    <details className="grok-choice">
      <summary data-ap-disclosure="">Preferências de medição</summary>
      <div id="medicao-curso" tabIndex={-1}>
        <p>Contamos visitas e cliques por dia e tipo de dispositivo, sem associar essas contagens à compra. A escolha fica neste navegador e pode ser alterada aqui.</p>
        <label><input type="checkbox" checked={status==="allow"} onChange={e=>setBehaviorChoice(e.target.checked?"allow":"deny")}/>
          Permitir a contagem de visitas e cliques</label>
        {pixel && <>
          {!campaign && <label><input type="checkbox" autoComplete="off"
            onChange={e=>tracking?.pixel.choose(e.currentTarget.checked)} />
            Permitir que a Meta meça esta visita e o início do pagamento</label>}
          <p>Ao autorizar a medição da Meta{campaign ? " na oferta" : ""}, você permite que o Pixel use cookies e compartilhe a visita, o produto, o início do pagamento e dados do navegador com a Meta, que pode tratar esses dados fora do Brasil. A escolha é opcional e vale nesta página. Desmarque para interromper novos envios.</p>
        </>}
        {campaign && <>
          <p><strong>Como identificamos uma compra vinda de um anúncio?</strong></p>
          <p>Somente se você marcar a opção de atribuição antes da compra, a Apogee e a Stripe poderão registrar no pagamento os códigos do anúncio, conjunto e campanha, a origem e o tipo de dispositivo. O vínculo vale apenas para essa compra. Você pode desmarcar a opção antes de seguir para a Stripe.</p>
          {meta && campaign.click && <p>Com sua autorização, após o pagamento a Meta receberá o código do clique, dados do navegador, produto, horário, valor e uma referência aleatória. Não enviamos nome, e-mail nem cartão. A Meta pode tratar esses dados fora do Brasil.</p>}
          <p>A limpeza ocorre na próxima gravação após sete dias para dados temporários e após 90 dias para a atribuição local. A Stripe mantém a origem no registro financeiro. Você pode solicitar a exclusão pelo canal de privacidade.</p>
          <a href="#oferta" data-ap-button="secondary">Voltar à oferta</a>
        </>}
        <p><a href="/privacidade" target="_blank" rel="noreferrer">Privacidade e contato</a></p>
      </div>
    </details>
  </div>;
}

"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { behaviorPage, blogRadarArticle } from "@/lib/behavior-contract";
import { observeCallsToAction } from "./cta-observer";
import { observeGrokOffer } from "./grok-behavior";
import { beginTraffic, behaviorDevice, configureBehavior, flushBehavior, getBehaviorSnapshot, setBehaviorChoice, subscribeBehavior, trackBehavior } from "./behavior-client";
import { modelId, pageModels } from "@/lib/page-contract";
import { contentId } from "@/lib/content-contract";
import { pilotId } from "@/lib/pilot-contract";
import { forgetTransition, observePilot, observeContent, watchArticleEntry, observeModel, watchModelEntry } from "./pilot-observer";
import styles from "./behavior.module.css";

export function BehaviorTracker({ trafficEnabled = false, pagesEnabled = false, contentEnabled = false, pilotEnabled = false, grokEnabled = false, ctaEnabled = false, manage = false, grant = null }: {
  trafficEnabled?: boolean; pagesEnabled?: boolean; contentEnabled?: boolean; pilotEnabled?: boolean; grokEnabled?: boolean; ctaEnabled?: boolean; manage?: boolean; grant?: string | null;
} = {}) {
  const pathname = usePathname();
  const snapshot = useSyncExternalStore(subscribeBehavior, getBehaviorSnapshot, () => "pending");
  const allowed = snapshot === "allow";
  const ready = snapshot !== "pending";
  const id = pilotEnabled ? pilotId(pathname) : null;
  const pilot = id === "P024" && !grokEnabled ? null : id;
  const content = contentEnabled ? contentId(pathname) : null;
  const model=pagesEnabled ? modelId(pathname) : null;
  const page = pilot || model ? null : behaviorPage(pathname, grokEnabled, ctaEnabled);
  useEffect(() => {
    if (!trafficEnabled || !allowed || !(model || content || pilot || page)) return;
    const detailed = !((model && pageModels[model].minimal) || ["P036","P043","P045"].includes(pilot ?? ""));
    let release = beginTraffic(detailed);
    const resume = (event:PageTransitionEvent) => {
      if (event.persisted) { release?.(); release = beginTraffic(detailed); }
    };
    window.addEventListener("pageshow",resume);
    return () => { window.removeEventListener("pageshow",resume); release?.(); };
  },[trafficEnabled,allowed,model,content,pilot,page,pathname]);
  useEffect(() => {
    if (!pilotEnabled && !contentEnabled && !pagesEnabled) return;
    if (!allowed) { forgetTransition(); return; }
    if (model) return observeModel(model,pathname);
    if (content) return observeContent(content,pathname);
    if (pilot) return observePilot(pilot);
    forgetTransition();
  }, [pilotEnabled,contentEnabled,pagesEnabled,pilot,content,model,pathname,allowed]);
  useEffect(()=>{
    if(allowed && contentEnabled && /^\/(membros\/)?blog\/?$/.test(pathname)) return watchArticleEntry();
  },[allowed,contentEnabled,pathname]);
  useEffect(()=>{
    if(allowed && pagesEnabled)return watchModelEntry(pathname);
  },[allowed,pagesEnabled,pathname]);
  useEffect(() => {
    configureBehavior(true, pilotEnabled);
    return () => configureBehavior(false);
  }, [pilotEnabled]);

  useEffect(() => {
    if (!page || !ready || !allowed) return;
    // Keep the two existing editorial conversion counters independent of the page version.
    const key=blogRadarArticle(pathname);
    if (!key) return;
    trackBehavior("blog_radar_view",key,page);
    let recorded=false;
    const conversion=(event:MouseEvent)=>{
      if (recorded || !event.isTrusted || (event.type==="auxclick" && event.button!==1) ||
        !(event.target instanceof Element) || !event.target.closest("[data-blog-article-sources]")) return;
      const link=event.target.closest<HTMLAnchorElement>("a[href]");
      if(!link) return;
      try {
        const destination=new URL(link.href,window.location.origin);
        if(destination.origin!==window.location.origin)return;
        const target=behaviorPage(destination.pathname);
        if(target!=="radar_list" && target!=="radar_detail")return;
        recorded=true;
        trackBehavior("blog_radar_click",key,page);
        void flushBehavior();
      } catch { /* Invalid destinations are ignored. */ }
    };
    document.addEventListener("click",conversion,true);
    document.addEventListener("auxclick",conversion,true);
    return ()=>{
      document.removeEventListener("click",conversion,true);
      document.removeEventListener("auxclick",conversion,true);
      void flushBehavior();
    };
  }, [pathname,page,ready,allowed]);

  useEffect(() => {
    if (!page || content || !ready || !allowed) return;
    // One page view per navigation/effective consent change; no pre-consent events.
    const device = page === "grok_offer" || ctaEnabled ? behaviorDevice() : undefined;
    trackBehavior("page_view", "view", page, device);
    const stopOffer = device && page === "grok_offer" ? observeGrokOffer(device) : undefined;
    const depths = new Set<number>();
    const sections = new Set<string>();
    let visibleSeconds = 0;
    let lastTick = performance.now();
    const tick = window.setInterval(() => {
      const now = performance.now();
      const elapsed = Math.min((now - lastTick) / 1000, 2);
      lastTick = now;
      if (document.visibilityState !== "visible" || !document.hasFocus()) return;
      const previous = visibleSeconds;
      visibleSeconds += elapsed;
      for (const milestone of [15, 30, 60]) if (previous < milestone && visibleSeconds >= milestone) trackBehavior("engaged_time", `${milestone}s`, page, device);
    }, 1000);
    const scroll = () => {
      const height = document.documentElement.scrollHeight - window.innerHeight;
      if (height <= 0) return;
      const depth = window.scrollY / height * 100;
      for (const milestone of [25, 50, 75, 100]) if (depth >= milestone - 0.5 && !depths.has(milestone)) { depths.add(milestone); trackBehavior("scroll_depth", String(milestone), page, device); }
    };
    const click = (event: MouseEvent) => {
      if (!event.isTrusted || !(event.target instanceof Element)) return;
      const filter = event.target.closest<HTMLElement>("[data-behavior-filter]");
      if (filter && filter.tagName !== "FORM") { trackBehavior("filter_apply", filter.dataset.behaviorFilter || "", page); return; }
      const action = event.target.closest<HTMLElement>("[data-behavior-action]");
      if (action && action.tagName !== "FORM" && !(action instanceof HTMLButtonElement && action.disabled)) { trackBehavior("action", action.dataset.behaviorAction || "", page); return; }
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!link) return;
      try {
        const destination = new URL(link.href, window.location.origin);
        const target = destination.origin === window.location.origin ? behaviorPage(destination.pathname) : null;
        if (target) trackBehavior("navigation", target, page);
      } catch { /* Unrecognized links have no measurement. */ }
    };
    const submit = (event: Event) => {
      if (!event.isTrusted || !(event.target instanceof HTMLFormElement)) return;
      const filter = event.target.dataset.behaviorFilter;
      if (filter) { trackBehavior("filter_apply", filter, page); void flushBehavior(); }
      const action = event.target.dataset.behaviorAction;
      if (action) { trackBehavior("action", action, page); void flushBehavior(); }
    };
    const hide = () => void flushBehavior();
    const visibility = () => { lastTick = performance.now(); if (document.visibilityState === "hidden") hide(); };
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(entries => {
      for (const entry of entries) {
        const section = entry.target as HTMLElement;
        const target = section.dataset.annualStage || section.id;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.35 && !sections.has(target)) {
          sections.add(target);
          trackBehavior("section_view", target, page);
        }
      }
    }, { threshold: 0.35 });
    const observeSections = () => document.querySelectorAll("[data-flight-section][id], [data-annual-stage]").forEach(section => observer?.observe(section));
    observeSections();
    // The pending checkout refreshes in place when the server confirms the invoice.
    const updates = observer && page === "annual_summary" ? new MutationObserver(observeSections) : null;
    if (updates) updates.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("scroll", scroll, { passive: true });
    document.addEventListener("click", click); document.addEventListener("submit", submit, true);
    window.addEventListener("pagehide", hide); document.addEventListener("visibilitychange", visibility);
    scroll();
    return () => {
      stopOffer?.();
      window.clearInterval(tick); observer?.disconnect(); updates?.disconnect();
      window.removeEventListener("scroll", scroll); document.removeEventListener("click", click); document.removeEventListener("submit", submit, true);
      window.removeEventListener("pagehide", hide); document.removeEventListener("visibilitychange", visibility);
      void flushBehavior();
    };
  }, [pathname, page, ready, allowed, ctaEnabled, content]);

  useEffect(() => {
    if (page && !content && allowed && ctaEnabled) return observeCallsToAction(page, behaviorDevice(), grant);
  }, [pathname, page, allowed, ctaEnabled, grant, content]);

  if (!page && !pilot && !content && !model) return null;
  return <>
    {page !== "grok_offer" && pilot !== "P024" && <BehaviorPreferences key={pathname} traffic={trafficEnabled} extended={ctaEnabled} content={!!content} minimal={!!model && !!pageModels[model].minimal}
      docked={ctaEnabled && (page === "home" || page === "annual_offer" || pilot === "P001" || pilot === "P010")} />}
    {manage && <a data-ap-button="secondary" data-measurement-choice="" className={styles.settings} href="/membros/notificacoes/preferencias#jornada">
      {grant && allowed ? "Jornada vinculada à conta · Gerenciar" : "Preferências de jornada da conta"}
    </a>}
  </>;
}

// The disclosure, translated text and bottom safe area all affect the space available to menus.
function measureNotice(panel: HTMLElement | null) {
  if (!panel) return;
  const style = panel.ownerDocument.body.style;
  const prompt = panel.querySelector("summary");
  const actions = panel.querySelector("div");
  const measure = () => {
    // Keep oversized controls together in the footer, as on short screens.
    // Expanding the explanatory text must not change the docking decision.
    const controls = (prompt?.offsetHeight ?? 0) + (actions?.offsetHeight ?? 0);
    panel.toggleAttribute("data-inline", controls > window.innerHeight * 0.45);
    style.setProperty("--ap-notice-height", `${panel.offsetHeight}px`);
  };
  measure();
  const observer = new ResizeObserver(measure);
  observer.observe(panel, { box: "border-box" });
  if (prompt) observer.observe(prompt);
  if (actions) observer.observe(actions);
  window.addEventListener("resize", measure);
  return () => {
    window.removeEventListener("resize", measure);
    observer.disconnect();
    style.removeProperty("--ap-notice-height");
  };
}

export function BehaviorPreferences({ course = false, extended = false, docked = false, content = false, minimal = false, traffic = false }: {
  course?: boolean; extended?: boolean; docked?: boolean; content?:boolean; minimal?:boolean; traffic?:boolean;
}) {
  const snapshot = useSyncExternalStore(subscribeBehavior, getBehaviorSnapshot, () => "pending");
  const [editing, setEditing] = useState(false);
  if (snapshot === "pending") return null;
  if (snapshot === "refused") return <span className={styles.status}>Medição de uso desativada pelo navegador</span>;
  if (snapshot !== "ask" && !editing) return <button type="button" data-ap-button="secondary" data-measurement-choice="" className={styles.settings} onClick={() => setEditing(true)}>Preferências de medição</button>;

  const choose = (value: "allow" | "deny") => { setBehaviorChoice(value); setEditing(false); };
  const firstChoice = docked && snapshot === "ask";
  return <aside data-ap-consent="" data-measurement-choice={course ? undefined : ""} className={styles.panel}
    ref={firstChoice ? measureNotice : undefined}
    data-docked={firstChoice ? "" : undefined} aria-label="Preferências de medição de uso">
    <details>
      <summary data-ap-disclosure="" aria-label="Medir o uso do site?">
        Medir o uso do site?
      </summary>
      <p>{minimal
        ? "Nesta página, contamos somente aberturas. A escolha também vale para a medição agregada de uso nas demais páginas."
        : content
        ? "Somamos aberturas, tempo em foco, rolagem e ações por post publicado. Não registramos o que você digita, suas buscas nem sua identidade nesta medição."
        : extended
        ? "Somamos visualizações, cliques, rolagem e tempo em foco para melhorar a Apogee. Vincular a jornada à conta exige outra autorização."
        : course ? "Somamos visualizações, cliques, rolagem e tempo de leitura para melhorar a oferta. Não gravamos sua tela nem o que você digita."
        : "Contamos visitas, cliques e etapas para melhorar o site, sem identificar você nem registrar o que digita."}
        {extended && !content && " Nas páginas detalhadas, contamos por tela e por post publicado as seções vistas, as ações e os caminhos entre páginas, sem identificar visitantes."}
        {traffic && " Usamos sinais do navegador, de foco e de interação para estimar se o acesso é humano ou automatizado, sem criar um identificador de visitante."}
        {" "}Você pode mudar sua escolha a qualquer momento. <a href="/privacidade">Privacidade</a>
      </p>
    </details>
    <div>
      <button type="button" data-ap-button="secondary" onClick={() => choose("deny")}>Recusar</button>
      <button type="button" data-ap-button="secondary" aria-label="Permitir medição" onClick={() => choose("allow")}>Permitir</button>
    </div>
  </aside>;
}

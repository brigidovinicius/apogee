"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Maximize, RotateCcw } from "lucide-react";
import type { PresentationProgress } from "@/lib/deliverables/team-progress";
import styles from "./presentation.module.css";

const source = "/api/membros/trilha/equipe/apresentacao";
const policy = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">`;

export function Presentation({ memberId, initial, serverTime, children }: {
  memberId: string; initial: PresentationProgress; serverTime: number; children?: React.ReactNode;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, retry] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [progress, setProgress] = useState(initial);
  const [status, setStatus] = useState(serverTime ? "" : "Sem sincronização");
  const latest = useRef(initial);
  const save = useRef<(change: Partial<PresentationProgress>) => void>(() => {});

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const controller = new AbortController();
    const start = performance.now();
    let timer = 0, stamp = serverTime, ready = false;
    let pending: PresentationProgress | null = null;

    async function flush() {
      clearTimeout(timer);
      timer = 0;
      const update = pending;
      if (!update) return;
      try {
        const response = await fetch("/api/membros/trilha/equipe", {
          method: "POST", keepalive: true, credentials: "same-origin",
          headers: { "Content-Type": "application/json", "X-Apogee-Member": memberId },
          body: JSON.stringify({ presentation: update, touched: stamp }),
        });
        if (!response.ok) throw Error();
        if (pending === update) { pending = null; setStatus("Salvo na conta"); }
      } catch {
        if (pending === update) setStatus("Sem sincronização");
      }
    }
    save.current = change => {
      latest.current = { ...latest.current, ...change };
      setProgress(latest.current);
      if (!serverTime) return;
      stamp = Math.max(stamp + 1, serverTime + Math.round(performance.now() - start));
      pending = latest.current;
      setStatus("Salvando…");
      if (change.completed !== undefined) void flush();
      else if (!timer) timer = window.setTimeout(flush, 1200);
    };
    function receive(event: MessageEvent) {
      if (!ready || event.source !== frame.current?.contentWindow || event.origin !== "null") return;
      const { type, position } = event.data ?? {};
      if (type === "apogee:escape") setExpanded(false);
      if (type === "apogee:reading" && Number.isInteger(position) && position >= 0 && position <= 1000 &&
          position !== latest.current.position) save.current({ position });
    }
    function hide() { if (document.hidden) void flush(); }
    function escape(event: KeyboardEvent) { if (event.key === "Escape") setExpanded(false); }

    window.addEventListener("message", receive);
    window.addEventListener("pagehide", flush);
    window.addEventListener("online", flush);
    window.addEventListener("keydown", escape);
    document.addEventListener("visibilitychange", hide);
    fetch(source, { signal: controller.signal, credentials: "same-origin", cache: "no-store", redirect: "error" })
      .then(async response => {
        if (!response.ok || !response.headers.get("Content-Type")?.startsWith("text/plain")) throw Error();
        const html = await response.text();
        if (controller.signal.aborted) return;
        element.onload = () => {
          ready = true;
          setState("ready");
          if (latest.current.position) {
            element.contentWindow?.postMessage({ type: "apogee:jump", position: latest.current.position }, "*");
          }
        };
        element.srcdoc = html.replace("<head>", "<head>" + policy);
      }).catch(() => { if (!controller.signal.aborted) setState("error"); });
    return () => {
      controller.abort();
      element.onload = null;
      window.removeEventListener("message", receive);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("online", flush);
      window.removeEventListener("keydown", escape);
      document.removeEventListener("visibilitychange", hide);
      void flush();
    };
  }, [memberId, serverTime, attempt]);

  return <article className={styles.reader} id="capitulo-2">
    <h2>Capítulo 2 · Crie sua equipe de funcionários IA</h2>
    <div id="modulo" className={styles.bar}>
      <span>{progress.completed ? "Apresentação concluída" : Math.min(99, Math.floor(progress.position / 10)) + "% da apresentação"}</span>
      <div className={styles.actions}>
        {progress.position > 0 && <button type="button" data-ap-button="secondary" disabled={state !== "ready"}
          onClick={() => frame.current?.contentWindow?.postMessage({ type: "apogee:jump", position: 0 }, "*")}>
          <RotateCcw size={16} aria-hidden="true" /> Voltar ao início
        </button>}
        <button data-ap-button="secondary" type="button" disabled={state !== "ready"} onClick={() => {
          const screen = frame.current?.parentElement;
          if (screen?.requestFullscreen) void screen.requestFullscreen().catch(() => setExpanded(true));
          else setExpanded(true);
        }}><Maximize size={16} aria-hidden="true" /> Tela cheia</button>
      </div>
    </div>
    <div className={styles.screen} data-expanded={expanded}>
      {state !== "ready" && <div className={styles.notice} role="status">
        {state === "loading" ? "Carregando apresentação…" : <>
          <p>Não foi possível abrir a apresentação. Confira sua conexão e seu acesso ao curso.</p>
          <button type="button" data-ap-button="secondary" onClick={() => { setState("loading"); retry(n => n + 1); }}>Tentar novamente</button>
        </>}
      </div>}
      <iframe ref={frame} data-loading={state !== "ready"} title="Out of Office · The Agent Era: From Idea to Execution"
        sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" />
      {expanded && <button className={styles.exit} type="button" data-ap-button="secondary" onClick={() => setExpanded(false)}>Sair da tela cheia</button>}
    </div>
    <div className={styles.bar}>
      <div className={styles.actions}>
        <button type="button" data-ap-button={progress.completed ? "secondary" : "primary"} disabled={!serverTime || state !== "ready"}
          onClick={() => save.current({ completed: !progress.completed })}>
          {progress.completed ? "Desfazer conclusão" : "Concluir apresentação"}
        </button>
        <a data-ap-button="secondary" href="https://x.ai/bot/3PfrUkn-FSAQHLWGd2S5X" target="_blank" rel="noopener noreferrer">Abrir Big Boss <ArrowUpRight size={16} aria-hidden="true" /></a>
      </div>
      <span role="status">{status}</span>
    </div>
    {children}
  </article>;
}

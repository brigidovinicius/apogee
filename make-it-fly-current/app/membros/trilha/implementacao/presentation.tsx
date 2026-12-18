"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight, Maximize, Presentation as SlideIcon, BookOpen } from "lucide-react";
import { outOfOfficeChapterTitle } from "@/lib/deliverables/education-tracks";
import type { PresentationProgress } from "@/lib/deliverables/team-progress";
import styles from "./presentation.module.css";

const source = "/api/membros/trilha/equipe/apresentacao?exibir=1&modo=";

export function Presentation({ memberId, initial, serverTime, children, startSlides }: {
  startSlides: boolean; memberId: string; initial: PresentationProgress; serverTime: number; children?: React.ReactNode;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [slides, setSlides] = useState(startSlides);
  const [available, setAvailable] = useState(false);
  const mode = startSlides ? "slides" : "leitura";

  const fullscreen = useCallback(() => {
    const screen = frame.current?.parentElement;
    if (!screen) return;
    if (document.fullscreenElement === screen) {
      void document.exitFullscreen();
      return;
    }
    frame.current?.focus();
    const open = () => window.open(source + (slides ? "slides" : "leitura"), "_blank", "noopener,noreferrer");
    if (screen.requestFullscreen) void screen.requestFullscreen().catch(open);
    else open();
  }, [slides]);

  function switchMode() {
    frame.current?.contentWindow?.postMessage({ type: "apogee:toggle" }, "*");
    frame.current?.focus();
    if (!slides && !document.fullscreenElement) fullscreen();
  }

  useEffect(() => {
    const player = frame.current;
    function received(event: MessageEvent) {
      if (event.origin !== "null" || event.source !== player?.contentWindow) return;
      if (event.data?.type === "apogee:mode" && typeof event.data.slides === "boolean") {
        setAvailable(true);
        setSlides(event.data.slides);
      }
      if (event.data?.type === "apogee:fullscreen") fullscreen();
    }
    function focusPlayer() {
      if (document.fullscreenElement === player?.parentElement) player?.focus();
    }
    window.addEventListener("message", received);
    document.addEventListener("fullscreenchange", focusPlayer);
    player?.contentWindow?.postMessage({ type: "apogee:status" }, "*");
    return () => {
      window.removeEventListener("message", received);
      document.removeEventListener("fullscreenchange", focusPlayer);
    };
  }, [fullscreen]);

  const [completed, setCompleted] = useState(initial.completed);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState(serverTime ? "" : "Sem sincronização");
  const stamp = useRef(serverTime);
  const [started] = useState(() => performance.now());

  async function toggleCompletion() {
    if (pending || !serverTime) return;
    setPending(true);
    setStatus("Salvando…");
    stamp.current = Math.max(stamp.current + 1, serverTime + Math.round(performance.now() - started));
    try {
      const response = await fetch("/api/membros/trilha/equipe", {
        method: "POST", keepalive: true, credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-Apogee-Member": memberId },
        body: JSON.stringify({ presentation: { ...initial, completed: !completed }, touched: stamp.current }),
      });
      if (!response.ok) throw Error();
      setCompleted(!completed);
      setStatus("Salvo na conta");
    } catch {
      setStatus("Não foi possível salvar. Tente novamente.");
    } finally {
      setPending(false);
    }
  }

  return <article className={styles.reader} id="capitulo-2">
    <h2>Capítulo 2 · {outOfOfficeChapterTitle}</h2>
    <div id="modulo" className={styles.bar}>
      <span>{completed ? "Apresentação concluída" : "Out of Office"}</span>
      <div className={styles.actions}>
        <button data-ap-button="primary" type="button" onClick={switchMode} disabled={!available}>
          {slides ? <BookOpen size={16} aria-hidden="true" /> : <SlideIcon size={16} aria-hidden="true" />}
          {slides ? "Leitura contínua" : "Apresentar slides"}
        </button>
        <button data-ap-button="secondary" type="button" onClick={fullscreen}>
          <Maximize size={16} aria-hidden="true" /> Tela cheia
        </button>
      </div>
    </div>
    <div className={styles.screen}>
      <iframe ref={frame} src={source + mode} onLoad={() => frame.current?.contentWindow?.postMessage({ type: "apogee:status" }, "*")} title="Out of Office · The Agent Era: From Idea to Execution"
        sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" />
    </div>
    <div className={styles.bar}>
      <div className={styles.actions}>
        <button type="button" data-ap-button={completed ? "secondary" : "primary"} disabled={!serverTime || pending}
          onClick={toggleCompletion}>
          {completed ? "Desfazer conclusão" : "Concluir apresentação"}
        </button>
        <a data-ap-button="secondary" href="https://x.ai/bot/3PfrUkn-FSAQHLWGd2S5X" target="_blank" rel="noopener noreferrer">Abrir Big Boss <ArrowUpRight size={16} aria-hidden="true" /></a>
      </div>
      <span role="status">{status}</span>
    </div>
    {children}
  </article>;
}

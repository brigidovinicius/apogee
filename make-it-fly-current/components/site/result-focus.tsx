"use client";

import { useEffect, useRef } from "react";

// Streaming, fonts and late card layout can move the target after native hash scrolling.
export function ResultFocus() {
  const notice = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    let stopWatching = () => {};
    function restore() {
      stopWatching();
      const message = notice.current;
      if (!message) return;
      message.hidden = true;
      const hash = window.location.hash.slice(1);
      if (!/^(artigo|oferta|competicao|edicao)-/.test(hash)) return;
      let id: string;
      try { id = decodeURIComponent(hash); } catch { return; }
      const item = document.getElementById(id);
      const target = item ?? message;
      message.hidden = Boolean(item);
      const reveal = () => target.scrollIntoView({
        block: target.clientHeight > window.innerHeight ? "start" : "center", behavior: "instant",
      });
      target.focus({ preventScroll: true });
      reveal();
      if (!("IntersectionObserver" in window)) return;
      // Correct a displaced card only until the visitor takes control.
      const observer = new IntersectionObserver(([entry]) => {
        if (entry && !entry.isIntersecting && document.activeElement === target &&
            window.location.hash.slice(1) === hash && !controller.signal.aborted) reveal();
      });
      const controller = new AbortController();
      const timer = window.setTimeout(stop, 1500);
      function stop() {
        observer.disconnect();
        controller.abort();
        window.clearTimeout(timer);
      }
      stopWatching = stop;
      for (const event of ["wheel", "touchstart", "pointerdown", "keydown", "popstate"]) {
        window.addEventListener(event, stop, { passive: true, signal: controller.signal });
      }
      observer.observe(target);
    }
    const frame = requestAnimationFrame(restore);
    window.addEventListener("hashchange", restore);
    return () => {
      stopWatching();
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", restore);
    };
  }, []);
  return <p ref={notice} tabIndex={-1} role="status" hidden>O item não está mais nesta lista. Confira os resultados ou ajuste os filtros.</p>;
}

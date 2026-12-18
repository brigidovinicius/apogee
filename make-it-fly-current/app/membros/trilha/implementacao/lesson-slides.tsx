"use client";

import { useEffect, useRef } from "react";
import styles from "./team.module.css";

// The iframe is opaque. Only its own window can ask to expand this example.
export function LessonSlides({ module, title }: { module: number; title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const src = "/api/membros/trilha/equipe/apresentacao?exibir=1&modo=slides#aula-" + module;

  useEffect(() => {
    const current = frame.current;
    function receive(event: MessageEvent) {
      if (!current || event.source !== current.contentWindow || event.origin !== "null" ||
          event.data?.type !== "apogee:fullscreen") return;
      const panel = current.parentElement;
      if (!panel) return;
      if (document.fullscreenElement === panel) {
        void document.exitFullscreen();
        return;
      }
      const open = () => window.open(src, "_blank", "noopener,noreferrer");
      if (panel.requestFullscreen) void panel.requestFullscreen().then(() => current.focus()).catch(open);
      else open();
    }
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [src]);

  return <div className={styles.examples} data-reading="4">
    <iframe ref={frame} title={"Out of Office · " + title} src={src}
      sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" />
  </div>;
}

"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { ABERTURA } from "@/content/site";
import { paintRedBullFrame } from "./red-bull-motion";
import styles from "./red-bull-support.module.css";

export function RedBullSupport({ cinematic = false, compact = false }: { cinematic?: boolean; compact?: boolean }) {
  const sceneRef = useRef<HTMLElement>(null);
  const standalone = cinematic && compact;

  useEffect(() => {
    const scene = sceneRef.current;
    if (!standalone || !scene) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;

    const draw = () => {
      frame = 0;
      const viewport = window.innerHeight;
      const fromTop = scene.getBoundingClientRect().top;
      const progress = (viewport * .86 - fromTop) / Math.max(1, viewport * .54);
      paintRedBullFrame(scene, reducedMotion.matches ? 1 : progress);
    };
    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(draw);
    }

    draw();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    reducedMotion.addEventListener("change", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      reducedMotion.removeEventListener("change", schedule);
      window.cancelAnimationFrame(frame);
    };
  }, [standalone]);

  const className = standalone ? [styles.sequence, styles.compact].join(" ") : cinematic ? styles.sequence : styles.support;
  return (
    <aside ref={sceneRef} id="apoios" className={className}
      data-home-scene={cinematic && !compact ? "apoios" : undefined} aria-labelledby="apoios-titulo">
      <div className={cinematic ? styles.stage : styles.row} data-energy-stage={cinematic || undefined}>
        <p id="apoios-titulo" className={cinematic ? styles.statement : styles.heading}>
          <span>Energizados</span>{" "}
          <em>por:</em>
        </p>
        <div className={cinematic ? styles.art : styles.partners}>
          <Image className={styles.can} src={ABERTURA.apoio.logo} alt="Red Bull" width={1726} height={4918}
            sizes={cinematic ? "(max-width: 767px) 22vw, 11vw" : "(max-width: 640px) 24px, 27px"} />
          {!cinematic && <Image src="/partners/impact-hub-floripa.webp" alt="Impact Hub Floripa"
            width={936} height={434} sizes="90px" />}
        </div>
      </div>
    </aside>
  );
}

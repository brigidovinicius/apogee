"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { stepCard, watchBenefitGestures } from "./benefit-scroll";
import styles from "./journal-home.module.css";

function useCarousel(behavior: ScrollBehavior = "auto") {
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  useEffect(() => {
    const row = track.current;
    if (!row) return;
    const sync = () => {
      const start = row.scrollLeft <= 2;
      const end = row.scrollWidth - row.clientWidth - row.scrollLeft <= 2;
      setEdges(current => current.start === start && current.end === end ? current : { start, end });
    };
    const resize = new ResizeObserver(sync);
    resize.observe(row);
    row.addEventListener("scroll", sync, { passive: true });
    sync();
    return () => {
      resize.disconnect();
      row.removeEventListener("scroll", sync);
    };
  }, []);

  function step(direction: number) {
    const row = track.current;
    if (row) stepCard(row, direction, behavior);
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    step(event.key === "ArrowLeft" ? -1 : 1);
  }

  return { track, edges, step, navigate };
}

export function BenefitsCarousel({ children }: { children: ReactNode }) {
  const { track, edges, step, navigate } = useCarousel("smooth");
  const canScroll = !edges.start || !edges.end;
  useEffect(() => {
    const row = track.current;
    const panel = row?.closest("section");
    if (row && panel) return watchBenefitGestures(row, panel);
  }, [track]);

  return (
    <>
      <div className={styles.benefitHeading}>
        <h2 id="home-community-title">Benefícios de ser membro</h2>
        <div className={styles.carouselControls} role="group" aria-label="Navegar pelos benefícios">
          <button data-ap-button="secondary" data-ap-icon-only="" type="button" aria-label="Benefício anterior" aria-controls="home-benefits-track"
            disabled={edges.start} onClick={() => step(-1)}><ArrowLeft size={20} aria-hidden="true" /></button>
          <button data-ap-button="secondary" data-ap-icon-only="" type="button" aria-label="Próximo benefício" aria-controls="home-benefits-track"
            disabled={edges.end} onClick={() => step(1)}><ArrowRight size={20} aria-hidden="true" /></button>
        </div>
      </div>
      <div id="home-benefits-track" ref={track} className={styles.benefitGrid}
        role="region" aria-label="Entregas da comunidade" tabIndex={canScroll ? 0 : undefined} onKeyDown={navigate}>
        {children}
      </div>
    </>
  );
}

export function CollectionCarousel({ children }: { children: ReactNode }) {
  const { track, edges, step, navigate } = useCarousel();

  return (
    <section id="colecao" className={styles.featureBand} aria-labelledby="home-collection-title" data-home-scene="colecao">
      <div className={styles.collectionShelf}>
        <div className={styles.collectionHeading}>
          <h2 id="home-collection-title">Vista-se como quem <em>cria.</em></h2>
          <Link data-ap-button="primary" className={styles.entryAction} href="/loja" prefetch={false}>Conhecer a coleção</Link>
          <div className={styles.carouselControls} role="group" aria-label="Navegar pela coleção">
            <button data-ap-button="secondary" data-ap-icon-only="" type="button" aria-label="Peça anterior" aria-controls="home-collection-track"
              disabled={edges.start} onClick={() => step(-1)}><ArrowLeft size={18} aria-hidden="true" /></button>
            <button data-ap-button="secondary" data-ap-icon-only="" type="button" aria-label="Próxima peça" aria-controls="home-collection-track"
              disabled={edges.end} onClick={() => step(1)}><ArrowRight size={18} aria-hidden="true" /></button>
          </div>
        </div>
        <div id="home-collection-track" ref={track} className={styles.collectionTrack}
          role="group" aria-label="Peças da coleção" tabIndex={0} onKeyDown={navigate}>
          {children}
        </div>
      </div>
    </section>
  );
}

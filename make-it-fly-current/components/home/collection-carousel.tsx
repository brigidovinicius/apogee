"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Children, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { stepCard, watchBenefitGestures } from "./benefit-scroll";
import styles from "./journal-home.module.css";

function useCarousel({ behavior = "auto", preserveItem = false }: {
  behavior?: ScrollBehavior;
  preserveItem?: boolean;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true, first: 0, visible: 1 });

  useEffect(() => {
    const row = track.current;
    if (!row) return;
    const cardStride = () => (row.children[1] as HTMLElement | undefined)?.offsetLeft || row.clientWidth || 1;
    let previousStride = cardStride();
    let currentIndex = Math.round(row.scrollLeft / previousStride);
    const sync = () => {
      const start = row.scrollLeft <= 2;
      const end = row.scrollWidth - row.clientWidth - row.scrollLeft <= 2;
      const stride = cardStride();
      const first = Math.round(row.scrollLeft / stride);
      const visible = Math.max(1, Math.round(row.clientWidth / stride));
      if (stride === previousStride) currentIndex = first;
      setEdges(current => current.start === start && current.end === end && current.first === first && current.visible === visible
        ? current : { start, end, first, visible });
    };
    const resize = new ResizeObserver(() => {
      const stride = cardStride();
      if (preserveItem && stride !== previousStride) {
        row.scrollTo({ left: currentIndex * stride, behavior: "instant" });
      }
      previousStride = stride;
      sync();
    });
    resize.observe(row);
    row.addEventListener("scroll", sync, { passive: true });
    sync();
    return () => {
      resize.disconnect();
      row.removeEventListener("scroll", sync);
    };
  }, [preserveItem]);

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
  const { track, edges, step, navigate } = useCarousel({ behavior: "smooth" });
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
  const { track, edges, step, navigate } = useCarousel({ preserveItem: true });

  const count = Children.count(children);
  const first = Math.min(edges.first + 1, count);
  const last = Math.min(first + edges.visible - 1, count);
  const canScroll = !edges.start || !edges.end;

  return (
    <section id="colecao" className={styles.featureBand} aria-labelledby="home-collection-title" data-home-scene="colecao">
      <div className={styles.collectionShelf}>
        <div className={styles.collectionHeading}>
          <h2 id="home-collection-title">Vista-se como quem <em>cria.</em></h2>
          <Link data-ap-button="primary" data-ap-size="large" href="/loja" prefetch={false}>
            Ver coleção <ArrowRight aria-hidden="true" />
          </Link>
        </div>
        <div id="home-collection-track" ref={track} className={styles.collectionTrack}
          role="group" aria-label="Peças da coleção" tabIndex={canScroll ? 0 : undefined} onKeyDown={navigate}>
          {children}
        </div>
        {canScroll && <div className={styles.collectionFooter}>
          <span>Coleção Apogee</span>
          <div className={styles.carouselControls} role="group" aria-label="Navegar pela coleção">
            <button data-ap-button="secondary" data-ap-icon-only="" type="button" aria-label="Peça anterior" aria-controls="home-collection-track"
              disabled={edges.start} onClick={() => step(-1)}><ArrowLeft aria-hidden="true" /></button>
            <span role="status" aria-atomic="true">{first === last ? first : `${first} a ${last}`} de {count}</span>
            <button data-ap-button="secondary" data-ap-icon-only="" type="button" aria-label="Próxima peça" aria-controls="home-collection-track"
              disabled={edges.end} onClick={() => step(1)}><ArrowRight aria-hidden="true" /></button>
          </div>
        </div>}
      </div>
    </section>
  );
}

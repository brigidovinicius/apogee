"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import styles from "./journal-home.module.css";

export function CollectionCarousel({ children }: { children: ReactNode }) {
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
    if (!row) return;
    const limit = row.scrollWidth - row.clientWidth;
    const positions = Array.from(row.children, card => Math.min(limit, (card as HTMLElement).offsetLeft));
    const target = direction > 0
      ? positions.find(left => left > row.scrollLeft + 2) ?? limit
      : positions.reverse().find(left => left < row.scrollLeft - 2) ?? 0;
    row.scrollTo({ left: target });
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    step(event.key === "ArrowLeft" ? -1 : 1);
  }

  return (
    <section id="colecao" className={styles.featureBand} aria-labelledby="home-collection-title" data-home-scene="colecao">
      <div className={styles.collectionShelf}>
        <div className={styles.collectionHeading}>
          <h2 id="home-collection-title">Vista-se como quem cria.</h2>
          <Link className={styles.entryAction} href="/loja" prefetch={false}>Conhecer a coleção</Link>
          <div className={styles.carouselControls} role="group" aria-label="Navegar pela coleção">
            <button type="button" aria-label="Peça anterior" aria-controls="home-collection-track"
              disabled={edges.start} onClick={() => step(-1)}><ArrowLeft size={18} aria-hidden="true" /></button>
            <button type="button" aria-label="Próxima peça" aria-controls="home-collection-track"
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

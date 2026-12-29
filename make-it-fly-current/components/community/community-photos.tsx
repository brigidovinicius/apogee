"use client";

import Image from "next/image";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import styles from "./community-editorial.module.css";

const photos = [
  {
    src: "/media/community/workshop-apresentacao.webp",
    alt: "Apresentadora com microfone conduz o workshop para a turma reunida com notebooks.",
  },
  {
    src: "/media/community/workshop-colaboracao.webp",
    alt: "Duas pessoas analisam juntas a tela de um notebook durante o workshop.",
  },
  {
    src: "/media/community/workshop-participantes.webp",
    alt: "Participantes acompanham a apresentação da Apogee.",
  },
  {
    src: "/media/community/workshop-dupla.webp",
    alt: "Dois participantes lado a lado trabalham nos notebooks.",
  },
  {
    src: "/media/community/workshop-pratica.webp",
    alt: "Participante testa o projeto no computador durante a atividade prática.",
  },
];

export function CommunityPhotos() {
  const track = useRef<HTMLDivElement>(null);
  const dragStart = useRef<number | null>(null);
  const [current, setCurrent] = useState(0);

  function show(index: number) {
    const row = track.current;
    if (!row) return;
    const target = (index + photos.length) % photos.length;
    row.scrollTo({ left: row.getBoundingClientRect().width * target });
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    show(current + (event.key === "ArrowLeft" ? -1 : 1));
  }

  return (
    <div className={styles.heroPhoto} role="group" aria-roledescription="carrossel"
      aria-label="Fotos da Apogee" onKeyDown={navigate}>
      <div className={styles.prints} aria-hidden="true">
        {[1, 2].map(offset => (
          <Image key={offset} src={photos[(current + offset) % photos.length].src}
            alt="" width={360} height={270} draggable={false} sizes="360px" />
        ))}
      </div>
      <div id="community-photos" ref={track} className={styles.photoTrack}
        role="group" aria-label="Fotos" tabIndex={0}
        onScroll={({ currentTarget: row }) => {
          if (row.clientWidth) setCurrent(Math.max(0, Math.min(photos.length - 1, Math.round(row.scrollLeft / row.clientWidth))));
        }}
        onPointerDown={event => {
          if (event.pointerType !== "mouse" || event.button !== 0) return;
          dragStart.current = event.clientX;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerUp={event => {
          if (dragStart.current === null) return;
          const delta = dragStart.current - event.clientX;
          dragStart.current = null;
          if (Math.abs(delta) > 36) show(current + Math.sign(delta));
        }}
        onLostPointerCapture={() => { dragStart.current = null; }}>
        {photos.map((photo, index) => (
          <div key={photo.src} className={styles.photoSlide} aria-hidden={index !== current}>
            <Image src={photo.src} alt={photo.alt} fill preload={index === 0} draggable={false}
              sizes="(max-width: 760px) 92vw, (max-width: 1240px) 44vw, 550px" />
          </div>
        ))}
      </div>
      <div className={styles.photoControls}>
        <button data-ap-button="secondary" data-ap-icon-only="" data-ap-on-media="" type="button" onClick={() => show(current - 1)} aria-controls="community-photos" aria-label="Foto anterior">
          <ArrowLeft size={19} aria-hidden="true" />
        </button>
        {photos.map((photo, index) => (
          <button data-ap-control="thumbnail" key={photo.src} type="button" className={styles.photoThumb}
            aria-label={`Ver foto ${index + 1} de ${photos.length}`} aria-current={current === index ? "true" : undefined}
            aria-controls="community-photos" onClick={() => show(index)}>
            <Image src={photo.src} alt="" width={120} height={88} sizes="60px" draggable={false} />
          </button>
        ))}
        <button data-ap-button="secondary" data-ap-icon-only="" data-ap-on-media="" type="button" onClick={() => show(current + 1)} aria-controls="community-photos" aria-label="Próxima foto">
          <ArrowRight size={19} aria-hidden="true" />
        </button>
      </div>
      <span className={styles.photoStatus} aria-live="polite" aria-atomic="true">
        Foto {current + 1} de {photos.length}. {photos[current].alt}
      </span>
    </div>
  );
}

"use client";

import Image from "next/image";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { CommunityPicture, thumbnail } from "./community-picture";
import styles from "./community-editorial.module.css";

const photos = [
  {
    src: "/media/community/out-of-office-oculos.webp",
    alt: "Participante sorri enquanto testa um par de óculos com fios.",
    position: "50% 26%",
  },
  {
    src: "/media/community/workshop-apresentacao.webp",
    alt: "Apresentadora conduz o workshop com a turma reunida e notebooks abertos.",
    position: "50% 50%",
  },
  {
    src: "/media/community/out-of-office-baia.webp",
    alt: "Dois participantes sorriem junto à janela, com a baía e os veleiros ao fundo.",
    position: "43% 50%",
  },
  {
    src: "/media/community/workshop-notebook.avif",
    alt: "Participante acompanha uma tarefa no notebook, com outra pessoa ao lado.",
    position: "40% 48%",
  },
  {
    src: "/media/community/out-of-office-brinde.webp",
    alt: "Participante de vestido rosa ergue uma lata amarela de Red Bull diante do rosto, com o mar ao fundo.",
    position: "50% 33%",
  },
  {
    src: "/media/community/workshop-palestrante.avif",
    alt: "Apresentadora sorri com o microfone na mão, diante do notebook.",
    position: "53% 40%",
  },
  {
    src: "/media/community/out-of-office-conversa.webp",
    alt: "Participantes conversam e sorriem ao ar livre.",
    position: "68% 45%",
  },
  {
    src: "/media/community/workshop-participantes.webp",
    alt: "Participantes acompanham a apresentação da Apogee.",
    position: "50% 45%",
  },
  {
    src: "/media/community/out-of-office-dupla.webp",
    alt: "Dois participantes no sofá trabalham com um notebook e um celular.",
    position: "60% 45%",
  },
  {
    src: "/media/community/workshop-plateia.avif",
    alt: "Participante acompanha o workshop sentada à mesa, com um notebook à frente.",
    position: "50% 45%",
  },
  {
    src: "/media/community/workshop-palco.avif",
    alt: "Apresentadora entre a tela e o painel de identificação do Codex.",
    position: "54% 45%",
  },
  {
    src: "/media/community/out-of-office-grupo.avif",
    alt: "Participantes se reúnem ao redor de um notebook junto à janela.",
    position: "42% 40%",
  },
] as const;

const thumbnailCount = 5;

export function CommunityPhotos() {
  const track = useRef<HTMLDivElement>(null);
  const dragStart = useRef<number | null>(null);
  const [current, setCurrent] = useState(0);
  const firstThumbnail = Math.max(0, Math.min(current - Math.floor(thumbnailCount / 2), photos.length - thumbnailCount));

  function show(index: number) {
    const row = track.current;
    if (!row) return;
    const target = (index + photos.length) % photos.length;
    // Skip intermediate full-size downloads when wrapping or jumping via thumbnails.
    row.scrollTo({ left: row.clientWidth * target, behavior: Math.abs(target - current) > 1 ? "instant" : "auto" });
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    // The focused thumbnail can disappear as the visible range moves.
    if (event.target instanceof Element && event.target.closest('[data-ap-control="thumbnail"]')) {
      track.current?.focus({ preventScroll: true });
    }
    show(current + (event.key === "ArrowLeft" ? -1 : 1));
  }

  return (
    <div className={styles.heroPhoto} role="group" aria-roledescription="carrossel"
      aria-label="Fotos da Apogee" onKeyDown={navigate}>
      <div className={styles.prints} aria-hidden="true">
        {[1, 2].map(offset => (
          <Image key={offset} src={thumbnail(photos[(current + offset) % photos.length].src)}
            alt="" width={160} height={120} draggable={false} unoptimized fetchPriority="low" />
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
            <CommunityPicture src={photo.src} alt={photo.alt}
              loading={index === current ? "eager" : "lazy"}
              fetchPriority={index === current ? "high" : "low"}
              preview={index === current ? undefined : thumbnail(photo.src)}
              style={{ objectPosition: photo.position }}
              sizes="(max-width: 760px) calc(90vw - 36px), (max-width: 1100px) 41vw, min(37vw, 510px)" />
          </div>
        ))}
      </div>
      <div className={styles.photoControls}>
        <button data-ap-button="secondary" data-ap-icon-only="" data-ap-on-media="" type="button" onClick={() => show(current - 1)} aria-controls="community-photos" aria-label="Foto anterior">
          <ArrowLeft size={19} aria-hidden="true" />
        </button>
        {photos.map((photo, index) => (
          <button data-ap-control="thumbnail" key={photo.src} type="button" className={styles.photoThumb}
            hidden={index < firstThumbnail || index >= firstThumbnail + thumbnailCount}
            aria-label={`Ver foto ${index + 1} de ${photos.length}`} aria-current={current === index ? "true" : undefined}
            aria-controls="community-photos" onClick={() => show(index)}>
            <Image src={thumbnail(photo.src)} alt="" width={160} height={120} unoptimized fetchPriority="low" draggable={false}
              style={{ objectPosition: photo.position }} />
          </button>
        ))}
        <button data-ap-button="secondary" data-ap-icon-only="" data-ap-on-media="" type="button" onClick={() => show(current + 1)} aria-controls="community-photos" aria-label="Próxima foto">
          <ArrowRight size={19} aria-hidden="true" />
        </button>
      </div>
      <div className={styles.photoCount} aria-hidden="true">{current + 1} / {photos.length}</div>
      <span className={styles.photoStatus} aria-live="polite" aria-atomic="true">
        Foto {current + 1} de {photos.length}. {photos[current].alt}
      </span>
    </div>
  );
}

"use client";

import { useState } from "react";
import { Download, Play, X } from "lucide-react";
import { OUT_OF_OFFICE, VIDEO_API } from "@/lib/eventos/catalogo";
import styles from "./eventos.module.css";

type Video = { slug: string; title: string; duration: string; bytes: number };

export function VideosDoEvento({ videos }: { videos: Video[] }) {
  const [playing, setPlaying] = useState("");
  const [error, setError] = useState(false);

  return <details className={styles.videos} data-ap-card="" onToggle={event => {
    if (!event.currentTarget.open) setPlaying("");
  }}>
    <summary data-ap-button="secondary">Vídeos do evento ({videos.length})</summary>
    <ul>
      {videos.map(({ slug, title, duration, bytes }) => {
        const src = `${VIDEO_API}?evento=${OUT_OF_OFFICE.slug}&video=${slug}`;
        const open = playing === slug;
        return <li key={slug}>
          <div className={styles.videoRow}>
            <div>
              <h3>{title}</h3>
              <p className={styles.meta}>{duration} · MP4 · {Math.round(bytes / 1_000_000)} MB</p>
            </div>
            <div className={styles.actions}>
              <button type="button" data-ap-button={open ? "secondary" : "primary"}
                aria-expanded={open} aria-label={`${open ? "Fechar" : "Assistir"} · ${title}`}
                onClick={() => { setError(false); setPlaying(open ? "" : slug); }}>
                {open ? <X aria-hidden="true" size={16} /> : <Play aria-hidden="true" size={16} />}
                {open ? "Fechar" : "Assistir"}
              </button>
              <a data-ap-button="secondary" href={src + "&baixar=1"} download aria-label={`Baixar · ${title}`}>
                <Download aria-hidden="true" size={16} />Baixar
              </a>
            </div>
          </div>
          {open && (error
            ? <p role="alert">Não foi possível reproduzir o vídeo. Tente baixar o arquivo ou entre novamente.</p>
            : <video aria-label={title} src={src} controls autoPlay playsInline onError={() => setError(true)} />)}
        </li>;
      })}
    </ul>
  </details>;
}

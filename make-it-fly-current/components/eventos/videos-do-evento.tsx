"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Download, Play, X } from "lucide-react";
import { OUT_OF_OFFICE, VIDEO_API } from "@/lib/eventos/catalogo";
import styles from "./eventos.module.css";

type Video = { slug: string; title: string; duration: string; bytes: number };

export function VideosDoEvento({ videos }: { videos: Video[] }) {
  const player = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState("");
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState("");

  async function watch(slug: string) {
    // Mount and call play() within the same user gesture, including on iOS.
    flushSync(() => {
      setError(false);
      setNotice("");
      setPlaying(slug);
    });
    const video = player.current;
    if (!video) return;
    video.scrollIntoView({ block: "nearest" });
    try {
      await video.play();
    } catch (reason) {
      const name = reason instanceof DOMException ? reason.name : "";
      if (player.current !== video || name === "AbortError") return;
      if (name !== "NotAllowedError") {
        setError(true);
        return;
      }
      video.muted = true;
      try {
        await video.play();
      } catch {
        if (player.current !== video) return;
        video.muted = false;
        setNotice("Toque em reproduzir no vídeo para começar.");
      }
    }
  }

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
              <p className={styles.meta}>{duration} · Assistir 720p · Baixar 4K ({Math.round(bytes / 1_000_000)}&nbsp;MB)</p>
            </div>
            <div className={styles.actions}>
              <button type="button" data-ap-button={open ? "secondary" : "primary"}
                aria-expanded={open} aria-label={`${open ? "Fechar" : "Assistir"} · ${title}`}
                onClick={() => open ? setPlaying("") : void watch(slug)}>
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
            : <>
              <video ref={player} aria-label={title} src={src} controls controlsList="nodownload" playsInline
                onPlaying={event => setNotice(event.currentTarget.muted ? "Vídeo sem som. Ative o áudio nos controles do vídeo." : "")}
                onVolumeChange={event => { if (!event.currentTarget.muted && !event.currentTarget.paused) setNotice(""); }}
                onError={() => setError(true)} />
              {notice && <p role="status">{notice}</p>}
            </>)}
        </li>;
      })}
    </ul>
  </details>;
}

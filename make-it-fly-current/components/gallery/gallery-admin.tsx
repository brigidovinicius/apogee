"use client";

import { ConfirmAction } from "@/components/ui/confirm-action";
import { interfaceText } from "@/lib/presentation-text.mjs";
import { useState } from "react";
import Link from "next/link";
import type { CommunityPhoto } from "@/lib/gallery-types";
import styles from "./gallery-admin.module.css";

type GalleryResponse = { photos?: CommunityPhoto[]; error?: string };

export function GalleryAdmin() {
  const [photos, setPhotos] = useState<CommunityPhoto[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  async function loadPhotos() {
    setLoading(true);
    setStatus("");
    try {
      const response = await fetch("/api/gallery/admin", {
        cache: "no-store",
      });
      const body = await response.json() as GalleryResponse;
      if (!response.ok || !Array.isArray(body.photos)) throw new Error(body.error || "Acesso negado.");
      setPhotos(body.photos);
      setStatus(body.photos.length ? `${body.photos.length} foto(s) publicada(s).` : "Nenhuma foto publicada.");
    } catch (error) {
      setPhotos([]);
      setStatus(error instanceof Error ? error.message : "Não foi possível carregar a galeria.");
    } finally {
      setLoading(false);
    }
  }

  async function removePhoto(photo: CommunityPhoto) {
    setDeleting(photo.id);
    setStatus("");
    try {
      const response = await fetch("/api/gallery/admin", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: photo.id }),
      });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error || "Não foi possível excluir a foto.");
      setPhotos((current) => current.filter((item) => item.id !== photo.id));
      setStatus("Foto excluída da galeria e do armazenamento.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Não foi possível excluir a foto.");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <main id="experiencia" tabIndex={-1} className={styles.page}>
      <header className={styles.header}>
        <nav className={styles.navigation} aria-label="Navegação da galeria">
          <Link data-ap-button="secondary" href="/admin">Voltar ao painel</Link>
          <Link data-ap-button="secondary" href="/galeria">Ver galeria pública</Link>
        </nav>
        <p>Make It Fly · administração</p>
        <h1>Gerenciar galeria</h1>
        <span>Liste as publicações e exclua somente o item selecionado.</span>
      </header>

      <section className={styles.access} aria-labelledby="access-title">
        <div>
          <h2 id="access-title">Acesso protegido</h2>
          <p>Sua sessão administrativa é verificada novamente pelo servidor a cada operação.</p>
        </div>
        <button data-ap-button="primary" type="button" onClick={() => void loadPhotos()} disabled={loading}>
          {loading ? "Carregando…" : "Abrir galeria"}
        </button>
      </section>

      {status && <p className={styles.status} role="status">{status}</p>}

      <section className={styles.grid} aria-label="Fotos publicadas">
        {photos.map((photo) => (
          <article key={photo.id} className={styles.card}>
            <img src={photo.src} alt={photo.anonymous ? "Publicação anônima" : `Publicação de ${interfaceText(photo.author)}`} />
            <div className={styles.cardBody}>
              <div>
                <strong>{photo.anonymous ? "Anônimo" : photo.author}</strong>
                <span>{photo.anonymous ? "Modo anônimo" : `@${photo.instagram}`}</span>
                <time dateTime={photo.createdAt}>{new Date(photo.createdAt).toLocaleString("pt-BR")}</time>
              </div>
              <ConfirmAction message={`Excluir definitivamente ${photo.anonymous ? "esta foto anônima" : "a foto de " + interfaceText(photo.author)}?`}
                onConfirm={() => void removePhoto(photo)} disabled={deleting === photo.id}>
                {deleting === photo.id ? "Excluindo…" : "Excluir foto"}
              </ConfirmAction>
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}

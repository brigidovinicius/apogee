"use client";

import { interfaceText } from "@/lib/presentation-text.mjs";
import { BrandMark } from "@/components/ui/brand-mark";
import { ArrowDownRight } from "lucide-react";
import Link from "next/link";
import { useRef, type MouseEvent } from "react";
import type { CommunityPhoto } from "@/lib/gallery-types";
import styles from "./gallery.module.css";

type PhotoGridProps = {
  photos: CommunityPhoto[];
  photoOffset?: number;
  loading: boolean;
  error: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  onRetry: () => Promise<boolean>;
  nextPageHref?: string;
  previousPageHref?: string;
};

const cardStyles = [
  styles.photoWide,
  styles.photoTall,
  styles.photoPortrait,
  styles.photoSquare,
  styles.photoLandscape,
];

export function PhotoGrid({ photos, photoOffset = 0, loading, error, hasMore, loadingMore, onLoadMore, onRetry, nextPageHref, previousPageHref }: PhotoGridProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const busy = loading || loadingMore;
  const retryLabel = busy ? "Tentando novamente…" : "Tentar novamente";

  async function tryAgain(event: MouseEvent<HTMLButtonElement>) {
    if (busy) return;
    const button = event.currentTarget;
    const hadFocus = document.activeElement === button;
    const recovered = await onRetry();
    if (recovered && hadFocus && (document.activeElement === button || document.activeElement === document.body)) {
      heading.current?.focus();
    }
  }

  return (
    <section
      id="mural-da-comunidade"
      className={styles.gallerySection}
      aria-labelledby="event-gallery-title"
    >
      <div className={styles.galleryHeading}>
        <h2 data-ap-heading="" id="event-gallery-title" ref={heading} tabIndex={-1}>Fotos do Make It Fly</h2>
      </div>

      {photos.length > 0 ? (
        <>
          <div className={styles.photoGrid} aria-label="Fotos publicadas pela comunidade Apogee">
            {photos.map((photo, index) => (
            <figure
              className={`${styles.photoCard} ${cardStyles[index % cardStyles.length]}`}
              key={photo.id}
              style={{ animationDelay: `${(index % 4) * 80}ms` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.src} alt={`Foto ${photoOffset + index + 1} do Make It Fly`} width={photo.width} height={photo.height} loading="lazy" decoding="async" />
              <figcaption>
                <span>
                  <strong>{interfaceText(photo.author)}</strong>
                  {!photo.anonymous && <small>@{photo.instagram}</small>}
                </span>
              </figcaption>
            </figure>
            ))}
          </div>
          {(previousPageHref || nextPageHref) && <nav aria-label="Páginas da galeria" className={styles.pagination}>
            {previousPageHref && <Link data-ap-button="secondary" className={styles.loadMore} href={previousPageHref}>Página anterior</Link>}
            {nextPageHref && <Link data-ap-button="secondary" className={styles.loadMore} href={nextPageHref}>Ver mais fotos</Link>}
          </nav>}
          {hasMore && !error && !nextPageHref && !previousPageHref && <button data-ap-button="secondary" className={styles.loadMore} type="button" disabled={busy} aria-busy={busy} onClick={onLoadMore}>{loadingMore ? "Carregando…" : "Ver mais fotos"}</button>}
          {error && <div className={styles.moreError}>
            <p role="status">{busy ? "Tentando atualizar a galeria…" : "Não foi possível atualizar a galeria. As fotos exibidas continuam disponíveis."}</p>
            <button data-ap-button="secondary" className={styles.loadMore} type="button" aria-disabled={busy || undefined} onClick={tryAgain}>{retryLabel}</button>
          </div>}
        </>
      ) : (
        <div className={styles.emptyGallery}>
          <div aria-hidden className={styles.emptyGalleryMark}><BrandMark /></div>
          <div>
            <strong role="status">{loading ? "Carregando as fotos…" : error ? "Não foi possível carregar as fotos agora." : "Ainda não há fotos na galeria."}</strong>
            {!loading && !error && <p>Compartilhe suas fotos com créditos ou anonimamente.</p>}
          </div>
          {error ? <button data-ap-button="secondary" type="button" aria-disabled={busy || undefined} onClick={tryAgain}>{retryLabel}</button> : !loading && (
            previousPageHref ? <Link href={previousPageHref}>Página anterior</Link> : <a href="#enviar-fotos">
              Incluir minhas fotos <ArrowDownRight aria-hidden strokeWidth={1.5} />
            </a>
          )}
        </div>
      )}
    </section>
  );
}

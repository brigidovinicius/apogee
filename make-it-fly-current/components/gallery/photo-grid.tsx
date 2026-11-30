"use client";

import { interfaceText } from "@/lib/presentation-text.mjs";
import { BrandMark } from "@/components/ui/brand-mark";
import { ArrowDownRight } from "lucide-react";
import Link from "next/link";
import type { CommunityPhoto } from "@/lib/gallery-types";
import styles from "./gallery.module.css";

type PhotoGridProps = {
  photos: CommunityPhoto[];
  loading: boolean;
  error: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  onRetry: () => void;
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

export function PhotoGrid({ photos, loading, error, hasMore, loadingMore, onLoadMore, onRetry, nextPageHref, previousPageHref }: PhotoGridProps) {
  return (
    <section
      id="mural-da-comunidade"
      className={styles.gallerySection}
      aria-labelledby="event-gallery-title"
    >
      <div className={styles.galleryHeading}>
        <h2 data-ap-heading="" id="event-gallery-title">Fotos do Make It Fly</h2>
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
              <img src={photo.src} alt={photo.anonymous ? "Foto do evento Make It Fly enviada anonimamente" : `Foto do evento Make It Fly enviada por ${interfaceText(photo.author)}`} width={photo.width} height={photo.height} loading="lazy" decoding="async" />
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
            {previousPageHref && <Link className={styles.loadMore} href={previousPageHref}>Página anterior</Link>}
            {nextPageHref && <Link className={styles.loadMore} href={nextPageHref}>Ver mais fotos</Link>}
          </nav>}
          {hasMore && !nextPageHref && !previousPageHref && <button className={styles.loadMore} type="button" disabled={loadingMore} onClick={onLoadMore}>{loadingMore ? "Carregando…" : "Ver mais fotos"}</button>}
          {error && <p className={styles.moreError} role="status">Não foi possível atualizar a galeria.</p>}
        </>
      ) : (
        <div className={styles.emptyGallery}>
          <div aria-hidden className={styles.emptyGalleryMark}><BrandMark /></div>
          <div>
            <strong role="status">{loading ? "Carregando as fotos…" : error ? "Não foi possível carregar as fotos agora." : "Ainda não há fotos na galeria."}</strong>
            {!loading && !error && <p>Compartilhe suas fotos com créditos ou anonimamente.</p>}
          </div>
          {error ? <button type="button" disabled={loading} onClick={onRetry}>Tentar novamente</button> : !loading && (
            previousPageHref ? <Link href={previousPageHref}>Página anterior</Link> : <a href="#enviar-fotos">
              Incluir minhas fotos <ArrowDownRight aria-hidden strokeWidth={1.5} />
            </a>
          )}
        </div>
      )}
    </section>
  );
}

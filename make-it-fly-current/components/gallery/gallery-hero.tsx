"use client";

import { ArrowDownRight } from "lucide-react";
import { ShareButton } from "@/components/site/share-button";
import styles from "./gallery.module.css";

export function GalleryHero() {
  return (
    <section className={styles.galleryHero} aria-labelledby="gallery-title">
      <div className={styles.heroRule} aria-hidden />

      <div className={styles.heroContent}>
        <h1 id="gallery-title">
          Make it <em>Fly</em>
        </h1>

        <div className={styles.heroDetails}>
          <p>Fotos da comunidade Apogee</p>
          <div className={styles.heroActions}>
            <a data-ap-button="primary" href="#mural-da-comunidade">Ver fotos <ArrowDownRight aria-hidden strokeWidth={1.5} /></a>
            <a data-ap-button="secondary" className={styles.contribute} href="#enviar-fotos">Incluir minhas fotos</a>
          </div>
        </div>
      </div>

      <ShareButton title="Galeria da comunidade | Apogee" path="/galeria" />

    </section>
  );
}

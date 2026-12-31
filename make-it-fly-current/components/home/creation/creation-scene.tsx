"use client";

import Image from "next/image";
import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import { BrandMark } from "@/components/ui/brand-mark";
import hand from "@/public/media/creation/human.webp";
import palm from "@/public/media/creation/bronze-palm.webp";
import index from "@/public/media/creation/bronze-index.webp";
import { mountCreation, startHands } from "./motion";
import styles from "./creation-scene.module.css";

// Use the same versioned files and request mode for the artwork and the light masks.
const reflections = {
  "--skin-mask": `url("${hand.src}")`,
  "--metal-mask": `url("${palm.src}"), url("${index.src}")`,
} as CSSProperties;

export function CreationScene({ caption }: { caption?: ReactNode }) {
  const journey = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (journey.current) return mountCreation(journey.current);
  }, []);

  return <div className={styles.journey} ref={journey} data-creation-journey="">
    <div data-creation-frame="">
      <div className={styles.stage} data-stage="">
        <div className={styles.layers} data-creation-layers="">
          <div className={styles.plane} data-plane="" style={reflections} aria-hidden="true">
            <div className={styles.paper} />
            <div className={styles.fissures} />
            <div className={styles.skin} data-skin="">
              <Image unoptimized preload crossOrigin="anonymous" src={hand} alt="" />
              <i />
            </div>
            <div className={styles.metal} data-metal="">
              <Image unoptimized preload crossOrigin="anonymous" src={palm} alt="" />
              <Image unoptimized preload crossOrigin="anonymous" className={styles.finger} data-finger="" src={index} alt="" />
              <i />
            </div>
          </div>
          <div className={styles.dusk} aria-hidden="true" />
          <canvas className={styles.light} aria-hidden="true" />
          <div className={styles.dust} aria-hidden="true"><i /><i /><i /><i /><i /></div>
          <button type="button" className={styles.star} aria-label="Ativar conexão da estrela da Apogee" data-star="" disabled>
            <span data-star-mark=""><BrandMark /></span>
          </button>
        </div>
        <script dangerouslySetInnerHTML={{ __html: startHands }} />
      </div>
      {caption == null && <canvas className={styles.pixels} data-pixels="" aria-hidden="true" />}
      {caption ?? <div className={styles.creditBand}>
        <div className={styles.credits}>
          <div className={styles.signatureBox}>
            <span data-ap-signature="" className={styles.signature} lang="en">Building<br />the future</span>
          </div>
        </div>
      </div>}
    </div>
  </div>;
}

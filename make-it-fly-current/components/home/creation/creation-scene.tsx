"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { mountCreation } from "./motion";
import styles from "./creation-scene.module.css";

export function CreationScene() {
  const journey = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (journey.current) return mountCreation(journey.current);
  }, []);

  return <div className={styles.journey} ref={journey} data-creation-journey="">
    <div className={styles.frame} data-creation-frame="">
      <div className={styles.stage} data-stage="">
        <div className={styles.plane} data-plane="" aria-hidden="true">
          <div className={styles.paper} />
          <div className={styles.fissures} />
          <div className={styles.skin} data-skin=""><Image unoptimized priority src="/media/creation/human.webp" alt="" width={1536} height={1024} /><i /></div>
          <div className={styles.metal} data-metal=""><Image unoptimized priority src="/media/creation/bronze-palm.webp" alt="" width={1536} height={1024} /><Image unoptimized priority className={styles.finger} data-finger="" src="/media/creation/bronze-index.webp" alt="" width={1536} height={1024} /><i /></div>
        </div>
        <div className={styles.dusk} aria-hidden="true" />
        <canvas className={styles.light} aria-hidden="true" />
        <div className={styles.halo} aria-hidden="true" />
        <div className={styles.wave} aria-hidden="true" />
        <div className={styles.dust} aria-hidden="true"><i /><i /><i /><i /><i /></div>
        <button type="button" className={styles.star} aria-label="Ativar conexão da estrela da Apogee" data-star="" disabled>
          <Image unoptimized alt="" src="/brand/apogee-star.svg" width={703} height={870} />
        </button>
      </div>
      <div className={styles.creditBand}>
        <div className={styles.credits}>
          <div className={styles.signatureBox}>
            <span data-ap-signature="" className={styles.signature} lang="en">Building<br />the future</span>
          </div>
        </div>
      </div>
    </div>
  </div>;
}

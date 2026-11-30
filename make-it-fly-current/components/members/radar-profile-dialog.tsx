"use client";

import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { RADAR_PREFERENCES } from "@/lib/opportunities/radar-preferences";
import styles from "./radar-personalization.module.css";

const dismissedInDocument = new Set<string>();

export function RadarProfileDialog({ sessionKey, missing }: { sessionKey: string; missing: { profile: boolean; interests: boolean } }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const description = useId();
  const storageKey = `apogee:radar-profile-invitation:${sessionKey}`;

  useEffect(() => {
    if (dismissedInDocument.has(storageKey)) return;
    try {
      if (sessionStorage.getItem(storageKey)) return;
    } catch { /* The invitation also works when storage is unavailable. */ }
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, [storageKey]);

  function dismiss() {
    dismissedInDocument.add(storageKey);
    try { sessionStorage.setItem(storageKey, "1"); } catch { /* In-memory fallback. */ }
    dialog.current?.close();
  }

  return <dialog ref={dialog} className={styles.profileDialog} data-ap-panel=""
    aria-labelledby={title} aria-describedby={description}
    onCancel={event => { event.preventDefault(); dismiss(); }}>
    <h2 id={title}>Complete seu perfil do Radar</h2>
    <p id={description}>
      {missing.profile && missing.interests
        ? "Escolha um perfil e os assuntos que quer acompanhar. O Radar usa essas escolhas para recomendar oportunidades."
        : missing.profile
          ? "Escolha como você se identifica para ajudar o Radar a recomendar oportunidades."
          : "Escolha os assuntos que você quer acompanhar para refinar suas recomendações."}
    </p>
    <div className={styles.actions}>
      <Link href={RADAR_PREFERENCES} data-ap-button="primary">Completar meu perfil</Link>
      <button type="button" data-ap-button="secondary" onClick={dismiss}>Agora não</button>
    </div>
  </dialog>;
}

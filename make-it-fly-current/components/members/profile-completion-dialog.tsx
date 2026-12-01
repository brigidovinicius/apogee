"use client";

import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { RADAR_PREFERENCES } from "@/lib/opportunities/radar-preferences";
import styles from "./radar-personalization.module.css";

const dismissedInDocument = new Set<string>();

type Props = {
  sessionKey: string;
  radarMissing: { profile: boolean; interests: boolean } | null;
  bioMissing: boolean;
};

export function ProfileCompletionDialog({ sessionKey, radarMissing, bioMissing }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const description = useId();
  const storageKey = `apogee:profile-completion-invitation:${sessionKey}`;

  useEffect(() => {
    if (dismissedInDocument.has(storageKey)) return;
    try {
      if (sessionStorage.getItem(storageKey)) return;
    } catch { /* The invitation also works when storage is unavailable. */ }
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, [storageKey]);

  function rememberDismissal() {
    dismissedInDocument.add(storageKey);
    try { sessionStorage.setItem(storageKey, "1"); } catch { /* In-memory fallback. */ }
  }

  function dismiss() {
    rememberDismissal();
    dialog.current?.close();
  }

  return <dialog ref={dialog} className={styles.profileDialog} data-ap-panel=""
    aria-labelledby={title} aria-describedby={description}
    onCancel={event => { event.preventDefault(); dismiss(); }}>
    <h2 id={title}>{bioMissing ? "Complete seu perfil" : "Complete seu perfil do Radar"}</h2>
    <p id={description}>
      {bioMissing && "Adicione uma bio para se apresentar à comunidade."}
      {bioMissing && radarMissing && " "}
      {radarMissing && (radarMissing.profile && radarMissing.interests
        ? "Escolha um perfil e os assuntos que quer acompanhar. O Radar usa essas escolhas para recomendar oportunidades."
        : radarMissing.profile
          ? "Escolha como você se identifica para ajudar o Radar a recomendar oportunidades."
          : "Escolha os assuntos que você quer acompanhar para refinar suas recomendações.")}
    </p>
    <div className={styles.actions}>
      {bioMissing && <Link href="/membros/perfil/editar" data-ap-button="primary" onNavigate={rememberDismissal}>Adicionar minha bio</Link>}
      {radarMissing && <Link href={RADAR_PREFERENCES} data-ap-button={bioMissing ? "secondary" : "primary"} onNavigate={rememberDismissal}>
        {bioMissing ? "Personalizar Radar" : "Completar meu perfil"}
      </Link>}
      <button type="button" data-ap-button="secondary" onClick={dismiss}>Agora não</button>
    </div>
  </dialog>;
}

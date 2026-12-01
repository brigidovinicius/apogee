"use client";

import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { PROFILE_PREFERENCES } from "@/lib/opportunities/radar-preferences";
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
    <h2 id={title}>Complete seu perfil</h2>
    <p id={description}>
      {bioMissing && "Adicione uma bio para se apresentar à comunidade."}
      {bioMissing && radarMissing && " "}
      {radarMissing && (radarMissing.profile && radarMissing.interests
        ? "Conte como você se descreve hoje e quais assuntos mais te interessam."
        : radarMissing.profile
          ? "Conte como você se descreve hoje."
          : "Escolha os assuntos que você gosta de acompanhar.")}
    </p>
    <div className={styles.actions}>
      {bioMissing && <Link href="/membros/perfil/editar" data-ap-button="primary" onNavigate={rememberDismissal}>Adicionar minha bio</Link>}
      {radarMissing && <Link href={PROFILE_PREFERENCES} data-ap-button={bioMissing ? "secondary" : "primary"} onNavigate={rememberDismissal}>
        Responder sobre mim
      </Link>}
      <button type="button" data-ap-button="secondary" onClick={dismiss}>Agora não</button>
    </div>
  </dialog>;
}

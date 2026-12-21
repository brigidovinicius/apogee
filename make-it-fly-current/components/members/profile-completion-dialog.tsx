"use client";

import Link from "next/link";
import { useId, useSyncExternalStore } from "react";
import { PROFILE_PREFERENCES } from "@/lib/opportunities/radar-preferences";
import styles from "./radar-personalization.module.css";

const dismissedInDocument = new Set<string>();

type Props = {
  sessionKey: string;
  radarMissing: { profile: boolean; interests: boolean } | null;
  bioMissing: boolean;
};

const subscribe = (notify: () => void) => {
  window.addEventListener("apogee-profile-dismissed", notify);
  return () => window.removeEventListener("apogee-profile-dismissed", notify);
};

export function ProfileCompletionPrompt({ sessionKey, radarMissing, bioMissing }: Props) {
  const title = useId();
  const description = useId();
  const storageKey = `apogee:profile-completion-invitation:${sessionKey}`;

  const dismissed = useSyncExternalStore(subscribe, () => {
    if (dismissedInDocument.has(storageKey)) return true;
    try { return Boolean(sessionStorage.getItem(storageKey)); }
    catch { return false; }
  }, () => true);
  if (dismissed) return null;

  function rememberDismissal() {
    dismissedInDocument.add(storageKey);
    try { sessionStorage.setItem(storageKey, "1"); } catch { /* In-memory fallback. */ }
    window.dispatchEvent(new Event("apogee-profile-dismissed"));
  }

  return <section className={styles.profilePrompt} data-ap-panel=""
    aria-labelledby={title} aria-describedby={description}>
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
      {bioMissing && <Link href="/membros/perfil/editar" data-ap-button="secondary" onNavigate={rememberDismissal}>Adicionar minha bio</Link>}
      {radarMissing && <Link href={PROFILE_PREFERENCES} data-ap-button="secondary" onNavigate={rememberDismissal}>
        Responder sobre mim
      </Link>}
      <button type="button" data-ap-button="secondary" onClick={rememberDismissal}>Agora não</button>
    </div>
  </section>;
}

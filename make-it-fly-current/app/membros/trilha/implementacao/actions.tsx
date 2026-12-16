"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Copy } from "lucide-react";
import styles from "./team.module.css";

export function CopyPrompt({ text }: { text: string }) {
  const [notice, setNotice] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setNotice("Prompt copiado.");
    } catch {
      setNotice("Selecione o texto acima e copie manualmente.");
    }
  }
  return <div className={styles.actions}>
    <button type="button" data-ap-button="secondary" onClick={copy}>
      <Copy size={16} aria-hidden="true" /> Copiar prompt
    </button>
    <span role="status">{notice}</span>
  </div>;
}

function subscribe(refresh: () => void) {
  window.addEventListener("storage", refresh);
  window.addEventListener("apogee-learning", refresh);
  return () => {
    window.removeEventListener("storage", refresh);
    window.removeEventListener("apogee-learning", refresh);
  };
}

export function Completion({ storageKey, badge = false }: { storageKey: string; badge?: boolean }) {
  const [error, setError] = useState(false);
  const done = useSyncExternalStore(subscribe, () => {
    try { return localStorage.getItem(storageKey) === "done"; }
    catch { return false; }
  }, () => false);
  function toggle() {
    try {
      if (done) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, "done");
      window.dispatchEvent(new Event("apogee-learning"));
      setError(false);
    } catch { setError(true); }
  }
  if (badge) return done ? <span className={styles.done}><Check size={17} aria-hidden="true" /> Concluído</span> : null;
  return <div>
    <button type="button" data-ap-button={done ? "secondary" : "primary"} onClick={toggle}>
      {done ? "Desfazer conclusão" : "Concluir módulo"}
    </button>
    <p role="status">{error ? "O navegador bloqueou o registro. Você pode continuar estudando." :
      done ? "Módulo concluído neste navegador." : "O progresso fica salvo neste navegador."}</p>
  </div>;
}

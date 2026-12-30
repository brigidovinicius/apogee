"use client";

import { useId, useRef, useState } from "react";
import { Check, Copy, Sparkles, X } from "lucide-react";
import { ActionButton, IconButton } from "@/components/ui/actions";
import { actionLabels } from "@/lib/action-labels";
import styles from "./toolbox.module.css";

export function RepositoryPrompt({ name, prompt, reading }: { name: string; prompt: string; reading: boolean }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [copying, setCopying] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const [feedback, setFeedback] = useState<"idle" | "copied" | "selected">("idle");

  async function copy() {
    if (copying) return;
    setCopying(true);
    try {
      await navigator.clipboard.writeText(prompt);
      window.dispatchEvent(new Event("apogee:copied"));
      setFeedback("copied");
    } catch {
      window.dispatchEvent(new Event("apogee:manual"));
      field.current?.focus();
      field.current?.select();
      setFeedback("selected");
    } finally {
      setCopying(false);
    }
  }

  return <>
    <button data-ap-button="primary" type="button" className={styles.useAi} aria-haspopup="dialog"
      onClick={() => { setFeedback("idle"); dialog.current?.showModal(); }}>
      <Sparkles size={16} aria-hidden="true" />
      Usar na minha IA<span className="sr-only"> com {name}</span>
    </button>
    <dialog ref={dialog} className={styles.promptDialog} aria-labelledby={id} aria-describedby={`${id}-help`}>
      <div className={styles.promptHead}>
        <h3 id={id}>{reading ? name : "Experimente " + name + " com sua IA"}</h3>
        <form method="dialog">
          <IconButton type="submit" aria-label={actionLabels.close}><X aria-hidden="true" /></IconButton>
        </form>
      </div>
      <p id={`${id}-help`}>{reading
        ? "Copie o texto e cole na sua IA. A atividade é só de leitura. Não instale programas nem execute comandos."
        : "Copie o prompt e cole na IA que você já usa. Ela vai te guiar a partir do link oficial."}</p>
      <label className={styles.promptLabel}>
        Prompt para copiar
        <textarea ref={field} value={prompt} readOnly rows={9} />
      </label>
      <div className={styles.promptActions}>
        <ActionButton data-pilot-copy="github" variant="primary" busy={copying} pendingLabel="Copiando…" onClick={copy}>
          {feedback === "copied" ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
          {feedback === "copied" ? "Copiado" : "Copiar prompt"}
        </ActionButton>
        <span role="status">{feedback === "copied" ? "Cole no ChatGPT, no Claude ou na IA que você preferir."
          : feedback === "selected" ? "Texto selecionado. Use a opção Copiar do seu dispositivo." : ""}</span>
      </div>
    </dialog>
  </>;
}

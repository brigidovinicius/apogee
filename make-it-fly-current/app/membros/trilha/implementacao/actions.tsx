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
  if (badge) return done ? <span className={styles.done}><Check size={17} aria-hidden="true" /><span>Concluído</span></span> : null;
  return <div>
    <button type="button" data-ap-button={done ? "secondary" : "primary"} onClick={toggle}>
      {done ? "Desfazer conclusão" : "Concluir módulo"}
    </button>
    <p role="status">{error ? "O navegador bloqueou o registro. Você pode continuar estudando." :
      done ? "Módulo concluído neste navegador." : "O progresso fica salvo neste navegador."}</p>
  </div>;
}

// Use a stable server snapshot and keep the exercise usable with storage disabled.
export function useCourseValue(key: string, fallback = "") {
  const [local, setLocal] = useState<string>();
  const saved = useSyncExternalStore(subscribe, () => {
    try { return localStorage.getItem(key) ?? fallback; }
    catch { return fallback; }
  }, () => fallback);
  function update(value: string) {
    try {
      localStorage.setItem(key, value);
      window.dispatchEvent(new Event("apogee-learning"));
    } catch { setLocal(value); }
  }
  return [local ?? saved, update] as const;
}

export function ReviewChecklist({ storageKey }: { storageKey: string }) {
  const [done, save] = useCourseValue(storageKey);
  const checklist = ["O orçamento aparece primeiro.", "A mudança de sala entrou no resumo.", "O bot não enviou mensagens nem mudou a agenda."];
  return <fieldset className={styles.checks}>
    <legend>Confira a resposta <span role="status">{done.length} de 3</span></legend>
    {checklist.map((label, i) => {
      const id = String(i);
      return <label key={id}><input type="checkbox" checked={done.includes(id)}
        onChange={e => save(e.target.checked ? done + id : done.replace(id, ""))} />{label}</label>;
    })}
  </fieldset>;
}

export function PracticePicker({ storageKey, levels }: { storageKey: string; levels: { name: string; code: string; steps: string[][] }[] }) {
  const [choice, save] = useCourseValue(storageKey);
  const level = levels.find(group => group.code === choice.slice(0, 1));
  const step = level?.steps[Number(choice.slice(1)) - 1];
  return <div className={styles.picker}>
    <select value={choice} onChange={e => save(e.target.value)} aria-label="Escolher uma das 40 práticas">
      <option value="">Escolha uma prática</option>
      {levels.map(group => <optgroup key={group.code} label={group.name}>
        {group.steps.map(([, name], i) => <option key={name} value={group.code + (i + 1)}>{group.code}{i + 1} · {name}</option>)}
      </optgroup>)}
    </select>
    {step && <p role="status">{step[2]}</p>}
  </div>;
}

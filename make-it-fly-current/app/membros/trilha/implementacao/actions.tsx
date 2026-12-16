"use client";

import { useState, useSyncExternalStore } from "react";
import { Copy } from "lucide-react";
import { useTeamSession } from "@/app/membros/trilha/implementacao/progress";
import type { Exercises } from "@/lib/deliverables/team-progress";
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

// Use a stable server snapshot and keep the exercise usable with storage disabled.
export function useCourseValue(key: string, fallback = "") {
  const session = useTeamSession();
  const field = (["demo", "review", "review:practice", "catalogue:area", "catalogue:selected"] as const)
    .find(suffix => key.endsWith(":" + suffix));
  const [local, setLocal] = useState<string>();
  const saved = useSyncExternalStore(subscribe, () => {
    try { return localStorage.getItem(key) ?? fallback; }
    catch { return fallback; }
  }, () => fallback);
  function update(value: string) {
    if (session && field) {
      const exercises: Exercises = { [field]: value };
      const reached = field === "demo" ? (value.includes(":") ? 25 : 12)
        : field === "review" ? 15 + value.length * 6
        : field === "review:practice" ? 50 : field === "catalogue:selected" ? 40 : 10;
      session.change({ exercises, reached });
      return;
    }
    try {
      localStorage.setItem(key, value);
      window.dispatchEvent(new Event("apogee-learning"));
    } catch { setLocal(value); }
  }
  return [(field && session?.current.exercises[field]) ?? local ?? saved, update] as const;
}

export function ReviewChecklist({ storageKey }: { storageKey: string }) {
  const [done, save] = useCourseValue(storageKey);
  const checklist = ["O orçamento aparece primeiro.", "A mudança de sala entrou no resumo.", "O bot não enviou mensagens nem mudou a agenda."];
  return <fieldset className={styles.checks} data-reading="15">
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

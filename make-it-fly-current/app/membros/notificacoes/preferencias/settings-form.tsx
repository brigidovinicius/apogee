"use client";

import { useActionState, useEffect, useState } from "react";
import { APP_TOPICS, type NotificationSettings, type Topic } from "@/lib/recommendations/types";
import { saveNotificationSettings } from "./actions";
import styles from "./settings.module.css";

const labels = {
  radar: "Oportunidades do Radar",
  tool: "Caixa de Ferramentas",
  benefit: "Benefícios",
  deadline: "Prazos próximos do Radar",
};

export function SettingsForm({ value, mailAvailable }: { value: NotificationSettings; mailAvailable: boolean }) {
  const [result, submit, pending] = useActionState<{ saved?: boolean; error?: string }, FormData>(saveNotificationSettings, {});
  const [draft, setChoices] = useState(value);
  const choices = draft.revision === value.revision ? draft : value;
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (result.saved) window.dispatchEvent(new Event("apogee:notifications"));
  }, [result]);

  function toggle(channel: "app" | "email", topic: Topic, checked: boolean) {
    const before = choices[channel];
    const after = checked ? [...before, topic] : before.filter(id =>
      id !== topic && !(channel === "email" && topic === "radar" && id === "deadline"));
    setChoices({ ...choices, [channel]: after });
    setDirty(true);
  }

  return <form action={submit} onSubmit={() => setDirty(false)}>
    <fieldset className={styles.choices} disabled={pending}>
      <legend>Assuntos e canais</legend>
      <div className={styles.row} aria-hidden="true"><span>Assunto</span><span>Na Apogee</span><span>E-mail</span></div>
      {APP_TOPICS.map(topic => <div className={styles.row} key={topic}>
        <span>{labels[topic]}</span>
        {(["app", "email"] as const).map(channel => <label key={channel}>
          <input type="checkbox" name={channel} value={topic}
            aria-label={labels[topic] + (channel === "app" ? " na Apogee" : " por e-mail")}
            checked={choices[channel].includes(topic)} onChange={event => toggle(channel, topic, event.target.checked)}
            disabled={channel === "email" && ((!mailAvailable && !value.email.includes(topic)) ||
              (topic === "deadline" && !choices.email.includes("radar")))} />
        </label>)}
      </div>)}
    </fieldset>
    <input name="revision" value={value.revision} type="hidden" />
    <div className={styles.notes}>
      <p>Na Apogee, você recebe até três recomendações por dia, conforme o acesso da sua conta.</p>
      <p>Por e-mail, você recebe um resumo semanal com até cinco novidades. Ao incluir o Radar, pode ativar um aviso extra por dia para inscrições que terminam nas próximas 72 horas.</p>
      {!mailAvailable && <p>O envio de e-mails está pausado. Você ainda pode cancelar avisos ativos.</p>}
      <p>Desmarque todos os e-mails para cancelar a inscrição. Isso preserva as mensagens de segurança e outros avisos solicitados separadamente.</p>
    </div>
    <div className={styles.actions}>
      <button type="submit" data-ap-button="primary" disabled={pending} aria-busy={pending}>{pending ? "Salvando…" : "Salvar preferências"}</button>
      <span role="status">{!pending && !dirty && result.saved && "Preferências salvas."}</span>
      {!pending && !dirty && result.error && <span role="alert">{result.error}</span>}
    </div>
  </form>;
}

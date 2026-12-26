"use client";

import { useActionState } from "react";
import { adminStyles as styles } from "@/components/admin/admin-ui";
import type { EditorialArea } from "@/lib/editorial/permissions";
import type { SuggestionFields, SuggestionFormState } from "@/lib/editorial/suggestion-fields";
import type { SuggestionLocation } from "@/lib/editorial/suggestions";
import { submitEditorialSuggestion } from "../actions";

export function SuggestionForm({ area, location, fields, topics }: {
  area: EditorialArea;
  location: SuggestionLocation;
  fields: SuggestionFields;
  topics: { value: string; label: string }[];
}) {
  const [state, action, pending] = useActionState(submitEditorialSuggestion.bind(null, area, location), {} as SuggestionFormState);
  const values = state.values ?? fields;
  return <form action={action} className={`${styles.surface} ${styles.catalogueForm}`}>
    {state.message ? <p role="alert">{state.message}</p> : null}
    <label className={styles.field}>{area === "blog" ? "Título da pauta" : "Título da oportunidade"}
      <input name="title" required minLength={5} maxLength={180} defaultValue={values.title} />
    </label>
    <label className={styles.field}>{area === "blog" ? "O que devemos apurar?" : "O que devemos conferir?"}
      <textarea name="rationale" required minLength={10} maxLength={4000} rows={5} defaultValue={values.rationale} />
    </label>
    <label className={styles.field}>{area === "blog" ? "Link da referência inicial" : "Link da página oficial"}
      <input name="sourceUrl" type="url" maxLength={2000} defaultValue={values.sourceUrl} />
    </label>
    {area === "blog" ? <>
      <label className={styles.field}>Data de publicação da referência <input name="sourceDate" type="date" defaultValue={values.sourceDate} /></label>
      <label className={styles.field}>Área da pauta <select name="topic" defaultValue={values.topic}>
        <option value="">Selecione</option>
        {topics.map(topic => <option key={topic.value} value={topic.value}>{topic.label}</option>)}
      </select></label>
    </> : null}
    <button type="submit" data-ap-button="primary" disabled={pending} aria-busy={pending}>{pending ? "Enviando…" : "Enviar sugestão"}</button>
  </form>;
}

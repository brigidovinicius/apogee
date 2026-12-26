"use client";

import { useActionState } from "react";
import type { EditorState } from "@/app/admin/posts/actions";
import { adminStyles as styles } from "@/components/admin/admin-ui";
import type { DraftLocation } from "@/lib/editorial/drafts";
import { savePitch } from "../../actions";

export function PitchForm({ draft, pitch }: {
  draft: DraftLocation;
  pitch: { title: string; source: string; rationale: string } | null;
}) {
  const [state, action, pending] = useActionState(savePitch.bind(null, draft), {} as EditorState);
  return <form action={action} className={`${styles.surface} ${styles.catalogueForm}`}>
    {state.message ? <p role="alert">{state.message}</p> : null}
    <label className={styles.field}>Título da pauta <input name="title" required minLength={5} maxLength={140} defaultValue={state.values?.title ?? pitch?.title} /></label>
    <label className={styles.field}>Link da fonte <input name="source" type="url" maxLength={2000} defaultValue={state.values?.source ?? pitch?.source} /></label>
    <label className={styles.field}>O que devemos apurar? <textarea name="rationale" required minLength={10} maxLength={4000} rows={8} defaultValue={state.values?.rationale ?? pitch?.rationale} /></label>
    <button type="submit" data-ap-button="primary" disabled={pending} aria-busy={pending}>{pending ? "Salvando…" : "Salvar pauta"}</button>
  </form>;
}

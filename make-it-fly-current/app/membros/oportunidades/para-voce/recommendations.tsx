"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { CalendarSaveProvider } from "@/components/opportunities/save-opportunity";
import type { CalendarSaveState } from "@/lib/opportunities/calendar-save-types";
import { RADAR_FOR_YOU, RADAR_PREFERENCES } from "@/lib/opportunities/radar-preferences";
import personal from "@/components/members/radar-personalization.module.css";
import styles from "@/components/members/members.module.css";
import { dismissRecommendation } from "./actions";

type Recommendation = { id: string; title: string; card: ReactNode };

export function Recommendations({ items, saveState }: { items: Recommendation[]; saveState: CalendarSaveState }) {
  const [result, action, pending] = useActionState(dismissRecommendation, null);
  const [submittingId, setSubmittingId] = useState<string>();
  const feedback = useRef<HTMLParagraphElement>(null);
  const emptyHeading = useRef<HTMLHeadingElement>(null);
  const submitting = useRef(false);
  const focusedSubmitter = useRef<HTMLElement | null>(null);

  function startDismissal(event: FormEvent<HTMLFormElement>, id: string) {
    if (submitting.current) {
      event.preventDefault();
      return;
    }
    submitting.current = true;
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    focusedSubmitter.current = submitter instanceof HTMLElement && submitter === document.activeElement ? submitter : null;
    setSubmittingId(id);
  }

  useEffect(() => {
    if (!result) return;
    submitting.current = false;
    const origin = focusedSubmitter.current;
    focusedSubmitter.current = null;
    if (result.kind === "dismissed") window.dispatchEvent(new Event("apogee:notifications"));
    if (result.kind === "dismissed" && origin &&
      (document.activeElement === origin || document.activeElement === document.body)) {
      (emptyHeading.current ?? feedback.current)?.focus();
    }
  }, [result]);

  const confirmation = !pending && result?.kind === "dismissed" ? "Recomendação removida de Para você." : "";
  const error = "Não foi possível remover a recomendação. Tente novamente.";

  return <div>
    <p ref={feedback} tabIndex={-1} role="status" className={personal.dismissalFeedback}>{confirmation}</p>
    {!pending && result?.kind === "error" && !result.opportunityId && <p role="alert" className={personal.dismissalError}>{error}</p>}
    {items.length > 0 ? <CalendarSaveProvider key={JSON.stringify(saveState)} state={saveState} returnTo={RADAR_FOR_YOU}>
      <div className={personal.recommendations}>
        {items.map(({ id, title, card }) => {
          const removing = pending && submittingId === id;
          const failed = !pending && result?.kind === "error" && result.opportunityId === id;
          const label = removing ? "Removendo…" : failed ? "Tentar novamente" : "Não é para mim";
          return <div key={id} className={personal.recommendation}>
            {card}
            <form data-recommendation-dismiss="" action={action} onSubmit={event => startDismissal(event, id)} className={personal.dismissalForm} aria-busy={removing || undefined}>
              <input type="hidden" name="opportunityId" value={id} />
              <button type="submit" data-ap-button="secondary" aria-disabled={pending || undefined}
                aria-label={`${label}: ${title}`}>{label}</button>
              {failed && <p role="alert" className={personal.dismissalError}>{error}</p>}
            </form>
          </div>;
        })}
      </div>
    </CalendarSaveProvider> : <section className={styles.panel}>
      <h2 ref={emptyHeading} tabIndex={-1} className={personal.dismissalFocus}>Nenhuma oportunidade compatível agora</h2>
      <p>Explore o catálogo ou ajuste suas preferências para ampliar a busca.</p>
      <div className={personal.actions}>
        <Link href={RADAR_PREFERENCES} data-ap-button="primary">Ajustar preferências</Link>
        <Link href="/membros/oportunidades" data-ap-button="secondary">Explorar catálogo</Link>
      </div>
    </section>}
  </div>;
}

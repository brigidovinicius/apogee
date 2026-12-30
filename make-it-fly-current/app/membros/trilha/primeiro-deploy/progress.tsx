"use client";

import { useActionState } from "react";
import { updateFirstDeployProgress } from "../actions";

export function FirstDeployProgress({ completed }: { completed: boolean }) {
  const [state, action, pending] = useActionState(updateFirstDeployProgress, {});
  return <form action={action} aria-busy={pending}>
    <input type="hidden" name="completed" value={completed ? "false" : "true"} />
    <button type="submit" data-journey-complete={completed ? undefined : ""} data-ap-button="primary" disabled={pending} aria-busy={pending}>
      {pending ? "Salvando…" : completed ? "Reabrir atividade" : "Marcar atividade como concluída"}
    </button>
    {state.message && <p role={state.saved ? "status" : "alert"}>{state.message}</p>}
  </form>;
}

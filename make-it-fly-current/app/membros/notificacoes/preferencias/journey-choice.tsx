"use client";
import { useActionState, useSyncExternalStore } from "react";
import { getBehaviorSnapshot, setBehaviorChoice, subscribeBehavior } from "@/components/analytics/behavior-client";
import { changeJourney } from "./journey-action";
import styles from "./settings.module.css";

export function JourneyChoice({ active, session }: { active: boolean; session: string }) {
  const [state, submit, pending] = useActionState(changeJourney, "");
  const measurement = useSyncExternalStore(subscribeBehavior, getBehaviorSnapshot, () => "pending");
  const refused = measurement === "refused";
  const allowed = measurement === "allow";
  return <form action={submit} id="jornada">
    <fieldset className={styles.choices} disabled={pending}>
      <legend>Jornada vinculada à minha conta</legend>
      <div className={styles.notes}>
        <strong>{active ? "Autorizada na conta" : "Desativada"}</strong>
        <p>Se você permitir, a Apogee poderá associar à sua conta as categorias de páginas e seções vistas,
          a rolagem, o tempo em foco e os botões exibidos e acionados, inclusive nas ofertas e no Radar.</p>
        <p>Administradores autorizados poderão consultar os últimos 30 dias para melhorar o produto e
          contextualizar atendimentos e conversas comerciais. Essa escolha não autoriza o envio de mensagens.</p>
        <p>Não gravamos telas, textos digitados ou endereços das páginas. Você pode retirar a autorização aqui
          e apagar o histórico vinculado. Sua conta e suas notificações continuam como estão.</p>
        <p>A escolha vale para a conta nos dispositivos com medição de uso permitida.
          {refused ? " Este navegador bloqueia a medição." : allowed ? " A medição está permitida neste navegador." : " A medição está inativa neste navegador."}</p>
      </div>
      <input type="hidden" name="session" value={session} />
      <div className={styles.actions}>
        {active ? <button type="submit" data-ap-button="destructive" name="choice" value="remove">Desativar e apagar histórico</button>
          : <button type="submit" data-ap-button="secondary" name="choice" value="allow" disabled={!allowed}>Autorizar jornada vinculada</button>}
        {!allowed && !refused && measurement !== "pending" &&
          <button type="button" data-ap-button="secondary" onClick={() => setBehaviorChoice("allow")}>Permitir medição neste navegador</button>}
        {pending ? <span role="status">Salvando…</span>
          : state === "error" || state === "refused" ? <span role="alert">{state === "refused" ? "O navegador bloqueou a medição." : "Não foi possível salvar. Recarregue e tente novamente."}</span>
          : state && <span role="status">{state === "removed" ? "Autorização retirada e histórico apagado." : "Autorização registrada."}</span>}
      </div>
    </fieldset>
  </form>;
}

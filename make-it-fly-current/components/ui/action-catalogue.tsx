"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Bookmark, Check, LoaderCircle, X } from "lucide-react";
import { actionLabels } from "@/lib/action-labels";
import { ActionButton, ActionLink, ActionSummary, FilterChip, IconButton } from "./actions";
import styles from "./action-catalogue.module.css";

function Samples({ dark, long }: { dark: boolean; long: boolean }) {
  const [saved, setSaved] = useState(false);
  const [state, setState] = useState<"start" | "busy" | "failed" | "retry" | "done">("start");
  const busy = state === "busy" || state === "retry";
  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => setState(state === "retry" ? "done" : "failed"), 1500);
    return () => clearTimeout(timer);
  }, [state, busy]);
  function reset() {
    setSaved(false);
    setState("start");
  }
  return <section className={dark ? styles.night : styles.day}>
    <h2>{dark ? "Fundo azul" : "Fundo bege"}</h2>
    <h3>Ações de uma oportunidade</h3>
    {(["standard", "large"] as const).map(size => (
      <div key={size} data-ap-actions="" data-ap-size={size === "standard" ? "standard" : "large"} aria-label={size === "standard" ? "Padrão" : "Grande"}>
        <ActionButton variant="primary">Continuar</ActionButton>
        <ActionButton variant="secondary">Voltar</ActionButton>
        <ActionButton variant="checkout">Comprar agora <ArrowRight aria-hidden="true" /></ActionButton>
        <ActionButton variant="destructive">Excluir foto</ActionButton>
        <FilterChip selected={saved} onClick={() => setSaved(!saved)}>Eventos</FilterChip>
        <IconButton aria-label="Fechar exemplo" onClick={reset}><X aria-hidden="true" /></IconButton>
        <details><ActionSummary>Detalhes</ActionSummary><p>Prévia de conteúdo.</p></details>
      </div>
    ))}
    <div data-ap-actions="">
      <ActionLink variant="primary" href="#estados">
        {long ? "Ver todas as oportunidades de intercâmbio internacional disponíveis para estudantes" : "Ver oportunidades"}
        <ArrowRight aria-hidden="true" />
      </ActionLink>
      <ActionButton variant="secondary" aria-pressed={saved} onClick={() => setSaved(!saved)}>
        {saved ? <Check aria-hidden="true" /> : <Bookmark aria-hidden="true" />}{saved ? "Salvo" : "Salvar"}
      </ActionButton>
      <IconButton aria-label="Limpar exemplo" onClick={reset}><X aria-hidden="true" /></IconButton>
    </div>
    <h3>Confirmação</h3>
    <div data-ap-actions="">
      <ActionButton variant="destructive" disabled={!saved} onClick={() => setSaved(false)}>Remover dos salvos</ActionButton>
      <ActionButton variant="secondary" onClick={reset}>Cancelar</ActionButton>
    </div>
    <h3>Pagamento simulado</h3>
    <div data-ap-actions="">
      <ActionButton variant="checkout" busy={busy} disabled={state === "done"}
        onClick={() => setState(state === "failed" ? "retry" : "busy")}>
        {busy && <LoaderCircle aria-hidden="true" />}
        {busy ? actionLabels.paying : state === "failed" ? actionLabels.retry : state === "done" ? "Concluído" : actionLabels.subscribe}
      </ActionButton>
      <ActionButton variant="secondary" size="large" onClick={reset}>Reiniciar</ActionButton>
    </div>
    <p role="status">{state === "done" ? "Simulação concluída." : state === "failed"
      ? "Falha simulada. Tente novamente." : busy ? "Processando…" : "Nenhuma cobrança será realizada."}</p>
    <details>
      <ActionSummary>Como testar os estados</ActionSummary>
      <p>Salve para habilitar a remoção. A primeira tentativa de pagamento simula uma falha e a segunda, a conclusão.</p>
    </details>
  </section>;
}

export function ActionCatalogue() {
  const [long, setLong] = useState(false);
  return <main id="experiencia" tabIndex={-1} className={styles.page}>
    <div className={styles.frame}>
      <h1>Botões da Apogee</h1>
      <div data-ap-actions="">
        <FilterChip selected={!long} onClick={() => setLong(false)}>Texto padrão</FilterChip>
        <FilterChip selected={long} onClick={() => setLong(true)}>Texto longo</FilterChip>
      </div>
      <div className={styles.pair} id="estados">
        <Samples dark={false} long={long} />
        <Samples dark long={long} />
      </div>
    </div>
  </main>;
}

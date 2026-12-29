"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ActionSummary, IconButton } from "@/components/ui/actions";
import { availableDeliverables, type PublishedResources } from "./community-deliverables";
import styles from "./community-editorial.module.css";

const wideLayout = "(min-width: 60rem)";

function subscribeToLayout(notify: () => void) {
  const media = window.matchMedia(wideLayout);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

function revealExample(id: string, fromLink = false) {
  requestAnimationFrame(() => {
    const wide = window.matchMedia(wideLayout).matches;
    const target = document.getElementById(wide ? "community-directory" : `choice-${id}`);
    target?.scrollIntoView({ block: wide && !fromLink ? "nearest" : "start" });
  });
}

function AgentExample() {
  return (
    <div className={styles.sample} data-annual-stage="guide_sample">
      <p>Exercício com um edital fictício</p>
      <blockquote>“A taxa aumenta em 9 de março. As inscrições terminam em 22 de março.”</blockquote>
      <p>Que datas você pediria ao agente para salvar?</p>
      <details>
        <ActionSummary>Ver resposta do agente</ActionSummary>
        <p><strong>8 de março</strong> é o último dia para pagar menos. <strong>22 de março</strong> é o prazo de inscrição. O edital não informa o horário.</p>
        <p>Confira as datas no edital antes de autorizar o envio. <Link href="/guias/testar-agente-ia" prefetch={false}>Ver o teste completo</Link></p>
      </details>
    </div>
  );
}

export function CommunityDirectory({
  resources, subscribed, hasBenefits,
}: {
  resources: PublishedResources;
  subscribed: boolean;
  hasBenefits?: boolean | null;
}) {
  const entries = availableDeliverables(resources);
  const wide = useSyncExternalStore(subscribeToLayout, () => window.matchMedia(wideLayout).matches, () => true);
  const [selection, setSelection] = useState<string | null>(null);
  const active = selection ?? (wide ? "experiencias" : null);

  useEffect(() => {
    function followAnchor() {
      const entry = availableDeliverables(resources).find(item => item.id === location.hash.slice(1));
      if (!entry) return;
      setSelection(entry.id);
      revealExample(entry.id, true);
    }
    followAnchor();
    window.addEventListener("hashchange", followAnchor);
    return () => window.removeEventListener("hashchange", followAnchor);
  }, [resources]);

  function select(id: string) {
    const next = !wide && id === active ? null : id;
    setSelection(next);
    window.history.replaceState(null, "", `#${next ?? "comunidade"}`);
    if (next) revealExample(next);
  }

  return (
    <div className={styles.directory} id="community-directory">
      {entries.map(entry => {
        const selected = entry.id === active;
        const action = subscribed && "member" in entry ? entry.member : entry;
        const empty = entry.id === "perks" && hasBenefits === false;
        const titleId = entry.id === "trilha" ? "guide-title" : `title-${entry.id}`;

        return (
          <article id={entry.id} key={entry.id} className={styles.resource} aria-labelledby={titleId}>
            <h3 aria-labelledby={titleId} className={styles.choice} id={`choice-${entry.id}`}>
              <label htmlFor={`show-${entry.id}`} className={styles.choiceLabel}>
                <Image src={`/design-system/recursos/${entry.artwork}.webp`} alt="" width={120} height={80} unoptimized />
                <span>
                  <span id={titleId} className={styles.resourceTitle}>{entry.label}</span>
                  <span className={styles.description}>{empty ? "Sem ofertas vigentes no momento." : entry.description}</span>
                </span>
              </label>
              <IconButton id={`show-${entry.id}`} aria-label={entry.label}
                aria-pressed={wide ? selected : undefined} aria-expanded={wide ? undefined : selected}
                aria-controls={`preview-${entry.id}`} onClick={() => select(entry.id)}>
                <ArrowRight aria-hidden="true" />
              </IconButton>
            </h3>
            <div className={styles.preview} data-selected={selected} id={`preview-${entry.id}`} role="region" aria-labelledby={titleId}>
              {entry.id === "trilha" ? <AgentExample /> : (
                <div className={styles.media}>
                  <Image src={empty ? "/design-system/recursos/carteira.webp" : entry.image}
                    alt={empty ? "" : entry.imageAlt} width={entry.id === "experiencias" ? 1600 : 600}
                    height={entry.id === "experiencias" ? 1202 : 400} unoptimized />
                </div>
              )}
              <div className={styles.resourceCopy}>
                <p className={styles.example}>{empty ? "Catálogo de benefícios" : entry.example}</p>
                <p>{empty ? "Confira o catálogo para acompanhar a chegada de novas ofertas." : entry.access}</p>
                <div data-ap-card-actions="">
                  <Link data-ap-button="primary" href={action.href} prefetch={false}>
                    {action.action} <ArrowUpRight size={16} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

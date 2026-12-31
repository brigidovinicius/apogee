"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Mail, Plus, Send } from "lucide-react";
import { useEffect } from "react";
import { GlassDialog } from "@/components/ui/glass-dialog";
import { ActionSummary, IconButton } from "@/components/ui/actions";
import { availableDeliverables, type PublishedResources } from "./community-deliverables";
import { CommunityPicture } from "./community-picture";
import styles from "./community-editorial.module.css";

type Resource = ReturnType<typeof availableDeliverables>[number];

function ResourceArt({ entry, detail = false }: { entry: Resource; detail?: boolean }) {
  if (entry.id === "experiencias") {
    return <CommunityPicture className={styles.workshop} src={entry.image} alt={entry.imageAlt}
      sizes="(max-width: 62rem) calc(100vw - 40px), min(56vw, 768px)" />;
  }

  return (
    <div className={detail ? styles.art : styles.illustration} aria-hidden="true">
      {entry.id === "ferramentas" && (
        <div className={styles.toolbox}>
          <Image src={`/design-system/recursos/${entry.artwork}.webp`} alt="" width={384} height={256} unoptimized />
          <span><Image src="/brand/tools/github.webp" alt="" width={48} height={48} unoptimized /></span>
          <span><Image src="/brand/tools/capcut.webp" alt="" width={48} height={48} unoptimized /></span>
        </div>
      )}
      {entry.id === "radar" && (
        <div className={styles.radar}>
          <div className={styles.sweep} />
          <i /><i /><i />
          <Image src={`/design-system/recursos/${entry.artwork}.webp`} alt="" width={240} height={160} unoptimized />
        </div>
      )}
      {entry.id === "perks" && (
        <div className={styles.vouchers}>
          <span className={styles.ticket}><Image src="/brand/apogee-star.svg" alt="" width={80} height={99} unoptimized /></span>
          <span className={styles.ticket}>%</span>
        </div>
      )}
      {entry.id === "trilha" && (
        <div className={styles.workflow}>
          <svg className={styles.orbits} viewBox="0 0 400 180" fill="none" aria-hidden="true">
            <g transform="rotate(-18 200 90)" stroke="currentColor" strokeWidth=".7">
              <ellipse cx="200" cy="90" rx="189" ry="54" />
              <ellipse cx="200" cy="90" rx="150" ry="44" />
              <circle cx="75" cy="49.5" r="3" fill="currentColor" />
              <circle cx="306" cy="121" r="2.5" fill="currentColor" />
            </g>
          </svg>
          <span><Mail /></span>
          <span><Image src="/brand/apogee-star.svg" alt="" width={80} height={99} unoptimized /></span>
          <span><Send /></span>
        </div>
      )}
    </div>
  );
}

type ResourceWithExamples = Extract<Resource, { examples: readonly unknown[] }>;

function ResourceTitle({ entry }: { entry: Resource }) {
  const accent = {
    experiencias: "mundo real", ferramentas: "seu projeto", radar: "se inscrever",
    perks: "e compras", trilha: "cada trilha",
  }[entry.id];
  return <h4 id={`example-${entry.id}`}>{entry.example.endsWith(accent)
    ? <>{entry.example.slice(0, -accent.length)}<em>{accent}</em></>
    : entry.example}</h4>;
}

function ResourceExamples({ entry }: { entry: ResourceWithExamples }) {
  return (
    <div className={styles.examples}>
      <div className={styles.intro}>
        <div>
          <ResourceTitle entry={entry} />
          {"intro" in entry && <p>{entry.intro}</p>}
        </div>
        <ResourceArt entry={entry} detail />
      </div>
      <ul aria-label={entry.id === "trilha" ? "Conteúdo das trilhas" : "Exemplos"}>
        {entry.examples.map(item => {
          const Icon = item.icon;
          return (
            <li key={item.title}>
              <Icon aria-hidden="true" size={23} strokeWidth={1.65} />
              <div>
                <strong>{item.title}</strong>
                <p>{item.text}</p>
                {"modules" in item && <>
                  <details data-annual-stage="guide_sample">
                    <ActionSummary>Ver os módulos de Equipe IA</ActionSummary>
                    {item.modules.map(module => (
                      <p key={module.title}><strong>{module.title}</strong> · {module.text}</p>
                    ))}
                  </details>
                  <p>{item.upcoming}</p>
                </>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function showExample(id: string) {
  const dialog = document.getElementById(`preview-${id}`);
  if (!(dialog instanceof HTMLDialogElement) || dialog.open) return;
  dialog.showModal();
  dialog.querySelector("[data-window-content]")?.scrollTo(0, 0);
}

function leaveExample(id: string) {
  if (location.hash === `#${id}`) window.history.replaceState(null, "", "#comunidade");
}

export function CommunityDirectory({
  resources, subscribed, hasBenefits,
}: {
  resources: PublishedResources;
  subscribed: boolean;
  hasBenefits?: boolean | null;
}) {
  const entries = availableDeliverables(resources);

  useEffect(() => {
    function followAnchor() {
      const id = location.hash.slice(1);
      const entry = availableDeliverables(resources).find(item => item.id === id);
      const current = document.querySelector<HTMLDialogElement>("#community-directory dialog[open]");
      if (current && current.id !== `preview-${id}`) current.close();
      if (entry) showExample(id);
    }
    // A native show-modal command can open a card before React loads.
    const opened = document.querySelector<HTMLDialogElement>("#community-directory dialog[open]");
    const selected = opened && availableDeliverables(resources).find(item => opened.id === `preview-${item.id}`);
    if (selected) window.history.replaceState(null, "", `#${selected.id}`);
    else followAnchor();
    window.addEventListener("hashchange", followAnchor);
    return () => window.removeEventListener("hashchange", followAnchor);
  }, [resources]);

  return (
    <div className={styles.directory} id="community-directory">
      {entries.map((entry, index) => {
        const action = subscribed && "member" in entry ? entry.member : entry;
        const actionLabel = <>{action.action} <ArrowUpRight size={16} aria-hidden="true" /></>;
        const empty = entry.id === "perks" && hasBenefits === false;
        const titleId = entry.id === "trilha" ? "guide-title" : `title-${entry.id}`;
        return (
          <article id={entry.id} key={entry.id} className={styles.resource} data-ap-card="" aria-labelledby={titleId}>
            <div className={styles.cover}>
              <ResourceArt entry={entry} />
              <div className={styles.caption}>
                <h3 id={titleId}><label htmlFor={`show-${entry.id}`}>{entry.label}</label></h3>
                <p>{empty ? "Sem ofertas vigentes no momento." : entry.description}</p>
              </div>
              <IconButton id={`show-${entry.id}`} aria-label={`Ver detalhes de ${entry.label}`} aria-haspopup="dialog"
                aria-controls={`preview-${entry.id}`}
                {...{ command: "show-modal", commandfor: `preview-${entry.id}` }}
                onClick={event => {
                  event.preventDefault();
                  window.history.replaceState(null, "", `#${entry.id}`);
                  showExample(entry.id);
                }}>
                <Plus aria-hidden="true" />
              </IconButton>
            </div>
            <GlassDialog className={styles.preview} id={`preview-${entry.id}`} aria-labelledby={`example-${entry.id}`} suppressHydrationWarning
              heading={entry.label} closeLabel="Fechar detalhes" dismissOutside
              onClose={() => {
                if (location.hash !== `#${entry.id}`) return;
                leaveExample(entry.id);
                document.getElementById(`show-${entry.id}`)?.focus({ preventScroll: true });
              }}
              onMinimize={() => leaveExample(entry.id)}
              onRestore={() => window.history.replaceState(null, "", `#${entry.id}`)}
              onStep={direction => {
                const next = entries[(index + direction + entries.length) % entries.length];
                document.querySelector<HTMLDialogElement>("#community-directory dialog[open]")?.close();
                window.history.replaceState(null, "", `#${next.id}`);
                showExample(next.id);
              }}
              onClickCapture={event => {
                if (event.target instanceof Element && event.target.closest("a")) event.currentTarget.close();
              }}>
              {empty ? null : "examples" in entry ? <ResourceExamples entry={entry} /> : (
                <div className={styles.media}>
                  <CommunityPicture src={entry.image} alt={entry.imageAlt} sizes="min(36rem, 100vw - 2rem)" />
                </div>
              )}
              <div className={styles.resourceCopy}>
                {empty ? <h4 id={`example-${entry.id}`}>Sem ofertas vigentes no momento</h4>
                  : !("examples" in entry) && <ResourceTitle entry={entry} />}
                <p>{empty ? "Confira o catálogo para acompanhar a chegada de novas ofertas." : entry.access}</p>
                <div data-ap-card-actions="">
                  {action.href.startsWith("#") ? (
                    <a data-ap-button="primary" href={action.href}>{actionLabel}</a>
                  ) : (
                    <Link data-ap-button="primary" href={action.href} prefetch={false}>{actionLabel}</Link>
                  )}
                </div>
              </div>
            </GlassDialog>
          </article>
        );
      })}
    </div>
  );
}

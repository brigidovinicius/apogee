"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { CheckCheck } from "lucide-react";
import { formatDateTime } from "@/components/members/format";
import { PROFILE_PREFERENCES } from "@/lib/opportunities/radar-preferences";
import type { InboxItem } from "@/lib/recommendations/types";
import { changeNotification } from "./actions";
import styles from "./notifications.module.css";

const categories = { radar: "Radar", tool: "Caixa de Ferramentas", benefit: "Benefícios" };
const filters = { all: "Todas", unread: "Não lidas", ...categories, urgent: "Prazos próximos" };
type Filter = keyof typeof filters;
const filterKeys = Object.keys(filters) as Filter[];
const confirmations = {
  read: "Notificação marcada como lida.",
  all: "Todas as notificações foram marcadas como lidas.",
  dismiss: "Recomendação removida.",
};
const day = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeZone: "America/Sao_Paulo" });

function Timestamp({ value, dateOnly = false }: { value: number; dateOnly?: boolean }) {
  const date = new Date(value);
  return <time dateTime={date.toISOString()}>{dateOnly ? day.format(date) : formatDateTime(date)}</time>;
}

function matches(item: InboxItem, filter: Filter) {
  if (filter === "unread") return !item.read;
  if (filter === "urgent") return item.urgent;
  return filter === "all" || item.source === filter;
}

export function NotificationList({ items, sessionKey }: { items: InboxItem[]; sessionKey: string }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [intent, setIntent] = useState<keyof typeof confirmations>();
  const [result, action, pending] = useActionState(changeNotification, null);
  const status = useRef<HTMLParagraphElement>(null);
  const focus = useRef<HTMLElement | null>(null);
  const visible = items.filter(item => matches(item, filter));
  const unread = items.filter(item => !item.read).length;

  function choose(key: Filter) {
    setFilter(key);
    setIntent(undefined);
  }

  function label(key: Filter) {
    return key === "unread" ? `${filters[key]} (${unread})` : filters[key];
  }

  function beforeSubmit(event: FormEvent<HTMLFormElement>) {
    // Keep a nearby keyboard target when the activated control disappears.
    const row = event.currentTarget.closest("li");
    const target = row?.nextElementSibling ?? row?.previousElementSibling;
    focus.current = target?.querySelector("a") ?? status.current;
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    if (submitter instanceof HTMLButtonElement) setIntent(submitter.value as keyof typeof confirmations);
  }

  useEffect(() => {
    if (!result) return;
    if (result.ok) window.dispatchEvent(new Event("apogee:notifications"));
    if (document.activeElement === document.body) {
      const next = focus.current;
      (result.ok && next?.isConnected ? next : status.current)?.focus();
    }
  }, [result]);

  if (!items.length) return <div className={styles.empty}>
    <p role="status" tabIndex={-1} ref={status}>{result?.ok && intent && confirmations[intent]}</p>
    <h2>Nenhuma notificação por enquanto</h2>
    <p>Quando houver novidades que combinem com suas escolhas, elas aparecerão aqui.</p>
    <Link href={PROFILE_PREFERENCES} prefetch={false} data-ap-button="secondary">Revisar meus interesses</Link>
  </div>;

  let feedback = `${visible.length} ${visible.length === 1 ? "notificação" : "notificações"} · Horário de Brasília`;
  if (pending) feedback = "Atualizando notificações…";
  else if (result && intent) feedback = result.ok ? confirmations[intent] : "Não foi possível salvar. Tente novamente.";

  return <>
    <div className={styles.filters} role="group" aria-label="Filtrar notificações">
      {filterKeys.map(key =>
        <button key={key} type="button" aria-pressed={key === filter} aria-controls="notifications-list"
          data-ap-chip="" onClick={() => choose(key)}>
          {label(key)}
        </button>)}
    </div>
    <label className={styles.compact}>
      Filtrar
      <select aria-label="Filtrar notificações" aria-controls="notifications-list" value={filter}
        onChange={event => choose(event.target.value as Filter)}>
        {filterKeys.map(key => <option key={key} value={key}>{label(key)}</option>)}
      </select>
    </label>
    <div className={styles.toolbar}>
      <p role="status" tabIndex={-1} ref={status}>{feedback}</p>
      {unread > 0 && <form action={action} onSubmit={beforeSubmit}>
        <input type="hidden" name="sessionKey" value={sessionKey} />
        <button data-ap-button="secondary" type="submit" className={styles.action} name="intent" value="all" disabled={pending} aria-busy={pending}>
          <CheckCheck size={17} aria-hidden="true" /> Marcar todas como lidas
        </button>
      </form>}
    </div>
    <div id="notifications-list" aria-busy={pending}>
      {visible.length === 0 ? <div className={styles.empty}>
        <h2>{filter === "unread" ? "Tudo em dia" : "Nenhuma notificação neste filtro"}</h2>
        <button type="button" data-ap-button="secondary" onClick={() => choose("all")}>Ver todas</button>
      </div> : <ol className={styles.list}>
        {visible.map(item => <li key={item.id} className={styles.row}>
          <div className={styles.meta}>
            <span className={styles.category}>{categories[item.source]}</span>
            {!item.read && <span className={styles.unread}>Não lida</span>}
            <Timestamp value={item.createdAt} />
          </div>
          <h2 id={`item-${item.id}`}>
            <Link prefetch={false} href={item.href}>{item.title}</Link>
          </h2>
          {item.deadline !== undefined && <p className={styles.deadline}>
            {item.urgent ? "Prazo próximo · " : ""}Inscrições até <Timestamp value={item.deadline} dateOnly={!item.hasDeadlineTime} />
            {item.hasDeadlineTime && " (Brasília)"}
          </p>}
          <p>{item.reason}{item.checkRequirements && " Confira os requisitos na ficha."}</p>
          <form action={action} onSubmit={beforeSubmit} className={styles.actions} aria-labelledby={`item-${item.id}`}>
            <input type="hidden" name="id" value={item.id} />
            {!item.read && <button data-ap-button="secondary" className={styles.action} type="submit" name="intent" value="read"
              aria-label={`Marcar como lida, ${item.title}`} disabled={pending} aria-busy={pending}>Marcar como lida</button>}
            <button data-ap-button="secondary" className={styles.action} type="submit" name="intent" value="dismiss"
              aria-label={`Não tenho interesse em ${item.title}`} disabled={pending} aria-busy={pending}>Não tenho interesse</button>
          </form>
        </li>)}
      </ol>}
    </div>
  </>;
}

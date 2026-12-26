"use client";

import { ArrowRight, ArrowUp, ArrowUpRight, Check, ChevronLeft, ChevronRight, Link2, MessageSquareText, RotateCcw, Search } from "lucide-react";
import { useRef, useState } from "react";
import type { Product } from "@/content/products";
import { BotAvatar } from "./bot-avatar";
import { CopyButton } from "./product-interactions";
import styles from "./bot-demo.module.css";

type Props = NonNullable<Product["demo"]> & Pick<Product, "references">;

function BotCard({ bot, index, onSelect }: { bot: Props["team"][number]; index: number; onSelect: () => void }) {
  return (
    <button data-ap-control="preview-card" className={styles.card} type="button" onClick={onSelect} aria-label={`Ver conversa de ${bot.name}`}>
      <span className={styles.cardName}>{bot.name}<small>Bot {String(index + 1).padStart(2, "0")}</small></span>
      <span className={styles.summary}>{bot.summary}</span>
      {index === 0 ? (
        <span className={styles.research}>
          <span className={styles.bars} aria-hidden="true"><i /><i /><i /><i /><i /></span>
          <span className={styles.question}>{bot.headline}</span>
          <span className={styles.paper}>
            <small><Search size={14} aria-hidden="true" /> Resultado da pesquisa</small>
            <span>{bot.detail}</span>
          </span>
        </span>
      ) : index === 1 ? (
        <span className={styles.writing}>
          <span className={styles.paper}>
            <small>Aguardando sua revisão</small>
            <strong>{bot.headline}</strong>
            <span>{bot.detail}</span>
          </span>
          <span className={styles.characters}>
            <BotAvatar index={3} size={62} color="#ff8221" />
            <BotAvatar index={5} size={112} color="#00c47a" />
            <BotAvatar index={4} size={65} color="#a879fa" />
          </span>
        </span>
      ) : (
        <span className={styles.service}>
          <span className={styles.paper}>
            <small><MessageSquareText size={15} aria-hidden="true" /> Caixa de entrada</small>
            <span>{bot.headline}</span>
            <span className={styles.answer}><Check size={16} aria-hidden="true" />{bot.detail}</span>
          </span>
          <span className={styles.send}>Ver conversa <ArrowUp size={16} aria-hidden="true" /></span>
        </span>
      )}
    </button>
  );
}

export function BotDemo({ team, references }: Props) {
  const [index, setIndex] = useState(0);
  const panel = useRef<HTMLElement>(null);
  const hasCards = team.every(bot => bot.summary && bot.headline && bot.detail);
  const current = team[index] ?? team[0];
  const next = (index + 1) % team.length;

  function selectBot(i: number) {
    setIndex(i);
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "center" });
  }

  return (
    <div id="equipe">
      {hasCards && (
        <section className={styles.gallery} aria-label="Conheça a equipe">
          <p>Conheça a equipe</p>
          <div>
            {team.map((bot, i) => <BotCard key={i} bot={bot} index={i} onSelect={() => selectBot(i)} />)}
          </div>
        </section>
      )}
      <section ref={panel} tabIndex={-1} className={styles.demo} aria-label="Demonstração dos bots">
        <div className={styles.side}>
          <div className={styles.tools}>
            <span aria-hidden="true" />
            <button data-ap-button="secondary" data-ap-icon-only="" type="button" aria-label="Bot anterior" onClick={() => setIndex((index + team.length - 1) % team.length)}>
              <ChevronLeft size={18} />
            </button>
            <button data-ap-button="secondary" data-ap-icon-only="" type="button" aria-label="Próximo bot" onClick={() => setIndex(next)}>
              <ChevronRight size={18} />
            </button>
          </div>
          <div className={styles.team} role="group" aria-label="Escolha um bot">
            {team.map(({ name }, i) => (
              <button data-ap-control="avatar" key={i} type="button" aria-pressed={index === i} onClick={() => setIndex(i)}>
                <BotAvatar index={i} size={60} />{name}
              </button>
            ))}
          </div>
          {!!references?.length && (
            <nav className={styles.links} aria-label="Referências do curso">
              <p>Referências</p>
              {references.map(({ label, url }) => (
                <a key={url} href={url} target="_blank" rel="noreferrer">
                  <Link2 size={17} aria-hidden="true" />
                  <span>{label}<small>{new URL(url).hostname.replace(/^www\./, "")}</small></span>
                  <ArrowUpRight size={15} aria-hidden="true" />
                </a>
              ))}
            </nav>
          )}
        </div>
        <div className={styles.chat}>
          <div className={styles.toolbar}>
            <span><BotAvatar index={index} size={18} />{current.name}</span>
            <CopyButton key={index} label="Copiar pedido" text={current.request} />
          </div>
          <div className={styles.messages} aria-live="polite" aria-atomic="true">
            <span>Conversa de exemplo</span>
            <p>{current.greeting}</p>
            <p className={styles.request}>{current.request}</p>
            <p>{current.reply}</p>
          </div>
          <button data-ap-button="secondary" type="button" className={styles.handoff} onClick={() => setIndex(next)}>
            {next === 0 ? "Rever conversa" : `Continuar com ${team[next].name}`}
            {next === 0 ? <RotateCcw size={18} aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}
          </button>
        </div>
      </section>
    </div>
  );
}

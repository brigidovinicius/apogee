"use client";

import { CalendarDays, ChevronDown, MessageSquareText, ShoppingBag } from "lucide-react";
import { useState } from "react";
import type { Product } from "@/content/products";
import { BotIllustration } from "./bot-illustration";
import styles from "./bot-demo.module.css";

type Props = NonNullable<Product["demo"]>;
const apps = [
  { name: "Agenda", id: "agenda", task: "Encontrar um horário livre", example: "Sua reunião termina às 9h30. Até a apresentação das 10h, você tem meia hora para revisar a proposta." },
  { name: "Facebook", id: "facebook", task: "Preparar uma publicação", example: "“Qual tarefa você gostaria de delegar? Quinta, às 19h, traga um exemplo para o nosso encontro sobre IA.”" },
  { name: "iFood", id: "ifood", task: "Comparar opções de almoço", example: "O prato do dia chega em 20 minutos e custa R$ 34 com entrega. Sobram R$ 6 e dez minutos antes da reunião." },
  { name: "Uber", id: "uber", task: "Planejar uma corrida", example: "Para chegar 15 minutos antes da visita das 17h, saia às 16h20. O trajeto leva 25 minutos." },
];

function AppMark({ id }: { id: string }) {
  return <span className={styles.mark} data-icon={id} aria-hidden="true">
    {id === "agenda" ? "31" : id === "facebook" ? "f" : id === "ifood" ? <ShoppingBag size={23} /> : "Uber"}
  </span>;
}

function CardArt({ index, example }: { index: 0 | 1 | 2; example?: string }) {
  return (
    <span className={styles.art} data-open={Boolean(example)}>
      <BotIllustration index={index} when="9h45" />
      <span className={styles.example} aria-live="polite" aria-atomic="true">{example}</span>
    </span>
  );
}

function BotCard({ bot, index }: { bot: Props["team"][1 | 2]; index: 1 | 2 }) {
  const [open, setOpen] = useState(false);
  const meeting = index === 1;
  const Icon = meeting ? CalendarDays : MessageSquareText;
  return (
    <button data-ap-control="preview-card" className={styles.card} type="button"
      aria-expanded={open} onClick={() => setOpen(!open)}>
      <span className={styles.cardName}>{bot.name}<small>Bot 0{index + 1}</small></span>
      <span className={styles.summary}>{bot.summary}</span>
      <CardArt index={index} example={open ? bot.example : undefined} />
      <span className={styles.result}>
        <span>
          <small><Icon size={15} aria-hidden="true"/>{meeting ? "Pausa de 15 min" : "Rascunho para a Marina"}</small>
          <strong>{meeting ? "Reunião com Marina às 9h45" : "“Oi, Marina! Pode ser às 9h45?”"}</strong>
        </span>
        <ChevronDown size={18} aria-hidden="true" />
      </span>
    </button>
  );
}

export function BotDemo({ team }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <section className={styles.gallery} aria-labelledby="team-heading">
      <h2 id="team-heading">O que você quer que <em>sua equipe</em> execute hoje?</h2>
      <div>
        <section className={styles.card} aria-label="Acessar aplicativos">
          <span className={styles.cardName}>Acessar aplicativos<small>Bot 01</small></span>
          <span className={styles.summary}>{team[0].summary}</span>
          <CardArt index={0} example={apps.find(item => item.id === selected)?.example} />
          <div className={styles.dock}>
            {apps.map(item => (
              <span key={item.id}>
                <button type="button" data-ap-button="secondary" data-ap-icon-only=""
                  data-grok-app={item.id} aria-label={item.name + " · " + item.task} title={item.task}
                  aria-pressed={selected === item.id} onClick={() => setSelected(selected === item.id ? null : item.id)}>
                  <AppMark id={item.id}/>
                </button>
                {item.name}
              </span>
            ))}
          </div>
        </section>
        <BotCard bot={team[1]} index={1} />
        <BotCard bot={team[2]} index={2} />
      </div>
    </section>
  );
}

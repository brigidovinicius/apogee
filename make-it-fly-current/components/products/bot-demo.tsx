"use client";

import { ArrowRight, ArrowUpRight, CalendarDays, ShoppingBag, MessageSquareText, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { useRef, useState } from "react";
import { BotIllustration } from "./bot-illustration";
import type { Product } from "@/content/products";
import { BotAvatar } from "./bot-avatar";
import { CopyButton } from "./product-interactions";
import styles from "./bot-demo.module.css";

type Props = NonNullable<Product["demo"]>;
const apps = [
  { name: "Agenda", id:"agenda", task:"Encontrar um horário livre" },
  {
    name:"Facebook", id:"facebook", task:"Preparar uma publicação",
    greeting:"Qual é a novidade que você quer compartilhar?",
    request:"Escreva um convite curto para o encontro de quinta, às 19h, sobre IA no trabalho. Deixe o post para eu revisar.",
    reply:"Que tarefa você gostaria de tirar da sua lista? Quinta, às 19h, traga um exemplo do seu trabalho e aprenda a delegá-lo à IA. Quem vem?",
    nextLabel:"Ver exemplo de reuniões"
  },
  {
    name:"iFood", id:"ifood", task:"Comparar opções de almoço",
    greeting:"Vamos escolher o almoço antes da próxima reunião?",
    request:"Tenho R$ 40 e só 30 minutos. O prato do dia custa R$ 28 mais R$ 6 de entrega e chega em 20 minutos. A massa custa R$ 32 com frete grátis e demora 45 minutos. Qual cabe na minha rotina?",
    reply:"O prato do dia chega em 20 minutos e sai por R$ 34 com a entrega. Sobram R$ 6 e dez minutos antes da reunião. A massa chegaria tarde.",
    nextLabel:"Ver exemplo de reuniões"
  },
  {
    name:"Uber", id:"uber", task:"Planejar uma corrida",
    greeting:"A que horas você precisa chegar?",
    request:"Minha visita começa às 17h. O trajeto leva 25 minutos e quero chegar 15 minutos antes. Para que horas devo agendar o Uber?",
    reply:"Programe a saída para as 16h20. Com 25 minutos de trajeto, a chegada prevista é às 16h45. Confira o local de embarque e a tarifa antes de confirmar a corrida.",
    nextLabel:"Ver exemplo de reuniões"
  }
];


function AppMark({id}: {id: string}) {
  return <span className={styles.mark} data-icon={id} aria-hidden="true">
    {id==="agenda" ? "31" : id==="facebook" ? "f" : id==="ifood" ? <ShoppingBag size={23}/> : "Uber"}
  </span>;
}

function BotCard({bot, index, when, pause, onSelect}: {
  bot: Props["team"][number]; index: 1 | 2; when: string; pause: number; onSelect: () => void;
}) {
  const meeting = index === 1;
  const hint = meeting ? (pause ? `Pausa de ${pause} min` : "Sem pausa") : "Rascunho para a Marina";
  return (
    <button data-ap-control="preview-card" className={styles.card} type="button" onClick={onSelect}
      aria-label={`Ver conversa de ${bot.name} · ${hint} · ${when}`}>
      <span className={styles.cardName}>{bot.name}<small>Bot 0{index+1}</small></span>
      <span className={styles.summary}>{bot.summary}</span>
      <span className={styles.art}><BotIllustration index={index} when={when} /></span>
      <span className={styles.result}>
        <span>
          <small>{meeting ? <CalendarDays size={15} aria-hidden="true"/> : <MessageSquareText size={15} aria-hidden="true"/>}{hint}</small>
          <strong>{meeting ? `Reunião com Marina às ${when}` : `“Oi, Marina! Pode ser às ${when}?”`}</strong>
        </span>
        <ArrowUpRight size={18} aria-hidden="true"/>
      </span>
    </button>
  );
}

export function BotDemo({ team }: Props) {
  const [index, setIndex] = useState(team.length === 3 ? 1 : 0);
  const [app,setApp] = useState(0);
  const [breakTime,setBreakTime] = useState(15);
  const panel = useRef<HTMLElement>(null);
  const hasCards = team.length === 3 && team.every(bot => bot.summary);
  const when = breakTime === 0 ? "9h30" : breakTime === 15 ? "9h45" : "10h";
  const rule = breakTime ? "Deixe " + breakTime + " minutos livres entre as reuniões." : "Posso emendar as duas reuniões.";
  const request = (team[1]?.request ?? "") + " " + rule;
  const reply = breakTime === 30
    ? "Você termina às 9h30. Para ter meia hora de pausa, mantenha a apresentação às 10h. Posso preparar uma resposta para a Marina."
    : (team[1]?.reply ?? "") + " " + (breakTime ? "Com 15 minutos de intervalo, " : "Sem intervalo, ") + "você pode sugerir " + when + " à Marina.";
  const current = team.length !== 3 ? team[index] : index === 0 ? {...team[0], ...apps[app]} : index === 1 ? {
     ...team[1], request, reply
  } : {
     ...team[2], request:request + " " + team[2].request,
     reply:team[2].reply + " " +
       (breakTime===30 ? "Podemos manter a apresentação às 10h?" : "Podemos conversar às " + when + "?")
  };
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
          <p className="grok-gallery-caption">O que você delegaria hoje? <a href="#simular">Testar uma conversa <ArrowRight size={16} aria-hidden="true" /></a></p>
          <div>
            <section className={styles.card} aria-label="Acessar aplicativos">
              <span className={styles.cardName}>Acessar aplicativos<small>Bot 01</small></span>
              <span className={styles.summary}>{team[0].summary}</span>
              <span className={styles.art}><BotIllustration index={0}/></span>
              <div className={styles.dock}>
                {apps.map((item,k)=><span key={item.id}>
                  <button type="button" data-ap-button="secondary" data-ap-icon-only=""
                  data-grok-app={item.id} aria-label={item.name+" · "+item.task} title={item.task} onClick={()=>{setApp(k);selectBot(0);}}>
                    <AppMark id={item.id}/>
                  </button>
                  {item.name}
                </span>)}
              </div>
            </section>
            <BotCard bot={team[1]} index={1} when={when} pause={breakTime} onSelect={()=>selectBot(1)} />
            <BotCard bot={team[2]} index={2} when={when} pause={breakTime} onSelect={()=>selectBot(2)} />
          </div>
        </section>
      )}
      <section id="simular" ref={panel} tabIndex={-1} className={styles.demo} aria-label="Demonstração dos bots">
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
          {hasCards && <div className="grok-lesson">
            <strong>Você escolhe as regras.</strong>
            <p>{index ? "Prefere uma pausa ou duas reuniões seguidas? Mude o intervalo e veja como seu agente ajusta a sugestão e a resposta para a Marina." : "Diga quanto você pode gastar, a que horas precisa chegar ou como gosta de escrever. O agente usa esses limites para responder."}</p>
            <a href="#oferta" data-ap-button="primary">Quero criar meus agentes <ArrowRight size={16} aria-hidden="true" /></a>
          </div>}
        </div>
        <div className={styles.chat}>
          {hasCards && (index===0 ?
            <div className="app-picker" role="group" aria-label="Simular uma tarefa por aplicativo">
              {apps.map((item,i)=><button key={item.id} type="button" data-grok-app={item.id} data-ap-chip="" aria-pressed={app===i} onClick={()=>setApp(i)}>{item.name}</button>)}
            </div> :
            <div role="group" className="grok-interval" aria-label="Intervalo entre reuniões">
              <span>Meu intervalo</span>
              {[0,15,30].map(n=><button key={n} type="button" data-ap-chip="" aria-pressed={n===breakTime} onClick={()=>setBreakTime(n)}>{n ? n+" min" : "Sem pausa"}</button>)}
            </div>
          )}
          <div className={styles.toolbar}>
            <span><BotAvatar index={index} size={18} />{current.name}</span>
            <CopyButton key={[index,app,breakTime].join("-")} label="Copiar pedido" text={current.request} />
          </div>
          <div className={styles.messages} aria-live="polite" aria-atomic="true">
            <span>{index ? "Simulação · Nada será enviado." : "Simulação · Nenhum aplicativo conectado."}</span>
            <p>{current.greeting}</p>
            <p className={styles.request}>{current.request}</p>
            <p>{current.reply}</p>
          </div>
          <button data-ap-button="secondary" type="button" className={styles.handoff+" grok-next"} onClick={() => setIndex(next)}>
            {current.nextLabel ?? (next === 0 ? "Rever conversa" : `Continuar com ${team[next].name}`)}
            {next === 0 ? <RotateCcw size={18} aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}
          </button>
        </div>
        {hasCards && <div className="grok-mobile-offer">
          <a href="#oferta" data-ap-button="primary">Quero criar meus agentes <ArrowRight size={16} aria-hidden="true" /></a>
        </div>}
      </section>
    </div>
  );
}

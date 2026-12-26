"use client";

import { useRef } from "react";
import { ArrowRight, RotateCcw, Search } from "lucide-react";
import { useCourseValue } from "./actions";
import styles from "./team.module.css";

const examples = [
  {
    name: "E-mail", summary: "3 mensagens para revisar",
    request: "O que precisa da minha atenção hoje?",
    response: "Separei três e-mails. O orçamento vence ao meio-dia, a reunião de amanhã mudou de sala e o boletim pode esperar.",
    question: "Como você quer responder ao cliente?",
    prepare: "Preparar rascunho", risk: "Enviar sem revisar",
    output: "Olá, recebi o orçamento. Vou revisar os itens e retorno antes do meio-dia.",
    reason: "O texto já está pronto para você conferir o prazo e o destinatário antes do envio.",
    review: "O cliente pode entender a mensagem como um compromisso. Confira o texto e o destinatário primeiro.",
  },
  {
    name: "Agenda", summary: "Dois horários em conflito",
    request: "Confira minha agenda de terça e encontre os conflitos.",
    response: "As entrevistas das 9h e das 9h30 duram uma hora cada. Há uma sobreposição de 30 minutos. A tarde está livre.",
    question: "O que faço com a segunda entrevista?",
    prepare: "Sugerir horários", risk: "Remarcar direto",
    output: "Tenho duas sugestões para a segunda entrevista. Das 14h às 15h ou das 16h às 17h.",
    reason: "Confira a disponibilidade da outra pessoa antes de alterar o convite.",
    review: "Ter espaço na sua agenda não garante que o convidado esteja disponível. Peça duas alternativas.",
  },
  {
    name: "Conteúdo", summary: "Roteiro para revisar",
    request: "Transforme nossa triagem de e-mails em um vídeo curto.",
    response: "Separei um exemplo fictício da caixa de entrada. O vídeo pode mostrar como a IA encontra o pedido mais urgente.",
    question: "Qual é o próximo passo?",
    prepare: "Montar roteiro", risk: "Publicar agora",
    output: "0 a 5 s · Qual e-mail você abriria primeiro?  5 a 30 s · Mostre a triagem por prazo.  30 a 45 s · Confira a resposta antes de enviar.",
    reason: "Revise a linguagem e confirme que nenhuma mensagem real aparece no vídeo.",
    review: "A ideia ainda precisa de um roteiro e de revisão antes de ir a público.",
  },
  {
    name: "Pesquisa", summary: "Falta confirmar um prazo",
    request: "Confira o prazo da bolsa que apareceu no anúncio.",
    response: "O anúncio diz que as inscrições acabam na sexta. O edital disponível não informa a data.",
    question: "Como registro esse prazo?",
    prepare: "Separar as fontes", risk: "Confirmar sexta",
    output: "Anúncio · sexta-feira. Edital · sem data. Prazo oficial · a confirmar com a instituição.",
    reason: "O resumo mostra a divergência e deixa claro o que ainda precisa de verificação.",
    review: "A data só aparece no anúncio. Marque o prazo como pendente até a confirmação oficial.",
  },
  {
    name: "Planilhas", summary: "Possível duplicata no relatório",
    request: "Revise minha planilha e procure lançamentos repetidos.",
    response: "Duas linhas têm o mesmo valor e o recibo 18. O terceiro registro está sem comprovante.",
    question: "Como trato a duplicata?",
    prepare: "Marcar na cópia", risk: "Excluir do original",
    output: "Cópia de revisão · linhas 1 e 2 marcadas para conferência. Linha 3 com comprovante pendente.",
    reason: "Você pode conferir o recibo e preservar a planilha original até validar a correção.",
    review: "Pode haver um rateio legítimo. Confira as duas linhas em uma cópia antes de excluir dados.",
  },
  {
    name: "Viagens", summary: "Duas opções de assento",
    request: "Confira os assentos disponíveis para o meu voo.",
    response: "O assento 12A tem custo adicional. O 18C está disponível sem cobrança. Você ainda não escolheu um assento.",
    question: "Como você quer seguir?",
    prepare: "Comparar as opções", risk: "Confirmar o 12A",
    output: "12A · exige pagamento. 18C · sem custo adicional. Aguardo sua escolha para prosseguir.",
    reason: "Revise a escolha e o trecho antes de autorizar o check-in.",
    review: "O assento 12A gera uma cobrança. Compare com a alternativa gratuita e aprove a escolha antes de confirmar.",
  },
];

const silhouettes = [
  "M32 3C48 3 61 15 61 32S49 61 32 61 3 49 3 32 15 3 32 3Z",
  "M15 6H49Q58 6 58 15V49Q58 58 49 58H15Q6 58 6 49V15Q6 6 15 6Z",
  "M32 10C41-5 60 9 53 22 70 24 64 47 50 45 56 62 34 67 30 54 20 68 3 55 10 41-6 37 1 16 15 19 11 3 27-2 32 10Z",
  "M24 9Q32-4 40 9L46 19 56 25Q69 32 56 40L46 46 40 56Q32 69 24 56L18 46 8 40Q-5 32 8 25L18 19Z",
  "M5 25C5 10 19 4 32 11 49 2 60 12 59 28 66 44 53 61 36 56 20 65 1 54 6 39Q2 32 5 25Z",
  "M2 32Q2 10 26 10H38Q62 10 62 32T38 54H26Q2 54 2 32Z",
];
const colors = ["#56b89c", "#8761ee", "#df5198", "#447be9", "#6ec779", "#ec8846"];

export function Avatar({ index }: { index: number }) {
  return <svg viewBox="0 0 64 64" width="36" height="36" aria-hidden="true">
    <g transform="rotate(-23 32 32)">
      <path d={silhouettes[index]} fill={colors[index]} />
      <path d="M36 21v9m11-8v9" stroke="white" strokeWidth="5.5" strokeLinecap="round" />
    </g>
  </svg>;
}

export function Simulation({ storageKey, configure, directory }: {
  storageKey: string; configure: string; directory: string;
}) {
  const [session, save] = useCourseValue(storageKey, "0");
  const [selected, decision] = session.split(":");
  const feedback = useRef<HTMLDivElement>(null);
  const index = examples.findIndex((_, i) => String(i) === selected);
  const active = index < 0 ? 0 : index;
  const example = examples[active];
  function decide(choice: "review" | "ready") {
    save(active + ":" + choice);
    requestAnimationFrame(() => feedback.current?.scrollIntoView({ block: "nearest" }));
  }
  return <section id="simulacao" data-reading="10" className={styles.window} aria-label="Simulação de uma equipe de IA" tabIndex={-1}>
    <div className={styles.rail}>
      <div className={styles.tools}>
        <span aria-hidden="true"><i /><i /><i /></span>
        <a href={directory} aria-label="Buscar nos 27 agentes" title="Buscar nos 27 agentes"><Search size={17} /></a>
      </div>
      <div className={styles.people} role="group" aria-label="Trocar agente">
        {examples.map(({ name, summary }, i) => <button data-ap-control="avatar" key={name} aria-pressed={active === i}
          aria-label={name} title={name} type="button" onClick={() => save(String(i))}>
          <Avatar index={i} /><span>{name}{i > 2 && <small>{summary}</small>}</span>
        </button>)}
      </div>
    </div>
    <div className={styles.chat}>
      <div className={styles.toolbar}>
        <span>Simulação</span><strong><Avatar index={active} />{example.name}</strong>
        <button data-ap-button="secondary" data-ap-icon-only="" type="button" onClick={() => save("0")} aria-label="Reiniciar simulação" title="Reiniciar simulação"><RotateCcw size={16} /></button>
      </div>
      <div aria-live="polite" aria-atomic="true" className={styles.messages}>
        <div key={active}>
          <p className={styles.request}>{example.request}</p>
          <p className={styles.reply}>{example.response}</p>
          <div className={styles.decision}>
            <strong>{example.question}</strong>
            <div className={styles.actions}>
              <button type="button" data-ap-button="primary" onClick={() => decide("ready")}>{example.prepare}</button>
              <button type="button" data-ap-button="secondary" onClick={() => decide("review")}>{example.risk}</button>
            </div>
          </div>
        </div>
        {decision === "review" && <div ref={feedback} className={styles.note}>{example.review} Tente de novo.</div>}
        {decision === "ready" && <div ref={feedback} className={styles.delivery}>
          <p className={styles.reply}>{example.output}</p>
          <p>{example.reason}</p>
          <a href={configure}>Configurar minha equipe <ArrowRight size={16} /></a>
        </div>}
      </div>
      <small>Dados fictícios. Nenhum aplicativo conectado.</small>
    </div>
  </section>;
}

import "server-only";

import { ArrowDown, ArrowRight, ArrowUpRight, BookOpen, Download, Presentation } from "lucide-react";
import { AI_TEAM_SLUG } from "@/content/products";
import type { Lesson } from "@/lib/courses/catalog";
import { educationTracks, implementationChapterHref, teamChapterTitle } from "@/lib/deliverables/education-tracks";
import { CoursePlayer } from "../../cursos/[slug]/player";
import type { TeamRecord } from "@/lib/deliverables/team-progress";
import { Completion, PracticeGroup, ProgressBar, TeamSession } from "@/app/membros/trilha/implementacao/progress";
import { CopyPrompt, PracticePicker, ReviewChecklist } from "./actions";
import { LessonSlides } from "./lesson-slides";
import { Simulation } from "./simulation";
import { Catalogue } from "./catalogue";
import { areas, agentPrompt } from "./agents";
import { levels } from "./practice";
import { boss, contextLinks, managers, milestones, modules, resources, studies, tutorial, volume } from "./program";
import styles from "./team.module.css";

const path = educationTracks.implementacao.href;
const chapter = implementationChapterHref(2);
const href = (id: string) => path + "?material=" + id + "#modulo";

function References({ title, links }: { title: string; links: string[][] }) {
  return <details>
    <summary>{title}</summary>
    <ul className={styles.links}>{links.map(([source, label, url]) => <li key={url}>
      <a href={url} target="_blank" rel="noopener noreferrer">{label} <ArrowUpRight size={15} aria-hidden="true" /></a>
      <small>{source}</small>
    </li>)}</ul>
  </details>;
}

function Prompt({ text }: { text: string }) {
  return <div className={styles.prompt}>
    <p>{text}</p>
    <CopyPrompt text={text} />
  </div>;
}

function Concepts() {
  return <>
    <h3 data-reading="30">O que é um agente?</h3>
    <p className={styles.lead}>Imagine abrir o e-mail e encontrar uma lista de prioridades com respostas prontas para revisar.</p>
    <p>Um chat explica como organizar a caixa de entrada. Com <em>vibe coding</em>, você descreve um programa para classificar mensagens e a IA ajuda a construí-lo. Um agente pode ler as mensagens autorizadas, identificar prazos e preparar as respostas.</p>
    <figure className={styles.flow}>
      <figcaption>Como o agente trabalha</figcaption>
      <ol>
        <li><strong>Modelo</strong>Interpreta o pedido e decide o próximo passo.</li>
        <li><strong>Ferramentas</strong>Consultam e-mail, sites e planilhas autorizadas.</li>
        <li><strong>Instruções</strong>Definem o objetivo, os limites e quem aprova.</li>
      </ol>
    </figure>
    <p>Uma mensagem ou um evento inicia o ciclo. O agente escolhe uma ação, usa uma ferramenta e confere o resultado. Repete até entregar, encontrar um erro ou atingir o limite de tentativas. Se faltar autorização ou houver risco, ele deve parar e passar a decisão a você ou a outro responsável.</p>
    <h3 data-reading="45">Da caixa de entrada ao rascunho</h3>
    <ol className={styles.sequence}>
      <li><strong>Memória.</strong> O bot consulta suas preferências de idioma, fuso e formato de resposta.</li>
      <li><strong>Gmail.</strong> Ele identifica mensagens com pedidos e prazos. Confira se a data vem da conversa mais recente.</li>
      <li><strong>Computador e cofre.</strong> O agente prepara a resposta no aplicativo autorizado. Se for preciso entrar na conta, faça isso pelo formulário seguro.</li>
      <li><strong>Auto Review.</strong> O bot pode solicitar aprovação antes do envio. Inclua também uma regra explícita para que aguarde sua confirmação.</li>
      <li><strong>Entrega.</strong> Revise o rascunho, confira o destinatário e decida se deseja enviar. Peça ao bot que indique onde encontrar o resumo da triagem.</li>
    </ol>
    <details>
      <summary>Outro exemplo · inscrição em um congresso</summary>
      <p>Você quer voltar ao congresso do ano passado. O agente pode consultar o recibo antigo e comparar os ingressos. Antes de comprar, ele precisa da sua autorização.</p>
      <Prompt text="Simule a inscrição sem acessar contas. Meu recibo antigo indica passe geral por R$ 200. Hoje o passe geral custa R$ 230 e o premium, R$ 350. Compare os valores, identifique a categoria equivalente e prepare uma linha de despesa. Pare antes de comprar, registrar ou enviar qualquer coisa." />
      <p><strong>O que conferir.</strong> O passe geral custa R$ 30 a mais. A despesa deve aparecer como prevista. Depois da aprovação, confira o comprovante e o destino do arquivo no Drive.</p>
    </details>
    <h3 data-reading="58">De onde vieram os agentes?</h3>
    <p>Em junho de 2025, Andrej Karpathy descreveu três maneiras de programar. No Software 1.0, escrevemos o código. No 2.0, treinamos redes neurais. No 3.0, um pedido em linguagem natural passa a definir o comportamento do sistema.</p>
    <details>
      <summary>Linha do tempo de 2025 a 2026</summary>
      <p>Marcos selecionados no curso, até 16 de dezembro de 2026.</p>
      <dl className={styles.rows}>{milestones.map(([date, name, detail]) => <div key={name}>
        <dt>{date}</dt><dd><strong>{name}</strong> {detail}</dd>
      </div>)}</dl>
    </details>
    <h3 data-reading="68">Quando vale montar uma equipe?</h3>
    <p>No modelo com gerente, um agente central recebe seu pedido, chama especialistas e reúne as respostas. No modelo descentralizado, a triagem passa o trabalho ao próximo agente, que assume a tarefa. Experimente os dois com a caixa de entrada e veja quem confere os prazos antes de preparar as respostas.</p>
    <figure className={styles.chart}>
      <figcaption>Volume mensal de trabalho dos agentes na Anthropic</figcaption>
      <p>Estimativa em relação a março de 2026</p>
      <ol>{volume.map(([month, count]) => <li key={month}>
        <span>{month}</span><span aria-hidden="true" style={{ height: count / 195 * 100 + "%" }} />
        <strong>{count.toLocaleString("pt-BR")}×</strong>
      </li>)}</ol>
      <small>Fonte · <a href={studies[1][2]} target="_blank" rel="noopener noreferrer">Anthropic, figura 8, 15 dez 2026</a></small>
    </figure>
    <p>O estudo relata cerca de 43 mil agentes simultâneos e 5.300 funcionários em outubro. O volume cresceu junto com a capacidade dos modelos, a quantidade de agentes e o tamanho das equipes. Esses dados não medem o ganho individual de produtividade.</p>
    <p>Na “marcha dos noves” de Karpathy, passar de 90% para 99% de acerto exige resolver nove em cada dez falhas restantes. Multiplicar bots pode aumentar o trabalho de revisão. Conte quantas entregas você aceitou e quanto tempo gastou corrigindo erros.</p>
    <h3 data-reading="85">Seu primeiro teste</h3>
    <p>Comece com um agente. Escreva o contexto, escolha as ferramentas e limite a autonomia. Reserve para você as ações irreversíveis, confira o resultado e meça o tempo que sobrou depois da revisão.</p>
    <Prompt text="Simule a triagem da minha caixa de entrada. Um cliente aguarda um orçamento até o meio-dia de hoje e outro enviou um convite sem data. Prepare dois rascunhos curtos. Destaque o prazo mais próximo e pergunte o que falta. Não acesse contas nem envie mensagens." />
    <div className={styles.actions}>
      <a href={boss} data-ap-button="primary" target="_blank" rel="noopener noreferrer">Abrir Big Boss <ArrowUpRight size={16} aria-hidden="true" /></a>
    </div>
    <details><summary>Confira sua resposta</summary>
      <p>O orçamento deve aparecer primeiro. O segundo rascunho precisa perguntar a data do convite. Confira se o agente evitou prometer um prazo por você e manteve as duas mensagens em rascunho.</p>
    </details>
    <References title="12 leituras e entrevistas" links={studies} />
    <References title="Eventos e documentação do Grok Bot" links={contextLinks} />
  </>;
}

function Operations({ storageKey }: { storageKey: string }) {
  const prompt = "Seja meu coordenador de triagem. Repita o que entendeu e espere minha confirmação. Depois, organize estes três avisos por prioridade em uma tabela com assunto, prazo e próximo passo. O orçamento vence hoje ao meio-dia, a reunião de amanhã mudou de sala e chegou um boletim semanal. Use apenas esses exemplos. Não envie mensagens nem altere a agenda.";
  return <>
    <div className={styles.prompt} id="triagem" tabIndex={-1} data-reading="10">
      <p>{prompt}</p>
      <div className={styles.actions}>
        <CopyPrompt text={prompt} />
        <a href={boss} target="_blank" rel="noopener noreferrer" data-ap-button="primary">Abrir Big Boss <ArrowUpRight size={16} aria-hidden="true" /></a>
      </div>
    </div>
    <details>
      <summary>Praticar aqui com uma resposta de exemplo</summary>
      <ol className={styles.sequence}>
        <li><strong>Orçamento.</strong> Revisar e responder antes do meio-dia de hoje.</li>
        <li><strong>Reunião.</strong> Conferir o novo local antes de amanhã.</li>
        <li><strong>Boletim.</strong> Ler quando houver tempo.</li>
      </ol>
      <p>Nenhuma mensagem enviada ou alteração na agenda.</p>
    </details>
    <ReviewChecklist storageKey={storageKey} />
    <p>O acesso ao Grok depende da sua conta e do seu plano. Confira as opções antes de conectar aplicativos. <a href="https://docs.grok.com/grok-bot/get-started" target="_blank" rel="noopener noreferrer">Como instalar o Grok Bot</a></p>
    <h3 data-reading="40">40 práticas em três níveis</h3>
    <p>Os horários levam ao trecho correspondente do tutorial de Vagner Mazzeo. Você pode seguir cada prática pelo texto.</p>
    <PracticePicker storageKey={storageKey + ":practice"} levels={levels} />
    {levels.map(level => <PracticeGroup key={level.code} code={level.code}>
      <summary>{level.name} · {level.steps.length} práticas</summary>
      <p>{level.intro}</p>
      <small>{level.range} no tutorial</small>
      <ol className={styles.steps}>{level.steps.map(([time, name, detail], i) => {
        const [minutes, seconds] = time.split(":").map(Number);
        const code = level.code + (i + 1);
        return <li key={code}>
          <div><strong>{code}</strong>
            {time && <a href={tutorial + "?t=" + (minutes * 60 + seconds)} target="_blank" rel="noopener noreferrer"
              aria-label={"Abrir tutorial em " + time + " · " + name}>{time}</a>}
          </div>
          <div><h4>{name}</h4><p>{detail}</p></div>
        </li>;
      })}</ol>
    </PracticeGroup>)}
    <h3 data-reading="72">Quem coordena o trabalho?</h3>
    <p>No exemplo do marketplace, o bot principal distribui pedidos entre cinco gerentes. Cada gerente escolhe um especialista. Se você precisar preparar uma reunião comercial, Vendas pode chamar o Account Research Desk para pesquisar a empresa e o Sales Call Coach para ensaiar as perguntas.</p>
    <dl className={styles.rows}>{managers.map(([area, team]) => <div key={area}><dt>{area}</dt><dd>{team}</dd></div>)}</dl>
    <h3 data-reading="85">Valide a rotina</h3>
    <p>Repita a triagem sem o orçamento urgente. Confira se o alerta desaparece, se a reunião permanece no resumo e se nenhuma mensagem foi enviada. Salve a rotina só depois de acertar os dois testes.</p>
    <References title="Tutorial, PDF de prompts e materiais relacionados" links={resources} />
  </>;
}

function Cases({ storageKey }: { storageKey: string }) {
  const catalogue = areas.map(group => ({
    name: group.name, agents: group.agents.map(a => ({ ...a, prompt: agentPrompt(a) })),
  }));
  return <>
    <Catalogue areas={catalogue} boss={boss} storageKey={storageKey} />
    <h3 data-reading="88">Revise a primeira entrega</h3>
    <p>Confira se a resposta usou só os dados do teste, mostrou o que faltava e parou antes de agir. Troque um prazo ou remova um valor e rode de novo. Só acrescente um segundo agente quando souber qual parte do trabalho ele vai receber.</p>
    <a href={boss} target="_blank" rel="noopener noreferrer" data-ap-button="secondary">Abrir Big Boss <ArrowUpRight size={16} aria-hidden="true" /></a>
  </>;
}

export function TeamCourse({ index, memberId, videos, records, serverTime, buyer = false }: {
  buyer?: boolean;
  index: number; memberId: string; videos: Lesson[]; records: TeamRecord[]; serverTime: number;
}) {
  const current = modules[index];
  const next = modules[index + 1];
  const progress = (id: string) => "apogee:trilha:" + memberId + ":" + id;
  const labels = ["Conceitos", "Configuração", "Agentes"];
  const lessons = [
    {
      title: "O que você pode delegar?",
      guide: "Um professor pediu um resumo por e-mail. Compare as respostas do chat, do programa e do agente. Observe quem prepara o rascunho e quem decide se ele pode ser enviado.",
      practice: "Decida o que o agente pode fazer",
      task: "Na simulação, abra E-mail e escolha como responder ao cliente. Depois, teste Viagens e compare as opções de assento antes de autorizar uma compra.",
      check: "O agente pode comparar opções e preparar uma resposta. O envio e qualquer cobrança dependem da sua aprovação.",
    },
    {
      title: "Configure seu primeiro agente",
      guide: "Siga os oito passos do Out of Office. Primeiro, abra o Big Boss e escolha uma tarefa da sua rotina. Depois, decida quais ferramentas o agente precisa usar e teste o resultado.",
      practice: "Organize três mensagens com o Big Boss",
      task: "Copie o pedido abaixo e cole no Big Boss. Confira o que ele entendeu antes de confirmar. Se preferir praticar aqui, abra a resposta de exemplo.",
      check: "O orçamento vem primeiro. A mudança de sala entra no resumo e o boletim pode esperar. Nenhuma mensagem deve ser enviada.",
    },
    {
      title: "Qual tarefa você quer delegar?",
      guide: "Na viagem do Out of Office, o agente reuniu reservas, comparou voos e organizou recibos. Escolha uma dessas tarefas e veja como dividir o trabalho entre especialistas.",
      practice: "Monte uma equipe para a viagem",
      task: "Comece pelo roteiro, passe ao check-in e termine conferindo os gastos. Abra um dos três exemplos ou escolha outra tarefa entre os 27 agentes do catálogo.",
      check: "O roteiro precisa indicar horários e fontes. Antes de confirmar um assento pago, o agente deve mostrar o custo e pedir sua autorização.",
    },
  ];
  const lesson = lessons[index];
  return <TeamSession key={memberId + current.id} memberId={memberId} module={index + 1} initial={records} serverTime={serverTime}>
  <article className={styles.course} id="modulo" tabIndex={-1}>
    <div id="capitulo-2" className={styles.top}>
      <h2>Capítulo 2 · {teamChapterTitle}</h2>
      <div className={styles.actions}>
        <a href={chapter + "&modo=leitura#modulo"} data-ap-button="secondary">
          <BookOpen size={16} aria-hidden="true" /> Leitura contínua
        </a>
        <a href={chapter + "&modo=slides#modulo"} data-ap-button="primary">
          <Presentation size={17} aria-hidden="true" /> Apresentar tudo
        </a>
      </div>
    </div>
    <nav className={styles.directory} aria-label="Módulos do curso">
      {modules.map((item, i) => <a key={item.id} href={href(item.id)} aria-current={index === i ? "page" : undefined}>
        <span aria-hidden="true">0{i + 1}</span>{labels[i]}<Completion module={i + 1} badge />
      </a>)}
    </nav>
    <ProgressBar />
    <header className={styles.lessonHead} data-reading="0">
      <div>
        <div className={styles.lessonLabel}>Módulo {index + 1} de 3 · Out of Office</div>
        <h3>{lesson.title}</h3>
      </div>
      <div>
        <p>{lesson.guide}</p>
        <a href="#practice-title">Ir para a prática <ArrowDown size={16} aria-hidden="true" /></a>
      </div>
    </header>
    <LessonSlides module={index + 1} title={lesson.title} />
    <section className={styles.exercise} data-reading="8" aria-labelledby="practice-title">
      <h3 id="practice-title" tabIndex={-1}>{lesson.practice}</h3>
      <p>{lesson.task}</p>
      {index === 0 && <p>A simulação funciona aqui mesmo. Para configurar a equipe no seu dispositivo, instale o aplicativo. <a href="https://grok.com/bot/download" target="_blank" rel="noopener noreferrer">Baixar Grok Bot <Download size={16} aria-hidden="true" /></a></p>}
    </section>
    {index === 0 && <Simulation storageKey={progress("demo")} configure={href(modules[1].id)} directory={href(modules[2].id)} />}
    <div className={styles.reading}>
      {videos.length > 0 && <details>
        <summary>Vídeos e materiais do módulo</summary>
        <CoursePlayer key={current.id} lessons={videos} base={"/api/members/courses/" + AI_TEAM_SLUG} admin={false} track={!buyer} />
      </details>}
      {index === 0 ? <Concepts /> : index === 1 ? <Operations storageKey={progress("review")} /> : <Cases storageKey={progress("catalogue")} />}
      <div className={styles.takeaway}>
        <h3>Antes de concluir</h3>
        <p>{lesson.check}</p>
      </div>
      <footer className={styles.footer} data-reading="95">
        <Completion module={index + 1} />
        <a href={next ? href(next.id) : chapter + "&modo=slides#modulo"} data-ap-button="secondary">
          {next ? "Próximo módulo · " + labels[index + 1] : "Rever a apresentação"} <ArrowRight size={16} aria-hidden="true" />
        </a>
      </footer>
    </div>
  </article>
  </TeamSession>;
}

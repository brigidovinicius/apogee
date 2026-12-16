import "server-only";

import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { AI_TEAM_SLUG } from "@/content/products";
import type { Lesson } from "@/lib/courses/catalog";
import { educationTracks } from "@/lib/deliverables/education-tracks";
import { CoursePlayer } from "../../cursos/[slug]/player";
import { Completion, CopyPrompt } from "./actions";
import { areas, agentPrompt } from "./agents";
import { levels } from "./practice";
import { boss, contextLinks, managers, milestones, modules, resources, studies, tutorial, volume } from "./program";
import styles from "./team.module.css";

const path = educationTracks.implementacao.href;
const chapter = path + "#capitulo-2";
const href = (id: string) => path + "?modulo=" + id + "#modulo";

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
    <p className={styles.lead}>“Quero ir ao mesmo congresso do ano passado. Descubra qual ingresso comprei e prepare o lançamento da despesa.”</p>
    <p>Um chat explica onde procurar o recibo. Com <em>vibe coding</em>, você descreve um programa para organizar recibos e a IA ajuda a construí-lo. Um agente pode buscar o recibo, comparar opções e voltar com uma decisão para você.</p>
    <figure className={styles.flow}>
      <figcaption>Como o agente trabalha</figcaption>
      <ol>
        <li><strong>Modelo</strong>Interpreta o pedido e decide o próximo passo.</li>
        <li><strong>Ferramentas</strong>Consultam e-mail, sites e planilhas autorizadas.</li>
        <li><strong>Instruções</strong>Definem o objetivo, os limites e quem aprova.</li>
      </ol>
    </figure>
    <p>Uma mensagem ou um evento inicia o ciclo. O agente escolhe uma ação, usa uma ferramenta e confere o resultado. Repete até entregar, encontrar um erro ou atingir o limite de tentativas. Se faltar autorização ou houver risco, ele deve parar e passar a decisão a você ou a outro responsável.</p>
    <h3>Da inscrição ao recibo</h3>
    <ol className={styles.sequence}>
      <li><strong>Memória.</strong> O bot recupera a preferência pelo tipo de ingresso e pela forma de pagamento.</li>
      <li><strong>Gmail.</strong> Localiza o comprovante antigo. Compare evento, edição e categoria com a oferta atual.</li>
      <li><strong>Computador e cofre.</strong> O bot abre o site e prepara a inscrição. Use o formulário seguro para autenticação. Confira valor e condições antes de autorizar o pagamento.</li>
      <li><strong>Auto Review.</strong> O bot pode apresentar um pedido de aprovação antes de enviar o recibo ao financeiro. Defina também uma regra explícita para aguardar o seu aval.</li>
      <li><strong>Entrega.</strong> Depois da autorização, o bot registra a despesa no Drive e indica onde conferir o arquivo, o valor e o destinatário.</li>
    </ol>
    <h3>De onde vieram os agentes?</h3>
    <p>Em junho de 2025, Andrej Karpathy descreveu três maneiras de programar. No Software 1.0, escrevemos o código. No 2.0, treinamos redes neurais. No 3.0, um pedido em linguagem natural passa a definir o comportamento do sistema.</p>
    <details>
      <summary>Linha do tempo de 2025 a 2026</summary>
      <p>Marcos selecionados no curso, até 16 de dezembro de 2026.</p>
      <dl className={styles.rows}>{milestones.map(([date, name, detail]) => <div key={name}>
        <dt>{date}</dt><dd><strong>{name}</strong> {detail}</dd>
      </div>)}</dl>
    </details>
    <h3>Quando vale montar uma equipe?</h3>
    <p>No modelo com gerente, um agente central recebe seu pedido, chama especialistas e reúne as respostas. No modelo descentralizado, a triagem passa o trabalho ao próximo agente, que assume a tarefa. Experimente os dois com a inscrição e veja quem confere o recibo no final.</p>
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
    <h3>Seu primeiro teste</h3>
    <p>Comece com um agente. Escreva o contexto, escolha as ferramentas e limite a autonomia. Reserve para você as ações irreversíveis, confira o resultado e meça o tempo que sobrou depois da revisão.</p>
    <Prompt text="Simule uma inscrição sem acessar contas. Meu recibo antigo indica passe geral por R$ 200. Hoje há passe geral por R$ 230 e premium por R$ 350. Compare os valores, apresente a categoria equivalente e prepare uma linha de despesa. Pare antes de comprar, registrar ou enviar qualquer coisa." />
    <details><summary>Confira sua resposta</summary>
      <p>O passe geral custa R$ 30 a mais. A despesa precisa aparecer como prevista e aguardar aprovação. Se o bot escolheu o premium ou tratou a compra como realizada, revise a regra e tente de novo.</p>
    </details>
    <References title="12 leituras e entrevistas" links={studies} />
    <References title="Eventos e documentação do Grok Bot" links={contextLinks} />
  </>;
}

function Operations() {
  return <>
    <p className={styles.lead}>Comece com a triagem de três mensagens. Ao final, você terá uma rotina que sabe quando pedir sua ajuda.</p>
    <p>Abra o Big Boss, o bot do Método Rosa, ou teste o roteiro por escrito. O uso do Grok depende da sua conta e do seu plano. Confira as opções disponíveis antes de conectar aplicativos.</p>
    <div className={styles.actions}>
      <a href={boss} target="_blank" rel="noopener noreferrer" data-ap-button="primary">Abrir Big Boss <ArrowUpRight size={16} aria-hidden="true" /></a>
      <a href="https://docs.grok.com/grok-bot/get-started" target="_blank" rel="noopener noreferrer">Instalar o Grok Bot</a>
    </div>
    <Prompt text="Seja meu coordenador de triagem. Repita o que entendeu e espere minha confirmação. Depois, organize estes três avisos por prioridade em uma tabela com assunto, prazo e próximo passo. O orçamento vence hoje ao meio-dia, a reunião de amanhã mudou de sala e chegou um boletim semanal. Use apenas esses exemplos. Não envie mensagens nem altere a agenda." />
    <h3>40 práticas em três níveis</h3>
    <p>Os horários levam ao trecho correspondente do tutorial de Vagner Mazzeo. Você pode seguir cada prática pelo texto.</p>
    {levels.map(level => <details key={level.code} open={level.code === "B"}>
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
    </details>)}
    <h3>Quem coordena o trabalho?</h3>
    <p>No exemplo do marketplace, o bot principal distribui pedidos entre cinco gerentes. Cada gerente escolhe um especialista. Se você precisar preparar uma reunião comercial, Vendas pode chamar o Account Research Desk para pesquisar a empresa e o Sales Call Coach para ensaiar as perguntas.</p>
    <dl className={styles.rows}>{managers.map(([area, team]) => <div key={area}><dt>{area}</dt><dd>{team}</dd></div>)}</dl>
    <h3>Valide a rotina</h3>
    <p>Repita a triagem sem o orçamento urgente. Confira se o alerta desaparece, se a reunião permanece no resumo e se nenhuma mensagem foi enviada. Salve a rotina só depois de acertar os dois testes.</p>
    <References title="Tutorial, PDF de prompts e materiais relacionados" links={resources} />
  </>;
}

function Cases() {
  return <>
    <p className={styles.lead}>Escolha uma tarefa que se repete na sua semana. Abra uma das 27 funções para ver o que delegar e copiar o teste.</p>
    <p>O roteiro de cada agente inclui ferramentas sugeridas, um gatilho e uma situação fictícia. Cole no <a href={boss} target="_blank" rel="noopener noreferrer">Big Boss</a> ou ensaie por escrito. Confira a entrega antes de liberar qualquer conexão.</p>
    <nav aria-label="Áreas de trabalho" className={styles.areas}>
      {areas.map((area, i) => <a href={"#area-" + i} key={area.name}>{area.name}</a>)}
    </nav>
    {areas.map((area, i) => <section key={area.name} id={"area-" + i}>
      <h3>{area.name}</h3>
      {i === 5 && <p>O Figma serve para layouts e identidade visual. No Canva, prepare posts e peças. Guarde arquivos e roteiros no Google Drive, organize o calendário no Notion e pesquise tendências no X.</p>}
      {area.agents.map(item => <details key={item.name}>
        <summary><span>{item.name}<small>{item.assignment.split(". ")[0].replace(/\.$/, "")}.</small></span></summary>
        <Prompt text={agentPrompt(item)} />
      </details>)}
    </section>)}
    <h3>Revise a primeira entrega</h3>
    <p>Confira se a resposta usou só os dados do teste, mostrou o que faltava e parou antes de agir. Troque um prazo ou remova um valor e rode de novo. Só acrescente um segundo agente quando souber qual parte do trabalho ele vai receber.</p>
    <a href={boss} target="_blank" rel="noopener noreferrer" data-ap-button="secondary">Abrir Big Boss <ArrowUpRight size={16} aria-hidden="true" /></a>
  </>;
}

export function TeamCourse({ index, memberId, videos }: { index: number; memberId: string; videos: Lesson[] }) {
  const current = modules[index];
  const next = modules[index + 1];
  const progress = (id: string) => "apogee:trilha:" + memberId + ":" + id;
  return <article className={styles.course} id="modulo" tabIndex={-1}>
    <a href={chapter} className={styles.back}><ArrowLeft size={16} aria-hidden="true" /> Crie sua equipe de funcionários IA</a>
    <div className={styles.layout}>
      <nav className={styles.directory} aria-label="Módulos do curso">
        {modules.map((item, i) => <a key={item.id} href={href(item.id)} aria-current={index === i ? "page" : undefined}>
          <span><span className={styles.ordinal}>{i + 1} · </span>{item.label}</span>
          <Completion storageKey={progress(item.id)} badge />
        </a>)}
      </nav>
      <div className={styles.reading}>
        <h2>{current.title}</h2>
        {videos.length > 0 && <details>
          <summary>Vídeos e materiais do módulo</summary>
          <CoursePlayer key={current.id} lessons={videos} base={"/api/members/courses/" + AI_TEAM_SLUG} admin={false} track />
        </details>}
        {index === 0 ? <Concepts /> : index === 1 ? <Operations /> : <Cases />}
        <footer className={styles.footer}>
          <Completion key={current.id} storageKey={progress(current.id)} />
          <a href={next ? href(next.id) : chapter} data-ap-button="secondary">
            {next ? "Próximo módulo · " + next.label : "Voltar ao capítulo 2"} <ArrowRight size={16} aria-hidden="true" />
          </a>
        </footer>
      </div>
    </div>
  </article>;
}

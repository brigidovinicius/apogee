"use client";

import { useState, useSyncExternalStore } from "react";
import { auditTasks, composeExample, HOSTINGER_VPS_URL, paymentPrompt, paymentSteps, prdFields, projectInstructions, prompts, resources, tracks, type Track } from "./content";
import styles from "./guide.module.css";

const progressKey = "apogee:trilha:primeiro-deploy:v1";
const emptyProgress = { track: "local" as Track, checked: {} as Record<string, boolean> };
const emptySnapshot = JSON.stringify(emptyProgress);
const listeners = new Set<() => void>();
let unsavedSnapshot: string | undefined;

function subscribe(listener: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === progressKey || event.key === null) listener();
  }
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function snapshot() {
  if (unsavedSnapshot !== undefined) return unsavedSnapshot;
  try { return window.localStorage.getItem(progressKey) ?? emptySnapshot; }
  catch { return emptySnapshot; }
}

function readProgress(value: string): typeof emptyProgress {
  try {
    const saved = JSON.parse(value);
    const track = saved?.track;
    return {
      track: track === "vps" || track === "existing" ? track : "local",
      checked: saved?.checked && typeof saved.checked === "object" && !Array.isArray(saved.checked) ? saved.checked : {},
    };
  } catch { return emptyProgress; }
}

function saveProgress(update: (progress: typeof emptyProgress) => typeof emptyProgress) {
  const value = JSON.stringify(update(readProgress(snapshot())));
  try {
    window.localStorage.setItem(progressKey, value);
    unsavedSnapshot = undefined;
  } catch { unsavedSnapshot = value; }
  listeners.forEach(listener => listener());
}

function CopyButton({ text, label, name = label }: { text: string; label: string; name?: string }) {
  const [result, setResult] = useState<"copied" | "manual">();
  const [fallback, setFallback] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setResult("copied");
    } catch {
      setFallback(text);
      setResult("manual");
    }
  }

  return <div className={styles.copy}>
    <button className={styles.button} type="button" aria-label={name} onClick={copy}>{label}</button>
    <span role="status">{result === "copied" ? "Copiado." : result === "manual" ? "Selecione o texto e use o comando de cópia do seu dispositivo." : null}</span>
    {result === "manual" && <textarea aria-label={`Cópia manual: ${name}`} value={fallback} readOnly rows={5} onFocus={event => event.currentTarget.select()} />}
  </div>;
}

function PrdForm() {
  const [values, setValues] = useState<Record<string, string>>({});
  const markdown = ["# Documento de requisitos do produto", ...prdFields.map(({ id, label }) => `## ${label}\n${values[id]?.trim() ?? ""}`)].join("\n\n") + "\n";
  const download = `data:text/markdown;charset=utf-8,${encodeURIComponent(markdown)}`;

  return <div className={styles.panel}>
    <h3>Monte seu resumo</h3>
    <div className={styles.fields}>
      {prdFields.map(({ id, label, example }) => <label key={id}>
        {label}
        <textarea placeholder={example} rows={2} maxLength={800} value={values[id] ?? ""} onChange={event => setValues({ ...values, [id]: event.target.value })} />
      </label>)}
    </div>
    <pre className={styles.snippet} aria-label="Prévia do resumo em Markdown">{markdown}</pre>
    <div className={styles.actions}>
      <CopyButton text={markdown} label="Copiar resumo" />
      <a className={styles.button} href={download} download="prd-apogee.md">Baixar resumo (.md)</a>
    </div>
  </div>;
}

function ResourceCatalog() {
  const [query, setQuery] = useState("");
  const normalize = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const filtered = resources.filter(([name, description]) => normalize(`${name} ${description}`).includes(normalize(query.trim())));

  return <section className={styles.section} id="catalogo">
    <h2>Catálogo de links oficiais</h2>
    <label className={styles.search}>Buscar ferramentas <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Ex.: DNS, Caddy, restauração" /></label>
    <p role="status">{filtered.length ? `${filtered.length} ${filtered.length === 1 ? "recurso encontrado" : "recursos encontrados"}.` : "Nenhum recurso encontrado."}</p>
    <ul className={styles.resources}>
      {filtered.map(([name, description, url]) => <li key={url}>
        <a href={url} target="_blank" rel="noopener noreferrer"><strong>{name}</strong><span>{description}</span></a>
      </li>)}
    </ul>
  </section>;
}

export function FirstDeployGuide() {
  const { checked, track } = readProgress(useSyncExternalStore(subscribe, snapshot, () => emptySnapshot));
  const active = tracks[track];
  const done = (id: string) => checked[`${track}:${id}`] === true;
  const mark = (id: string, value: boolean) => saveProgress(current => ({ ...current, checked: { ...current.checked, [`${track}:${id}`]: value } }));
  const audits = (["fictitious", "publicUrl", "persistent", "payments"] as const).filter(id => id === "fictitious" || done(`context-${id}`));
  const pending = active.tasks.find(([id]) => !done(id));
  const pendingAudit = audits.find(id => !done(`audit-${id}`));
  const resumeId = pending ? `task-${pending[0]}` : pendingAudit ? `audit-${pendingAudit}` : "valide-entrega";

  function resume() {
    const target = document.getElementById(resumeId);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center" });
  }

  return <>
    <nav className={styles.contents} aria-label="Sumário do guia">
      <a href="#primeira-versao">1. Primeira versão</a>
      <a href="#infraestrutura">2. Infraestrutura</a>
      <a href="#valide-entrega">3. Validação</a>
      <a href="#catalogo">Links oficiais</a>
    </nav>

    <section className={styles.section} id="primeira-versao">
      <h2>1. Defina a primeira versão</h2>
      <p>Escolha quem vai usar a aplicação, a primeira tarefa que essa pessoa precisa completar e um resultado que você consiga conferir. O PRD, ou documento de requisitos do produto, registra essas decisões.</p>
      <h3>Começar do zero</h3>
      <p>Implemente uma jornada pequena e teste no computador com dados fictícios. Adie a contratação de infraestrutura até saber o que a aplicação exige.</p>
      <h3>Adaptar um projeto existente</h3>
      <p>Inventarie repositório, tecnologia, domínio, hospedagem e banco. Reproduza o comportamento atual em ambiente de teste e registre no PRD o que deve mudar e o que precisa continuar funcionando. Se houver dados, confira a recuperação de um backup antes da mudança.</p>
      <aside className={styles.example} aria-label="Exemplo fictício">
        <strong>Exemplo fictício · PetAgenda</strong>
        <p>Numa aplicação nova, a primeira jornada pode ser cadastrar um pet e mostrar a próxima data de reforço. Se o cadastro já funciona, preserve os registros e teste apenas a mudança no cálculo do lembrete.</p>
      </aside>
      <PrdForm />
      <details className={styles.details}>
        <summary>Modelo de instruções para qualquer IA</summary>
        <p>Use como arquivo Markdown ou texto no chat. Se você já usa uma skill, compare as instruções e aproveite as que fazem sentido para o seu projeto.</p>
        <pre className={styles.snippet}>{projectInstructions}</pre>
        <CopyButton label="Copiar instruções do projeto" text={projectInstructions} />
      </details>
    </section>

    <section className={styles.section} id="infraestrutura">
      <h2>2. Escolha o caminho de infraestrutura</h2>
      <p>Escolha onde rodar a aplicação. O guia guarda o checklist de cada percurso neste navegador.</p>
      <h3>Compare custo e autonomia</h3>
      <ul className={styles.guidance}>
        <li>Some a renovação de domínio e hospedagem, o armazenamento de backups e o tempo de manutenção. Inclua o custo de migrar o que já funciona.</li>
        <li>Escolha o menor ambiente que atende aos testes. Compare a conveniência de um serviço gerenciado com o trabalho de atualizar e recuperar um servidor próprio.</li>
        <li>Mantenha o domínio e o repositório sob controle do projeto. Documente como executar a aplicação e teste se consegue exportar os dados e restaurá-los em outro ambiente.</li>
      </ul>
      <fieldset className={styles.tracks}>
        <legend>Percurso</legend>
        {(["local", "vps", "existing"] as const).map(id => <label key={id}>
          <input type="radio" name="percurso" value={id} checked={track === id} onChange={() => saveProgress(current => ({ ...current, track: id }))} /> {tracks[id].name}
        </label>)}
      </fieldset>
      <div className={styles.panel}>
        <h3>{active.name}</h3>
        <p>{active.description}</p>
        {track === "vps" && <p><a className={styles.button} href={HOSTINGER_VPS_URL} target="_blank" rel="noopener noreferrer">Ver planos de VPS na Hostinger</a></p>}
        <ul className={styles.checklist}>
          {active.tasks.map(([id, title, description]) => <li key={id}>
            <label><input id={`task-${id}`} type="checkbox" checked={done(id)} onChange={event => mark(id, event.target.checked)} /><span><strong>{title}</strong>{description}</span></label>
          </li>)}
        </ul>
        <p role="status">{pending ? `Próxima pendência: ${pending[1]}` : "Checklist de infraestrutura concluído."}</p>
        <button className={styles.button} type="button" onClick={resume}>Retomar próxima etapa</button>
      </div>
      <h3>Autohospedagem</h3>
      <p>O DNS aponta o domínio ou subdomínio para o endereço do servidor. Você pode gerenciar os registros no provedor do domínio ou na Cloudflare. Se for usar o Caddy para emitir o certificado diretamente, comece com o registro A apontado ao IPv4 do servidor e, na Cloudflare, em modo <em>DNS only</em>.</p>
      <details className={styles.details}>
        <summary>Acessar o servidor com SSH</summary>
        <p>No seu computador, substitua o usuário e o endereço pelo acesso configurado na VPS. Use a chave da conta de deploy.</p>
        <pre className={styles.snippet}><code>ssh usuario_deploy@ip_do_servidor</code></pre>
      </details>
      <details className={styles.details}>
        <summary>Executar com Docker Compose e PostgreSQL</summary>
        <p>Use este exemplo se a aplicação guardar dados persistentes. No diretório do projeto, salve a configuração como <code>compose.yaml</code> e configure <code>POSTGRES_USER</code>, <code>POSTGRES_PASSWORD</code>, <code>POSTGRES_DB</code> e <code>DATABASE_URL</code> em um <code>.env</code> local fora do Git. O host do banco na URL é <code>db</code>. O exemplo assume um Dockerfile e um serviço web que escuta na porta 3000.</p>
        <pre className={styles.snippet}><code>{composeExample}</code></pre>
        <p>No diretório do projeto, execute <code>docker compose up -d --build</code>.</p>
      </details>
      <details className={styles.details}>
        <summary>Ativar HTTPS com Caddy</summary>
        <p>Com o Caddy no servidor, ajuste o domínio no Caddyfile. Confira que os registros DNS apontam para o servidor e que as portas 80 e 443 estão acessíveis.</p>
        <pre className={styles.snippet}><code>{"app.exemplo.com {\n    reverse_proxy 127.0.0.1:3000\n}"}</code></pre>
      </details>
      <h3>Drizzle ORM e Drizzle Kit</h3>
      <p>Em um projeto JavaScript ou TypeScript com PostgreSQL, o Drizzle ORM permite definir tabelas e fazer consultas no código. O Drizzle Kit gera arquivos SQL que registram mudanças no esquema e aplica essas migrações. Em um projeto existente, confira como o banco já é gerenciado antes de adotar outra ferramenta.</p>
      <details className={styles.details}>
        <summary>Gerar e testar uma migração com Drizzle Kit</summary>
        <p>Se o projeto já tem o Drizzle Kit configurado, gere a migração e revise o SQL. Depois aponte <code>DATABASE_URL</code> para um banco local ou de teste e aplique a migração ali. Mantenha as credenciais no servidor, fora do repositório.</p>
        <pre className={styles.snippet}><code>{"npx drizzle-kit generate\n# Depois de revisar o SQL e confirmar o banco de teste\nnpx drizzle-kit migrate"}</code></pre>
      </details>
      <h3>Receber pagamentos com Stripe</h3>
      <p>Se o projeto precisar cobrar, use Payment Links para começar com uma página de pagamento hospedada pela Stripe. Use Checkout Sessions se a aplicação precisar criar a compra no servidor e acompanhar o pedido.</p>
      <details className={styles.details}>
        <summary>Cadastrar um produto e ativar o checkout</summary>
        <ol className={styles.steps}>{paymentSteps.map(step => <li key={step}>{step}</li>)}</ol>
        <pre className={styles.snippet}>{paymentPrompt}</pre>
        <CopyButton label="Copiar prompt de checkout Stripe" text={paymentPrompt} />
      </details>
    </section>

    <section className={styles.section} id="valide-entrega" tabIndex={-1}>
      <h2>3. Valide a entrega</h2>
      <p>Envie o PRD e as instruções do projeto no mesmo pedido e peça à IA que leia primeiro o PRD. Use uma skill, se houver, ou cole o texto junto do prompt. Antes de usar dados reais, confira a jornada com exemplos fictícios.</p>
      {prompts.map(({ id, title, text }) => <div className={styles.panel} key={id}>
        <h3>{title}</h3>
        <pre className={styles.snippet}>{text}</pre>
        <CopyButton label="Copiar prompt" name={`Copiar prompt: ${title}`} text={text} />
      </div>)}
      <div className={styles.panel}>
        <h3>Checklist de validação</h3>
        <fieldset className={styles.context}>
          <legend>O que se aplica ao seu projeto?</legend>
          <label><input type="checkbox" checked={done("context-publicUrl")} onChange={event => mark("context-publicUrl", event.target.checked)} /> Tenho uma URL pública</label>
          <label><input type="checkbox" checked={done("context-persistent")} onChange={event => mark("context-persistent", event.target.checked)} /> O projeto guarda dados persistentes</label>
          <label><input type="checkbox" checked={done("context-payments")} onChange={event => mark("context-payments", event.target.checked)} /> O projeto recebe pagamentos</label>
        </fieldset>
        <ul className={styles.checklist}>
          {audits.map(id => <li key={id}>
            <label><input id={`audit-${id}`} type="checkbox" checked={done(`audit-${id}`)} onChange={event => mark(`audit-${id}`, event.target.checked)} /><span><strong>{auditTasks[id][0]}</strong>{auditTasks[id][1]}</span></label>
          </li>)}
        </ul>
      </div>
      <h3>Registre como operar e recuperar o projeto</h3>
      <p>Guarde no repositório os passos para rodar, publicar e voltar à versão anterior. Depois da publicação, abra o endereço e repita a primeira jornada. Anote onde ficam o domínio, os backups e os acessos para que a próxima pessoa possa manter o projeto.</p>
    </section>

    <ResourceCatalog />
  </>;
}

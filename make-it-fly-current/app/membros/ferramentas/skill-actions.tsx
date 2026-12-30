"use client";

import { useEffect, useId, useRef, useState } from "react";
import { BookOpen, Check, Copy, X } from "lucide-react";
import { skillInstructions, type Agent, type ReviewedSkill } from "@/lib/toolbox/skill-instructions";
import { ActionButton, FilterChip, IconButton } from "@/components/ui/actions";
import { actionLabels } from "@/lib/action-labels";
import styles from "./toolbox.module.css";

function CopyText({ text, label, name }: { text: string; label: string; name: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "manual">("idle");
  const [copying, setCopying] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (status === "manual") {
      field.current?.focus();
      field.current?.select();
    }
    if (status === "copied") {
      const timer = window.setTimeout(() => setStatus("idle"), 2500);
      return () => window.clearTimeout(timer);
    }
  }, [status]);

  async function copy() {
    if (copying) return;
    setCopying(true);
    try {
      await navigator.clipboard.writeText(text);
      window.dispatchEvent(new Event("apogee:copied"));
      setStatus("copied");
    } catch {
      window.dispatchEvent(new Event("apogee:manual"));
      setStatus("manual");
      field.current?.select();
    } finally {
      setCopying(false);
    }
  }

  return <div className={styles.copyText}>
    <ActionButton data-pilot-copy="skills" variant="primary" busy={copying} pendingLabel="Copiando…" onClick={copy}>
      {status === "copied" ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
      {status === "copied" ? "Copiado" : label}<span className="sr-only"> · {name}</span>
    </ActionButton>
    <span role="status" className="sr-only">{status === "copied" && "Texto copiado."}</span>
    {status === "manual" && <label className={styles.promptLabel}>
      Use a opção Copiar do seu dispositivo no texto selecionado.
      <textarea readOnly ref={field} value={text} rows={5} onFocus={event => event.currentTarget.select()} />
    </label>}
  </div>;
}

function Guide({ skill, prompt, agent }: { skill: ReviewedSkill; prompt: string; agent: Agent }) {
  const { folder, install, mention, usage } = skillInstructions(skill, agent, prompt);
  return <ol className={styles.skillSteps}>
    <li><p><strong>Abra uma pasta de teste no {agent}.</strong>{" "}
      {agent === "Codex" ? "Escolha a pasta como projeto." : <>Se usar o terminal, entre na pasta e digite <code>claude</code> para abrir a conversa.</>}{" "}
      Confira os arquivos e as permissões na{" "}
      <a href={skill.source} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
        versão revisada no GitHub<span className="sr-only"> (abre em nova aba)</span>
      </a>.</p>
    </li>
    <li><strong>Instale a skill neste projeto.</strong>{" "}
      Copie o pedido e cole na conversa com o {agent}. Confira os arquivos antes de autorizar a instalação.
      <details>
        <summary data-ap-button="secondary">Ver pedido de instalação</summary>
        <p className={styles.installText}>{install}</p>
      </details>
      <CopyText text={install} label="Copiar pedido de instalação" name={skill.slug} />
      <p>Confira se o arquivo principal ficou em <code>{folder}SKILL.md</code>.</p>
      <details>
        <summary data-ap-button="secondary" data-pilot-manual="">Como instalar manualmente</summary>
        <p>Abra a versão do GitHub do passo 1. Baixe os arquivos da pasta <code>{skill.slug}</code>,
          inclusive os das subpastas. Na raiz do projeto, crie <code>{folder}</code> e coloque o conteúdo ali,
          mantendo a estrutura original. Se a pasta já existir, confira os arquivos antes de substituir qualquer um.</p>
      </details>
    </li>
    <li><strong>Use a skill.</strong>{" "}
      Abra uma nova conversa no mesmo projeto.{" "}
      {mention ? <>Cole o exemplo abaixo, que já começa com <code>{mention}</code>.
        {agent === "Codex" && <> No terminal ou na extensão do editor, você também pode digitar <code>/skills</code>, escolher a skill e colar só o prompt da ficha.</>}</>
        : <>Peça a tarefa em linguagem natural. O Claude Code decide quando usar esta skill. Ela não tem comando com barra.</>}
      {skill.mode === "goal" && (agent === "Codex"
        ? " Para registrar a meta, o agente precisa de get_goal e create_goal."
        : " Use o Claude Code para preparar o rascunho da meta.")}
      <p className={styles.usage}>{usage}</p>
      <CopyText text={usage} label={"Copiar exemplo para " + agent} name={skill.slug} />
      <p>Adapte o exemplo com dados fictícios e envie. Se a skill não aparecer, confira o caminho de SKILL.md e reinicie o {agent}.</p>
    </li>
  </ol>;
}

export function SkillActions({ name, prompt, skill }: { name: string; prompt: string; skill: ReviewedSkill | null }) {
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [agent, setAgent] = useState<Agent>("Codex");
  const [open, setOpen] = useState(false);
  return <div className={styles.skillActions}>
    <CopyText text={prompt} label="Copiar prompt" name={name} />
    {skill && <>
      <button type="button" data-ap-button="secondary" aria-haspopup="dialog"
        onClick={() => { setOpen(true); dialog.current?.showModal(); }}>
        <BookOpen size={16} aria-hidden="true" />Como instalar e usar<span className="sr-only"> · {name}</span>
      </button>
      <dialog ref={dialog} className={styles.promptDialog} aria-labelledby={title} onClose={() => setOpen(false)}>
        <div className={styles.promptHead}>
          <h3 id={title}>Como instalar e usar {skill.slug}</h3>
          <form method="dialog">
            <IconButton type="submit" aria-label={actionLabels.close}><X aria-hidden="true" /></IconButton>
          </form>
        </div>
        <div role="group" aria-label="Escolha seu agente" className={styles.agentPicker}>
          {(["Codex", "Claude Code"] as const).map(option =>
            <FilterChip key={option} selected={agent === option} onClick={() => setAgent(option)}>
              {option}
            </FilterChip>)}
        </div>
        {open && <Guide key={agent} skill={skill} agent={agent} prompt={prompt} />}
      </dialog>
    </>}
  </div>;
}

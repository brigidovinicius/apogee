"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Check, Copy, Maximize, Presentation } from "lucide-react";
import { educationTracks, implementationChapterHref, teamChapterTitle } from "@/lib/deliverables/education-tracks";
import { teamLessonPath } from "@/lib/deliverables/team-lesson";
import { checkedSteps, type SetupRecord, type SetupState } from "@/lib/deliverables/team-progress";
import type { Stage, SetupStep } from "./setup-program";
import styles from "./setup.module.css";

const chapter = implementationChapterHref(2);
const lessonUrl = (index: number) => educationTracks.implementacao.href + "?modulo=equipe-" + (index + 1) + "#modulo";
const slidesUrl = chapter + "&modo=slides#modulo";
const readingUrl = chapter + "&modo=leitura#modulo";
const two = (n: number) => String(n).padStart(2, "0");

function Instruction({ item, label, number }: { item: SetupStep; label: string; number: number }) {
  const [message, setMessage] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(item.prompt!);
      setMessage("Copiado");
    } catch {
      setMessage("Selecione e copie o texto acima");
    }
  }
  return <div className={styles.instruction}>
    <div className={styles.eyebrow}>{label} · Passo {two(number)} de 09</div>
    <h3>{item.title}</h3>
    <p>{item.instruction}</p>
    {item.prompt && <blockquote>{item.prompt}</blockquote>}
    {(item.prompt || item.link) && <div className={styles.actions}>
      {item.prompt && <button data-ap-button="secondary" type="button" onClick={copy} aria-live="polite">
        <Copy size={17} aria-hidden="true" /> {message || "Copiar instruções"}
      </button>}
      {item.link && <a href={item.link.href} target="_blank" rel="noopener noreferrer">
        {item.link.label} <ArrowUpRight size={18} aria-hidden="true" />
      </a>}
    </div>}
  </div>;
}

type Props = {
  program: Stage[];
  index: number;
  view: "aula" | "leitura" | "slides";
  memberId: string;
  initial: SetupRecord[];
  serverTime: number;
};

export function SetupCourse({ program, index, view, memberId, initial, serverTime }: Props) {
  const learning = view === "aula";
  const reading = view === "leitura";
  const steps = learning ? program[index].steps : program.flatMap(stage => stage.steps);
  const original = initial.find(row => row.module === index + 1)?.setup;
  const [current, setCurrent] = useState<SetupState>(() => ({
    step: original?.step ?? 0, checks: original?.checks ?? [false, false, false],
  }));
  const [status, setStatus] = useState(serverTime ? "" : "Sem sincronização");
  const [expanded, setExpanded] = useState(false);
  const screen = useRef<HTMLDivElement>(null);
  const stamp = useRef(serverTime);
  const [started] = useState(() => performance.now());
  const { step, checks } = current;
  const number = learning ? index * 3 + step + 1 : step + 1;
  const total = checkedSteps(initial.filter(row => row.module !== index + 1)) + checks.filter(Boolean).length;
  const item = steps[step];

  const save = useCallback(async (value: SetupState) => {
    if (!learning || !serverTime) return;
    const touched = Math.max(stamp.current + 1, serverTime + Math.round(performance.now() - started));
    stamp.current = touched;
    setStatus("Salvando…");
    try {
      const response = await fetch("/api/membros/trilha/equipe", {
        method: "POST", keepalive: true, credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-Apogee-Member": memberId },
        body: JSON.stringify({ module: index + 1, setup: value, touched }),
      });
      if (!response.ok) throw Error();
      if (touched === stamp.current) setStatus("Salvo na conta");
    } catch {
      if (touched === stamp.current) setStatus("Sem sincronização");
    }
  }, [index, learning, memberId, serverTime, started]);

  // An explicit module link also becomes the next resume point.
  useEffect(() => {
    if (!learning || !serverTime || initial[0]?.module === index + 1) return;
    const timer = window.setTimeout(() => {
      if (stamp.current === serverTime) void save(original ?? { step: 0, checks: [false, false, false] });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [index, initial, learning, original, save, serverTime]);

  function update(value: SetupState) {
    setCurrent(value);
    void save(value);
  }
  function move(target: number) {
    if (target >= 0 && target < steps.length && target !== step) update({ ...current, step: target });
  }
  function fullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (screen.current?.requestFullscreen) void screen.current.requestFullscreen().catch(() => setExpanded(!expanded));
    else setExpanded(!expanded);
  }
  useEffect(() => {
    function changed() { setExpanded(document.fullscreenElement === screen.current); }
    function returned(event: PageTransitionEvent) { if (event.persisted && learning) location.reload(); }
    document.addEventListener("fullscreenchange", changed);
    window.addEventListener("pageshow", returned);
    return () => {
      document.removeEventListener("fullscreenchange", changed);
      window.removeEventListener("pageshow", returned);
    };
  }, [learning]);

  useEffect(() => {
    if (reading) return;
    function key(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented ||
          (event.target instanceof Element && event.target.closest("input, select, textarea, [contenteditable]"))) return;
      if (["ArrowRight", "PageDown"].includes(event.key)) move(step + 1);
      else if (["ArrowLeft", "PageUp"].includes(event.key)) move(step - 1);
      else if (event.key === "Home" && (expanded || !learning)) move(0);
      else if (event.key === "End" && (expanded || !learning)) move(steps.length - 1);
      else if (event.key.toLowerCase() === "f") fullscreen();
      else if (event.key === "Escape" && expanded) fullscreen();
      else return;
      event.preventDefault();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  return <article className={styles.course} id="modulo" tabIndex={-1}>
    <header className={styles.top} id="capitulo-2">
      <h2>Capítulo 2 · {teamChapterTitle}</h2>
      <div className={styles.actions}>
        {!learning && <a href={chapter} data-ap-button="secondary"><ArrowLeft size={16} /> Voltar ao curso</a>}
        <a href={teamLessonPath} target="_blank" rel="noopener noreferrer" data-ap-button="secondary">
          Aula interativa<span className="sr-only"> (abre em nova aba)</span><ArrowUpRight size={17} aria-hidden="true" />
        </a>
        {!reading && <a href={readingUrl} data-ap-button="secondary"><BookOpen size={16} /> Leitura contínua</a>}
        {view !== "slides" && <a href={slidesUrl} data-ap-button="secondary"><Presentation size={17} /> Apresentar tudo</a>}
      </div>
    </header>
    {learning && <nav className={styles.tabs} aria-label="Módulos do curso">
      {program.map((stage, i) => {
        const done = i === index ? checks.every(Boolean) : initial.find(r => r.module === i + 1)?.setup.checks.every(Boolean);
        return <a key={i} href={lessonUrl(i)} aria-current={index === i ? "page" : undefined}>
          <span>{done ? <Check size={18} aria-label="Concluído" /> : two(i+1)}</span>{stage.label}
        </a>;
      })}
    </nav>}
    {reading ? <div className={styles.reading}>
      {steps.map((s, i) => <Instruction key={i} item={s} label={program[Math.floor(i / 3)].label} number={i + 1} />)}
    </div> : <div className={styles.stage} data-deck={!learning} data-expanded={expanded} ref={screen}>
      {learning && !expanded && <div className={styles.side}>
        <span>Grok Bot · Módulo {index + 1} de 3</span>
        {steps.map((s, i) => <button data-ap-button="secondary" key={i} type="button" aria-current={i === step ? "step" : undefined} onClick={() => move(i)}>
          <span>{checks[i] ? <Check size={18} aria-label="Concluído" /> : two(index * 3 + i + 1)}</span>
          <span>{s.title}</span>
        </button>)}
      </div>}
      <div className={styles.slide}>
        <div key={number} className={styles.body} aria-live="polite">
          <Instruction item={item} label={program[Math.floor((number - 1) / 3)].label} number={number} />
          {learning && <label className={styles.confirm}>
            <input type="checkbox" checked={checks[step]} onChange={() =>
              update({ step, checks: checks.map((value, i) => i === step ? !value : value) })} />
            {item.check}
          </label>}
        </div>
        <div className={styles.controls}>
          <button data-ap-button="secondary" data-ap-icon-only="" type="button" onClick={fullscreen} aria-label={expanded ? "Sair da tela cheia" : "Tela cheia"}><Maximize size={19} /></button>
          <button data-ap-button="secondary" data-ap-icon-only="" type="button" aria-label="Passo anterior" disabled={step === 0} onClick={() => move(step - 1)}><ArrowLeft size={20} /></button>
          <select aria-label="Escolher passo" value={step} onChange={e => move(Number(e.target.value))}>
            {steps.map((s,i) => <option value={i} key={i}>{two(learning ? index * 3 + i + 1 : i + 1)} · {s.title}</option>)}
          </select>
          {step < steps.length - 1 ?
            <button data-ap-button="primary" type="button" className={styles.forward} onClick={() => move(step + 1)} aria-label="Próximo passo"><span>Avançar</span><ArrowRight size={20} /></button> :
            <a data-ap-button="primary" className={styles.forward} href={learning && index < 2 ? lessonUrl(index + 1) : learning ? readingUrl : chapter}>
              {learning ? index < 2 ? "Próximo módulo" : "Revisar setup" : "Voltar ao curso"} <ArrowRight size={18} />
            </a>}
        </div>
      </div>
    </div>}
    {learning && <footer className={styles.progress}>
      {serverTime > 0 && <><strong>{total === 9 ? "Configuração concluída" : total + " de 9 passos concluídos"}</strong>
        <progress max={9} value={total} aria-label="Progresso do setup" /></>}
      <span role="status">{status}</span>
    </footer>}
  </article>;
}

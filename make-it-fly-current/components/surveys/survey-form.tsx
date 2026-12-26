"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ChevronDown, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type FormEvent } from "react";
import { collaborationLabels, collaborationNotice, radarNotice, researchNotice, researchParagraphs, surveyIdentityNoticeVersion, surveyQuestionStage, visibleSurveyQuestions, type Survey, type SurveyQuestion } from "@/lib/surveys/contract";
import { officeSteps } from "@/lib/surveys/office-steps";
import office from "./out-of-office.module.css";
import styles from "./surveys.module.css";

const subscribe = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

type DraftAnswer = { value: string; none?: boolean };

function Question({ item, answer, onAnswer, guided }: {
  item: SurveyQuestion;
  answer?: DraftAnswer;
  onAnswer: (answer: DraftAnswer) => void;
  guided: boolean;
}) {
  const [missing, setMissing] = useState(false);
  const id = `question-${item.id}`;
  const hintId = item.hint ? `${id}-hint` : undefined;
  const hint = item.hint && <p id={hintId} className={styles.questionHint}>{item.hint}</p>;
  const label = item.required ? item.label : guided ? <>{item.label} <span>(opcional)</span></> : `${item.label} (opcional)`;
  if (item.kind === "text") {
    const value = answer?.value ?? "";
    const none = answer?.none ?? false;
    return <div className={styles.field} data-survey-stage={surveyQuestionStage(item.id)}>
      <label htmlFor={id}>{label}</label>
      {hint}
      <textarea id={id} name={id} rows={3} maxLength={1000} required={item.required && !none}
        aria-describedby={hintId} disabled={none} value={value} onChange={event => onAnswer({ value: event.target.value })} />
      {item.noneOption && <div className={styles.choices}>
        <label><input type="checkbox" checked={none} onChange={event => onAnswer({ value, none: event.target.checked })} /> {item.noneOption}</label>
      </div>}
    </div>;
  }
  const options = item.kind === "score" ? Array.from({ length: 11 }, (_, value) => String(value)) : item.options;
  const invalid = guided && missing && !answer?.value;
  return <fieldset className={styles.question} aria-describedby={invalid ? `${id}-error` : hintId} data-survey-stage={surveyQuestionStage(item.id)} data-kind={item.kind}>
    <legend>{label}</legend>
    {hint}
    {invalid && <p id={`${id}-error`} role="alert">Escolha uma nota de 0 a 10 para continuar.</p>}
    <div className={item.kind === "score" ? styles.scale : styles.choices}>
      {options.map((option, index) => <label key={option}>
        <input type="radio" name={id} value={option} required={index === 0 && item.required}
          onInvalid={guided ? () => setMissing(true) : undefined}
          checked={answer?.value === option} onChange={() => onAnswer({ value: option })} /> {option}
      </label>)}
      {!item.required && <label><input type="radio" name={id} value="" checked={answer?.value === ""} onChange={() => onAnswer({ value: "" })} /> Sem resposta</label>}
    </div>
  </fieldset>;
}

function SurveyProgress({ answered, total, complete = false }: { answered: number; total: number; complete?: boolean }) {
  const percentage = complete ? 100 : Math.round(answered / total * 100);
  const count = total === 1 ? `${answered} de 1 pergunta respondida` : `${answered} de ${total} perguntas respondidas`;
  const label = complete ? "Pesquisa concluída" : count;

  return <div className={styles.progress} data-ap-card="">
    <div className={styles.progressHeader}>
      <span>Seu progresso</span>
      <span className={styles.progressPercent} aria-hidden="true">{percentage}%</span>
    </div>
    <div role="progressbar" aria-label="Progresso da pesquisa" aria-valuenow={percentage} aria-valuetext={label} className={styles.route} style={{ "--survey-progress": `${percentage}%` } as CSSProperties}>
      <div className={styles.routeTrack} />
      <div className={styles.routeFill} />
      <div className={styles.rocket}>
        <Image src="/brand/rocket-progress.webp" alt="" width={72} height={72} unoptimized />
      </div>
    </div>
    <p className={styles.progressCount}>{label}</p>
  </div>;
}

export function SurveyForm({ survey, preview = false, guided = false, onStart }: {
  survey: Survey;
  preview?: boolean;
  guided?: boolean;
  onStart?: () => void;
}) {
  const hydrated = useSyncExternalStore(subscribe, clientReady, serverReady);
  const [noticeOpen, setNoticeOpen] = useState(guided);
  const consent = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const [research, setResearch] = useState<"allow" | "deny" | null>(null);
  const [draft, setDraft] = useState<ReadonlyMap<string, DraftAnswer>>(() => new Map());
  const [collaboration, setCollaboration] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [complete, setComplete] = useState(false);
  const receipt = useRef<HTMLDivElement>(null);
  const formElement = useRef<HTMLFormElement>(null);
  const request = useRef<{ id: string; payload: string } | null>(null);
  const attempt = useRef<{ id: string; sequence: number; stage: string; sentAt: number } | null>(null);
  const endpoint = `/api/pesquisas/${survey.slug}`;

  useEffect(() => {
    const dialog = consent.current;
    if (dialog && noticeOpen) {
      dialog.showModal();
      dialog.querySelector("h2")?.focus({ preventScroll: true });
      return () => dialog.close();
    }
    if (!moved.current || !heading.current) return;
    moved.current = false;
    heading.current.focus({ preventScroll: true });
    const top = heading.current.getBoundingClientRect().top;
    if (top < 0 || top > window.innerHeight / 3) {
      heading.current.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, [step, research, noticeOpen]);

  const sendProgress = useCallback((event: object) => {
    void fetch(endpoint, {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...event, revision: survey.revision }),
      credentials: "same-origin", referrerPolicy: "no-referrer", keepalive: true,
    }).catch(() => {});
  }, [endpoint, survey.revision]);

  const markStage = useCallback((stage: string | undefined, touch = false) => {
    const current = attempt.current;
    const now = Date.now();
    if (!current || !stage || current.stage === stage && (!touch || now - current.sentAt < 60_000)) return;
    current.stage = stage;
    current.sentAt = now;
    sendProgress({ kind: "stage", id: current.id, stage, sequence: ++current.sequence });
  }, [sendProgress]);

  function chooseResearch(choice: "allow" | "deny") {
    setResearch(choice);
    if (choice === "allow") {
      if (!preview && !attempt.current) {
        attempt.current = { id: crypto.randomUUID(), sequence: 0, stage: "", sentAt: 0 };
        markStage("inicio");
      }
    } else {
      if (attempt.current) sendProgress({ kind: "withdraw", id: attempt.current.id });
      attempt.current = null;
      setCollaboration("");
      setDraft(new Map());
    }
  }

  useEffect(() => {
    if (!complete) return;
    receipt.current?.focus({ preventScroll: guided });
    if (guided) receipt.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [complete, guided]);
  useEffect(() => {
    if (preview || research !== "allow" || complete || noticeOpen) return;
    let timer: number | undefined;
    function checkStage() {
      if (document.visibilityState !== "visible") return;
      const center = window.innerHeight * .5;
      const nodes = formElement.current?.querySelectorAll<HTMLElement>("[data-survey-stage]") ?? [];
      for (const element of nodes) {
        const { top, bottom } = element.getBoundingClientRect();
        if (top <= center && bottom > center) {
          markStage(element.dataset.surveyStage);
          return;
        }
      }
    }
    function schedule() {
      window.clearTimeout(timer);
      timer = window.setTimeout(checkStage, 240);
    }
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.clearTimeout(timer);
    };
  }, [complete, markStage, preview, research, step, noticeOpen]);

  const questions = visibleSurveyQuestions(survey.questions, id => draft.get(id)?.none === true);
  const answered = questions.filter(item => {
    const answer = draft.get(item.id);
    return answer?.none || answer?.value.trim();
  }).length;
  const last = step === officeSteps.length - 1;

  function moveTo(index: number) {
    moved.current = true;
    setMessage("");
    if (index < 0) setNoticeOpen(true);
    setStep(Math.max(0, index));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || noticeOpen || !research || (guided && research !== "allow")) return;
    if (guided && research === "allow" && !last) {
      moveTo(step + 1);
      return;
    }
    const form = new FormData(event.currentTarget);
    const allowed = research === "allow";
    const radar = form.get("radar") || null;
    if (preview || !allowed && !radar) {
      setComplete(true);
      return;
    }
    const answers: Record<string, string | number | null> = {};
    if (allowed) for (const question of questions) {
      // Previous steps are unmounted. Their controlled values stay in memory only.
      const value = guided ? draft.get(question.id)?.value.trim() : String(form.get(`question-${question.id}`) ?? "").trim();
      if (draft.get(question.id)?.none) answers[question.id] = null;
      else if (value) answers[question.id] = question.kind === "score" ? Number(value) : value;
    }
    const email = allowed && collaboration ? String(form.get("email") ?? "").trim() : null;
    if (allowed) markStage("envio");
    const values = { revision: survey.revision, research: allowed, answers, collaboration: allowed && collaboration || null,
      email, radar, attempt: allowed ? attempt.current?.id : undefined,
      identityNoticeVersion: allowed ? surveyIdentityNoticeVersion : undefined };
    const payload = JSON.stringify(values);
    if (request.current?.payload !== payload) request.current = { payload, id: crypto.randomUUID() };
    setMessage("");
    setBusy(true);
    try {
      const result = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: request.current.id, ...values }),
        credentials: "same-origin",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(15_000),
      });
      if (result.ok) setComplete(true);
      else if (result.status === 401) setMessage("Sua sessão terminou. Entre novamente na Apogee para enviar.");
      else if (result.status === 409) setMessage("A pesquisa foi atualizada. Recarregue a página para responder à nova versão.");
      else if (result.status === 404) setMessage("Esta pesquisa foi encerrada.");
      else if (result.status === 429) setMessage("Aguarde alguns minutos antes de tentar novamente.");
      else if (result.status === 400) setMessage("Confira as respostas antes de enviar.");
      else setMessage("Não foi possível enviar agora. Tente novamente.");
    } catch {
      setMessage("Não foi possível enviar agora. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  const renderQuestion = (item: SurveyQuestion) => <Question item={item} key={item.id} guided={guided} answer={draft.get(item.id)}
    onAnswer={answer => setDraft(current => new Map(current).set(item.id, answer))} />;
  const showProgress = research !== "deny" && questions.length > 0;
  if (complete) return <div className={styles.receipt} data-ap-card="" tabIndex={-1} ref={receipt} role="status">
    {showProgress && !guided && <SurveyProgress answered={answered} total={questions.length} complete />}
    <h2 data-ap-title="">Obrigado pelo seu tempo.</h2>
    <p>{preview ? "Prévia concluída. Nenhuma resposta foi gravada." : "Você concluiu a pesquisa."}</p>
  </div>;

  function trackField(event: { target: EventTarget }) {
    markStage((event.target as HTMLElement).closest<HTMLElement>("[data-survey-stage]")?.dataset.surveyStage, true);
  }
  const formProps = { ref: formElement, onSubmit: submit, onFocusCapture: trackField, onChangeCapture: trackField, "aria-busy": busy };

  if (guided) {
    const current = officeSteps[step];
    function closeNotice(choice?: "allow" | "deny") {
      if (choice) chooseResearch(choice);
      if (choice === "allow") onStart?.();
      moved.current = true;
      setNoticeOpen(false);
    }
    return <>
      {noticeOpen && <dialog ref={consent} className={office.glass} data-ap-panel=""
        aria-labelledby="consent-title" aria-describedby="consent-summary" onCancel={() => closeNotice()}>
        <div className={office.dialogHeader}>
          <h2 id="consent-title" data-ap-title="" tabIndex={-1}>Podemos usar suas respostas?</h2>
          <button type="button" data-ap-button="secondary" data-ap-icon-only="" aria-label="Fechar aviso" onClick={() => closeNotice()}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p id="consent-summary">Para melhorar os eventos, a Apogee guarda suas respostas vinculadas à sua conta por {survey.retentionDays} {survey.retentionDays === 1 ? "dia" : "dias"}. Registramos o progresso mesmo sem envio.</p>
        <details>
          <summary data-ap-disclosure="">Como usamos seus dados <ChevronDown size={16} aria-hidden="true" /></summary>
          <div className={office.notice} tabIndex={0} role="region" aria-label="Aviso de privacidade da pesquisa">
            {researchParagraphs(survey, true).map(text => <p key={text}>{text}</p>)}
            <Link href="/privacidade" prefetch={false} target="_blank" rel="noopener noreferrer">Política de Privacidade</Link>
          </div>
        </details>
        {draft.size > 0 && <p>Se você retirar a autorização, suas respostas serão apagadas.</p>}
        <div className={office.decisions}>
          <button type="button" data-ap-button="secondary" onClick={() => closeNotice("allow")}>Sim, autorizo</button>
          <button type="button" data-ap-button="secondary" onClick={() => closeNotice("deny")}>Não autorizo</button>
        </div>
      </dialog>}
      <form {...formProps} method="post" className={office.flow} inert={noticeOpen}>
        <fieldset disabled={!hydrated || busy || noticeOpen} className={styles.formFields}>
          {!noticeOpen && research !== "allow" ? <>
            <h2 ref={heading} tabIndex={-1} data-ap-title="">Nenhuma resposta foi enviada.</h2>
            <button type="button" data-ap-button="secondary" onClick={() => moveTo(-1)}>Voltar à autorização</button>
          </> : <>
            <h2 ref={heading} tabIndex={-1} data-ap-title="">
              <span>Etapa {step + 1} de {officeSteps.length}</span>{current.title}
            </h2>
            <progress aria-label="Etapa da pesquisa" max={officeSteps.length} value={step + 1} />
            {questions.slice(current.start, current.end).map(renderQuestion)}
            {message && <p role="alert" className={styles.error}>{message}</p>}
            <div className={office.navigation}>
              <button type="button" data-ap-button="secondary" onClick={() => moveTo(step - 1)}><ArrowLeft size={16} aria-hidden="true" /> Voltar</button>
              <button type="submit" data-ap-button="primary" aria-busy={busy} data-survey-stage={last ? "envio" : undefined}>
                {busy ? "Enviando…" : !last ? "Continuar" : preview ? "Testar envio" : "Enviar respostas"}
                {!last && <ArrowRight size={16} aria-hidden="true" />}
              </button>
            </div>
          </>}
        </fieldset>
      </form>
    </>;
  }

  return <form {...formProps} className={styles.form} data-has-progress={showProgress} data-preview={preview} method="post">
    {showProgress && <div className={styles.progressPosition}>
      <SurveyProgress answered={answered} total={questions.length} />
    </div>}
    <fieldset className={styles.formFields} disabled={!hydrated || busy}>
      <div className={styles.formCard} data-ap-card="">
        <fieldset className={styles.question}>
          <legend>Você autoriza o uso das suas respostas para esta pesquisa?</legend>
          <p>{researchNotice(survey, true)} <Link href="/privacidade" prefetch={false}>Política de Privacidade</Link></p>
          <div className={styles.choices}>
            <label><input type="radio" name="research" value="allow" required onChange={() => chooseResearch("allow")} /> Sim, autorizo.</label>
            <label><input type="radio" name="research" value="deny" onChange={() => chooseResearch("deny")} /> Não autorizo.</label>
          </div>
        </fieldset>
      </div>
      {research === "allow" && <div className={styles.formCard} data-ap-card="">
        {questions.map(renderQuestion)}
        {survey.collaboration && <fieldset className={styles.question} data-survey-stage="colaboracao">
          <legend>Você gostaria de receber um convite para colaborar? (opcional)</legend>
          <p>{collaborationNotice}</p>
          <label className={styles.field}>Como gostaria de ajudar?
            <select name="collaboration" value={collaboration} onChange={event => setCollaboration(event.target.value)}>
              <option value="">Prefiro só responder à pesquisa</option>
              {Object.entries(collaborationLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>
          {collaboration && <label className={styles.field}>Qual e-mail podemos usar para esse convite?
            <input type="email" name="email" autoComplete="email" maxLength={254} required />
          </label>}
        </fieldset>}
      </div>}
      {research && survey.radar && <div className={styles.formCard} data-ap-card="">
        <fieldset className={styles.question} data-survey-stage="radar">
          <legend>Você autoriza a medição opcional do seu uso futuro do Radar?</legend>
          <p>{radarNotice} <Link href="/privacidade#radar-amplitude" prefetch={false}>Saiba mais sobre a medição</Link></p>
          <div className={styles.choices}>
            <label><input type="radio" name="radar" value="allow" /> Sim, após confirmar nas preferências da minha conta.</label>
            <label><input type="radio" name="radar" value="deny" /> Não autorizo.</label>
            <label><input type="radio" name="radar" value="" /> Prefiro decidir depois.</label>
          </div>
        </fieldset>
      </div>}
      {message && <p role="alert" className={styles.error}>{message}</p>}
      <button type="submit" data-ap-button="primary" aria-busy={busy} data-survey-stage="envio">{busy ? "Enviando…" : preview ? "Testar envio" : research === "deny" ? "Concluir" : "Enviar respostas"}</button>
    </fieldset>
  </form>;
}

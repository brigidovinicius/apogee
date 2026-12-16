"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Check } from "lucide-react";
import { coursePercentage, initialModule, type Exercises, type TeamRecord, type TeamUpdate } from "@/lib/deliverables/team-progress";
import styles from "./team.module.css";

type Change = Partial<Omit<TeamRecord, "module">>;
type Session = {
  current: TeamRecord;
  records: TeamRecord[];
  change: (patch: Change, immediate?: boolean) => void;
  status: string;
};
const Course = createContext<Session | null>(null);
export function useTeamSession() {
  return useContext(Course);
}

function meter(records: TeamRecord[], status?: string) {
  const value = coursePercentage(records);
  return <div className={styles.meter}>
    <strong>{value}% do curso</strong>
    <progress max={100} value={value} aria-label="Progresso do curso" />
    <span>{status ?? records.filter(row => row.completed).length + " de 3 concluídos"}</span>
  </div>;
}

export function CourseEntry({ records, path }: { records: TeamRecord[]; path: string }) {
  return <div className={styles.entry}>
    {meter(records)}
    <a href={path + "?modulo=equipe#modulo"} data-ap-button="primary">
      {!records.length ? "Começar curso" : (coursePercentage(records) === 100 ? "Rever" : "Continuar") + " no módulo " + records[0].module}
      <ArrowRight size={16} aria-hidden="true" />
    </a>
  </div>;
}

export function ProgressBar() {
  const session = useTeamSession();
  return session && <div className={styles.progressBar}>{meter(session.records, session.status)}</div>;
}

export function Completion({ module, badge = false }: { module: number; badge?: boolean }) {
  const session = useTeamSession();
  const done = session?.records.find(row => row.module === module)?.completed;
  if (badge) return done ? <span className={styles.done}><Check size={17} aria-hidden="true" /><span>Concluído</span></span> : null;
  return <div>
    <button type="button" data-ap-button={done ? "secondary" : "primary"} onClick={() => session?.change({ completed: !done }, true)}>
      {done ? "Desfazer conclusão" : "Concluir módulo"}
    </button>
    <p role="status">{session?.status}</p>
  </div>;
}

// Interpolate within the current section instead of persisting device-specific pixels.
function landmarks() {
  return Array.from(document.querySelectorAll<HTMLElement>("#modulo [data-reading]"), element => ({
    at: Number(element.dataset.reading) * 10, top: element.getBoundingClientRect().top,
  }));
}
function readingLine() {
  return Math.min(180, window.innerHeight * .25);
}
function restore(position: number) {
  if (!position || (location.hash && location.hash !== "#modulo")) return;
  const points = landmarks();
  const index = points.findLastIndex(point => point.at <= position);
  const start = points[index], end = points[index + 1];
  if (!start) return;
  const offset = end ? (end.top - start.top) * (position - start.at) / (end.at - start.at) : 0;
  window.scrollBy({ top: start.top + offset - readingLine(), behavior: "instant" });
}
function readPosition() {
  const points = landmarks();
  const line = readingLine();
  const index = points.findLastIndex(point => point.top <= line);
  const start = points[index], end = points[index + 1];
  if (!start) return 0;
  if (!end) return start.at;
  return Math.round(start.at + (end.at - start.at) * (line - start.top) / (end.top - start.top));
}

export function TeamSession({ memberId, module, initial, serverTime, children }: {
  memberId: string; module: number; initial: TeamRecord[]; serverTime: number; children: ReactNode;
}) {
  const original = initial.find(row => row.module === module);
  const [current, setCurrent] = useState(() => original ?? initialModule(module));
  const [status, setStatus] = useState("Salvamento automático");
  const row = useRef(current);
  const pending = useRef<TeamUpdate | null>(null);
  const timer = useRef<number>(0);
  const stamp = useRef(serverTime);
  const clock = useRef(0);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    timer.current = 0;
    const update = pending.current;
    if (!update) return;
    try {
      const response = await fetch("/api/membros/trilha/equipe", {
        method: "POST", keepalive: true, credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-Apogee-Member": memberId },
        body: JSON.stringify(update),
      });
      if (!response.ok) throw Error();
      if (pending.current === update) {
        pending.current = null;
        setStatus("Salvo na conta");
      }
    } catch {
      if (pending.current === update) setStatus("Sem sincronização");
    }
  }, [memberId]);

  const change = useCallback((patch: Change, immediate = false) => {
    const previous = row.current;
    const exercises = { ...previous.exercises, ...patch.exercises };
    const reached = Math.max(previous.reached, patch.reached ?? 0);
    row.current = { ...previous, ...patch, reached, exercises };
    setCurrent(row.current);
    if (!serverTime) {
      setStatus("Sem sincronização");
      return;
    }
    // Compare writes from different devices using the server clock, even on page exit.
    stamp.current = Math.max(stamp.current + 1, serverTime + Math.round(performance.now() - clock.current));
    pending.current = {
      module, position: row.current.position, reached, touched: stamp.current,
      exercises: { ...pending.current?.exercises, ...patch.exercises },
      completed: patch.completed ?? pending.current?.completed,
    };
    setStatus("Salvando…");
    if (immediate) void flush();
    else if (!timer.current) timer.current = window.setTimeout(flush, 900);
  }, [flush, module, serverTime]);

  useEffect(() => {
    clock.current = performance.now();
    let frame = 0;
    function onScroll() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const position = readPosition();
        const footer = document.querySelector("#modulo footer");
        const atEnd = footer && footer.getBoundingClientRect().top <= window.innerHeight - 44;
        const reached = atEnd ? 95 : Math.floor(position / 10);
        if (position !== row.current.position || reached > row.current.reached) change({ position, reached });
      });
    }
    function onHide() {
      if (document.hidden) void flush();
    }
    function onReturn(event: PageTransitionEvent) {
      if (event.persisted) location.reload();
    }
    frame = requestAnimationFrame(() => {
      restore(row.current.position);
      frame = requestAnimationFrame(() => {
        frame = 0;
        let migrated = false;
        if (!original) {
          try { migrated = localStorage.getItem("apogee:trilha:" + memberId + ":equipe-" + module) === "done"; }
          catch { /* Account sync works without browser storage. */ }
        }
        change(migrated ? { completed: true } : {}, true);
        window.addEventListener("scroll", onScroll, { passive: true });
      });
    });
    window.addEventListener("online", flush);
    window.addEventListener("pagehide", flush);
    window.addEventListener("pageshow", onReturn);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("online", flush);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("pageshow", onReturn);
      document.removeEventListener("visibilitychange", onHide);
      void flush();
    };
  }, [change, flush, memberId, module, original]);

  return <Course.Provider value={{ current, records: [current, ...initial.filter(item => item.module !== module)], change, status }}>
    {children}
  </Course.Provider>;
}

export function PracticeGroup({ code, children }: { code: string; children: ReactNode }) {
  const session = useTeamSession();
  const open = session?.current.exercises.level === code;
  return <details name="praticas" open={open} onToggle={event => {
    if (event.currentTarget.open !== open) {
      const exercises: Exercises = { level: event.currentTarget.open ? code : "" };
      session?.change({ exercises, reached: 48 });
    }
  }}>{children}</details>;
}

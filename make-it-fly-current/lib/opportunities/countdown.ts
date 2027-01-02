import { dateInBrazil } from "./dates";
import type { StudentOpportunity } from "./types";

type Countdown = { label: string; value: string; tone: "safe" | "urgent" | null; target: string | null };
const brazilTime = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit",
});
function dayNumber(date: string) { return Date.parse(`${date}T12:00:00Z`) / 86_400_000; }

/** Date-only sources count calendar days; confirmed timestamps display the verified local time. */
export function opportunityCountdown(opportunity: Pick<StudentOpportunity, "categories" | "deadline" | "deadlineAt" | "eventStartsAt">, now: number | null): Countdown {
  const event = opportunity.categories?.includes("eventos") === true;
  const target = event ? opportunity.eventStartsAt : opportunity.deadlineAt ?? opportunity.deadline;
  const label = event ? "Início do evento" : "Encerramento das inscrições";
  const unknown: Countdown = { label, value: event ? "Data de início não informada" : "Sem prazo definido", tone: null, target: null };
  if (!target) return unknown;
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(target);
  const timestamp = Date.parse(target);
  const date = new Date(`${target.slice(0, 10)}T12:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== target.slice(0, 10) ||
      (!dateOnly && !/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(target)) || !Number.isFinite(timestamp)) return unknown;
  if (now === null) return { label, value: "Calculando tempo restante…", tone: null, target };
  if (dateOnly) {
    const days = Math.round(dayNumber(target) - dayNumber(dateInBrazil(new Date(now))));
    const value = days > 0 ? `Falta${days === 1 ? "" : "m"} ${days} dia${days === 1 ? "" : "s"}` : days === 0
      ? event ? "Evento hoje · horário não informado" : "Encerra hoje · horário não informado"
      : event ? "Data de início já passou" : "Inscrições encerradas";
    return { label, value, tone: days < 0 ? null : days <= 7 ? "urgent" : "safe", target };
  }
  const remaining = timestamp - now;
  if (remaining <= 0) return { label, value: event ? "Evento iniciado" : "Inscrições encerradas", tone: null, target };
  const targetTime = new Date(timestamp);
  const days = Math.round(dayNumber(dateInBrazil(targetTime)) - dayNumber(dateInBrazil(new Date(now))));
  const time = brazilTime.format(targetTime);
  const value = days > 1 ? `Faltam ${days} dias` : days === 1 ? `${event ? "Começa" : "Encerra"} amanhã às ${time}` : `${event ? "Começa" : "Encerra"} hoje às ${time}`;
  return { label, value, tone: remaining <= 7 * 86_400_000 ? "urgent" : "safe", target };
}

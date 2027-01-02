import { isOpportunityDate } from "./dates";
import type { StudentOpportunity } from "./types";

type DateField = { label: string; text: string; dateTime: string | null; hasTime: boolean };

const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
});
const dateTimeFormat = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric", month: "long", year: "numeric",
  timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit",
});

function confirmedDate(value: string | null | undefined) {
  if (!isOpportunityDate(value)) return null;
  const hasTime = value.length > 10;
  const formatter = hasTime ? dateTimeFormat : dateFormat;
  const text = formatter.format(new Date(hasTime ? value : `${value}T12:00:00Z`));
  return { text: `${text}${hasTime ? " (Brasília)" : ""}`, dateTime: value, hasTime };
}

/** Registration closes independently of an event's confirmed start. Neither date fills the other. */
export function opportunityDateSummary(opportunity: Pick<StudentOpportunity, "categories" | "deadline" | "deadlineAt" | "deadlineLabel" | "eventStartsAt" | "discovery">): { registration: DateField; event: DateField | null } {
  const deadline = confirmedDate(opportunity.deadlineAt) ?? confirmedDate(opportunity.deadline);
  const start = confirmedDate(opportunity.eventStartsAt);
  const event = Boolean(opportunity.eventStartsAt) || opportunity.categories?.some(category => ["eventos", "competicoes"].includes(category)) ||
    ["eventos", "competicoes"].includes(opportunity.discovery?.primaryType ?? "") || opportunity.discovery?.subtype === "hackathon";
  return {
    registration: deadline ? { label: "Inscrições até", ...deadline } : {
      label: "Inscrições", text: /fluxo contínuo/iu.test(opportunity.deadlineLabel ?? "") ? "Em fluxo contínuo" : "Prazo não informado",
      dateTime: null, hasTime: false,
    },
    event: event ? { label: "Data do evento", ...(start ?? { text: "Data não informada", dateTime: null, hasTime: false }) } : null,
  };
}

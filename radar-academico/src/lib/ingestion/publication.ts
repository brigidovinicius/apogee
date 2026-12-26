import { readEmployment } from "../../../contracts/employment";
import { IA_BRASIL_FELLOWSHIP_SOURCE, isIaBrasilFellowship2027 } from "../../../contracts/ia-brasil-fellowship";
import { jobUrlPostingId } from "./job-sources";
import type { OpportunityCandidate, OfficialSource } from "./types";
import { isOfficialSourceUrl } from "./validate-url";
import { eventHasNotStarted } from "./event-start";
import { explicitDatesToNumeric } from './explicit-dates';
import { AMAZON_INTERNSHIPS_SOURCE_ID, amazonInternshipId } from "./amazon-internships";

function isAmazonInternship(candidate: Partial<OpportunityCandidate>) {
  return candidate.officialSourceId === AMAZON_INTERNSHIPS_SOURCE_ID &&
    candidate.benefitType === "internship" && candidate.countryCode === "BR" &&
    typeof candidate.sourcePageUrl === "string" && Boolean(amazonInternshipId(candidate.sourcePageUrl));
}

export function deadlineIsCurrent(candidate: Pick<OpportunityCandidate, "deadlineAt" | "deadlinePrecision"> & Partial<OpportunityCandidate>, now = new Date()) {
  if (candidate.benefitType === "employment" && candidate.employment && candidate.deadlinePrecision === "not_informed") return !candidate.deadlineAt && candidate.opportunityStatus === "open";
  if (candidate.deadlinePrecision === "not_informed" && isAmazonInternship(candidate)) return !candidate.deadlineAt && candidate.opportunityStatus === "open";
  if (candidate.deadlinePrecision === "not_informed") return !candidate.deadlineAt && candidate.categories?.includes("eventos") === true &&
    candidate.opportunityStatus === "open" && eventHasNotStarted(candidate.eventStartsAt, now);
  if (candidate.deadlinePrecision === "continuous_flow") return !candidate.deadlineAt;
  if (!candidate.deadlineAt) return false;
  const time = Date.parse(candidate.deadlineAt);
  if (!Number.isFinite(time)) return false;
  if (candidate.deadlinePrecision === "date_only") {
    const date = candidate.deadlineAt.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date) return false;
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
    return date >= today;
  }
  return candidate.deadlinePrecision === "exact_datetime" && time >= now.getTime();
}

export function publicationIssue(candidate: OpportunityCandidate, source: OfficialSource, now = new Date()): string | null {
  if (!source.active || candidate.officialSourceId !== source.id || !isOfficialSourceUrl(candidate.sourcePageUrl, [source])) return "invalid_source";
  if ((candidate.benefitType === "employment") !== Boolean(candidate.employment)) return "invalid_employment";
  if (candidate.sourceConflict) return "source_conflict";
  if (!["open", "upcoming"].includes(candidate.opportunityStatus)) return "status_unconfirmed";
  const fellowshipWithoutDeadline = source.id === IA_BRASIL_FELLOWSHIP_SOURCE &&
    source.extractionMode === "reference_only" && candidate.extractionMethod === "manual_assisted" &&
    candidate.deadlinePrecision === "not_informed" && !candidate.deadlineAt &&
    candidate.opportunityStatus === "open" && candidate.applicationRoute === "direct_application" &&
    isIaBrasilFellowship2027(candidate.title, candidate.sourcePageUrl, candidate.benefitType, candidate.categories);
  if (!fellowshipWithoutDeadline && !deadlineIsCurrent(candidate, now)) return "invalid_deadline";
  if (candidate.categories?.includes("eventos") && candidate.eventStartsAt &&
      !eventHasNotStarted(candidate.eventStartsAt, now)) return "status_unconfirmed";
  if (candidate.applicationRoute === "unclear") return "application_route_unconfirmed";
  if (candidate.benefitType === "employment") {
    const job = readEmployment(candidate.employment);
    if (!job || jobUrlPostingId(source.id, candidate.sourcePageUrl) !== job.postingId) return "invalid_employment";
    if (job.workplace !== "remote") return "job_remote_unconfirmed";
    if (job.brazilEligibility !== "confirmed") return "job_brazil_unconfirmed";
    if (candidate.deadlinePrecision === "continuous_flow") return "invalid_deadline";
    if (candidate.deadlinePrecision !== "not_informed" && !candidate.evidenceJson.deadline_at?.excerpt.trim()) return "missing_evidence";
    for (const field of ["employment", "workplace", "brazil_eligibility", "registration_availability", "opportunity_status"]) {
      const e = candidate.evidenceJson[field];
      if (!e?.excerpt.trim() || e.source_url !== candidate.sourcePageUrl || !isOfficialSourceUrl(e.source_url, [source])) return "missing_evidence";
    }
    return null;
  }
  let fields = ["deadline_at", "opportunity_status"];
  if (candidate.deadlinePrecision === "not_informed") {
    fields = ["registration_availability", "opportunity_status"];
    if (isAmazonInternship(candidate)) fields.push("application_route", "location");
    else if (!fellowshipWithoutDeadline) fields.push("event_start");
  }
  for (const field of fields) {
    const evidence = candidate.evidenceJson[field];
    if (!evidence?.excerpt.trim() || !isOfficialSourceUrl(evidence.source_url, [source]) ||
      (fellowshipWithoutDeadline && evidence.source_url !== candidate.sourcePageUrl)) return "missing_evidence";
  }
  if (candidate.nationallyEligible && (candidate.stateCode || candidate.cityName || !candidate.evidenceJson.national_scope)) return "national_scope_unconfirmed";
  return null;
}

export function detectOpportunityStatus(text: string, now = new Date()): OpportunityCandidate["opportunityStatus"] {
  text = explicitDatesToNumeric(text);
  if (/inscriç(?:ão|ões).{0,35}(?:encerrad|finalizad)|prazo.{0,15}encerrad/i.test(text)) return "closed";
  const range = /inscriç(?:ão|ões)\s*(?:(?:estarão|estão|seguem|continuam|permanecem)\s+)?(?:abertas\s+)?(?::|de)\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(?:a|até)\s+(\d{1,2})\/(\d{1,2})\/(\d{4})/i.exec(text);
  if (range) {
    const date = (day: string, month: string, year: string) => {
      const iso = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
      const parsed = new Date(`${iso}T00:00:00Z`);
      return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === iso ? iso : null;
    };
    const start = date(range[1], range[2], range[3]);
    const end = date(range[4], range[5], range[6]);
    if (!start || !end || end < start) return "unknown";
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
    return end < today ? "closed" : start > today ? "upcoming" : "open";
  }
  // An explicit start date takes precedence over generic promotional copy.
  const starts = /inscriç(?:ão|ões)\s+(?:de|a partir de|a partir do dia|abrem em|iniciam em)\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/i.exec(text);
  if (starts) {
    const date = `${starts[3]}-${starts[2].padStart(2, "0")}-${starts[1].padStart(2, "0")}`;
    const parsed = new Date(`${date}T00:00:00-03:00`);
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return "unknown";
    return parsed > now ? "upcoming" : "open";
  }
  if (/inscriç(?:ão|ões)\s+(?:(?:estão|seguem|continuam|permanecem)\s+)?abertas|inscriç(?:ão|ões).{0,30}fluxo contínuo/i.test(text)) return "open";
  return "unknown";
}

/** Explicit notices about the opportunity, excluding cancellation/refund policies. */
export function confirmedTerminalStatus(text: string, title = "", now = new Date()): OpportunityCandidate["opportunityStatus"] | null {
  text = text.replace(/\b(?:em caso de|se houver|eventual|possível|política de)\s+cancelamento[^.!?\n]*/gi, "");
  const subject = "(?:curso|turma|oferta|evento|encontro|palestra|seminário|hackathon|summit|inscriç(?:ão|ões)|edital|chamada)";
  const verbs = "(?:\\s+(?:foi|está|estão|foram|temporariamente|definitivamente)){0,3}\\s+";
  const name = title.replace(/\s*\d{4}.*$/, "").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (new RegExp(`${subject}${verbs}(?:cancelad[oa]s?|revogad[oa]s?)`, "i").test(text) ||
    /cancelamento (?:do|da|deste|desta) (?:curso|turma|oferta|evento|encontro|palestra|seminário|hackathon)/i.test(text) ||
    name && new RegExp(`cancelamento (?:do|da) ${name}(?:\\s|[.,]|$)`, "i").test(text)) return "cancelled";
  if (new RegExp(`${subject}${verbs}(?:suspens[oa]s?|suspendid[oa]s?)`, "i").test(text)) return "suspended";
  if (detectOpportunityStatus(text, now) === "closed" || /inscriç(?:ão|ões)\s+esgotadas|vagas\s+esgotadas/i.test(text)) return "closed";
  return null;
}

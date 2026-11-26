import { createHash } from "node:crypto";
import { load } from "cheerio";
import { publicText } from "./structured-events";
import type { OfficialSource, OpportunityCandidate } from "./types";

const edissId = "erasmus-mundus-ediss-2027";
const cosmoId = "cosmo-hacks-2026";
const ediss = "https://www.master-ediss.eu/admission/";
const cosmo = "https://www.cosmohacks.com/";
const devpost = "https://cosmohacks.devpost.com/";
const months = "January February March April May June July August September October November December".split(" ");

export function editorialRoundEvidence(sourceId: string) {
  return sourceId === edissId ? ediss : sourceId === cosmoId ? cosmo : undefined;
}

function exactDate(day: string, month: string, year: string, hour: number, minute: number, zone: string) {
  const monthNumber = months.findIndex(value => value.toLowerCase() === month.toLowerCase()) + 1;
  const date = `${year}-${String(monthNumber).padStart(2, "0")}-${day.padStart(2, "0")}`;
  const time = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00`;
  const utc = new Date(`${date}T${time}Z`);
  if (!Number.isFinite(utc.getTime()) || utc.toISOString().slice(0, 10) !== date) return null;
  return new Date(`${date}T${time}${zone}`).toISOString();
}

export function normalizeEditorialRound(html: string, url: string, source: OfficialSource, now = new Date()): OpportunityCandidate | null {
  if (url !== editorialRoundEvidence(source.id)) return null;
  const text = publicText(html);
  const $ = load(html);
  let deadlineAt: string | null;
  let excerpt: string;
  let details: Pick<OpportunityCandidate, "title" | "sourcePageUrl" | "applicationUrl" | "applicantType" | "benefitType" | "categories">;
  if (source.id === edissId) {
    const deadline = /application round with Erasmus Mundus Scholarships for the 7th EDISS intake.{0,300}?close on (\d{1,2}) (January|February) (2027) at (\d{1,2}):(\d{2})(?:\s*(pm|am))? Helsinki time/i.exec(text);
    if (!deadline || !/all applicants are welcome to apply regardless of nationality/i.test(text) ||
        !/academic year September 2027\s*[–-]\s*August 2029/i.test(text)) return null;
    const hour = Number(deadline[4]);
    const clock = deadline[6]?.toLowerCase();
    const localHour = clock && hour >= 1 && hour <= 12 ? hour % 12 + (clock === "pm" ? 12 : 0) : hour;
    deadlineAt = exactDate(deadline[1], deadline[2], deadline[3], localHour, Number(deadline[5]), "+02:00");
    const apply = $('a[href^="https://opintopolku.fi/konfo/"]').first().attr("href");
    if (!apply) return null;
    excerpt = deadline[0];
    details = {
      title: "Erasmus Mundus EDISS 2027–2029 — bolsa de mestrado em engenharia de software e dados", sourcePageUrl: ediss,
      applicationUrl: apply, applicantType: "graduate_professional", benefitType: "academic_scholarship", categories: ["bolsas", "intercambios"],
    };
  } else {
    const deadline = /(?:through|to) (January|February) (\d{1,2}), (2027) at (\d{1,2}):(\d{2}) (AM|PM) CST\. Registration stays open until the submission deadline/i.exec(text);
    if (!deadline || !/can international students participate\?\s*yes/i.test(text) ||
        !/December 19, 2026/i.test(text) || !$('a[href^="https://cosmohacks.devpost.com"]').length ||
        Number(deadline[4]) < 1 || Number(deadline[4]) > 12) return null;
    deadlineAt = exactDate(deadline[2], deadline[1], deadline[3], Number(deadline[4]) % 12 + (deadline[6].toUpperCase() === "PM" ? 12 : 0), Number(deadline[5]), "-06:00");
    excerpt = deadline[0];
    details = {
      title: "Cosmo Hacks 2026 — hackathon online para estudantes", sourcePageUrl: devpost, applicationUrl: devpost,
      applicantType: "mixed", benefitType: "prize", categories: ["competicoes", "eventos"],
    };
  }
  if (!deadlineAt) return null;
  const evidence = { source_url: url, excerpt };
  const terminal = /\b(?:registration|applications?) (?:is |are |has been |have been )?(?:closed|cancelled|suspended)\b/i.exec(text);
  const opportunityStatus = terminal || Date.parse(deadlineAt) < now.getTime() ? "closed" : "open";
  return {
    ...details, officialSourceId: source.id, institution: source.institutionName, applicationRoute: "direct_application",
    isCourse: false, nationallyEligible: false, stateCode: null, cityName: null, deadlineAt, deadlinePrecision: "exact_datetime",
    requirementsText: "Consulte os requisitos da página oficial.", amountText: "Consulte as condições e benefícios da página oficial.",
    reviewStatus: "approved", opportunityStatus, extractionMethod: source.extractionMode,
    evidenceJson: { deadline_at: evidence, opportunity_status: terminal ? { source_url: url, excerpt: terminal[0] } : evidence },
    contentHash: createHash("sha256").update(JSON.stringify([url, details.applicationUrl, deadlineAt, opportunityStatus, excerpt])).digest("hex"),
  };
}

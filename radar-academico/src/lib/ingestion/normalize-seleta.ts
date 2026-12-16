import { createHash } from "node:crypto";
import { load } from "cheerio";
import { calendarDate } from "./discovery";
import { confirmedTerminalStatus } from "./publication";
import { seletaEdition } from "./seleta-source";
import { publicText } from "./structured-events";
import type { OfficialSource, OpportunityCandidate } from "./types";

function iso(day: string) {
  return calendarDate(day.split("/").reverse().join("-"));
}

/** Never feed partial pricing tables back to the generic first-deadline parser. */
export function normalizeSeleta(html: string, source: OfficialSource, now = new Date()): OpportunityCandidate | null | undefined {
  const edition = seletaEdition(source.baseUrl);
  if (!edition || !source.id.startsWith("auto-page-")) return undefined;
  const $ = load(html);
  if (source.institutionName !== "Seleta Educação" || $("h1").length !== 1 ||
      $("h1").text().replace(/\s+/gu, " ").trim() !== edition.title) return null;
  // The organizer places adjacent values in inline spans, with no separating whitespace.
  $("b,span,small").append(" ");
  const text = publicText($.html());
  const section = /Individual\s*·\s*2027\.1\b(.{0,600}?)Escolas fazem a inscrição num período único, de (\d{2}\/\d{2}\/\d{4}) a (\d{2}\/\d{2}\/\d{4})/iu.exec(text);
  if (!section || !/Feita pelo aluno ou responsável/iu.test(section[1])) return null;
  const prices = [...section[1].matchAll(/R\$\s*(\d+)\s*([1-3])º período:\s*(\d{2}\/\d{2}\/\d{4}) a (\d{2}\/\d{2}\/\d{4})/giu)];
  if (prices.length !== 3 || prices[0][3] !== section[2] || prices[2][4] !== section[3]) return null;
  try {
    for (const day of prices.flatMap(p => [p[3], p[4]])) iso(day);
  } catch {
    return null;
  }
  const start = iso(section[2]), end = iso(section[3]);
  if (!end.startsWith("2027-")) return null;
  for (const [i, price] of prices.entries()) {
    if (Number(price[2]) !== i + 1 || iso(price[3]) > iso(price[4])) return null;
    if (i && Date.parse(iso(price[3])) - Date.parse(iso(prices[i-1][4])) !== 86400000) return null;
  }
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(now);
  const notice = text.match(/(?:inscrições|olimpíada)\s+(?:(?:estão|foram)\s+)?(?:encerradas|suspensas|canceladas|esgotadas|cancelada|suspensa)/iu);
  const status = confirmedTerminalStatus(text.replace(/\d{2}\/\d{2}\/\d{4}/gu, " "), edition.title) ?? (notice ? "unknown" :
    end < today ? "closed" : start > today ? "upcoming" : "open");
  const proof = { source_url: source.baseUrl, excerpt: section[0] };
  const checkedAt = now.toISOString();
  const stages = prices.map((price, i) => ({
    id: i === 2 ? "registration" : "price-" + (i+1),
    kind: "registration" as const,
    name: i === 2 ? "Prazo final de inscrição" : "Fim da " + (i + 1) + "ª faixa de preço individual",
    start: iso(price[4]), sourceUrl: source.baseUrl, checkedAt,
  }));
  const amountText = "Inscrição individual. " + prices.map(p => "R$ " + p[1] + " de " + p[3] + " a " + p[4]).join(". ") + ".";
  return {
    officialSourceId: source.id, sourcePageUrl: source.baseUrl, title: edition.title,
    institution: source.institutionName, applicantType: "mixed", applicationRoute: "direct_application",
    isCourse: false, benefitType: "other", categories: ["competicoes"], stateCode: null, cityName: null,
    deadlinePrecision: "date_only", deadlineAt: end, opportunityStatus: status, reviewStatus: "needs_information",
    requirementsText: "Inscrição individual pelo aluno ou responsável. Para escolas, período único de " + section[2] + " a " + section[3] + ".",
    amountText, extractionMethod: "html", evidenceJson: {
      deadline_at: proof, conditions: proof, requirements: proof,
      opportunity_status: notice ? { ...proof, excerpt: notice[0] } : proof,
    },
    discovery: { primaryType: "competicoes", subtype: "olimpiada", areas: [edition.area],
      editions: [{ id: edition.code + "-2027-1", name: "Edição 2027.1", stages }] },
    contentHash: createHash("sha256").update(JSON.stringify([edition.code, status, section[0]])).digest("hex"),
  };
}

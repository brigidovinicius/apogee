import { createHash } from "node:crypto";
import { load } from "cheerio";
import { fetchOfficialResource } from "./fetch-source";
import { parsePdf } from "./parse-pdf";
import { confirmedTerminalStatus, detectOpportunityStatus } from "./publication";
import type { OfficialSource, OpportunityCandidate } from "./types";
import { isOfficialSourceUrl } from "./validate-url";

const officialOrigin = "https://www.gov.br";
const detail = /^\/cnpq\/pt-br\/chamadas\/todas-as-chamadas\/chamadas-(20\d{2})\/chamada-no-(\d+)-\1\/chamada-publica-cnpq-N-\2-\1\/?$/i;
const applicationUrl = "https://carloschagas.cnpq.br/";
const clean = (value: string) => value.replace(/\s+/gu, " ").trim();

export function isCnpqOfficialNotice(source: OfficialSource, url: string) {
  if (source.id !== "cnpq-chamadas-abertas-2026" || !isOfficialSourceUrl(url, [source])) return false;
  const location = new URL(url);
  return location.origin === officialOrigin && !location.search && !location.hash && detail.test(location.pathname);
}

export function cnpqNoticePage(html: string, url: string, source: OfficialSource) {
  if (!isCnpqOfficialNotice(source, url)) return null;
  const [, year, number] = detail.exec(new URL(url).pathname)!;
  const $ = load(html);
  const content = $("#content-core");
  const title = clean($("#content h1.documentFirstHeading").text());
  if (content.length !== 1 || !new RegExp(`\\b${number}/${year}\\b`).test(title)) return null;
  content.find("p,li,div,td").append(" ");
  const text = clean(content.text());
  const windows = [...text.matchAll(/Inscrições\s*:\s*(\d{2}\/\d{2}\/20\d{2})\s+a\s+(\d{2}\/\d{2}\/20\d{2})/giu)];
  if (windows.length !== 1) return null;
  const directory = new URL(url).pathname.replace(/\/[^/]+\/?$/, "/");
  const documents = new Set<string>();
  for (const link of content.find("a[href]").toArray()) {
    if (!/^(?:chamada|edital)(?:\s+(?:completo|oficial))?$/iu.test(clean($(link).text()))) continue;
    const href = $(link).attr("href");
    if (!href) continue;
    try {
      const document = new URL(href, url);
      if (document.origin === officialOrigin && !document.search && !document.hash &&
          document.pathname.startsWith(directory) && /\.pdf$/i.test(document.pathname) &&
          isOfficialSourceUrl(document.href, [source])) documents.add(document.href);
    } catch { /* A malformed link cannot establish official evidence. */ }
  }
  if (documents.size !== 1) return null;
  const [documentUrl] = documents;
  return { title, text, documentUrl, window: windows[0][0], end: windows[0][2], year, number };
}

export function normalizeCnpqOfficialNotice(
  page: NonNullable<ReturnType<typeof cnpqNoticePage>>, documentText: string, url: string, source: OfficialSource, now = new Date(),
): OpportunityCandidate | null {
  const document = clean(documentText);
  const identity = new RegExp(`\\bChamada.{0,100}?N[º°o]\\s*\\.?\\s*${page.number}/${page.year}\\b`, "iu");
  const calendar = /(?:data limite|prazo (?:final |limite )?)\s+para (?:submissão|envio) das propostas\s*[:–-]?\s*(\d{2}\/\d{2}\/20\d{2})/iu.exec(document);
  const submission = /(?:propostas|proposta) dever(?:ão|á) ser (?:encaminhadas?|submetidas?|enviadas?).{0,350}?Plataforma Integrada Carlos Chagas/iu.exec(document);
  const time = /horário limite para submissão das propostas.{0,140}?\b([01]?\d|2[0-3])(?:h|:)([0-5]\d)\b.{0,125}?horário de Brasília/iu.exec(document);
  const eligibility = /possuir o título de doutor.{0,180}?coordenador do projeto.{0,180}?vínculo (?:celetista ou estatutário|institucional)/iu.exec(document);
  if (!identity.test(document.slice(0, 1000)) || !calendar || calendar[1] !== page.end ||
      !submission || !time || !eligibility) return null;
  const [day, month, year] = page.end.split("/");
  const iso = `${year}-${month}-${day}`;
  const midnight = new Date(`${iso}T00:00:00Z`);
  const status = confirmedTerminalStatus(page.text, page.title, now) ?? detectOpportunityStatus(page.window, now);
  if (!Number.isFinite(midnight.getTime()) || midnight.toISOString().slice(0, 10) !== iso || status === "unknown") return null;
  const deadlineAt = `${iso}T${time[1].padStart(2, "0")}:${time[2]}:00-03:00`;
  return {
    officialSourceId: source.id, title: page.title, institution: source.institutionName,
    sourcePageUrl: url, officialDocumentUrl: page.documentUrl, applicationUrl,
    applicantType: "researcher", applicationRoute: "application_via_project_coordinator",
    benefitType: "project_funding", categories: ["pesquisa", "bolsas"], isCourse: false,
    nationallyEligible: false, stateCode: null, cityName: null,
    deadlineAt, deadlinePrecision: "exact_datetime", opportunityStatus: status, reviewStatus: "needs_information",
    requirementsText: "Proposta submetida pelo coordenador com doutorado e vínculo institucional, conforme os requisitos do edital oficial.",
    amountText: "Fomento a projetos selecionados. Consulte os limites e itens financiáveis no edital oficial.",
    extractionMethod: "html", hasRetification: /errata|retificaç/i.test(page.text),
    evidenceJson: {
      deadline_at: { source_url: page.documentUrl, excerpt: `${calendar[0]}. ${time[0]}` },
      opportunity_status: { source_url: url, excerpt: page.window },
      application_route: { source_url: page.documentUrl, excerpt: submission[0] },
      requirements: { source_url: page.documentUrl, excerpt: eligibility[0] },
    },
    contentHash: createHash("sha256").update(JSON.stringify([page, calendar[0], time[0], submission[0], eligibility[0]])).digest("hex"),
  };
}

export async function readCnpqOfficialNotice(html: string, url: string, source: OfficialSource,
  reserveDocument: () => boolean = () => true) {
  const page = cnpqNoticePage(html, url, source);
  if (!page || !reserveDocument()) return null;
  const response = await fetchOfficialResource(page.documentUrl, source, 5 * 1024 * 1024);
  if (response.finalUrl !== page.documentUrl || !/^application\/pdf(?:;|$)/i.test(response.contentType)) return null;
  const document = await parsePdf(new Uint8Array(response.body), 16);
  return document.requiresManualReview ? null : normalizeCnpqOfficialNotice(page, document.fullText, url, source);
}

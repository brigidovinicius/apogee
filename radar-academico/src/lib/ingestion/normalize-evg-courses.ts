import crypto from "node:crypto";
import * as cheerio from "cheerio";
import type { OfficialSource, OpportunityCandidate } from "./types";
import { detectDeadline } from "./detect-deadline";
import { confirmedTerminalStatus } from "./publication";

export const EVG_POLICY_URL = "https://www.escolavirtual.gov.br/perguntas-frequentes";
export type EvgPolicy = { source_url: string; excerpt: string };
export function normalizeEvgPolicy(html: string): EvgPolicy {
  const $ = cheerio.load(html); $("script,style,nav,footer,header").remove();
  const text = clean($("body").text());
  if ($("#q-app").length && !clean($("#q-app").text())) throw new Error("evg_render_required");
  const current = "Todos os cursos online da Escola Virtual de Governo (EV.G) são gratuitos, assim como a emissão dos certificados.";
  const sentence = text.includes(current) ? current : /Todos os cursos da Escola Virtual de Governo \(EV\.G\) são de autoinstrução, sem tutoria, com certificado e gratuitos\./.exec(text)?.[0];
  if (!sentence) throw new Error("Gratuidade da oferta EV.G não confirmada");
  return { source_url: EVG_POLICY_URL, excerpt: sentence };
}
export const EVG_SOURCE_ID = "evg-enap-open-courses";
const currentCourse = /^https:\/\/www\.escolavirtual\.gov\.br\/cursos\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const isEvgCourseUrl = (url: string) => currentCourse.test(url) || /^https:\/\/www\.escolavirtual\.gov\.br\/curso\/\d+$/.test(url);
const clean = (text: string) => text.replace(/\s+/g, " ").trim();
export function isIndependentEvgCourse(title: string) {
  return !/[-–]\s*M\d{1,2}\s*[-–]|^(?:eixo|módulo|trilha|programa)\b|\b(?:nova versão|reedição)\b|\b(?:eixo|módulo)\s+\d+\b|\bversão\s*[:–-]?\s*(?:\d|atualizada)|\b\d+[ªa]\s*edição\b|\bedição\s*[:–-]?\s*20\d{2}/i.test(title);
}

/** EV.G operates enrollment and certification; the content provider is attributed separately. */
export function normalizeEvgCourse(html: string, url: string, source: OfficialSource, policy?: EvgPolicy): OpportunityCandidate | null {
  if (source.id !== EVG_SOURCE_ID || !isEvgCourseUrl(url) || /\/curso\/(?:318|627)$/.test(url)) return null;
  const $ = cheerio.load(html), main = $("main.curso-detalhe"), intro = main.find(".box-curso-intro");
  if (currentCourse.test(url) || (!main.length && $("main .detalhe-curso__summary").length)) return normalizeRenderedCourse($, url, source, policy);
  const rawTitle = clean(intro.find("h2").text()), offer = main.find("#collapseOferta");
  if (main.length !== 1 || intro.length !== 1 || !rawTitle || offer.length !== 1 || !offer.find("dl").length) throw new Error("Detalhe EV.G indisponível ou estrutura alterada");
  if (!isIndependentEvgCourse(rawTitle)) return null;
  const fields = new Map<string, string>();
  offer.find("dt").each((_, node) => { fields.set(clean($(node).text()).replace(/:$/, ""), clean($(node).next("dd").text())); });
  const provider = fields.get("Conteudista") ?? "", certifier = fields.get("Certificador") ?? "", language = fields.get("Idioma");
  if (!provider || certifier !== "Enap - Escola Nacional de Administração Pública" || language !== "Português") return null;
  const publicAudience = fields.get("Público Alvo") ?? "";
  const other = clean(main.find("#collapseOutrasInformacoes .accordion-body").text());
  const firstDescription = clean(intro.find("p").first().text());
  const explicitIntroNotice = /^(?:aviso:\s*)?(?:(?:as?\s+)?inscriç(?:ão|ões)|este curso|o curso|curso|a turma)\s+(?:(?:foi|foram|está|estão|temporariamente)\s+)*(?:cancelad|suspens|encerrad|finalizad|esgotad)/i.test(firstDescription) ? firstDescription : "";
  const terminalText = clean(`${intro.find(".badges").text()} ${explicitIntroNotice} ${intro.find("p").slice(1).text()} ${offer.find(".accordion-body").children("p").text()} ${other} ${main.find(".alert,[role=alert]").text()} ${publicAudience}`);
  const terminal = confirmedTerminalStatus(terminalText, rawTitle);
  const registration = offer.find("a[href]").filter((_, node) => /^Inscreva-se$/i.test(clean($(node).text())));
  const applicationUrl = registration.attr("href");
  const deadline = detectDeadline(terminalText);
  const free = /\bgratuit[oa]\b/i.test(publicAudience) && !/não (?:é |será )?gratuit/i.test(publicAudience) || policy?.source_url === EVG_POLICY_URL;
  const available = registration.length === 1 && /^https:\/\/www\.escolavirtual\.gov\.br\/secretaria\/inscricao\/\d+$/.test(applicationUrl ?? "") &&
    /^Curso Aberto$/i.test(clean(intro.find(".badges").text())) && free && !/não (?:é |será )?gratuit|taxa de inscrição|cobrança/i.test(publicAudience) && Boolean(publicAudience) && !deadline.stated && !deadline.deadlineAt && /Você pode inscrever-se a qualquer momento e iniciar imediatamente\./i.test(other) &&
    !/\b(?:restrit[oa]s?|exclusiv[oa]s?|exclusivamente|somente|apenas para)\b/i.test(publicAudience);
  if (!available && !terminal) return null;
  const title = `${rawTitle} — ${provider} (EV.G)`;
  const proof = { source_url: url, excerpt: terminal ? terminalText : `${other}; ${publicAudience}; Inscreva-se — matrícula na própria EV.G.` };
  const programmeField = offer.find("dt").filter((_, node) => clean($(node).text()).replace(/:$/, "") === "Conteúdo Programático").next("dd");
  const programmeItems = programmeField.find("li").toArray().map(node => clean($(node).text()));
  const programme = programmeItems.length ? programmeItems.join("; ") : fields.get("Conteúdo Programático") ?? "";
  const requirementsText = `Oferta e certificação: EV.G/Enap. Conteúdo: ${provider}. ${publicAudience} Idioma: ${language}. Carga horária: ${fields.get("Carga Horária") || "não informada"}. Disponibilidade para realização após a inscrição: ${fields.get("Disponibilidade") || "não informada"}; essa duração não é prazo de matrícula. ${programme.slice(0, 1800)} Consulte a oferta oficial para condições de conclusão e emissão do certificado.`;
  return { officialSourceId: source.id, title, institution: `Escola Virtual de Governo / Enap; conteúdo: ${provider}`,
    sourcePageUrl: url, applicationUrl: applicationUrl ?? url, applicantType: "mixed", applicationRoute: "direct_student_application",
    benefitType: "other", categories: ["formacao"], isCourse: true, nationallyEligible: false,
    countryCode: null, stateCode: null, cityName: null, geographicScopeKind: "unknown",
    deadlineAt: undefined, deadlinePrecision: "continuous_flow", opportunityStatus: terminal ?? "open", reviewStatus: "needs_information", extractionMethod: "html",
    requirementsText, amountText: "Curso gratuito com certificado. Bolsa, auxílio financeiro e remuneração não informados na oferta.",
    evidenceJson: { ...(policy ? { fees: policy } : { fees: { source_url: url, excerpt: publicAudience } }), deadline_at: proof, opportunity_status: proof, requirements: { source_url: url, excerpt: publicAudience },
      organizer: { source_url: url, excerpt: `Conteudista: ${provider}; Certificador: ${certifier}; matrícula na EV.G.` } },
    contentHash: crypto.createHash("sha256").update(JSON.stringify({ title, provider, certifier, language, publicAudience, other, programme, applicationUrl, terminal, workload: fields.get("Carga Horária"), availability: fields.get("Disponibilidade") })).digest("hex") };
}

export function parseEvgListing(html: string) {
  const $ = cheerio.load(html), cards = $(".courseboxes .card[id^='curso']");
  const modern = $("main .catalogo-publico__grid .ui-course-card__wrapper");
  if (modern.length && modern.length <= 60) return modern.toArray().flatMap(node => {
    const item = $(node), link = item.find("a.ui-course-card__link[href]");
    const title = clean(item.find(".ui-course-card__title").text());
    if (!title || link.length !== 1) throw new Error("Curso oficial EV.G não confirmado");
    const page = new URL(link.attr("href")!, EVG_POLICY_URL);
    page.hash = ""; page.searchParams.delete("origem_inscricao");
    if (!currentCourse.test(page.href)) throw new Error("URL fora da EV.G");
    return isIndependentEvgCourse(title) ? [{ title, url: page.href, excerpt: title }] : [];
  });
  if (cards.length < 1 || cards.length > 12) throw new Error("Catálogo EV.G indisponível ou estrutura alterada");
  return cards.toArray().flatMap(node => {
    const title = clean($(node).find(".card-title a").text()), url = $(node).find(".card-title a[href]").attr("href");
    if (!url || !isEvgCourseUrl(url) || !title) throw new Error("Curso oficial EV.G não confirmado");
    if (!isIndependentEvgCourse(title) || /\/curso\/(?:318|627)$/.test(url)) return [];
    return [{ title, url, excerpt: title }];
  });
}

function normalizeRenderedCourse($: cheerio.CheerioAPI, url: string, source: OfficialSource, policy?: EvgPolicy): OpportunityCandidate | null {
  const main = $("main"), summary = main.find(".detalhe-curso__summary");
  const block = (name: string) => main.find("article.detalhe-curso__detail-block").filter((_, el) => clean($(el).find("h2").text()) === name);
  const rawTitle = clean(summary.find("h1").text());
  const provider = clean(summary.find(".detalhe-curso__author").text()).replace(/^Conteudista:\s*/, "");
  const audience = clean(block("Para quem é este curso").find("p").text());
  const info = clean(block("Outras informações").find("li").toArray().map(el => $(el).text()).join(" "));
  const meta = main.find(".detalhe-curso__meta strong").toArray().map(el => clean($(el).text()));
  const status = clean(main.find(".ui-status-badge").first().text());
  const enrollment = main.find("button").filter((_, el) => clean($(el).text()) === "Inscreva-se");
  const proofText = [status, audience, info, clean(main.find("[role=alert]").text())].join(" ");
  const limit = detectDeadline(proofText);
  if (!policy || policy.source_url !== EVG_POLICY_URL || summary.length !== 1 || !rawTitle || !provider || !isIndependentEvgCourse(rawTitle) ||
    !meta.includes("Certificado EV.G") || !meta.includes("Português") || !audience || status !== "Inscrições abertas" ||
    enrollment.length !== 1 || enrollment.is(":disabled,[aria-disabled=true]") || !/curso aberto/i.test(audience) ||
    !info.includes("Você pode se inscrever a qualquer momento e iniciar em seguida.") || limit.stated || limit.deadlineAt ||
    confirmedTerminalStatus(proofText, rawTitle) || /não (?:é |será )?gratuit|taxa de inscrição|cobrança|restrit[oa]|exclusiv|somente|apenas para/i.test(proofText)) return null;
  const proof = { source_url: url, excerpt: proofText };
  const title = rawTitle + " — " + provider + " (EV.G)";
  const requirementsText = [audience, info, meta.join(" · "), clean(block("Conteúdo programático").find("li").text()).slice(0,1800)].join(" ");
  return { officialSourceId: source.id, title, institution: "Escola Virtual de Governo / Enap; conteúdo: " + provider,
    sourcePageUrl: url, applicationUrl: url, applicantType: "mixed", applicationRoute: "direct_student_application",
    benefitType: "other", categories: ["formacao"], isCourse: true, nationallyEligible: false,
    countryCode: null, stateCode: null, cityName: null, geographicScopeKind: "unknown", deadlinePrecision: "continuous_flow",
    opportunityStatus: "open", reviewStatus: "needs_information", extractionMethod: "html", requirementsText,
    amountText: "Curso gratuito com certificado. Bolsa, auxílio financeiro e remuneração não informados na oferta.",
    evidenceJson: { fees: policy, deadline_at: proof, opportunity_status: proof, requirements: proof,
      organizer: { source_url: url, excerpt: "Conteudista: " + provider + "; Certificado EV.G" } },
    contentHash: crypto.createHash("sha256").update(JSON.stringify({title,requirementsText,url,status})).digest("hex") };
}

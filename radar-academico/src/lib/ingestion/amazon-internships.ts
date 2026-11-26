import { createHash } from "node:crypto";
import { load } from "cheerio";
import { brazilianStateCode, normalizeBrazilianLocation } from "../location";
import { asObject } from "./structured-events";
import type { OfficialSource, OpportunityCandidate } from "./types";

export const AMAZON_INTERNSHIPS_SOURCE_ID = "amazon-brasil-estagios";
const origin = "https://www.amazon.jobs";
const detailPath = /^\/en\/jobs\/(\d{5,12})\/[a-z0-9-]+$/;
const internTitle = /\bintern(?:ship)?\b|\best[aá]gi[oa]\b/i;
const techTitle = /\b(?:software|sde|data|analytics|dados|cloud|cybersecurity|engenharia|computer|technology|tecnologia|business intelligence)\b/i;
const clean = (value: string) => value.replace(/\s+/g, " ").trim();

export function amazonInternshipId(input: string) {
  try {
    const url = new URL(input);
    if (url.origin !== origin || url.username || url.password || url.search || url.hash) return null;
    return detailPath.exec(url.pathname)?.[1] ?? null;
  } catch {
    return null;
  }
}

export function amazonInternshipLinks(content: string) {
  const search = asObject(JSON.parse(content));
  if (!search || search.error === true || !Number.isSafeInteger(search.hits) || !Array.isArray(search.jobs)
      || search.jobs.length > 100 || (search.hits as number) < search.jobs.length) {
    throw Error("Busca oficial de estágios indisponível");
  }
  const links = search.jobs.flatMap(raw => {
    const row = asObject(raw);
    if (!row || (row.country_code !== "BR" && row.country_code !== "BRA") || typeof row.title !== "string" ||
        !internTitle.test(row.title) || !techTitle.test(row.title) || typeof row.job_path !== "string") return [];
    const url = new URL(row.job_path, origin).href;
    if (amazonInternshipId(url) !== String(row.id_icims)) return [];
    return [{ title: clean(row.title), url, excerpt: "" }];
  });
  return [...new Map(links.map(link => [link.url, link])).values()];
}

export function normalizeAmazonInternship(html: string, url: string, source: OfficialSource): OpportunityCandidate | null {
  const id = amazonInternshipId(url);
  if (!id || source.id !== AMAZON_INTERNSHIPS_SOURCE_ID) return null;
  const $ = load(html);
  const title = clean($("h1").first().text());
  if (!internTitle.test(title) || !techTitle.test(title) || !new RegExp(`\\bJob ID:\\s*${id}\\b`, "i").test($("title").text())) return null;
  const jobDetails = $("h2").filter((_, element) => clean($(element).text()) === "Job details").first().closest(".sidebar,section");
  const locations = jobDetails.find(".location-icon .association-content li, .location").toArray().map(element => clean($(element).text()));
  const brazil = locations.find(location => /^BRA,\s*(?:[A-Z]{2},\s*\p{L}|Virtual\b)/u.test(location));
  if (!brazil) return null;
  const [, region, city] = brazil.split(/,\s*/, 3);
  const state = brazilianStateCode(region);
  const location = normalizeBrazilianLocation({ stateCode: state, cityName: state === "SP" && city === "Sao Paulo" ? "São Paulo" : state ? city : null });
  if (location.status === "invalid") return null;
  const applicationUrl = `${origin}/applicant/jobs/${id}/apply`;
  const application = $("a[href]").toArray().some(element => {
    const link = $(element);
    try {
      return clean(link.text()) === "Apply now" && new URL(link.attr("href")!, url).href === applicationUrl;
    } catch {
      return false;
    }
  });
  if (!application) return null;
  const qualifications = $("h2").filter((_, element) => clean($(element).text()) === "Basic Qualifications").first().closest(".section,section").clone();
  qualifications.find("h2").remove();
  qualifications.find("br,p,li").append(" ");
  const requirements = clean(qualifications.text()).slice(0, 2400);
  if (!requirements) return null;
  $("script,style,noscript").remove();
  const body = clean($("body").text());
  if (/applications? (?:close[sd]?|deadline)|apply by \d|inscri[cç][aã]o at[eé] \d/i.test(body)) return null;
  const compensation = /monthly salary ranging from R\$\s*([\d,.]+) to R\$\s*([\d,.]+)/i.exec(body);
  const amount = compensation ? `R$ ${compensation[1].replace(/,/g, ".")} a R$ ${compensation[2].replace(/,/g, ".")} por mês.` : "Não informado na fonte oficial.";
  const evidence = (excerpt: string) => ({ source_url: url, excerpt });
  const availability = evidence(`Vaga ${id} publicada no portal da Amazon com candidatura ativa: Apply now.`);
  return {
    officialSourceId: source.id, title: `${title} — Amazon`, institution: source.institutionName, sourcePageUrl: url,
    applicationUrl, applicantType: "undergraduate_student", applicationRoute: "direct_student_application",
    benefitType: "internship", categories: ["carreira"], isCourse: false, nationallyEligible: false,
    geographicScopeKind: location.location.cityName ? "city" : "country", countryCode: "BR",
    ...location.location, deadlinePrecision: "not_informed", requirementsText: requirements, amountText: amount,
    reviewStatus: "approved", opportunityStatus: "open", extractionMethod: source.extractionMode,
    evidenceJson: {
      registration_availability: availability, opportunity_status: availability, application_route: availability,
      location: evidence(brazil), requirements: evidence(requirements),
      ...(compensation ? { amount: evidence(compensation[0]) } : {}),
    },
    discovery: { primaryType: "carreira", subtype: "estagio", areas: ["tecnologia"], editions: [] },
    contentHash: createHash("sha256").update(JSON.stringify([id, title, brazil, applicationUrl, requirements, amount])).digest("hex"),
  };
}

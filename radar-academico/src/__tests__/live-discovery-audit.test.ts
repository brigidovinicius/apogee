import { load } from "cheerio";
import { FAPESC_CTI_ID, FAPESC_CTI_URL } from "@/lib/ingestion/normalize-fapesc-cti-2026";
import { readFile } from "node:fs/promises";
import { afterEach, expect, it, vi } from "vitest";
import * as transport from "@/lib/ingestion/fetch-source";
import * as pdf from "@/lib/ingestion/parse-pdf";
import * as catalogue from "@/lib/ingestion/programme-catalogue";
import { DISCOVERY_CALLS } from "@/lib/ingestion/normalize-discovery-calls-20261030";
import { SINTER_DISCOVERY_CALLS, SINTER_DISCOVERY_INDEX, sinterLeadAliases } from "@/lib/ingestion/normalize-sinter-discovery-20261030";
import { prepareLeadCandidate } from "@/lib/discovery/lead-candidate";
import type { OfficialSource } from "@/lib/ingestion/types";
// Historical assertions belong to the release suite. Only the operator audit contacts sites.
const live = process.env.RADAR_LIVE_AUDIT === "true";
const sources: OfficialSource[] = [
  {id:FAPESC_CTI_ID,name:"CECTI",institutionName:"FAPESC",institutionAcronym:"FAPESC",sourceType:"government_foundation",baseUrl:FAPESC_CTI_URL,listingUrls:[FAPESC_CTI_URL],allowedDomains:["fapesc.sc.gov.br"],allowedPathPrefixes:[new URL(FAPESC_CTI_URL).pathname],extractionMode:"html",audienceScope:[],geographicScope:[],categories:[],priority:60,active:true},
  ...DISCOVERY_CALLS.map(call => ({
    id: call.id, name: call.title, institutionName: "Universidade Federal de Santa Catarina", institutionAcronym: "UFSC",
    sourceType: "federal_university" as const, baseUrl: call.url, allowedDomains: ["noticias.ufsc.br"],
    allowedPathPrefixes: [new URL(call.url).pathname], listingUrls: [call.url], extractionMode: "html" as const,
    audienceScope: [], geographicScope: [], categories: [], priority: 60, active: true,
  })),
  ...SINTER_DISCOVERY_CALLS.map(call => ({
    id: call.id, name: call.title, institutionName: "Universidade Federal de Santa Catarina", institutionAcronym: "UFSC",
    sourceType: "federal_university" as const, baseUrl: SINTER_DISCOVERY_INDEX, allowedDomains: ["sinter.ufsc.br"],
    allowedPathPrefixes: [new URL(SINTER_DISCOVERY_INDEX).pathname, new URL(call.supplement).pathname,
      ...sinterLeadAliases(call.id).map(url => new URL(url).pathname)],
    listingUrls: [SINTER_DISCOVERY_INDEX], extractionMode: "html" as const,
    audienceScope: [], geographicScope: [], categories: [], priority: 60, active: true,
  })),
];
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function replay(source: OfficialSource, supplement?: string) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-30T16:00:00Z"));
  vi.spyOn(transport, "fetchOfficialResource").mockImplementation(async (url, requested) => {
    expect(requested.id).toBe(source.id);
    expect([source.baseUrl, supplement]).toContain(url);
    const isPdf = url === supplement && source.id === "ufsc-sinter-posgrado-2027";
    const name = url === SINTER_DISCOVERY_INDEX ? "sinter-index" : source.id;
    const body = await readFile(new URL("./fixtures/discovery-20261030/" + name + (isPdf ? ".txt" : ".html"), import.meta.url));
    return { body, finalUrl: url, contentType: isPdf ? "application/pdf" : "text/html", hash: "replay", cached: false };
  });
  // The historical archive retains the extracted SINTER document text, not the original PDF.
  vi.spyOn(pdf, "parsePdf").mockImplementation(async bytes => {
    const fullText = Buffer.from(bytes).toString("utf8");
    return { pages: [], fullText, requiresManualReview: pdf.shouldRequireManualReview(fullText) };
  });
}

function prepare(source: OfficialSource) {
  const sinter = SINTER_DISCOVERY_CALLS.find(call => call.id === source.id);
  const url = sinter ? sinterLeadAliases(source.id)[0] ?? sinter.supplement : source.baseUrl;
  return prepareLeadCandidate({ id: "operator-audit", target_id: "operator-audit", url, title: source.name }, sources);
}

function expectedHold(id: string) {
  return [FAPESC_CTI_ID, "ufsc-virusul-2026", "ufsc-experimenta-2026"].includes(id)
    ? "event_started" : "status_unconfirmed";
}

it.each(sources)("checks the archived opening and subsequent closure of $id", async source => {
  replay(source, SINTER_DISCOVERY_CALLS.find(call => call.id === source.id)?.supplement);
  const result = await prepare(source);
  if ("reason" in result) throw new Error(source.id + ": " + result.reason);
  expect(result.candidate).toMatchObject({ opportunityStatus: "open", officialSourceId: source.id });
  vi.setSystemTime(new Date("2026-12-26T12:00:00Z"));
  expect(await prepare(source)).toMatchObject({ reason: expectedHold(source.id) });
});

// The active SINTER index rolls forward. A missing row alone proves nothing.
// Confirm the final result of the same edition separately from the ingestion path.
const finalResults = new Map([
  ["ufsc-sinter-gestores-2027", {
    path: "/2026/11/16/programa-escala-gestores-e-administradores-augm-2027-resultado-final/",
    programme: /Programa Escala Gestores e Administradores AUGM/i, notice: /Edital 13\/2026\/SINTER\b/i,
  }],
  ["ufsc-sinter-docente-2027", {
    path: "/2026/11/23/programa-escala-docentes-2027-resultado-final/",
    programme: /Programa Escala Docentes/i, notice: /Edital Nº 12\/SINTER\/2026\b/i,
  }],
  ["ufsc-sinter-posgrado-2027", {
    path: "/2026/11/18/40851/",
    programme: /Programa Escala Posgrado/i, notice: /Edital Nº 1\/SINTER\/PROPG\/2026\b/i,
  }],
]);

it.runIf(live).each(sources)("checks the real official evidence for $id without a database", async source => {
  const result = finalResults.get(source.id);
  if (result) {
    const url = new URL(result.path + "?lang=pt", SINTER_DISCOVERY_INDEX).href;
    const page = await transport.fetchOfficialResource(url, {
      ...source, baseUrl: url, listingUrls: [url], allowedPathPrefixes: [result.path],
    }, 2 * 1024 * 1024);
    expect(page.finalUrl).toBe(url);
    expect(page.contentType).toMatch(/text\/html/i);
    const $ = load(page.body.toString("utf8"));
    $("script,style,nav,aside,footer,table").remove();
    expect($("article")).toHaveLength(1);
    const title = $("article h2").first().text().trim().replace(/\s+/gu, " ");
    expect(title).toMatch(result.programme);
    expect(title).toMatch(/\b2027\b.*Resultado Final/i);
    const body = $("article").text().replace(/\s+/gu, " ");
    expect(body).toMatch(result.notice);
    expect(body).toMatch(/resultado final do processo/i);
    const requests = vi.spyOn(transport, "fetchOfficialResource");
    await expect(prepare(source)).rejects.toThrow("Chamada SINTER ausente ou ambígua no índice vigente");
    expect(requests.mock.calls[0][0]).toBe(SINTER_DISCOVERY_INDEX);
    const index = await requests.mock.results[0].value;
    expect(index.finalUrl).toBe(SINTER_DISCOVERY_INDEX);
    const listing = load(index.body.toString("utf8"));
    const rows = listing("article").first().find("table").first().find("tr");
    expect(rows.length).toBeGreaterThan(0);
    const call = SINTER_DISCOVERY_CALLS.find(entry => entry.id === source.id)!;
    expect(rows.toArray().some(row => call.programme.test(listing(row).find("td").first().text().replace(/\s+/gu, " ").trim()))).toBe(false);
    return;
  }
  const normalized = vi.spyOn(catalogue, "normalizeProgrammeCatalogue");
  expect(await prepare(source)).toMatchObject({ reason: expectedHold(source.id) });
  expect(normalized).toHaveBeenCalledOnce();
  expect(normalized.mock.results[0].value).toMatchObject([
    { officialSourceId: source.id, opportunityStatus: "closed" },
  ]);
}, 180_000);

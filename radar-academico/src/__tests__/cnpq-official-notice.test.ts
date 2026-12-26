import { describe, expect, it, vi } from "vitest";
import { cnpqNoticePage, normalizeCnpqOfficialNotice } from "@/lib/ingestion/cnpq-official-notice";
import { publicationIssue } from "@/lib/ingestion/publication";
import type { OfficialSource } from "@/lib/ingestion/types";

const folder = "https://www.gov.br/cnpq/pt-br/chamadas/todas-as-chamadas/chamadas-2026/chamada-no-27-2026/";
const url = folder + "chamada-publica-cnpq-N-27-2026";
const documentUrl = folder + "Chamada_27_2026___Vulnerabilidades.pdf";
const source: OfficialSource = {
  id: "cnpq-chamadas-abertas-2026", name: "Chamadas abertas", institutionName: "CNPq", institutionAcronym: "CNPq",
  sourceType: "federal_government", baseUrl: url, allowedDomains: ["www.gov.br"],
  allowedPathPrefixes: [new URL(folder).pathname], listingUrls: [url], extractionMode: "html", audienceScope: ["researcher"],
  geographicScope: ["Brasil"], categories: ["pesquisa"], priority: 80, active: true,
};
const html = `<main id="content">
  <h1 class="documentFirstHeading">Chamada CNPq nº 27/2026 – Eventos Climáticos Extremos</h1>
  <div id="content-core"><ul><li><a href="${documentUrl}">Chamada</a></li>
    <li>Inscrições: 04/12/2026 a 01/02/2027</li></ul></div></main>`;
const pdfText = [
  "Chamada CNPq/MCTI/FNDCT - CT-HIDRO Nº 27/2026 – Vulnerabilidades em Eventos Climáticos Extremos",
  "Data limite para submissão das propostas 01/02/2027",
  "b) possuir o título de Doutor; c) ser o coordenador do projeto; d) possuir vínculo celetista ou estatutário",
  "As propostas deverão ser encaminhadas ao CNPq exclusivamente via Internet, utilizando-se o Formulário de Propostas online disponível na Plataforma Integrada Carlos Chagas.",
  "O horário limite para submissão das propostas ao CNPq será até às 18h30 (dezoito horas e trinta minutos), horário de Brasília.",
].join("\n");
const now = new Date("2026-12-06T23:00:00Z");

describe("edital oficial do CNPq", () => {
  it("verifies matching application evidence and the Brasília deadline in the PDF", () => {
    const page = cnpqNoticePage(html, url, source)!;
    const result = normalizeCnpqOfficialNotice(page, pdfText, url, source, now)!;
    expect(result).toMatchObject({
      officialDocumentUrl: documentUrl,
      applicationUrl: "https://carloschagas.cnpq.br/",
      applicationRoute: "application_via_project_coordinator", deadlineAt: "2027-02-01T18:30:00-03:00",
      opportunityStatus: "open", evidenceJson: { application_route: { source_url: documentUrl } },
    });
    expect(publicationIssue(result, source, now)).toBeNull();
    expect(publicationIssue(result, source, new Date("2027-02-01T21:30:01Z"))).toBe("invalid_deadline");
  });

  it("replays an open registration window independently of the server date", () => {
    const page = cnpqNoticePage(html, url, source)!;
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2030-01-01T00:00:00Z"));
      expect(normalizeCnpqOfficialNotice(page, pdfText, url, source, now)?.opportunityStatus).toBe("open");
      expect(normalizeCnpqOfficialNotice(page, pdfText, url, source)?.opportunityStatus).toBe("closed");
    } finally {
      vi.useRealTimers();
    }
  });

  it("rejects a different call, conflicting calendar, missing route or unofficial document", () => {
    const page = cnpqNoticePage(html, url, source)!;
    expect(normalizeCnpqOfficialNotice(page, pdfText.replace("27/2026", "24/2026"), url, source, now)).toBeNull();
    expect(normalizeCnpqOfficialNotice(page, pdfText.replace("01/02/2027", "02/02/2027"), url, source, now)).toBeNull();
    expect(normalizeCnpqOfficialNotice(page, pdfText.replace("Plataforma Integrada Carlos Chagas", "outro portal"), url, source, now)).toBeNull();
    expect(cnpqNoticePage(html.replace(documentUrl, "https://example.org/edital.pdf"), url, source)).toBeNull();
  });
});

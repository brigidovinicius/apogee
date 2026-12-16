import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { normalizeDiscoveredPage } from "@/lib/ingestion/discovered-page";
import { normalizeSeleta } from "@/lib/ingestion/normalize-seleta";
import { expansionSources, normalizeExpansion } from "@/lib/ingestion/normalize-expansion";
import { seletaCanonicalRedirect } from "@/lib/ingestion/seleta-source";
import { publicationIssue } from "@/lib/ingestion/publication";
import { parseDiscovery } from "@/lib/ingestion/discovery";

import { fetchOfficialResource } from "@/lib/ingestion/fetch-source";
import { safeRequest } from "@/lib/ingestion/safe-request";
vi.mock("@/lib/ingestion/safe-request", () => ({ safeRequest: vi.fn() }));
vi.mock("@/lib/ingestion/request-budget", () => ({ waitForOfficialRequest: vi.fn() }));

const now = new Date("2026-12-16T12:00:00Z");
const ocean = { ...expansionSources().find(s => s.id === "exp-oceano-2026")!, active: true };
const local = process.env.APOGEE_OLYMPIAD_FIXTURES;
const oceanHtml = readFileSync(new URL("./fixtures/expansion/exp-oceano-2026.html", import.meta.url), "utf8");
it("requires the current WOA evidence and form, independently of the expired educators form", () => {
  const html = oceanHtml.replace(/<a href="[^"]*educadores\/">Inscrever<\/a>/, "");
  const [teachers, woa] = normalizeExpansion(html, ocean, now);
  expect(teachers.opportunityStatus).toBe("closed");
  expect(woa.deadlineAt).toBe("2027-02-19");
  expect(publicationIssue(woa, ocean, now)).toBeNull();
  expect(() => normalizeExpansion(html.replace("19/02/2027", "10/12/2026"), ocean, now)).toThrow();
  expect(() => normalizeExpansion(html.replace("desafiowoa", "outro"), ocean, now)).toThrow();
});
it.skipIf(!local)("parses the organizer's full WOA page", { timeout: 20000 }, () => {
  const html = readFileSync(join(local!, "oceano.html"), "utf8");
  const [teachers, woa] = normalizeExpansion(html, ocean, now);
  expect(teachers.opportunityStatus).toBe("closed");
  expect(woa.deadlineAt).toBe("2027-02-19");
  expect(publicationIssue(woa, ocean, now)).toBeNull();
});
for (const [code, title, end, iso] of [
  ["obli","Língua Inglesa","12/05/2027","2027-05-12"],
  ["obmf","Matemática Financeira","31/03/2027","2027-03-31"],
]) {
  const baseUrl = "https://www.seletaeducacao.com.br/" + code;
  const source = { ...ocean, id: "auto-page-" + code, institutionName: "Seleta Educação",
    baseUrl, listingUrls: [baseUrl], allowedDomains: ["www.seletaeducacao.com.br"], allowedPathPrefixes: ["/" + code] };
  const html = "<main><h1>Olimpíada Brasileira de " + title + "</h1><p>Individual · 2027.1 Feita pelo aluno ou responsável. " +
    "<b>R$ 29</b><span>1º período:</span> 23/11/2026 a 24/01/2027 R$ 39 2º período: 25/01/2027 a 24/02/2027 R$ 45 3º período: 25/02/2027 a " +
    end + " Escolas fazem a inscrição num período único, de 23/11/2026 a " + end + ".</p></main>";
  it(code + " keeps both price changes distinct from the only final deadline", () => {
    const c = normalizeSeleta(html, source, now)!;
    expect(c.deadlineAt).toEqual(iso);
    expect(publicationIssue(c, source, now)).toBeNull();
    expect(parseDiscovery(c.discovery, source).editions[0].stages.map(s=>s.start)).toEqual(["2027-01-24","2027-02-24",iso]);
    expect(normalizeSeleta(html, source, new Date("2027-02-20T14:00:00Z"))?.opportunityStatus).toBe("open");
    expect(normalizeSeleta(html, source, new Date("2027-06-01T14:00:00Z"))?.opportunityStatus).toBe("closed");
    expect(normalizeSeleta(html + " Inscrições suspensas", source, now)?.opportunityStatus).toBe("suspended");
    for (const broken of [html.replace("Feita pelo aluno","Pago pelo aluno"),html.replace("24/01","32/01"),html.replace(end,"08/04/2027"),html.replace("2º","5º"),html.replace(title,"Outra"),html.replace("2027.1","2027.2")])
      expect(normalizeDiscoveredPage(broken, source)).toBeNull();
    expect(seletaCanonicalRedirect(baseUrl, baseUrl+".html")).toBe(true);
    expect(seletaCanonicalRedirect(baseUrl, baseUrl+".html?outro")).toBe(false);
    expect(seletaCanonicalRedirect(baseUrl, baseUrl.replace("obli","obmf").replace(".br/obmf",".br/obgp")+".html")).toBe(false);
  });
  it(code + " follows the verified HTML alias only with robots approval", async () => {
    const request = vi.mocked(safeRequest);
    const target = baseUrl + ".html";
    for (const mode of ["allowed","other","denied"]) {
      request.mockReset().mockImplementation(async url => {
        if (url.endsWith("/robots.txt")) return new Response(mode === "denied" ? "User-agent: *\nDisallow: /" + code + ".html\n" : "User-agent: *\nAllow: /\n");
        if (url === baseUrl) return new Response(null,{status:301, headers:{Location:mode === "other" ? target+"?other=1" : target}});
        if (url === target) return new Response(html, {headers:{"content-type":"text/html"}});
        throw Error("Unexpected URL");
      });
      if (mode === "allowed") {
        const response = await fetchOfficialResource(baseUrl,source);
        expect(response.finalUrl).toBe(target);
        expect(normalizeSeleta(response.body.toString(),source,now)?.sourcePageUrl).toBe(baseUrl);
      } else {
        await expect(fetchOfficialResource(baseUrl,source)).rejects.toThrow(mode === "other" ? /registro oficial/ : /robots/);
        expect(request.mock.calls.some(([url]) => url === target)).toBe(false);
      }
    }
  });
  it.skipIf(!local)(code + " parses the organizer's entire HTML", () => {
    const full = readFileSync(join(local!, code+".html"), "utf8");
    const c = normalizeSeleta(full, source, now);
    expect(c?.deadlineAt).toEqual(iso);
    expect(publicationIssue(c!, source, now)).toBeNull();
  });
}

import { expect, it } from "vitest";
import {normalizePrpi28,PRPI_28} from "@/lib/ingestion/normalize-ufpr-prpi";
import { publicationIssue } from "@/lib/ingestion/publication";
import type {OfficialSource} from "@/lib/ingestion/types";
const source={id:"ufpr-prpi-editais",active:true,institutionName:"Universidade Federal do Paraná",extractionMode:"html",allowedDomains:["ufpr.br"],allowedPathPrefixes:["/"]} as unknown as OfficialSource;
const text="Universidade Federal do Paraná. Edital nº 28/2026 – UPAI/NIT/PRPI, destinado à seleção de dois bolsistas Técnico II (nível superior) para atuação em atividades relacionadas ao empreendedorismo e à inovação. Bolsa mensal de R$ 2.500,00, com vigência de 14 meses, conforme as condições estabelecidas no edital. A carga horária será de 40 horas semanais. Profissionais com formação superior em qualquer área do conhecimento, que possuam vínculo atual com uma instituição pública de ensino superior, não tenham vínculo empregatício celetista e atendam aos demais requisitos previstos no edital. As inscrições deverão ser realizadas entre os dias 21 de dezembro de 2026 e 31 de janeiro de 2027, exclusivamente por meio de formulário eletrônico. Resultado em 11 de fevereiro de 2027.";
const within=new Date("2026-12-27T12:00Z");
const input={source,url:PRPI_28,text};
it("keeps the application deadline separate from results and checks official evidence",()=>{
  const c=normalizePrpi28(input,within)!;
  expect(c.deadlineAt).toBe("2027-01-31");
  expect(c.opportunityStatus).toBe("open");
  expect(publicationIssue(c,source,within)).toBeNull();
  expect(normalizePrpi28(input,new Date("2027-02-01T03:01Z"))?.opportunityStatus).toBe("closed");
});
it("preserves cancellation and refuses changed terms or a different source",()=>{
  expect(normalizePrpi28({...input,text:text+" Inscrições canceladas."},within)?.opportunityStatus).toBe("cancelled");
  for(const t of ["2.500,00","31 de janeiro","28/2026","não tenham"])expect(normalizePrpi28({...input,text:text.replace(t,"")},within)).toBeNull();
  expect(normalizePrpi28({...input,url:PRPI_28+"outro/"},within)).toBeNull();
  expect(normalizePrpi28({...input,text:text+" Prorrogação do prazo."},within)).toBeNull();
});

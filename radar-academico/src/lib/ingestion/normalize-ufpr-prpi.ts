import { normalizeBrazilianLocation } from "@/lib/location";
import crypto from "node:crypto";
import { confirmedTerminalStatus } from "./publication";
import { detectSuspension } from "./detect-suspension";
import { detectRetification } from "./detect-retification";
import type { OfficialSource, OpportunityCandidate } from "./types";

export const PRPI_28 = "https://ufpr.br/prpi/blog/2026/12/21/processo-seletivo-para-bolsistas-de-nivel-superior-para-atuar-na-area-de-empreendedorismo-e-inovacao/";

// The listing uses its URL as anchor text. Only details on the dated PRPI page count.
export function normalizePrpi28(input: {source:OfficialSource; text:string; url:string}, now=new Date()): OpportunityCandidate|null {
  if (input.source.id!=="ufpr-prpi-editais" || input.url!==PRPI_28) return null;
  const region=normalizeBrazilianLocation(input.source.location??{});
  if (region.status==="invalid") return null;
  const text=input.text.normalize("NFC").replace(/\s+/g," ").trim();
  const call=/Edital nº 28\/2026 [–—-] UPAI\/NIT\/PRPI.{0,90}dois bolsistas Técnico II \(nível superior\).{0,90}empreendedorismo e (?:à )?inovação/i.exec(text);
  const pay=/bolsa mensal de R\$\s*2\.500,00, com vigência de 14 meses.{0,120}carga horária será de 40 horas semanais/i.exec(text);
  const eligible=/profissionais com formação superior em qualquer área do conhecimento, que possuam vínculo atual com uma instituição pública de ensino superior, não tenham vínculo empregatício celetista e atendam aos demais requisitos previstos no edital/i.exec(text);
  const period=/inscrições deverão ser realizadas entre os dias 21 de dezembro de 2026 e 31 de janeiro de 2027, exclusivamente por meio de formulário eletrônico/i.exec(text);
  if (!call || !pay || !eligible || !period || !/Universidade Federal do Paraná/i.test(text)) return null;
  const title="UFPR — duas bolsas Técnico II em empreendedorismo e inovação (Edital 28/2026)";
  const terminal=confirmedTerminalStatus(text,title,now)??detectSuspension(text);
  if (!terminal && (detectRetification(text) || /(?:inscriç(?:ão|ões)|prazo).{0,55}(?:prorrog|alterad)|prorrogação (?:do prazo|das inscrições)/i.test(text))) return null;
  const day=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
  const evidence=(excerpt:string)=>({source_url:input.url,excerpt});
  return {
    officialSourceId:input.source.id, sourcePageUrl:input.url, institution:input.source.institutionName, title,
    applicantType:"graduate_professional", applicationRoute:"direct_application", benefitType:"academic_scholarship",
    countryCode:"BR", stateCode:region.location.stateCode, cityName:region.location.cityName,
    isCourse:false, nationallyEligible:false, categories:["bolsas"],
    deadlineAt:"2027-01-31", deadlinePrecision:"date_only",
    reviewStatus:"needs_information", opportunityStatus:terminal??(day<"2026-12-21"?"upcoming":day>"2027-01-31"?"closed":"open"),
    requirementsText:"Graduação em qualquer área, vínculo atual com instituição pública de ensino superior e ausência de vínculo empregatício celetista. Confira os demais requisitos no edital. Inscrição por formulário eletrônico.",
    amountText:"R$ 2.500 por mês durante 14 meses, com carga de 40 horas semanais.",
    evidenceJson:{title:evidence(call[0]),deadline_at:evidence(period[0]),opportunity_status:evidence(period[0]),
      application_route:evidence(period[0]),requirements:evidence(eligible[0]),amount:evidence(pay[0])},
    extractionMethod:input.source.extractionMode,
    contentHash:crypto.createHash("sha256").update("ufpr-prpi-28-v1\n"+text).digest("hex"),
    hasRetification:Boolean(detectRetification(text)),
  };
}

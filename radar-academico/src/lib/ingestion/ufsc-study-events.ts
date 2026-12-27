import {createHash} from 'node:crypto';
import * as cheerio from 'cheerio';
import type {OfficialSource,OpportunityCandidate} from './types';
import {auditedUfscPage, EFA_2027} from './ufsc-discovery-policy';
import {confirmedTerminalStatus} from './publication';

export const CIIA_2027='https://noticias.ufsc.br/2026/12/ufsc-sediara-em-junho-evento-internacional-sobre-ia-no-ensino-superior-inscricoes-abrem-em-1o-de-janeiro/';
export function ufscStudyEvent(html:string,source:OfficialSource,now=new Date()):{candidate:OpportunityCandidate}|{reason:string}|undefined{
  const url=source.baseUrl;
  if(url!==CIIA_2027 && url!==EFA_2027)return;
  if(!auditedUfscPage(source)||!source.active||!source.categories.includes('eventos'))return {reason:'source_authority_unverified'};
  const $=cheerio.load(html);
  $('script,style,nav,footer,aside,noscript,[hidden],[aria-hidden="true"]').remove();
  const ai=url===CIIA_2027;
  const body=ai?$('article').first():$('body');
  const text=body.text().normalize('NFC').replace(/\s+/g,' ').trim();
  const name=ai?'I Congresso Internacional de Inteligência Artificial no Ensino Superior':'XIII Encontro de Física e Astronomia';
  if(!text.includes(name)&&!( !ai&&$('title').text().includes(name)))return {reason:'detail_layout_unrecognized'};
  const dateProof=(ai?/entre 1º de janeiro e 13 de maio de 2027 as inscrições para o I Congresso Internacional de Inteligência Artificial no Ensino Superior \(CIIA-ES 2027\)/i:/Inscrições\s*Até\s*15\/03\/2027/i).exec(text)?.[0];
  const eventProof=(ai?/entre 14 e 16 de junho, na Universidade Federal de Santa Catarina \(UFSC\)/i:/15 a 19 de março de 2027/i).exec(text)?.[0];
  if(!dateProof || !eventProof)return {reason:'invalid_deadline'};
  const link=ai?'https://ciiaes.ufsc.br/inscricao':url+'#inscricao';
  const linked=body.find('a[href]').toArray().some(el=>{
    try{return new URL($(el).attr('href')!,url).href.replace(/\/$/,'')===link;}catch{return false;}
  });
  if(!linked)return {reason:'application_route_unconfirmed'};
  const cost=(ai?/R\$ 180,00 para estudantes, R\$ 280,00 para técnicos-administrativos e R\$ 500,00 para docentes e dirigentes/i:/Presencial e gratuito/i).exec(text)?.[0];
  if(!cost || (ai?!text.includes('professores, estudantes, servidores técnico-administrativos e dirigentes'):!text.includes('Campus Trindade, UFSC')))return {reason:'missing_evidence'};
  if(confirmedTerminalStatus(text,name)||/cancelad[oa]|adiad[oa]|inscrições (?:estão )?(?:encerradas|suspensas)|prazo prorrogado/i.test(text))return {reason:'status_unconfirmed'};
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
  const end=ai?'2027-05-13':'2027-03-15',start=ai?'2027-06-14':'2027-03-15';
  const title=name+' — UFSC 2027';
  const proof=(excerpt:string)=>({source_url:url,excerpt});
  return {candidate:{officialSourceId:source.id,title,institution:'Universidade Federal de Santa Catarina',sourcePageUrl:url,
    applicationUrl:ai?link:url,applicantType:'mixed',applicationRoute:'direct_application',benefitType:'other',categories:['eventos'],
    nationallyEligible:false,isCourse:false,countryCode:'BR',stateCode:'SC',cityName:ai?null:'Florianópolis',geographicScopeKind:ai?'state':'city',
    eventStartsAt:start,deadlineAt:end,deadlinePrecision:'date_only',reviewStatus:'needs_information',
    opportunityStatus:today>end||today>=start?'closed':ai&&today<'2027-01-01'?'upcoming':'open',
    requirementsText:ai?'Para professores, estudantes, técnicos e dirigentes do ensino superior ligados ao tema. Inscrições de 1º de janeiro a 13 de maio de 2027. Congresso de 14 a 16 de junho na UFSC.':'Encontro presencial no Campus Trindade da UFSC, de 15 a 19 de março de 2027. Consulte na página do evento o prazo específico para submissão de trabalhos.',
    amountText:cost,extractionMethod:'html',contentHash:createHash('sha256').update(['ufsc-event-2027',url,text].join('\n')).digest('hex'),
    evidenceJson:{deadline_at:proof(dateProof),opportunity_status:proof(dateProof),registration_availability:proof(dateProof),event_start:proof(eventProof),amount:proof(cost),application_route:proof(link)},
    discovery:{primaryType:'eventos',areas:ai?['tecnologia']:[],editions:[{id:ai?'ciia-es-2027':'efa-2027',name,stages:[
      {id:'registration',kind:'registration',name:'Fim das inscrições',start:end,sourceUrl:url,checkedAt:now.toISOString()},
      {id:'event',kind:'event',name:'Realização',start,end:ai?'2027-06-16':'2027-03-19',sourceUrl:url,checkedAt:now.toISOString()}
    ]}]}
  }};
}

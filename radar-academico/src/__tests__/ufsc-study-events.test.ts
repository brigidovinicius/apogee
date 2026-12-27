import {createHash} from 'node:crypto';
import {expect,it} from 'vitest';
import {ufscStudyEvent,CIIA_2027} from '@/lib/ingestion/ufsc-study-events';
import {EFA_2027,auditedUfscChild} from '@/lib/ingestion/ufsc-discovery-policy';
import type {OfficialSource} from '@/lib/ingestion/types';
const parent={target_id:'xlsx-20261014-001-ufsc',target_organizer:'UFSC',target_official_url:'https://noticias.ufsc.br'};
function getSource(url:string){return {baseUrl:url,id:'auto-page-'+createHash('sha256').update(url).digest('hex').slice(0,32),active:true,
  institutionName:'UFSC',notes:'radar:discovery-page:v1; target=xlsx-20261014-001-ufsc; authority=https://noticias.ufsc.br',categories:['eventos']} as OfficialSource;}
const page='<title>XIII Encontro de Física e Astronomia</title><main>Campus Trindade, UFSC Presencial e gratuito Inscrições Até 15/03/2027. Evento de 15 a 19 de março de 2027. <a href="#inscricao">Fazer Inscrição</a></main>';
const now=new Date('2026-12-26T18:00:00Z');
it('restricts the institutional exception to the linked edition',()=>{
 expect(auditedUfscChild({...parent,url:EFA_2027})).toBe(true);
 expect(auditedUfscChild({...parent,url:EFA_2027+'other'})).toBe(false);
 expect(auditedUfscChild({...parent,url:EFA_2027.replace('2027','2028')})).toBe(false);
 expect(auditedUfscChild({...parent,url:EFA_2027,target_organizer:'other'})).toBe(false);
});
it('requires the explicit registration deadline and route, even if the event date is present',()=>{
 const src=getSource(EFA_2027);
 expect(ufscStudyEvent(page,src,now)).toMatchObject({candidate:{deadlineAt:'2027-03-15',eventStartsAt:'2027-03-15',opportunityStatus:'open'}});
 expect(ufscStudyEvent(page.replace('15/03/2027','15/03/2028'),src,now)).toEqual({reason:'invalid_deadline'});
 expect(ufscStudyEvent(page.replace('#inscricao','#outro'),src,now)).toEqual({reason:'application_route_unconfirmed'});
 expect(ufscStudyEvent(page+' Inscrições suspensas',src,now)).toHaveProperty('reason');
 expect(ufscStudyEvent(page,src,new Date('2027-03-16T12:00Z'))).toMatchObject({candidate:{opportunityStatus:'closed'}});
 expect(ufscStudyEvent(page,{...src,notes:''},now)).toEqual({reason:'source_authority_unverified'});
 expect(ufscStudyEvent(page,getSource(CIIA_2027),now)).toHaveProperty('reason');
});

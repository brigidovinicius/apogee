import { MemberPageHero } from "@/components/members/member-page-hero";
import {collectionsEnabled} from "@/lib/opportunities/collections";
import { CalendarSaveProvider } from "@/components/opportunities/save-opportunity";
import { calendarSaveState } from "@/lib/opportunities/personal-calendar";
import { calendarReturnPath } from "@/lib/opportunities/calendar-navigation";
import Link from "next/link";
import { GoogleCalendar } from "@/components/opportunities/google-calendar";
import { googleCalendarStatus } from "@/lib/opportunities/google-calendar-store";
import { requireCalendarMember,savedOpportunities } from "@/lib/opportunities/personal-calendar";
import { listRadarOpportunities } from "@/lib/opportunities/radar-client";
import { CalendarView } from "@/components/opportunities/calendar-view";
import { CalendarFilters } from "@/components/opportunities/calendar-filters";
import { readCalendarFilters,filterCalendarItems,calendarFilterQuery } from "@/lib/opportunities/calendar-filters";
import { listSavedCalendarFilters } from "@/lib/opportunities/saved-calendar-filters";
import { saveCalendarFilter,deleteCalendarFilter } from "./filter-actions";
import { MemberWorkspace } from "@/components/members/member-workspace";
import { calendarPagePreview } from "@/components/members/member-page-access";
import { toggleSaved } from "./actions";
import styles from "@/components/opportunities/calendar.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Meu calendário | Apogee",robots:{index:false,follow:false}};
export default async function MyCalendarPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const query=await searchParams;
  const returnTo=calendarReturnPath("/membros/meu-calendario?"+new URLSearchParams(Object.entries(query).flatMap(([k,v])=>typeof v==="string"?[[k,v]]:[])));
  const preview = await calendarPagePreview("calendario", returnTo);
  if (preview) return preview;
  const member=await requireCalendarMember(returnTo);
  const googleStatus=await googleCalendarStatus(member.id);
  const paramsQuery=new URLSearchParams(Object.entries(query).flatMap(([k,v])=>typeof v==="string"?[[k,v]]:[]));
  const filters=readCalendarFilters(paramsQuery);
  const presets=await listSavedCalendarFilters(member.id);
  const catalogue=query.catalogo==="1";
  const saved=await savedOpportunities(member.id);
  const live=await listRadarOpportunities(true).catch(() => null);
  const active=saved.filter(s=>!s.removedAt);
  const source = (live ?? []).filter(item => catalogue || active.some(entry => entry.id === item.id));
  const items=filterCalendarItems(source,filters);
  const saveState=await calendarSaveState(items.map(item=>item.id),returnTo);
  return <MemberWorkspace member={member} current="calendario"><div className={styles.page}><div className={styles.main}>
    <MemberPageHero area="calendario" title="Meu calendário" summary="Acompanhe as datas e os prazos que você salvou no Radar."><Link href="/calendarios" data-ap-button="secondary">Explorar calendários</Link></MemberPageHero>
    <details data-agenda-google="" className={styles.integration} open={Boolean(query.google || query.integracao === "google" || googleStatus.error)}>
      <summary data-ap-button="secondary">Google Agenda</summary>
      <GoogleCalendar status={googleStatus} result={typeof query.google==="string"?query.google:undefined} returnTo={returnTo}/>
    </details>
    <nav className={styles.origins} aria-label="Origem do calendário">
      <Link aria-current={!catalogue ? "page" : undefined} data-ap-button={!catalogue ? "primary" : "secondary"} className={styles.action} href="/membros/meu-calendario">Minhas oportunidades salvas</Link>
      <Link aria-current={catalogue ? "page" : undefined} data-ap-button={catalogue ? "primary" : "secondary"} className={styles.action} href="/membros/meu-calendario?catalogo=1">Explorar catálogo com filtros</Link>
      {collectionsEnabled()&&<Link className={styles.action} data-ap-button="secondary" href="/membros/colecoes">Minhas coleções</Link>}
    </nav>
    {!live ? <section className={styles.empty}>
      <h2 role="alert">Não foi possível atualizar as datas</h2>
      <p>Suas oportunidades continuam salvas. Tente carregar as próximas etapas novamente.</p>
      <a href={returnTo} data-ap-button="primary">Tentar novamente</a>
    </section> : <>
    <details data-agenda-filters="" className={styles.tools} open={Boolean(catalogue || query.filtro || calendarFilterQuery(paramsQuery))}>
      <summary data-ap-button="secondary">Filtros e combinações salvas ({presets.length})</summary>
      <h2>Minhas combinações de filtros</h2>
    {presets.length?<ul data-agenda-presets="" className={styles.savedFilters}>{presets.map(p=><li key={p.id}><Link href={'/membros/meu-calendario?catalogo=1&'+p.query}>{p.name}</Link><form action={deleteCalendarFilter}><input type="hidden" name="id" value={p.id}/><button data-ap-button="secondary" type="submit" aria-label={'Remover filtro '+p.name}>Remover</button></form></li>)}</ul>:<p>Nenhuma combinação salva.</p>}
    {query.filtro&&<p role="status">{query.filtro==='salvo'?'Combinação salva.':'Não foi possível salvar. Use um nome de até 80 caracteres e mantenha até 20 combinações.'}</p>}
    <CalendarFilters filters={filters} items={source} path="/membros/meu-calendario" hidden={catalogue?{catalogo:'1'}:{}}/>
    <form data-agenda-preset="" action={saveCalendarFilter} className={styles.filters}><input type="hidden" name="filters" value={calendarFilterQuery(paramsQuery)}/><label>Nome da combinação<input name="name" maxLength={80} required placeholder="Ex.: Astronomia online"/></label><button data-ap-button="secondary" type="submit">Salvar combinação</button></form>
    </details>
    <CalendarSaveProvider key={JSON.stringify([returnTo,saveState])} state={saveState} returnTo={returnTo}><CalendarView items={items} filters={filters} query={paramsQuery.toString()}/></CalendarSaveProvider>
    {catalogue&&<p>Salve diretamente nas etapas da agenda. Se o Google Agenda estiver conectado, as oportunidades salvas serão sincronizadas.</p>}
    </>}
    <h2>Oportunidades salvas</h2>{active.length ? <ul>{active.map(s=><li key={s.id}>{s.snapshot.title}{live && !live.some(i=>i.id===s.id)?" · Sem próximas etapas disponíveis":""}<form data-agenda-remove="" action={toggleSaved.bind(null,s.id,true)}><button type="submit" data-ap-button="secondary" className={styles.action}>Remover</button></form></li>)}</ul>:<p>Explore o catálogo e use Salvar na minha agenda.</p>}
  </div></div></MemberWorkspace>;
}

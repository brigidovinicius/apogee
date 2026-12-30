import { eventTiming, PATH as outOfOfficePath } from "@/lib/eventos/out-of-office/event";
import { cache } from "react";
import { CalendarList } from "@/components/opportunities/calendar-list";
import { calendarIntro, nextRegistrations } from "@/lib/opportunities/editorial";
import { CalendarSaveProvider } from "@/components/opportunities/save-opportunity";
import { calendarSaveState } from "@/lib/opportunities/personal-calendar";
import { calendarReturnPath } from "@/lib/opportunities/calendar-navigation";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { CalendarView } from "@/components/opportunities/calendar-view";
import { CalendarFilters } from "@/components/opportunities/calendar-filters";
import { readCalendarFilters,filterCalendarItems,calendarFilterQuery } from "@/lib/opportunities/calendar-filters";
import { CALENDARS } from "@/lib/opportunities/discovery";
import { listRadarOpportunities } from "@/lib/opportunities/radar-client";
import { opportunityCardData } from "@/lib/opportunities/card-data";
import styles from "@/components/opportunities/calendar.module.css";
export const dynamic = "force-dynamic";
type Props = { params:Promise<{slug:string}>;searchParams:Promise<Record<string,string|string[]|undefined>> };
const catalogue = cache(() => listRadarOpportunities(true).catch(() => null));
export async function generateMetadata({params}:Props) {
  const {slug}=await params;const entry=CALENDARS.find(c=>c.slug===slug);
  const intro = calendarIntro(slug, slug === "olimpiadas-cientificas" ? await catalogue() : null);
  return entry ? {title:intro?.title ?? `${entry.name} | Calendários Apogee`,description:intro?.description ?? entry.description,alternates:{canonical:`/calendarios/${slug}`}} : {};
}
export default async function CalendarPage({params,searchParams}:Props) {
  const {slug}=await params,query=await searchParams;
  const calendar=CALENDARS.find(c=>c.slug===slug);if(!calendar)notFound();
  const paramsQuery=new URLSearchParams(Object.entries(query).flatMap(([k,v])=>typeof v==="string"?[[k,v]]:[]));
  paramsQuery.set("calendario",slug);
  const filters=readCalendarFilters(paramsQuery);
  const items=await catalogue();
  const visible=items?filterCalendarItems(items,filters).map(opportunityCardData):null;
  const next = visible && slug === "olimpiadas-cientificas" && filters.view === "list" ? nextRegistrations(visible, filters) : [];
  const event = eventTiming();
  const cosmo = slug === "hackathons" && visible && nextRegistrations(visible, filters).some(({item: i}) =>
    i.id === "radar-967307a5-e163-43f0-be57-f9e1ee20526f" && i.title.includes("Cosmo Hacks 2026") &&
    i.opportunityStatus === "open" && i.deadline === "2027-01-18" && i.deadlineAt && Date.parse(i.deadlineAt) === Date.parse("2027-01-18T19:00:00-03:00"));
  const returnTo=calendarReturnPath('/calendarios/'+slug+'?'+paramsQuery);
  const saveState=await calendarSaveState(visible?.map(item=>item.id)??[],returnTo);
  return <div className={styles.page}><SiteHeader current="opportunities"/><main data-journey-page="P006" id="experiencia" tabIndex={-1} className={styles.main}>
    <div className={styles.hero}><Link data-ap-button="secondary" href="/calendarios">← Todos os calendários</Link><h1>{calendar.name}</h1><p>{calendarIntro(slug, items)?.description ?? calendar.description}</p>
      {slug === "hackathons" && <>
        {cosmo && <p><strong>Cosmo Hacks 2026.</strong> Estudantes a partir de 13 anos podem participar online, individualmente ou em equipes de até quatro pessoas. A construção começa em 19/12/2026. Inscrição e entrega terminam em 18/01/2027 às 19h de Brasília. Prepare um repositório público e um vídeo de dois a três minutos.</p>}
        {visible?.length === 1 && <p>Há um desafio nesta seleção. Você pode começar pelo guia abaixo.</p>}
        <Link href="/guias/prototipo-hackathon-ia">Como montar e demonstrar um protótipo com IA</Link>
      </>}
      {slug === "eventos" && <>
        <h2>Encontros da Apogee</h2>
        <p><Link href={outOfOfficePath}>Out of Office</Link> · Florianópolis, 18/12/2026. {event.past ? "Consulte a programação do encontro realizado." : event.open ? "Confira a programação e os ingressos do encontro." : "Inscrições encerradas."}</p>
        <p><Link href="/evento-openai">Codex Community</Link> tem inscrição própria, independente da assinatura.</p>
        <h2>Eventos de outros organizadores</h2>
        <p>Abra a ficha para conferir o formulário oficial de cada evento.</p>
      </>}
    </div>
    <CalendarSaveProvider key={JSON.stringify([returnTo,saveState])} state={saveState} returnTo={returnTo}>
    {next.length > 0 && <section aria-labelledby="proximas-inscricoes">
      <a data-ap-button="secondary" className={styles.action} href="#todas-as-etapas">Ir aos filtros</a>
      <h2 id="proximas-inscricoes">Próximos prazos de inscrição</h2>
      <p>Ao salvar uma olimpíada, você acompanha todas as etapas confirmadas. A inscrição é feita com o organizador.</p>
      <CalendarList items={[]} entries={next} />
    </section>}
    <div id="todas-as-etapas">
    {next.length > 0 && <h2>Todas as etapas</h2>}
    {items&&<CalendarFilters filters={filters} items={items} path={`/calendarios/${slug}`} hidden={{calendario:slug}}/>}
    <Link data-ap-button="secondary" className={styles.action} href={`/membros/meu-calendario?catalogo=1&${calendarFilterQuery(paramsQuery)}`}>Salvar esta combinação na minha conta</Link>
    {visible ? <CalendarView items={visible} filters={filters} path={"/calendarios/"+slug} query={paramsQuery.toString()}/> : <p role="alert">Calendário temporariamente indisponível.</p>}
    </div>
    </CalendarSaveProvider>
  </main><SiteFooter/></div>;
}

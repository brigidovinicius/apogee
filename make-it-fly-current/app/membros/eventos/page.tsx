import { MemberPageHero } from "@/components/members/member-page-hero";
import { MemberWorkspace } from "@/components/members/member-workspace";
import shared from "@/components/members/members.module.css";
import styles from "@/components/eventos/eventos.module.css";
import { requireSignedInMember } from "@/lib/members/dal";
import { EVENTS_PATH, mediaEvents, upcomingEvents } from "@/lib/eventos/catalogo";
import { PATH, PLACE, eventTiming } from "@/lib/eventos/out-of-office/event";

export const metadata = { title: "Eventos" };

export default async function EventsPage() {
  const member = await requireSignedInMember(EVENTS_PATH);
  const { open, past } = eventTiming();
  const events = !past ? [{
    slug:"out-of-office", title:"OUT OF OFFICE", location:PLACE,
    dateLabel:"18 de dezembro de 2026 · 10h às 22h", registration:PATH
  }, ...upcomingEvents] : upcomingEvents;
  return <MemberWorkspace member={member} current="eventos">
    <div className={`${shared.container} ${styles.page}`}>
      <MemberPageHero area="eventos" title="Eventos" summary="Acompanhe os próximos encontros e acesse as mídias dos eventos anteriores." />
      <section className={styles.section} aria-labelledby="proximos">
        <h2 id="proximos" data-ap-title="">Próximos eventos</h2>
        {events.length ? <div className={styles.cards}>{events.map(event =>
          <article data-ap-card="" className={styles.panel} key={event.slug}>
            <h3>{event.title}</h3><p>{event.dateLabel} · {event.location}</p>
            <a href={event.registration} data-ap-button="primary">{event.registration===PATH ? (open ? "Ver ingresso" : "Ver programação") : "Inscrever-se"}</a>
          </article>)}</div> : <div className={styles.agendaEmpty}>
          <p>Ainda não há novos eventos anunciados.</p>
          {mediaEvents.length > 0 && <a href="#midias">Ver mídias dos eventos anteriores</a>}
        </div>}
      </section>
      <section className={styles.section} aria-labelledby="midias">
        <h2 id="midias" data-ap-title="" tabIndex={-1}>Mídias dos eventos</h2>
        <div className={styles.cards}>{mediaEvents.map(event => <article data-ap-card="" className={styles.panel} key={event.slug}>
          <h3>{event.title}</h3>
          <p className={styles.eventMeta}><time dateTime={event.startsAt}>{event.dateLabel}</time><span>{event.location}</span></p>
          {/* A captura depende da política de câmera enviada com o documento. */}
          <a href={`${EVENTS_PATH}/${event.slug}`} data-ap-button="primary">Abrir mídias do evento</a>
        </article>)}</div>
      </section>
    </div>
  </MemberWorkspace>;
}

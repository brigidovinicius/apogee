import { CalendarDays, MapPin } from "lucide-react";
import { MemberPageHero } from "@/components/members/member-page-hero";
import { MemberWorkspace } from "@/components/members/member-workspace";
import shared from "@/components/members/members.module.css";
import styles from "@/components/eventos/eventos.module.css";
import { requireSignedInMember } from "@/lib/members/dal";
import { EVENTS_PATH, mediaEvents, OUT_OF_OFFICE, upcomingEvents } from "@/lib/eventos/catalogo";
import { PATH, PLACE, eventTiming } from "@/lib/eventos/out-of-office/event";

export const metadata = { title: "Eventos" };

function EventMediaLink({ slug, title }: { slug: string; title: string }) {
  // A política de câmera de cada álbum exige navegação de documento.
  return <a aria-label={"Abrir mídias do evento · " + title} href={`${EVENTS_PATH}/${slug}`} data-ap-button="primary">Abrir mídias do evento</a>;
}

export default async function EventsPage() {
  const member = await requireSignedInMember(EVENTS_PATH);
  const { open, past } = eventTiming();
  const albums = mediaEvents.filter(event => event !== OUT_OF_OFFICE || past);
  const events = !past ? [{
    slug:OUT_OF_OFFICE.slug, title:OUT_OF_OFFICE.title, location:PLACE,
    dateLabel:"18 de dezembro de 2026 · 10h às 22h", registration:PATH
  }, ...upcomingEvents] : upcomingEvents;
  return <MemberWorkspace member={member} current="eventos">
    <div className={`${shared.container} ${styles.page}`}>
      <MemberPageHero area="eventos" title="Eventos" summary="Acompanhe os próximos encontros e acesse fotos e vídeos dos eventos." />
      <section className={styles.section} aria-labelledby="proximos">
        <h2 id="proximos" data-ap-title="">{!open && !past ? "Evento de hoje" : "Próximos eventos"}</h2>
        {events.length ? <div className={styles.cards}>{events.map(event =>
          <article data-ap-card="" className={styles.panel} key={event.slug}>
            <h3>{event.title}</h3><p>{event.dateLabel} · {event.location}</p>
            {event.slug === OUT_OF_OFFICE.slug && !open
              ? <EventMediaLink slug={event.slug} title={event.title} />
              : <a href={event.registration} data-ap-button="primary">{event.slug === OUT_OF_OFFICE.slug ? "Ver ingresso" : "Inscrever-se"}</a>}
          </article>)}</div> : <div className={styles.agendaEmpty}>
          <p>Ainda não há novos eventos anunciados.</p>
          {albums.length > 0 && <a href="#midias" data-ap-button="secondary">Ver mídias dos eventos anteriores</a>}
        </div>}
      </section>
      <section className={styles.section} aria-labelledby="midias">
        <h2 id="midias" data-ap-title="" tabIndex={-1}>Mídias dos eventos</h2>
        <div className={styles.cards}>{albums.map(event => <article data-ap-card="" className={styles.panel} key={event.slug}>
          <h3>{event.title}</h3>
          <p className={styles.eventMeta}><time dateTime={event.startsAt}><CalendarDays size={17} aria-hidden="true" />{event.dateLabel}</time>
            <span><MapPin size={17} aria-hidden="true" />{event.location}</span></p>
          <div className={styles.actions}>
            <EventMediaLink slug={event.slug} title={event.title} />
            {event === OUT_OF_OFFICE && <a href={`${EVENTS_PATH}/${event.slug}#minhas-fotos`} data-ap-button="secondary">
              Minhas fotos e andamento
            </a>}
          </div>
        </article>)}</div>
      </section>
    </div>
  </MemberWorkspace>;
}

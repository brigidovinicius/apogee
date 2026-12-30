import { ActivityActions } from "@/components/members/activity-actions";
import { notFound } from "next/navigation";
import { VideosDoEvento } from "@/components/eventos/videos-do-evento";
import { officeVideos } from "@/lib/eventos/videos";
import { FotosDoEvento } from "@/components/eventos/fotos-do-evento";
import styles from "@/components/eventos/eventos.module.css";
import { MemberWorkspace } from "@/components/members/member-workspace";
import shared from "@/components/members/members.module.css";
import { requireSignedInMember } from "@/lib/members/dal";
import { EVENTS_PATH, mediaEvents, OUT_OF_OFFICE, VIDEO_API, WORKSHOP, WORKSHOP_REFERENCES_PATH } from "@/lib/eventos/catalogo";
import { albumConfig, canAccessAlbum, readAlbum } from "@/lib/eventos/fotos";

type EventProps = { params: Promise<{ slug: string }> };

async function mediaEvent(params: EventProps["params"]) {
  const { slug } = await params;
  return mediaEvents.find(event => event.slug === slug) ?? notFound();
}

export async function generateMetadata({ params }: EventProps) {
  const event = await mediaEvent(params);
  return { title: event.title, referrer: "no-referrer" as const };
}

export default async function EventMediaPage({ params }: EventProps) {
  const event = await mediaEvent(params);
  const member = await requireSignedInMember(`${EVENTS_PATH}/${event.slug}`, { allowRadarSetup: event === OUT_OF_OFFICE });
  const workshop = event === WORKSHOP;
  const config = albumConfig(event.slug);
  const permitted = config ? canAccessAlbum(member.id, config) : false;
  const album = permitted && config ? await readAlbum(config).catch(() => null) : null;
  const videos = album && event === OUT_OF_OFFICE ? await officeVideos() : [];
  const expires = album?.expires ? new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "long", timeStyle: "short", timeZone: "America/Sao_Paulo",
  }).format(album.expires * 1000) : null;

  return <MemberWorkspace member={member} current="eventos">
    <div data-journey-page="P047" className={`${shared.container} ${styles.page}`}>
      <header className={styles.section}>
        <a href={EVENTS_PATH} data-ap-button="secondary" className={styles.support}>Voltar para Eventos</a>
        <h1 className={shared.title}>{event.title}</h1>
        <p className={styles.meta}><time dateTime={event.startsAt}>{event.dateLabel}</time> · {event.location}</p>
        {workshop && member.role === "admin" && config?.selfie && <a href={WORKSHOP_REFERENCES_PATH} data-ap-button="secondary" className={styles.support}>
          Gerenciar marcações autorizadas
        </a>}
      </header>
      {workshop && <ActivityActions userId={member.id} />}
      {workshop && album && <p className={styles.meta}>Gestores verificados da Apogee podem consultar as fotos salvas na sua conta, inclusive as encontradas pela busca. Cada acesso fica registrado.</p>}
      {album ? <FotosDoEvento key={event.slug} eventSlug={event.slug} album={album.photos} browse={album.browse} expires={expires} selfieEnabled={config?.selfie === true}>
        {videos.length > 0 && <VideosDoEvento videos={videos} />}
      </FotosDoEvento> :
        <section data-ap-card="" className={styles.panel} aria-labelledby="fotos">
          <h2 id="fotos" data-ap-title="">Fotos do evento</h2>
          <p>{permitted ? "O álbum está indisponível no momento." : "O álbum ainda não está disponível para sua conta."}</p>
        </section>}
      {workshop && <section data-ap-card="" className={styles.panel} aria-labelledby="videos">
        <h2 id="videos" data-ap-title="">Vídeos do evento</h2>
        <div className={styles.actions}>
          <a href={WORKSHOP.recording} data-ap-button="secondary">Assistir à gravação</a>
          {album?.video && <a href={VIDEO_API} data-ap-button="primary" download>Baixar vídeo do workshop</a>}
        </div>
        {!album?.video && <p>Download de vídeo indisponível.</p>}
      </section>}
      {workshop && <a data-ap-button="secondary" className={styles.support} href="mailto:contato@apogee.community?subject=Excluir%20foto%20do%20Workshop%20Codex">
        Solicitar exclusão de fotos ou dados do álbum
      </a>}
    </div>
  </MemberWorkspace>;
}

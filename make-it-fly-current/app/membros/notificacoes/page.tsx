import Link from "next/link";
import { Settings2 } from "lucide-react";
import { MemberWorkspace } from "@/components/members/member-workspace";
import { officeSearch } from "@/lib/eventos/busca";
import { OUT_OF_OFFICE_PHOTOS, searchMessage } from "@/lib/eventos/catalogo";
import { requireSignedInMember } from "@/lib/members/dal";
import { PROFILE_PREFERENCES } from "@/lib/opportunities/radar-preferences";
import { memberInbox } from "@/lib/recommendations/inbox";
import { NOTIFICATIONS, NOTIFICATION_SETTINGS } from "@/lib/recommendations/types";
import { NotificationList } from "./notification-list";
import styles from "./notifications.module.css";

export const metadata = { title: "Notificações", robots: { index: false, follow: false } };

export default async function NotificationsPage() {
  const member = await requireSignedInMember(NOTIFICATIONS);
  const [inbox, search] = await Promise.all([
    memberInbox(member.id).catch(() => null), officeSearch(member.id).catch(() => null),
  ]);
  const photoNotice = search && search.state !== "idle" && (search.unread || search.state === "queued" || search.state === "processing");
  return <MemberWorkspace member={member} current="notificacoes" showProfilePrompt={false}>
    <section aria-labelledby="inbox-title" className={styles.inbox}>
      <header className={styles.header}>
        <h1 id="inbox-title" data-ap-title="">Notificações</h1>
        <Link href={NOTIFICATION_SETTINGS} prefetch={false} data-ap-button="secondary">
          <Settings2 aria-hidden="true" size={17} />Preferências
        </Link>
      </header>
      {photoNotice &&
        <section className={styles.row} aria-labelledby="aviso-fotos">
          <h2 id="aviso-fotos" className={search.unread ? styles.unread : undefined}>Fotos do Out of Office</h2>
          <p>{searchMessage(search)}</p>
          <div className={styles.actions}>
            <a href={OUT_OF_OFFICE_PHOTOS.href + (search.state === "ready" && search.found ? "#minhas-fotos" : "#fotos-evento")} data-ap-button="primary">
              {search.state === "ready" && search.found ? "Ver minhas fotos" : "Abrir álbum"}
            </a>
          </div>
        </section>}
      {(!inbox || inbox.partial) && <p className={styles.notice} role="alert">
        {inbox ? "Algumas recomendações estão temporariamente indisponíveis." : "Não foi possível carregar suas notificações."}
        {" "}<a data-ap-button="primary" href={NOTIFICATIONS}>Tentar novamente</a>
      </p>}
      {inbox && (!inbox.hasProfile ? <div className={styles.empty}>
        <h2>O que você quer acompanhar?</h2>
        <p>Escolha seus interesses para receber recomendações do Radar, da Caixa de Ferramentas e de Benefícios.</p>
        <Link href={PROFILE_PREFERENCES} prefetch={false} data-ap-button="primary">Escolher interesses</Link>
      </div> : (inbox.items.length > 0 || !inbox.partial) && <>
        <details className={styles.intro}>
          <summary data-ap-disclosure="">Meu perfil e interesses</summary>
          <dl>
            {inbox.tags.profiles.length > 0 && <><dt>Como me descrevo</dt>
              <dd>{inbox.tags.profiles.map(tag => <span key={tag.id}>{tag.label}</span>)}</dd></>}
            {inbox.tags.interests.length > 0 && <><dt>Assuntos que acompanho</dt>
              <dd>{inbox.tags.interests.map(tag => <span key={tag.id}>{tag.label}</span>)}</dd></>}
            <dt>Idiomas</dt>
            <dd>{inbox.languages.length ? inbox.languages.map(label => <span key={label}>{label}</span>) :
              "Informe seus idiomas para conferir os requisitos das oportunidades."}</dd>
          </dl>
          <Link data-ap-button="secondary" prefetch={false} href={PROFILE_PREFERENCES}>Editar perfil, interesses e idiomas</Link>
        </details>
        {photoNotice && inbox.items.length > 0 && <h2>Recomendações</h2>}
        {(!photoNotice || inbox.items.length > 0) &&
          <NotificationList key={member.radarPromptSession} items={inbox.items} sessionKey={member.radarPromptSession} />}
      </>)}
    </section>
  </MemberWorkspace>;
}

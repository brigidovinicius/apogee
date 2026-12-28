import Link from "next/link";
import { MemberWorkspace } from "@/components/members/member-workspace";
import { MemberPageHero } from "@/components/members/member-page-hero";
import { requireSignedInMember } from "@/lib/members/dal";
import { activityFor, ACTIVITY_PATH } from "@/lib/members/activity";
import { opportunityDetailPath } from "@/lib/opportunities/detail-path";
import styles from "@/components/members/members.module.css";
import { updateActivity } from "./actions";

export const metadata = {title:"Favoritos e participações", robots:{index:false,follow:false}};
export default async function MyActivity() {
  const member = await requireSignedInMember(ACTIVITY_PATH);
  const { favorites, participations } = await activityFor(member.id);
  return <MemberWorkspace member={member} accountPage="atividade" current="radar"><div className={styles.container} data-radar-activity="">
    <MemberPageHero area="radar" title="Favoritos e participações" summary="Guarde oportunidades e acompanhe as participações que você informou.">
      <Link href="/membros/oportunidades" data-ap-button="secondary">Voltar ao Radar</Link>
    </MemberPageHero>
    <p>Gestores verificados da Apogee podem consultar sua atividade. Saiba mais em <Link href="/membros/perfil/radar">Perfil e interesses</Link>.</p>
    <section className={styles.section}><h2 className={styles.sectionTitle}>Favoritos</h2>
      {!favorites.length && <p>Use “Favoritar” nos detalhes de uma oportunidade.</p>}
      {favorites.map(f => <form key={f.opportunity_id} className={styles.panel} action={updateActivity.bind(null,f.opportunity_id,"","unfavorite")}>
        <p>{f.title}</p><Link data-ap-button="secondary" href={opportunityDetailPath(f.opportunity_id)} aria-label={`Abrir oportunidade ${f.title}`}>Abrir oportunidade</Link>
        <button type="submit" data-ap-button="secondary">Remover dos favoritos</button>
      </form>)}
    </section>
    <section className={styles.section}><h2 className={styles.sectionTitle}>Participações</h2>
      {!participations.length && <p>Use “Participei” nos detalhes do evento ou da oportunidade.</p>}
      {participations.map(p => <form key={p.id} className={styles.panel} action={updateActivity.bind(null,p.item_id,p.edition,"withdraw")}>
        <p>{p.title} · {p.confirmed ? "Presença confirmada pela organização" : "Participação informada por você"}</p>
        <button type="submit" data-ap-button="secondary">Retirar participação</button>
      </form>)}
    </section>
  </div></MemberWorkspace>;
}

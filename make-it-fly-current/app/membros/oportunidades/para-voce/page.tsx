import Link from "next/link";
import { MemberWorkspace } from "@/components/members/member-workspace";
import personal from "@/components/members/radar-personalization.module.css";
import styles from "@/components/members/members.module.css";
import { OpportunityCard } from "@/components/opportunities/opportunities-board";
import { RadarTabs } from "@/components/opportunities/radar-tabs";
import { requireSignedInMember } from "@/lib/members/dal";
import { opportunityCardData } from "@/lib/opportunities/card-data";
import { opportunityDetailPath } from "@/lib/opportunities/detail-path";
import { calendarSaveState } from "@/lib/opportunities/personal-calendar";
import { matchRadarProfile } from "@/lib/opportunities/profile-match";
import { listRadarOpportunities } from "@/lib/opportunities/radar-client";
import { dismissedRadarOpportunities, getRadarPreference } from "@/lib/opportunities/radar-preference-store";
import { hasRadarPersonalization, PROFILE_PREFERENCES, RADAR_FOR_YOU, RADAR_PREFERENCES } from "@/lib/opportunities/radar-preferences";
import { Recommendations } from "./recommendations";

export const metadata = { title: "Para você · Radar", robots: { index: false, follow: false } };

export default async function RadarForYouPage() {
  const member = await requireSignedInMember(RADAR_FOR_YOU);
  const preference = await getRadarPreference(member.id);
  const settings = preference && hasRadarPersonalization(preference.settings) ? preference.settings : null;
  const catalogue = settings ? await listRadarOpportunities().catch(() => null) : null;
  const matches = catalogue && settings
    ? matchRadarProfile(catalogue, settings, await dismissedRadarOpportunities(member.id)).slice(0, 12)
    : [];
  const saveState = await calendarSaveState(matches.map(({ opportunity }) => opportunity.id), RADAR_FOR_YOU);
  const fromRecommendations = new URLSearchParams({ origem: "para-voce" });

  return <MemberWorkspace member={member} current="radar">
    <div className={`${styles.container} ${personal.page}`}>
      <header data-ap-radar-hero="member" className={`${styles.pageHead} ${styles.radarHeader}`}>
        <div>
          <h1 className={styles.title}>Para você</h1>
          <p className={styles.lead}>Oportunidades do Radar que combinam com seu perfil e seus interesses.</p>
        </div>
        <div className={personal.actions}>
          {settings && <Link href={PROFILE_PREFERENCES} data-ap-button="secondary">Editar perfil e interesses</Link>}
          <Link href={RADAR_PREFERENCES} data-ap-button="secondary">Preferências de oportunidades</Link>
        </div>
      </header>
      <RadarTabs current="for-you" calendar={saveState.kind === "ready"}
        collections={saveState.kind === "ready" && Boolean(saveState.collections)} />
      {!settings ? <section className={styles.panel}>
        <h2>O que você quer encontrar?</h2>
        <p>Conte o que você estuda, faz ou acompanha para ver recomendações aqui.</p>
        <div className={personal.actions}>
          <Link href={PROFILE_PREFERENCES} data-ap-button="primary">Preencher meu perfil</Link>
          <Link href="/membros/oportunidades" data-ap-button="secondary">Explorar catálogo</Link>
        </div>
      </section> : !catalogue ? <section className={styles.panel}>
          <h2 role="alert">Recomendações temporariamente indisponíveis</h2>
          <p>Tente consultar o catálogo do Radar enquanto isso.</p>
          <Link href="/membros/oportunidades" data-ap-button="secondary">Explorar catálogo</Link>
        </section>
        : <Recommendations saveState={saveState} items={matches.map(({ opportunity, reason, checkRequirements }) => ({
          id: opportunity.id,
          title: opportunity.title,
          card: <OpportunityCard opportunity={opportunityCardData(opportunity)} inMembers
            detailHref={opportunityDetailPath(opportunity.id, fromRecommendations)}
            recommendation={<p className={personal.reason}>{reason}{checkRequirements ? " Confira os requisitos na ficha." : ""}</p>} />,
        }))} />}
    </div>
  </MemberWorkspace>;
}

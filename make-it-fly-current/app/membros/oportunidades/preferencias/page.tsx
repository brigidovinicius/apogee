import Link from "next/link";
import { MemberWorkspace } from "@/components/members/member-workspace";
import { RadarPreferencesForm } from "@/components/members/radar-preferences-form";
import personal from "@/components/members/radar-personalization.module.css";
import styles from "@/components/members/members.module.css";
import { requireSignedInMember } from "@/lib/members/dal";
import { NOTIFICATION_SETTINGS } from "@/lib/recommendations/types";
import { getRadarPreference } from "@/lib/opportunities/radar-preference-store";
import { EMPTY_RADAR_PREFERENCES, RADAR_FOR_YOU, RADAR_PREFERENCES } from "@/lib/opportunities/radar-preferences";

export const metadata = { title: "Preferências de oportunidades", robots: { index: false, follow: false } };

export default async function RadarPreferencesPage() {
  const member = await requireSignedInMember(RADAR_PREFERENCES);
  const preference = await getRadarPreference(member.id);
  return <MemberWorkspace member={member} accountPage="preferencias" current="radar" showProfilePrompt={false}>
    <div className={`${styles.container} ${personal.page}`}>
      <header className={styles.pageHead}>
        <div>
          <h1 className={styles.title}>Preferências de oportunidades</h1>
          <p className={styles.lead}>Estes filtros orientam a seleção em Para você. Ajuste os tipos de oportunidade, a modalidade e a localização. Escolha os temas em <Link href="/membros/perfil/radar">Perfil e interesses</Link>. Para escolher os avisos por e-mail, abra as <Link href={NOTIFICATION_SETTINGS}>preferências de notificações</Link>.</p>
        </div>
        <Link href={RADAR_FOR_YOU} data-ap-button="secondary">Voltar a Para você</Link>
      </header>
      <RadarPreferencesForm settings={preference?.settings ?? EMPTY_RADAR_PREFERENCES} />
    </div>
  </MemberWorkspace>;
}

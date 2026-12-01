import Link from "next/link";
import { MemberWorkspace } from "@/components/members/member-workspace";
import { RadarPreferencesForm } from "@/components/members/radar-preferences-form";
import personal from "@/components/members/radar-personalization.module.css";
import styles from "@/components/members/members.module.css";
import { requireSignedInMember } from "@/lib/members/dal";
import { radarSetupDestination } from "@/lib/members/radar-onboarding";
import { EMPTY_RADAR_PREFERENCES, missingRadarProfileFields, RADAR_FOR_YOU, RADAR_PREFERENCES } from "@/lib/opportunities/radar-preferences";
import { radarPreferenceMailSecret } from "@/lib/opportunities/radar-preference-mail-config";
import { getRadarPreference } from "@/lib/opportunities/radar-preference-store";

export const metadata = { title: "Preferências do Radar", robots: { index: false, follow: false } };

export default async function RadarPreferencesPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const member = await requireSignedInMember(RADAR_PREFERENCES, { allowRadarSetup: true });
  const preference = await getRadarPreference(member.id);
  const onboarding = member.radarProfileRequired && Boolean(missingRadarProfileFields(preference?.settings));
  const next = onboarding ? radarSetupDestination((await searchParams).next) : undefined;
  const content = (
    <div className={`${styles.container} ${personal.page}`}>
      <header className={styles.pageHead}>
        <div>
          <h1 className={styles.title}>{onboarding ? "Complete seu perfil para começar" : "Preferências do Radar"}</h1>
          <p className={styles.lead}>{onboarding
            ? "Escolha pelo menos um perfil e um interesse para receber recomendações de oportunidades no Radar."
            : "Escolha quantos perfis e interesses quiser. Suas escolhas ficam visíveis só para você."}</p>
          {!member.radarProfileRequired && <p className={styles.hint}>Para limpar suas escolhas, desmarque as opções, apague o que preencheu e salve.</p>}
        </div>
        {!onboarding && <Link href={RADAR_FOR_YOU} data-ap-button="secondary">Voltar ao Radar</Link>}
      </header>
      <RadarPreferencesForm settings={preference?.settings ?? EMPTY_RADAR_PREFERENCES}
        email={preference?.emailOption ?? "off"} canEnableEmail={Boolean(radarPreferenceMailSecret())} onboardingNext={next} />
    </div>
  );
  return onboarding ? content : <MemberWorkspace member={member} current="perfil" showProfilePrompt={false}>{content}</MemberWorkspace>;
}

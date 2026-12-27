import Link from "next/link";
import { MemberWorkspace } from "@/components/members/member-workspace";
import { MemberProfileQuestions } from "@/components/members/member-profile-questions";
import personal from "@/components/members/radar-personalization.module.css";
import styles from "@/components/members/members.module.css";
import { requireSignedInMember } from "@/lib/members/dal";
import { radarSetupDestination } from "@/lib/members/radar-onboarding";
import { EMPTY_RADAR_PREFERENCES, missingRadarProfileFields, PROFILE_PREFERENCES } from "@/lib/opportunities/radar-preferences";
import { NOTIFICATION_SETTINGS } from "@/lib/recommendations/types";
import { getRadarPreference } from "@/lib/opportunities/radar-preference-store";

export const metadata = { title: "Perfil e interesses", robots: { index: false, follow: false } };

export default async function ProfileInterestsPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const member = await requireSignedInMember(PROFILE_PREFERENCES, { allowRadarSetup: true });
  const preference = await getRadarPreference(member.id);
  const onboarding = member.radarProfileRequired && Boolean(missingRadarProfileFields(preference?.settings));
  const next = onboarding ? radarSetupDestination((await searchParams).next) : undefined;
  const content = (
    <div className={`${styles.container} ${personal.page}`} data-ap-member-area={onboarding ? "" : undefined}
      data-profile-setup={onboarding ? "" : undefined}>
      <header className={styles.pageHead}>
        <div>
          <h1 className={styles.title}>{onboarding ? "Complete seu perfil para começar" : "Perfil e interesses"}</h1>
          <p className={styles.lead}>
            Usamos suas respostas para recomendar oportunidades, ferramentas e benefícios. O Radar considera os idiomas que você informar.{" "}
            Suas respostas ficam fora do perfil público e podem ser consultadas por gestores verificados da Apogee.
            {!onboarding && <> Escolha onde receber avisos nas <Link href={NOTIFICATION_SETTINGS} prefetch={false}>preferências de notificações</Link>.</>}
          </p>
          {onboarding && <p className={personal.setupHint}>Para continuar, escolha pelo menos um perfil e um interesse.</p>}
        </div>
        {!onboarding && <Link href={`/membros/perfil/${encodeURIComponent(member.username)}`} data-ap-button="secondary">Voltar ao meu perfil</Link>}
      </header>
      <MemberProfileQuestions settings={preference?.settings ?? EMPTY_RADAR_PREFERENCES}
        required={member.radarProfileRequired} onboardingNext={next} />
    </div>
  );
  return onboarding ? content : <MemberWorkspace member={member} accountPage="interesses" current="perfil" showProfilePrompt={false}>{content}</MemberWorkspace>;
}

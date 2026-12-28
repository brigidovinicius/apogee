import Link from "next/link";
import { MemberWorkspace } from "@/components/members/member-workspace";
import { requireSignedInMember } from "@/lib/members/dal";
import { radarPreferenceMailSecret } from "@/lib/opportunities/radar-preference-mail-config";
import { PROFILE_PREFERENCES, RADAR_PREFERENCES } from "@/lib/opportunities/radar-preferences";
import { notificationSettings } from "@/lib/recommendations/settings";
import { NOTIFICATIONS, NOTIFICATION_SETTINGS } from "@/lib/recommendations/types";
import { JourneyChoice } from "./journey-choice";
import { journeyEnabled, journeyPreference, journeySettingsAvailable } from "@/lib/members/journey";
import { SettingsForm } from "./settings-form";
import styles from "./settings.module.css";

export const metadata = { title: "Preferências de notificações", robots: { index: false, follow: false } };

export default async function NotificationPreferencesPage() {
  const member = await requireSignedInMember(NOTIFICATION_SETTINGS);
  const settings = await notificationSettings(member.id).catch(() => null);
  const showJourney = journeySettingsAvailable();
  const preference = showJourney ? await journeyPreference(member.id).catch(() => null) : null;
  return <MemberWorkspace member={member} accountPage="avisos" current="notificacoes" showProfilePrompt={false}>
    <section className={styles.page}>
      <Link data-ap-button="secondary" href={NOTIFICATIONS} prefetch={false}>Voltar às notificações</Link>
      <h1 data-ap-title="">Preferências de notificações</h1>
      <p>Escolha onde receber recomendações com base no seu <Link href={PROFILE_PREFERENCES}>perfil e interesses</Link>.
        Para ajustar modalidade, localização ou tipo de oportunidade, use as <Link href={RADAR_PREFERENCES}>preferências do Radar</Link>.</p>
      <p>O histórico mostra até 30 dias de recomendações. Guardamos referências aos itens e suas escolhas de leitura
        e descarte para evitar repetições. Você pode desativar os avisos aqui. Os e-mails dependem da sua escolha à parte.</p>
      {settings ? <SettingsForm value={settings} mailAvailable={Boolean(radarPreferenceMailSecret())} />
        : <p role="alert">Não foi possível carregar suas escolhas. <a data-ap-button="primary" href={NOTIFICATION_SETTINGS}>Tentar novamente</a></p>}
      {showJourney && (!preference ? <p role="alert">Não foi possível consultar sua preferência de jornada. Recarregue a página.</p>
        : (preference.grant_id || (preference.eligible && journeyEnabled())) &&
          <JourneyChoice active={Boolean(preference.grant_id)} session={member.radarPromptSession} />)}
    </section>
  </MemberWorkspace>;
}

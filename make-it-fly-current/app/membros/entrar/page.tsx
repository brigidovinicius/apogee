import { accessIntent } from "@/lib/navigation/access";
import { actionLabels } from "@/lib/action-labels";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignInForm } from "@/components/members/auth-forms";
import { isOfficeAlbum } from "@/lib/eventos/catalogo";
import { isOfficeSurvey, SurveyAccess } from "@/components/members/survey-access";
import { COURSE_PATH } from "@/lib/billing/course-store";
import styles from "@/components/members/members.module.css";
import { getCurrentMember } from "@/lib/members/dal";
import { googleOAuthErrorMessage } from "@/lib/members/social-auth";
import { isAnnualPurchasePath, registrationEntryPath } from "@/lib/billing/community-navigation";
import { safeNextPath } from "@/lib/members/validation";

export const metadata: Metadata = { title: "Entrar" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; senha?: string }> }) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  const registration = registrationEntryPath(next);
  const intent = accessIntent(next);
  const event = next.startsWith("/sala/");
  const course = next === COURSE_PATH && Boolean(process.env.STRIPE_GROK_PAYMENT_LINK_ID);
  const annual = isAnnualPurchasePath(next);
  const activation = next.split(/[?#]/, 1)[0] === "/membros/ativar-assinatura";
  if (await getCurrentMember()) redirect(next);
  if (isOfficeSurvey(next) || isOfficeAlbum(next)) {
    return <SurveyAccess next={next} mode="login" googleError={googleOAuthErrorMessage(params.error)}
      passwordReset={params.senha === "redefinida"} />;
  }

  return (
    <div className={course ? `${styles.narrow} ${styles.signup}` : styles.narrow}>
      <header className={styles.authIntro}>
        <p className={styles.eyebrow}>{annual ? "Comunidade Apogee · Plano anual" : "Área de membros"}</p>
        <h1 className={styles.title}>{event ? "Out of Office" : course ? "Acesse seu curso" : activation ? "Entre para ativar a assinatura" : annual ? "Entre para continuar a assinatura" : "Entrar"}</h1>
        {intent && !course && !annual && <p className={styles.lead}>Entre para {intent}.</p>}
        {event && <p className={styles.lead}>Entre ou crie uma conta gratuita para acompanhar a apresentação.</p>}
        {course && <p className={styles.lead}>Use o e-mail da compra de “Crie sua equipe de funcionários IA”.</p>}
        {annual && <p className={styles.lead}>{activation
          ? "Use o mesmo e-mail informado no checkout. Sua compra será vinculada após a confirmação desse e-mail."
          : "R$ 1.438,80 por ano, com renovação automática. Revise o total antes de pagar."}</p>}
      </header>
      <div className={`${styles.panel} ${styles.authPanel}`}>
        {params.senha === "redefinida" && <p role="status">Senha redefinida. Entre com sua nova senha.</p>}
        <div className={course ? styles.form : undefined}>
          {(course || event) && <>
            <Link data-ap-button="secondary" href={`/membros/cadastro?next=${encodeURIComponent(next)}`}>{actionLabels.register}</Link>
            <div className={styles.oauthDivider}><span aria-hidden="true" />Já tenho conta<span aria-hidden="true" /></div>
          </>}
          <SignInForm next={next} googleError={googleOAuthErrorMessage(params.error)} />
        </div>
      </div>
      {!course && !event && <p className={styles.switchAuth}>
        Ainda não tem conta? <Link data-ap-button="secondary" href={registration}>{actionLabels.register}</Link>
      </p>}
      <p className={styles.switchAuth}><Link data-ap-button="secondary" href="/membros/suporte">Preciso de ajuda para entrar</Link></p>
    </div>
  );
}

import { accessIntent } from "@/lib/navigation/access";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignUpForm } from "@/components/members/auth-forms";
import { isOfficeAlbum } from "@/lib/eventos/catalogo";
import { isOfficeSurvey, SurveyAccess } from "@/components/members/survey-access";
import { COURSE_PATH } from "@/lib/billing/course-store";
import styles from "@/components/members/members.module.css";
import { getCurrentMember } from "@/lib/members/dal";
import { googleOAuthErrorMessage } from "@/lib/members/social-auth";
import { isAnnualPurchasePath } from "@/lib/billing/community-navigation";
import { safeNextPath } from "@/lib/members/validation";

export const metadata: Metadata = { title: "Criar conta" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  const course = next === COURSE_PATH && Boolean(process.env.STRIPE_GROK_PAYMENT_LINK_ID);
  const annual = isAnnualPurchasePath(next);
  const activation = next.split(/[?#]/, 1)[0] === "/membros/ativar-assinatura";
  const intent = accessIntent(next);
  if (await getCurrentMember()) redirect(next);
  if (isOfficeSurvey(next) || isOfficeAlbum(next)) {
    return <SurveyAccess next={next} mode="signup" googleError={googleOAuthErrorMessage(params.error)} />;
  }

  return (
    <div className={`${styles.narrow} ${styles.signup}`}>
      <header className={styles.authIntro}>
        <h1 className={styles.title}>{activation ? "Crie sua conta para ativar a assinatura" : annual ? "Crie sua conta para continuar a assinatura" : "Crie sua conta gratuita"}</h1>
        {intent && !course && !annual && <p className={styles.lead}>Crie sua conta para {intent}.</p>}
        <p className={styles.lead}>{next.startsWith("/sala/") ? "Cadastre-se para acompanhar o Out of Office. O acesso à apresentação é gratuito." : course ? "Use o e-mail da compra. Depois do cadastro, abra o link de confirmação que enviaremos para liberar “Crie sua equipe de funcionários IA”." : activation ? "Use o mesmo e-mail informado no checkout. Sua compra será vinculada após a confirmação desse e-mail." : annual ? "R$ 1.438,80 por ano, com renovação automática. Revise o total antes de pagar." : "Sem cartão. Até 10 consultas por mês no Radar e 10 em Benefícios."}</p>
      </header>
      <div className={`${styles.panel} ${styles.authPanel}`}>
        <SignUpForm next={next} course={course} annual={annual} googleError={googleOAuthErrorMessage(params.error)}/>
      </div>
      <p className={styles.switchAuth}>
        Já tem conta? <Link data-ap-button="secondary" href={`/membros/entrar?next=${encodeURIComponent(next)}`}>Entrar</Link>
      </p>
      <p className={styles.switchAuth}><Link data-ap-button="secondary" href="/membros/suporte">Preciso de ajuda com meu cadastro</Link></p>
    </div>
  );
}

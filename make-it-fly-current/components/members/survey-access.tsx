import { isOfficeAlbum } from "@/lib/eventos/catalogo";
import Link from "next/link";
import { SignInForm, SignUpForm } from "./auth-forms";
import styles from "./members.module.css";

/** Both routes pass the return path after safeNextPath validation. */
export function isOfficeSurvey(next: string) {
  return next.split(/[?#]/, 1)[0].replace(/\/$/, "") === "/pesquisas/out-of-office";
}

type SurveyAccessProps = {
  next: string;
  mode: "login" | "signup";
  googleError?: string;
  passwordReset?: boolean;
};

export function SurveyAccess({ next, mode, googleError, passwordReset }: SurveyAccessProps) {
  const album = isOfficeAlbum(next);
  const signup = mode === "signup";
  const query = `?next=${encodeURIComponent(next)}`;
  return (
    <div className={styles.surveyAccess} data-ap-auth="">
      <header className={styles.surveyIntro}>
        <h1>{album ? "Fotos e vídeos" : "Pesquisa"} <span>Out of Office</span></h1>
        <p>{album
          ? signup ? "Depois do cadastro, você volta ao álbum para ver e baixar os arquivos." : "Entre ou crie uma conta gratuita para ver e baixar as fotos e os vídeos do evento."
          : "Suas respostas ficam vinculadas à sua conta da Apogee."}</p>
        {signup ? (
          <p className={styles.surveyReturn}>
            Já tem conta? <Link href={`/membros/entrar${query}`}>Entrar</Link>
          </p>
        ) : (
          <div className={styles.surveySwitch}>
            <p>Primeira vez na Apogee?</p>
            <Link href={`/membros/cadastro${query}`} data-ap-button="primary">
              Criar conta gratuita <span aria-hidden="true">→</span>
            </Link>
          </div>
        )}
      </header>
      <section className={`${styles.panel} ${styles.authPanel}`} aria-labelledby="survey-access-title">
        <h2 id="survey-access-title">{signup ? "Criar conta gratuita" : "Já tenho conta"}</h2>
        {passwordReset && <p role="status">Senha redefinida. Entre com sua nova senha.</p>}
        {signup
          ? <SignUpForm next={next} googleError={googleError} survey />
          : <SignInForm next={next} googleError={googleError} survey />}
        <p className={styles.surveyHelp}><Link href="/membros/suporte">Preciso de ajuda</Link></p>
      </section>
    </div>
  );
}

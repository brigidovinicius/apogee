"use client";

import { PasswordInput } from "./password-input";
import { trafficContext, authMeasurement, behaviorAllowed, trackBehavior } from "@/components/analytics/behavior-client";
import { createAuthClient } from "better-auth/client";
import { useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { signIn, signUp, type FormState } from "@/app/membros/actions";
import { createGoogleLoginFlow, googleLoginChannel } from "@/lib/members/google-login-flow";
import { Field, FormMessage } from "./form-field";
import { NameInput } from "./name-input";
import { useFormErrorFocus } from "@/components/ui/use-form-error-focus";
import Link from "next/link";
import styles from "./members.module.css";

const initial: FormState = {};
const authClient = createAuthClient();

const subscribeToHydration = () => () => {};
const clientHydrated = () => true;
const serverHydrated = () => false;

type GoogleAuthProps = {
  next: string;
  errorMessage?: string;
  requestSignUp?: boolean;
};

function GoogleAuth({ next, errorMessage, requestSignUp = false }: GoogleAuthProps) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string>();
  const flow = useRef<ReturnType<typeof createGoogleLoginFlow> | null>(null);
  const channel = useRef<BroadcastChannel | null>(null);
  useEffect(() => () => { flow.current?.cancel(); }, []);

  function continueWithGoogle() {
    if (flow.current) return;
    setPending(true);
    setMessage(undefined);
    const attempt = crypto.randomUUID();
    try {
      channel.current = new BroadcastChannel(googleLoginChannel(attempt)!);
      channel.current.onmessage = (event) => {
        if (event.data?.type === "error") flow.current?.providerError(event.data.error);
      };
    } catch { /* Session polling still works when BroadcastChannel is unavailable. */ }
    flow.current = createGoogleLoginFlow({
      origin: window.location.origin,
      open: () => {
        const popup = window.open("about:blank", "_blank", "popup,width=520,height=680");
        if (popup) popup.opener = null;
        return popup;
      },
      signIn: (options) => authClient.signIn.social(options),
      hasSession: async () => {
        const session = await authClient.getSession({ fetchOptions: { cache: "no-store" } });
        return Boolean(session.data?.session);
      },
      replace: (path) => window.location.replace(path),
      message: setMessage,
      finish: () => { channel.current?.close(); channel.current = null; flow.current = null; setPending(false); },
      now: Date.now,
      schedule: (callback, delay) => setTimeout(callback, delay),
      clear: (timer) => clearTimeout(timer),
    }, next, requestSignUp, attempt);
    flow.current.start();
  }

  return (
    <>
      <FormMessage message={message ?? errorMessage} />
      <button data-pilot-google="" className={styles.googleButton} data-ap-button="secondary" type="button" disabled={pending} aria-busy={pending} onClick={continueWithGoogle}>
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M21.35 12.24c0-.71-.06-1.39-.18-2.04H12v3.86h5.24a4.48 4.48 0 0 1-1.94 2.94v2.5h3.14c1.84-1.7 2.91-4.2 2.91-7.26Z" />
          <path fill="#34A853" d="M12 21.75c2.63 0 4.84-.87 6.46-2.36L15.32 17a5.82 5.82 0 0 1-8.67-3.06H3.4v2.58A9.76 9.76 0 0 0 12 21.75Z" />
          <path fill="#FBBC05" d="M6.65 13.94A5.87 5.87 0 0 1 6.32 12c0-.67.12-1.32.33-1.94V7.48H3.4A9.75 9.75 0 0 0 2.25 12c0 1.62.39 3.16 1.15 4.52l3.25-2.58Z" />
          <path fill="#EA4335" d="M12 6.25c1.52 0 2.89.52 3.97 1.55l2.98-2.98C16.83 2.85 14.63 1.75 12 1.75a9.76 9.76 0 0 0-8.6 5.73l3.25 2.58A5.82 5.82 0 0 1 12 6.25Z" />
        </svg>
        {pending ? "Conclua na janela do Google…" : requestSignUp ? "Criar conta com Google" : "Entrar com Google"}
      </button>
      {pending && <p className={styles.hint}>
        A entrada foi aberta em outra janela. <button data-ap-button="secondary" type="button" onClick={() => flow.current?.cancel()}>Cancelar entrada</button>
      </p>}
    </>
  );
}

function AuthDivider({ children }: { children: string }) {
  return <div className={styles.oauthDivider}><span aria-hidden="true" />{children}<span aria-hidden="true" /></div>;
}

export function SignInForm({ next, googleError, survey = false }: { next: string; googleError?: string; survey?: boolean }) {
  const [state, action, pending] = useActionState(async (previous: FormState, form: FormData) => {
    const measurement = authMeasurement("P043");
    if (measurement) {
      form.set("measurementDevice", measurement);
      const signal = trafficContext();
      if (signal) form.set("measurementContext",signal);
    }
    return signIn(previous, form);
  }, initial);
  const formRef = useFormErrorFocus(state);
  // Native pre-hydration POSTs follow a 303 and keep the login in history.
  // Wait for the client action, which honors RedirectType.replace.
  const hydrated = useSyncExternalStore(subscribeToHydration, clientHydrated, serverHydrated);
  const google = <GoogleAuth next={next} errorMessage={googleError} />;
  const recovery = <Link data-ap-button={survey ? undefined : "secondary"} href={`/membros/esqueci-senha?next=${encodeURIComponent(next)}`}>Esqueci minha senha</Link>;
  return (
    <form data-pilot-auth="" ref={survey ? formRef : undefined} className={styles.form} action={action} noValidate>
      {survey && <>{google}<AuthDivider>ou use seu e-mail</AuthDivider></>}
      <FormMessage message={state.message} />
      <input type="hidden" name="next" value={next} />
      <Field name="email" label="E-mail" error={state.errors?.email}>
        {(props) => (
          <input {...props} name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} />
        )}
      </Field>
      <Field name="password" label="Senha" error={state.errors?.password}>
        {(props) => <PasswordInput {...props} name="password" autoComplete="current-password" required />}
      </Field>
      {!survey && <div className={styles.actions}>{recovery}</div>}
      <div className={styles.actions}>
        <button className={styles.primary} data-ap-button="primary" type="submit" disabled={!hydrated || pending} aria-busy={pending}>
          {pending ? "Entrando…" : "Entrar"} <span aria-hidden>→</span>
        </button>
      </div>
      {survey ? <p className={styles.surveyRecovery}>{recovery}</p> : <><AuthDivider>ou</AuthDivider>{google}</>}
    </form>
  );
}

export function SignUpForm({ next, googleError, course = false, annual = false, survey = false }: { next: string; googleError?: string; course?: boolean; annual?: boolean; survey?: boolean }) {
  const started = useRef(false);
  function startSignup() {
    if (started.current || !behaviorAllowed()) return;
    started.current = true;
    trackBehavior("action", "signup_started", "signup");
  }
  const [state, action, pending] = useActionState(async (previous: FormState, form: FormData) => {
    startSignup();
    const measurement = authMeasurement("P036");
    if (measurement) {
      form.set("measurementDevice", measurement);
      const signal = trafficContext();
      if (signal) form.set("measurementContext",signal);
    }
    return signUp(previous, form);
  }, initial);
  const formRef = useFormErrorFocus(state);
  return (
    <div className={styles.form}>
      <div className={styles.signupGoogle}>
        <GoogleAuth next={next} errorMessage={googleError} requestSignUp />
        <p className={styles.hint}>Você escolhe seu nome de usuário na próxima etapa.</p>
      </div>
      <AuthDivider>ou use seu e-mail</AuthDivider>
      <form data-pilot-auth="" ref={formRef} onInput={startSignup} className={styles.form} action={action} noValidate>
        <input type="hidden" name="next" value={next} />
        <FormMessage message={state.message} />
        <Field name="name" label="Nome" error={state.errors?.name}>
          {(props) => <NameInput {...props} defaultValue={state.values?.name} />}
        </Field>
        <Field
          name="username"
          label="Nome de usuário"
          error={state.errors?.username}
          hint="Aparece no seu perfil. Letras minúsculas, números, ponto e sublinhado."
        >
          {(props) => (
            <input
              {...props}
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              minLength={3}
              maxLength={30}
              defaultValue={state.values?.username}
            />
          )}
        </Field>
        <Field name="email" label="E-mail" error={state.errors?.email} hint="Use um endereço ao qual você tem acesso para recuperar sua senha.">
          {(props) => (
            <input {...props} name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} />
          )}
        </Field>
        <Field name="confirmEmail" label="Confirme seu e-mail" error={state.errors?.confirmEmail}>
          {(props) => (
            <input {...props} name="confirmEmail" type="email" autoComplete="off" required defaultValue={state.values?.confirmEmail} />
          )}
        </Field>
        <Field name="password" label="Senha" error={state.errors?.password} hint="Mínimo de 8 caracteres.">
          {(props) => (
            <PasswordInput {...props} name="password" autoComplete="new-password" required minLength={8} maxLength={128} />
          )}
        </Field>
        <div className={styles.actions}>
          <button className={styles.primary} data-ap-button="primary" type="submit" disabled={pending} aria-busy={pending}>
            {pending ? "Criando conta…" : annual || course ? "Criar conta e continuar" : "Criar conta gratuita"} <span aria-hidden>→</span>
          </button>
        </div>
        {!course && !survey && <details className={styles.hint}><summary data-ap-disclosure="">Já comprei o Radar anteriormente</summary><p>Use o mesmo e-mail da compra. Ao criar a conta com e-mail e senha, enviaremos a confirmação automaticamente. Confirme esse e-mail para liberar seu acesso vitalício.</p></details>}
      </form>
    </div>
  );
}

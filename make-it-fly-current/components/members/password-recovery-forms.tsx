"use client";

import { PasswordInput } from "./password-input";
import { useActionState } from "react";
import { useFormErrorFocus } from "@/components/ui/use-form-error-focus";
import { requestPasswordReset, resetPassword } from "@/app/membros/esqueci-senha/actions";
import { Field, FormMessage } from "./form-field";
import styles from "./members.module.css";
import type { FormState } from "@/app/membros/actions";

const initial: FormState = {};

export function ForgotPasswordForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(requestPasswordReset, initial);
  const formRef = useFormErrorFocus(state);
  return <form ref={formRef} className={styles.form} action={action} noValidate>
    {state.ok ? <p className={styles.lead} role="status">{state.message}</p> : <FormMessage message={state.message} />}
    <input type="hidden" name="next" value={next} />
    <Field name="email" label="E-mail da sua conta" error={state.errors?.email}>
      {props => <input {...props} name="email" type="email" autoComplete="email" placeholder="nome@exemplo.com" required maxLength={254} defaultValue={state.values?.email} />}
    </Field>
    <div className={styles.actions}>
      <button className={styles.primary} data-ap-button="primary" type="submit" disabled={pending} aria-busy={pending}>{pending ? "Enviando…" : "Enviar link de recuperação"}</button>
    </div>
  </form>;
}

export function ResetPasswordForm({ token, next }: { token: string; next: string }) {
  const [state, action, pending] = useActionState(resetPassword, initial);
  const formRef = useFormErrorFocus(state);
  return <form ref={formRef} className={styles.form} action={action} noValidate>
    <FormMessage message={state.message} />
    <input type="hidden" name="token" value={token} />
    <input type="hidden" name="next" value={next} />
    <Field name="password" label="Nova senha" error={state.errors?.password} hint="De 8 a 128 caracteres.">
      {props => <PasswordInput {...props} name="password" autoComplete="new-password" required minLength={8} maxLength={128} />}
    </Field>
    <Field name="confirmPassword" label="Confirme a nova senha" error={state.errors?.confirmPassword}>
      {props => <PasswordInput {...props} name="confirmPassword" autoComplete="new-password" required minLength={8} maxLength={128} />}
    </Field>
    <div className={styles.actions}>
      <button className={styles.primary} data-ap-button="primary" type="submit" disabled={pending} aria-busy={pending}>{pending ? "Salvando…" : "Salvar nova senha"}</button>
    </div>
  </form>;
}

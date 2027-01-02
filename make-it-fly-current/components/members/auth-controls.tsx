import Link from "next/link";
import { Field } from "./form-field";
import { PasswordInput } from "./password-input";
import styles from "./members.module.css";

export function LoginPassword({ recoveryHref, error, maxLength }: {
  recoveryHref: string;
  error?: string;
  maxLength?: number;
}) {
  return (
    <Field name="password" label="Senha" error={error}
      labelAction={<Link href={recoveryHref}>Esqueci minha senha</Link>}>
      {(props) => <PasswordInput {...props} name="password" autoComplete="current-password" required maxLength={maxLength} />}
    </Field>
  );
}

export function AuthDivider({ children }: { children: string }) {
  return <div className={styles.oauthDivider}><span aria-hidden="true" />{children}<span aria-hidden="true" /></div>;
}

export function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M21.35 12.24c0-.71-.06-1.39-.18-2.04H12v3.86h5.24a4.48 4.48 0 0 1-1.94 2.94v2.5h3.14c1.84-1.7 2.91-4.2 2.91-7.26Z" />
      <path fill="#34A853" d="M12 21.75c2.63 0 4.84-.87 6.46-2.36L15.32 17a5.82 5.82 0 0 1-8.67-3.06H3.4v2.58A9.76 9.76 0 0 0 12 21.75Z" />
      <path fill="#FBBC05" d="M6.65 13.94A5.87 5.87 0 0 1 6.32 12c0-.67.12-1.32.33-1.94V7.48H3.4A9.75 9.75 0 0 0 2.25 12c0 1.62.39 3.16 1.15 4.52l3.25-2.58Z" />
      <path fill="#EA4335" d="M12 6.25c1.52 0 2.89.52 3.97 1.55l2.98-2.98C16.83 2.85 14.63 1.75 12 1.75a9.76 9.76 0 0 0-8.6 5.73l3.25 2.58A5.82 5.82 0 0 1 12 6.25Z" />
    </svg>
  );
}

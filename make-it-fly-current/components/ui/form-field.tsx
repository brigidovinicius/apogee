import type { ReactNode } from "react";
import styles from "./form-field.module.css";

type FieldProps = {
  name: string;
  label: string;
  labelAction?: ReactNode;
  error?: string;
  hint?: ReactNode;
  children: (props: {
    id: string;
    className: string;
    "aria-invalid"?: true;
    "aria-describedby"?: string;
  }) => ReactNode;
};

export function FormField({ name, label, labelAction, error, hint, children }: FieldProps) {
  const id = `field-${name}`;
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ");

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>{label}</label>
      {children({
        id,
        className: styles.control,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": describedBy || undefined,
      })}
      {labelAction && <div className={styles.labelAction}>{labelAction}</div>}
      {hint ? <span className={styles.hint} id={`${id}-hint`}>{hint}</span> : null}
      {error ? <span className={styles.error} id={`${id}-error`}>{error}</span> : null}
    </div>
  );
}

export function FormMessage({ message }: { message?: string }) {
  return message ? <p className={styles.message} role="alert" tabIndex={-1} data-form-message>{message}</p> : null;
}

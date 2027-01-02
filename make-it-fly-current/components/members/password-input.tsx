"use client";

import { useState, type ComponentPropsWithoutRef } from "react";
import { Eye, EyeOff } from "lucide-react";
import styles from "./members.module.css";

export function PasswordInput(props: Omit<ComponentPropsWithoutRef<"input">, "type">) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  const target = props.name === "confirmPassword" ? "confirmação de senha" : "senha";
  return <div className={styles.password}>
    <input {...props} type={visible ? "text" : "password"} spellCheck={false} autoCapitalize="none" />
    <button type="button" aria-controls={props.id}
      aria-label={(visible ? "Ocultar " : "Mostrar ") + target}
      data-ap-auth-action="visibility" data-ap-button="secondary" data-ap-icon-only="" onClick={() => setVisible(current => !current)}>
      <Icon size={19} aria-hidden="true" />
    </button>
  </div>;
}

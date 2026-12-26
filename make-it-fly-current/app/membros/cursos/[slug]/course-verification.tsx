"use client";

import { useState } from "react";
import styles from "@/components/members/members.module.css";

export function CourseVerification({ next }: { next: string }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function resend() {
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/members/verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ next }),
      });
      if (response.ok) setMessage("Confira sua caixa de entrada e a pasta de spam. Se já confirmou o e-mail, verifique seu acesso.");
      else if (response.status === 429) setMessage("Aguarde antes de solicitar outro e-mail.");
      else if (response.status === 401) setMessage("Sua sessão expirou. Entre novamente para continuar.");
      else setMessage("Não foi possível enviar a confirmação. Tente novamente em alguns instantes.");
    } catch {
      setMessage("Não foi possível confirmar o envio. Confira sua conexão e tente novamente.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div className={styles.actions}>
        <a href={next} data-ap-button="primary">Verificar meu acesso</a>
        <button data-ap-button="secondary" type="button" disabled={pending} aria-busy={pending} onClick={resend}>
          {pending ? "Enviando…" : "Reenviar link de confirmação"}
        </button>
      </div>
      <p role="status">{message}</p>
    </>
  );
}

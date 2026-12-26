"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import styles from "./subscription.module.css";

/** Stripe has recorded the payment. Only the server can confirm the account email. */
export function AnnualEmailConfirmation({ next }: { next: string }) {
  const router = useRouter();
  const [sent, setSent] = useState(false);
  const [checking, startCheck] = useTransition();
  const [checked, setChecked] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!sent) return;
    const refresh = () => router.refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [router, sent]);

  async function sendLink() {
    setSending(true);
    setChecked(false);
    setError("");
    try {
      const callback = `/membros/assinatura?payment=received&next=${encodeURIComponent(next)}`;
      const response = await fetch("/api/members/verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ next: callback.length <= 512 ? callback : "/membros/assinatura?payment=received" }),
      });
      if (response.ok) {
        if ((await response.json()).verified) router.refresh();
        else setSent(true);
      } else if (response.status === 429) {
        setError("Você atingiu o limite de envios. Confira a caixa de entrada ou tente de novo em uma hora.");
      } else {
        setError("Não foi possível enviar o link. Tente de novo ou fale com o suporte.");
      }
    } catch {
      setError("Confira sua conexão e tente enviar o link novamente.");
    } finally {
      setSending(false);
    }
  }

  return <div className={styles.annualConfirmation}>
    <div role="status" aria-live="polite">
      <strong>Pagamento confirmado.</strong>
      <p>{sent
        ? "Enviamos o link para o e-mail da sua conta. Abra o link em até uma hora para liberar o plano anual. Confira também a pasta de spam."
        : "Para liberar o plano anual, solicite o link de confirmação e abra-o no e-mail da sua conta."}</p>
    </div>
    {error && <p role="alert">{error}</p>}
    {sent && <button type="button" className={styles.annualCta} data-ap-button="primary" disabled={checking || sending} aria-busy={checking}
      onClick={() => {
        setError("");
        startCheck(() => { router.refresh(); setChecked(true); });
      }}>{checking ? "Verificando…" : "Já confirmei meu e-mail"}</button>}
    {checked && !checking && <p role="status">Ainda não recebemos a confirmação. Abra o link no seu e-mail ou solicite outro abaixo.</p>}
    <button type="button" className={sent ? styles.annualSecondary : styles.annualCta}
      data-ap-button={sent ? "secondary" : "primary"} disabled={sending || checking} aria-busy={sending} onClick={sendLink}>
      {sending ? "Enviando…" : sent ? "Reenviar link" : "Confirmar meu e-mail"}
    </button>
  </div>;
}

/** Refreshes server-owned membership state. The checkout URL never grants access. */
export function AnnualPaymentConfirmation() {
  const router = useRouter();
  const [waitingLonger, setWaitingLonger] = useState(false);

  useEffect(() => {
    const refresh = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 3000);
    const timeout = window.setTimeout(() => {
      window.clearInterval(refresh);
      setWaitingLonger(true);
    }, 60000);
    return () => {
      window.clearInterval(refresh);
      window.clearTimeout(timeout);
    };
  }, [router]);

  return <div className={styles.annualConfirmation}>
    <div role="status" aria-live="polite">
      <strong>{waitingLonger ? "A confirmação está levando um pouco mais de tempo." : "Estamos aguardando a confirmação do pagamento."}</strong>
      <p>{waitingLonger
        ? "Você pode voltar depois ou consultar o suporte. Não é necessário pagar novamente."
        : "Esta página se atualiza automaticamente. Se o e-mail da sua conta ainda não estiver confirmado, você poderá solicitar o link aqui."}</p>
    </div>
    {waitingLonger ? <button type="button" className={styles.annualSecondary} data-ap-button="secondary" onClick={() => router.refresh()}>Verificar confirmação</button> : null}
  </div>;
}

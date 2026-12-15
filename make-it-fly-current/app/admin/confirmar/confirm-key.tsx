"use client";

import { useState, type FormEvent } from "react";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { adminStyles as styles } from "@/components/admin/admin-ui";

async function submit(data:unknown) {
  const res = await fetch("/api/membros/seguranca",{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data),
    credentials:"same-origin",cache:"no-store",redirect:"error",
  });
  if (!res.ok) throw Error("Confirmação indisponível");
  return res.json();
}

export function ConfirmKey() {
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  async function confirm(event?:FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (busy) return;
    const form=event?.currentTarget;
    const code=form ? new FormData(form).get("approval") : undefined;
    form?.reset();
    setBusy(true);
    setMessage("Siga as instruções do dispositivo.");
    try {
      const optionsJSON = await submit({action:form?"register":"authenticate",code});
      const response = form ? await startRegistration({optionsJSON}) : await startAuthentication({optionsJSON});
      const {status} = await submit({action:"finish",response});
      if (status==="verified") { window.location.replace("/admin"); return; }
      setMessage("Chave cadastrada. Confirme o acesso com ela para abrir o painel.");
    } catch {
      setMessage(form ? "Não foi possível cadastrar. Solicite outro código ao responsável." :
        "Não foi possível confirmar. Tente outra chave cadastrada ou entre novamente.");
    } finally { setBusy(false); }
  }
  return <div className={styles.stateCard}>
    <h1>Confirme o acesso administrativo</h1>
    <p>Use a chave de acesso cadastrada para esta conta.</p>
    <button type="button" disabled={busy} className={styles.button} onClick={()=>confirm()}>Usar chave de acesso</button>
    <p role="status" aria-live="polite">{message}</p>
    <details>
      <summary>Cadastrar uma chave com autorização</summary>
      <form method="post" className={styles.content} onSubmit={confirm}>
        <label className={styles.field}><span>Código de uso único do responsável</span>
          <input type="password" name="approval" autoComplete="off" required minLength={64} maxLength={64} />
        </label>
        <button disabled={busy} className={styles.secondaryButton} type="submit">Cadastrar chave</button>
      </form>
    </details>
  </div>;
}

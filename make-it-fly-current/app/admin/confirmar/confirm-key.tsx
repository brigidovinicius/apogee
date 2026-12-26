"use client";

import { useState, type FormEvent } from "react";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { adminStyles as styles } from "@/components/admin/admin-ui";
import { Recovery } from "./recovery";
import ui from "./confirm-key.module.css";

async function submit(data:unknown) {
  const res = await fetch("/api/membros/seguranca",{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data),
    credentials:"same-origin",cache:"no-store",redirect:"error",
  });
  if (!res.ok) throw Error(res.status===429?"limit":"unavailable");
  return res.json();
}

export function ConfirmKey({username,saved,tested,remaining,pending}:{
  username:string;saved:number;tested:number;remaining:number|null;pending:boolean;
}) {
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [chosen,setChosen] = useState<string>();
  const [count,setCount] = useState(saved);
  const [confirmed,setConfirmed] = useState(tested>0);
  const [formOpen,setFormOpen] = useState(saved===0);
  async function confirm(event?:FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (busy) return;
    const form=event?.currentTarget;
    const code=form ? String(new FormData(form).get("approval")).trim() : undefined;
    form?.reset();
    setBusy(true);
    setMessage("Confirme no seu dispositivo.");
    try {
      const optionsJSON = await submit(form?{action:"register",code}:{action:"authenticate",chosen});
      const response = form ? await startRegistration({optionsJSON}) : await startAuthentication({optionsJSON});
      const {status} = await submit({action:"finish",response});
      if (status==="verified") {
        setConfirmed(true);
        setChosen(undefined);
        setMessage("Chave testada com sucesso. Você já pode configurar a recuperação.");
      } else if (status==="registered") {
        setCount(n=>n+1);
        setChosen(response.id);
        setFormOpen(false);
        setMessage("Chave cadastrada. Agora teste a chave neste dispositivo.");
      }
    } catch (error) {
      setMessage(error instanceof Error && error.message==="limit" ? "Aguarde cinco minutos e tente de novo." :
        form ? "Cadastro não concluído. Solicite um novo código ao responsável e tente novamente." :
        "Teste não concluído. Selecione a chave que acabou de salvar e tente novamente.");
    } finally { setBusy(false); }
  }
  return <div className={styles.stateCard + " " + ui.card}>
    <p className={styles.eyebrow}>Administração · @{username}</p>
    <h1>Chaves de acesso</h1>
    <p>Use seu dispositivo pessoal. Durante o cadastro, você continua entrando no painel como antes.</p>
    {count>0 && <p>{count===1?"1 chave cadastrada":count+" chaves cadastradas"}{confirmed?" · Teste confirmado":""}</p>}
    {formOpen && <form method="post" className={ui.form} onSubmit={confirm}>
      <label className={styles.field}><span>Código de uso único do responsável</span>
        <input type="password" name="approval" autoComplete="off" autoCapitalize="none" spellCheck={false}
          required minLength={64} maxLength={64} aria-describedby="code-hint" disabled={busy}/></label>
      <p id="code-hint">Cole o código desta conta em até dez minutos. Depois, confirme a criação da chave no seu dispositivo.</p>
      <button disabled={busy} aria-busy={busy} data-ap-button="primary" type="submit">Cadastrar chave</button>
    </form>}
    <p role="status" aria-live="polite" className={ui.status}>{message}</p>
    {count>0 && !formOpen && <button type="button" disabled={busy} aria-busy={busy} data-ap-button="primary" onClick={()=>confirm()}>Testar chave</button>}
    {count>0 && count<6 && !chosen && <button type="button" disabled={busy} aria-busy={busy} data-ap-button="secondary"
      onClick={()=>{setFormOpen(!formOpen);setMessage("");}}>{formOpen?"Cancelar":"Cadastrar outra chave"}</button>}
    {confirmed && !formOpen && !chosen && remaining!==null &&
      <Recovery username={username} remaining={remaining} pending={pending} />}
    <a href="/admin" data-ap-button="secondary">Voltar ao painel</a>
  </div>;
}

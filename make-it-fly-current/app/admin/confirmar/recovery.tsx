"use client";

import { useEffect, useState, type FormEvent } from "react";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import ui from "./confirm-key.module.css";
import { adminStyles as styles } from "@/components/admin/admin-ui";

type State = "start" | "show" | "check" | "replace" | "prove" | "done";

async function request(data:unknown) {
  const res=await fetch("/api/membros/seguranca",{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data),
    credentials:"same-origin",cache:"no-store",redirect:"error",
  });
  if (res.status===409) throw Error("fresh");
  if (res.status===429) throw Error("rate");
  if (!res.ok) throw Error("unavailable");
  return res.json();
}

export function Recovery({username,remaining,pending}:{username:string;remaining:number;pending:boolean}) {
  const [state,setState]=useState<State>(pending?"prove":"start");
  const [codes,setCodes]=useState<string[]>([]);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [left,setLeft]=useState(remaining);
  const [copied,setCopied]=useState(false);
  useEffect(()=>{
    if (state!=="show") return;
    const clear=()=>{
      setCodes([]);
      setState("check");
      setMessage("A lista foi ocultada. Use a cópia que você guardou ou gere outra lista.");
    };
    const timer=setTimeout(clear,5*60*1000);
    window.addEventListener("pagehide",clear);
    return ()=>{clearTimeout(timer);window.removeEventListener("pagehide",clear);};
  },[state]);

  function reset() {
    setCodes([]); setMessage(""); setCopied(false); setState("start");
  }

  async function run(action:"issue"|"confirm"|"replace"|"prove",event?:FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (busy) return;
    const form=event?.currentTarget;
    const code=form ? String(new FormData(form).get("code")??"").trim() : undefined;
    form?.reset();
    setBusy(true);setMessage(action==="confirm"?"Conferindo…":"Confirme no seu dispositivo.");
    let started=false;
    try {
      let result;
      if (action==="confirm") result=await request({action,code});
      else {
        const optionsJSON=await request({action,code});
        started=true;
        if (action==="replace") setLeft(n=>Math.max(0,n-1));
        const response=action==="replace"?await startRegistration({optionsJSON}):await startAuthentication({optionsJSON});
        result=await request({action:"finish",response});
      }
      setMessage("");
      if (result.status==="issued" && result.codes?.length===5) {
        setCodes(result.codes);setState("show");setCopied(false);
      } else if (result.status==="confirmed" || result.status==="replaced") {
        const replaced=result.status==="replaced";
        if (!replaced) setLeft(4);
        setState("done");
        setMessage((replaced?"Nova chave testada. As chaves anteriores foram desativadas e as outras sessões foram encerradas.":"Recuperação configurada. Você tem quatro códigos de reserva.")
          +(result.accepted===false?" Não foi possível confirmar o envio do aviso por e-mail.":""));
      } else if (result.status==="candidate") setState("prove");
      else throw Error("unavailable");
    } catch (err) {
      const reason=err instanceof Error?err.message:"";
      if (reason==="rate") setMessage("Aguarde cinco minutos antes de tentar novamente.");
      else if (reason==="fresh") setMessage("Entre novamente na Apogee. Inicie a recuperação em até 15 minutos após entrar.");
      else if (action==="confirm") setMessage("Confira o código de confirmação. Se os dez minutos terminaram, gere uma nova lista.");
      else if (action==="replace" && started) setMessage("O código foi usado. Atualize a página e confira se a nova chave está pronta para o teste. As anteriores continuam válidas.");
      else if (action==="replace") setMessage("Confira se este código de reserva é da sua conta e se ainda não foi usado.");
      else if (action==="prove") setMessage("Não foi possível confirmar a troca. Atualize a página e confira suas chaves antes de repetir.");
      else setMessage("Use uma chave já testada desta conta para gerar os códigos.");
    } finally {setBusy(false);}
  }

  function download() {
    const file=["Apogee · @"+username,"www.apogee.community/admin/confirmar","Confirmação inicial (usar agora)",codes[0],
      "Quatro códigos de reserva · use um por recuperação",...codes.slice(1),
      "Guarde fora do dispositivo da chave. Não envie por mensagem."].join("\n");
    const url=URL.createObjectURL(new Blob([file],{type:"text/plain;charset=utf-8"}));
    const link=document.createElement("a");
    link.href=url;link.download="Apogee-recuperacao-"+username+".txt";link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  const input=(label:string,action:"confirm"|"replace",button:string)=><form className={ui.form} method="post"
    onSubmit={e=>run(action,e)}>
    <label className={styles.field}><span>{label}</span>
      <input type="password" required name="code" autoComplete="off" autoCapitalize="none" spellCheck={false}
        maxLength={64} minLength={32} disabled={busy} /></label>
    <button type="submit" data-ap-button="primary" disabled={busy} aria-busy={busy}>{button}</button>
  </form>;

  return <section aria-labelledby="recovery-title" className={ui.recovery}>
    <h2 id="recovery-title">Recuperação de acesso</h2>
    {state==="start" && <>
      <p>{left===0?"Gere códigos para trocar de dispositivo se perder a chave. Para começar, confirme uma chave já testada."
        :left===1?"Você tem um código de reserva disponível.":"Você tem "+left+" códigos de reserva disponíveis."}</p>
      {left>0 && <p>Ao confirmar uma nova lista, a anterior perde a validade.</p>}
      <button type="button" data-ap-button="secondary" disabled={busy} aria-busy={busy} onClick={()=>run("issue")}>
        {left?"Gerar nova lista":"Gerar códigos de reserva"}</button>
      {left>0 && <button type="button" data-ap-button="secondary" disabled={busy} aria-busy={busy}
        onClick={()=>{setMessage("");setState("replace");}}>Perdi minha chave</button>}
    </>}
    {state==="show" && <>
      <p>Guarde os cinco códigos em um local seguro, separado do aparelho. A lista só aparece agora e será ocultada em cinco minutos.</p>
      <strong>Confirmação inicial</strong>
      <code>{codes[0]}</code>
      <strong>Reserva para recuperar a conta</strong>
      {codes.slice(1).map((code,i)=><code key={i}>{code}</code>)}
      <button type="button" data-ap-button="secondary" onClick={download}>Baixar lista privada</button>
      <label className={ui.check}><input type="checkbox" checked={copied} onChange={e=>setCopied(e.target.checked)}/>Guardei a lista em local seguro.</label>
      <button type="button" data-ap-button="primary" disabled={!copied}
        onClick={()=>{setCodes([]);setState("check");}}>Ocultar e conferir</button>
    </>}
    {state==="check" && <>
      <p>Use o primeiro código da cópia salva em até dez minutos. Os quatro códigos de reserva serão ativados após esta conferência.</p>
      {input("Código de confirmação inicial","confirm","Confirmar minha cópia")}
    </>}
    {state==="replace" && <>
      <p>Use um código da sua lista em até 15 minutos após entrar. Cada tentativa aceita consome um código, mesmo se você cancelar o cadastro.</p>
      <p>Após testar a substituta, as chaves anteriores serão desativadas e as outras sessões encerradas.</p>
      {input("Código de reserva","replace","Cadastrar chave substituta")}
    </>}
    {state==="prove" && <>
      <p>Teste a nova chave agora. A confirmação encerra as outras sessões e desativa as chaves anteriores. Se desistir, o cadastro provisório expira em até dez minutos.</p>
      <button type="button" data-ap-button="primary" disabled={busy} aria-busy={busy} onClick={()=>run("prove")}>Testar e substituir chave</button>
    </>}
    <p role="status" aria-live="polite" className={ui.status}>{message}</p>
    {state==="done" && <a className={ui.back} href="/admin/confirmar">Conferir minhas chaves</a>}
    {state!=="start" && state!=="done" && <button type="button" disabled={busy} aria-busy={busy} data-ap-button="secondary" onClick={reset}>Voltar</button>}
  </section>;
}

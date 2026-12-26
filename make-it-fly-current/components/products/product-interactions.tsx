"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Copy, Play, ShieldCheck, X } from "lucide-react";
import { useRef, useState } from "react";
import { useSiteLegalLinks } from "@/components/site/site-legal-links";
import type { Product } from "@/content/products";
import styles from "./product.module.css";

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [status, setStatus] = useState<"ready" | "copied" | "manual">("ready");

  async function copyExample() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      setStatus("manual");
    }
  }

  return (
    <>
      <button data-ap-button="secondary" type="button" onClick={copyExample} onBlur={() => setStatus("ready")} aria-live="polite">
        {status === "copied" ? <><Check size={16} aria-hidden="true" /> Copiado</> : <><Copy size={16} aria-hidden="true" /> {label}</>}
      </button>
      {status === "manual" && <small role="status">Selecione o texto e copie manualmente.</small>}
    </>
  );
}

export function ProductSample({ sample, name }: { sample: NonNullable<Product["sample"]>; name: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const step = sample.steps[index];
  const last = index === sample.steps.length - 1;

  return <>
    <button type="button" className={styles.preview} data-ap-button="secondary" data-ap-size="large" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
      <span><Play size={15} fill="currentColor" aria-hidden="true" /></span> Ver prévia
    </button>
    <dialog className={styles.dialog} ref={dialog} aria-labelledby="sample-title" onClose={() => setIndex(0)}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div>
        <div className={styles.dialogHeader}>
          <span>Prévia · {name}</span>
          <button data-ap-button="secondary" data-ap-icon-only="" type="button" aria-label="Fechar prévia" onClick={() => dialog.current?.close()}><X size={22} /></button>
        </div>
        <h2 id="sample-title">{sample.title}</h2>
        <div className={styles.step} aria-live="polite" aria-atomic="true">
          <h3>{index + 1}. {step.title}</h3>
          <p>{step.text}</p>
          <div className={styles.example}>
            <blockquote>{step.example}</blockquote>
            <CopyButton key={step.example} text={step.example} label="Copiar exemplo" />
          </div>
        </div>
        <div className={styles.controls}>
          <button data-ap-button="secondary" data-ap-icon-only="" type="button" aria-label="Passo anterior" onClick={() => setIndex(index - 1)} disabled={!index}>
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
          <span>{index + 1} de {sample.steps.length}</span>
          <button data-ap-button="primary" type="button" onClick={() => last ? dialog.current?.close() : setIndex(index + 1)}>
            {last ? "Concluir" : "Próximo"} {!last && <ArrowRight size={18} aria-hidden="true" />}
          </button>
        </div>
      </div>
    </dialog>
  </>;
}

export function ProductFooter({ stripeCheckout = false }: { stripeCheckout?: boolean }) {
  const legal = useSiteLegalLinks();
  return (
    <footer className={styles.footer}>
      <div className={styles.wrap}>
        <Link href="/" prefetch={false}><Image src="/brand/apogee-logo-white.svg" alt="Apogee" width={108} height={67} /></Link>
        <nav aria-label="Rodapé">
          <Link href="/comunidade" prefetch={false}>Comunidade</Link>
          <Link href="/membros" prefetch={false}>Membros</Link>
          {legal.privacy && <Link href="/privacidade">Privacidade</Link>}
          {legal.terms && <Link href="/termos">Termos de uso</Link>}
        </nav>
        {stripeCheckout && (
          <div className={styles.securePurchase}>
            <ShieldCheck size={26} strokeWidth={1.8} aria-hidden="true" />
            <div>
              <strong>Compra segura</strong>
              <span>Pagamento via Stripe</span>
            </div>
          </div>
        )}
      </div>
    </footer>
  );
}

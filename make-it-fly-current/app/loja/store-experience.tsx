"use client";

import Image from "next/image";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { EditorialPageShell } from "@/components/site/editorial-page-shell";
import { products, type StoreProduct } from "@/lib/store/products";
import { DROP_CONSENT_TEXT } from "@/lib/store/drop-consent";
import { behaviorAllowed, behaviorDevice, trafficContext } from "@/components/analytics/behavior-client";
import styles from "./loja.module.css";

const [featuredProduct] = products;
const [featuredPhoto] = featuredProduct.photos;

function ProductGallery({ product, onBuy }: { product: StoreProduct; onBuy: () => void }) {
  const [active, setActive] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const photo = product.photos[active];
  return (
    <article className={styles.product} aria-labelledby={`title-${product.slug}`}>
      <div>
        <button data-ap-control="photo" className={styles.mainPhoto} type="button" onClick={() => dialog.current?.showModal()} aria-label={`Ampliar foto de ${product.name}`} aria-haspopup="dialog">
          <Image src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 25vw" loading="lazy" />
          <span className={styles.enlarge} aria-hidden="true">Ampliar</span>
        </button>
        {product.photos.length > 1 && (
          <div className={styles.thumbnails} role="group" aria-label={`Fotos de ${product.name}`}>
            {product.photos.map((item, index) => (
              <button type="button" data-ap-control="thumbnail" key={item.src} onClick={() => setActive(index)} aria-pressed={index === active} aria-label={item.alt}>
                <Image src={item.src} alt="" width={80} height={80} sizes="64px" />
              </button>
            ))}
            <span>{active + 1} / {product.photos.length}</span>
          </div>
        )}
      </div>
      <div className={styles.productCopy}>
        <div className={styles.productHeading}><h3 id={`title-${product.slug}`}>{product.name}</h3><span>{product.detail}</span></div>
        <p>{product.description}</p>
      </div>
      <button data-behavior-action="store_interest" data-ap-button="secondary" className={styles.productLink} type="button" onClick={onBuy} aria-haspopup="dialog" aria-controls="drop-purchase-dialog" aria-label={`Receber aviso de lançamento · ${product.name}`}>Receber aviso de lançamento</button>
      <dialog ref={dialog} className={styles.photoDialog} aria-label={`Foto ampliada de ${product.name}`} onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        <button data-ap-button="secondary" className={styles.closePhoto} type="button" autoFocus onClick={() => dialog.current?.close()}>Fechar <X size={18} aria-hidden="true" /></button>
        <Image src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} sizes="90vw" />
      </dialog>
    </article>
  );
}

function DropSignup({ product }: { product: StoreProduct }) {
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const submitting = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    submitting.current = true;
    setStatus("sending");
    setMessage("");
    try {
      const headers = new Headers({ "Content-Type": "application/json" });
      if (behaviorAllowed()) {
        headers.set("X-Apogee-Measurement", "allow-v1");
        headers.set("X-Apogee-Measurement-Device", behaviorDevice());
        const signal = trafficContext();
        if (signal) headers.set("X-Apogee-Context",signal);
      }
      const response = await fetch("/api/loja/novidades", {
        method: "POST",
        headers,
        body: JSON.stringify({ name: data.get("name"), phone: data.get("phone"), email: data.get("email"), consent: data.get("consent") === "on", website: data.get("website"), productSlug: product.slug }),
        signal: AbortSignal.timeout(15_000),
      });
      const result = await response.json();
      if (!response.ok || result.ok !== true) throw new Error(result.message || "Não foi possível cadastrar agora, tente novamente");
      setStatus("success");
      setMessage(`Cadastro recebido! Você está na lista de espera para ${product.name}.`);
      form.reset();
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error && error.name === "Error" ? error.message : "Não foi possível confirmar seu cadastro, tente novamente");
    } finally {
      submitting.current = false;
    }
  }

  return (
    <section className={styles.signup}>
      <div className={styles.signupCopy}><span>{product.name}</span><h2 id="signup-title">Novos drops em breve</h2><p id="signup-description">Cadastre seu e-mail na lista de espera desta peça.</p></div>
      <form className={styles.form} onSubmit={submit} aria-busy={status === "sending"}>
        <div className={styles.fields}>
          <label htmlFor="drop-name">Nome<input id="drop-name" name="name" autoComplete="name" required minLength={2} maxLength={120} placeholder="Seu nome" /></label>
          <label htmlFor="drop-phone">Telefone<input id="drop-phone" name="phone" type="tel" autoComplete="tel" required maxLength={32} placeholder="(11) 99999-9999" /></label>
          <label htmlFor="drop-email">E-mail<input id="drop-email" name="email" type="email" autoComplete="email" required maxLength={254} placeholder="voce@exemplo.com" /></label>
        </div>
        <div className={styles.honeypot} aria-hidden="true"><label>Site<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
        <label className={styles.consent}><input name="consent" type="checkbox" required /><span>{DROP_CONSENT_TEXT}</span></label>
        <button data-ap-button="primary" className={styles.submit} type="submit" disabled={status === "sending"} aria-busy={status === "sending"}>{status === "sending" ? "Cadastrando…" : "Quero receber novidades"}</button>
        <p data-ap-notice="" className={styles.feedback} role={status === "error" ? "alert" : "status"} data-state={status}>{message}</p>
      </form>
    </section>
  );
}

export function StoreExperience() {
  const [selectedProduct, setSelectedProduct] = useState<StoreProduct | null>(null);
  const purchaseDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!selectedProduct) return;
    purchaseDialog.current?.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [selectedProduct]);

  return (
    <EditorialPageShell current="store" className={styles.page}>
      <main id="experiencia" tabIndex={-1}>
        <section className={styles.intro} aria-labelledby="store-title">
          <h1 id="store-title">Vista o que<br />você cria.</h1>
          <div className={styles.introDetails}>
            <p className={styles.introCopy}>Peças da coleção Apogee Builders Club.</p>
            <a data-ap-button="primary" className={styles.availability} href="#produtos">Conhecer a coleção</a>
          </div>
        </section>
        <section className={styles.showcase} aria-labelledby="showcase-title">
          <div className={styles.showcasePhoto}>
            <Image src={featuredPhoto.src} alt={featuredPhoto.alt} width={featuredPhoto.width} height={featuredPhoto.height} sizes="(max-width: 760px) 100vw, 55vw" preload />
          </div>
          <div className={styles.showcaseCopy}>
            <h2 id="showcase-title">{featuredProduct.name}</h2>
            <p>{featuredProduct.description}</p>
            <button
              className={styles.collectionLink}
              data-ap-button="primary"
              type="button"
              data-behavior-action="store_interest"
              aria-haspopup="dialog"
              aria-controls="drop-purchase-dialog"
              onClick={() => setSelectedProduct(featuredProduct)}
            >
              Receber aviso de lançamento
            </button>
          </div>
        </section>
        <section className={styles.collection} aria-labelledby="collection-title" id="produtos">
          <h2 className={styles.collectionTitle} id="collection-title">A coleção.</h2>
          {products.map(product => <ProductGallery key={product.slug} product={product} onBuy={() => setSelectedProduct(product)} />)}
        </section>
        <dialog ref={purchaseDialog} id="drop-purchase-dialog" className={styles.purchaseDialog}
          aria-labelledby="signup-title" aria-describedby="signup-description"
          onClose={() => setSelectedProduct(null)}
          onClick={(event) => { if (event.target === event.currentTarget) purchaseDialog.current?.close(); }}>
          <button data-ap-button="secondary" className={styles.closePurchase} type="button" autoFocus onClick={() => purchaseDialog.current?.close()}>Fechar <X size={18} aria-hidden="true" /></button>
          {selectedProduct ? <DropSignup key={selectedProduct.slug} product={selectedProduct} /> : null}
        </dialog>
      </main>
    </EditorialPageShell>
  );
}

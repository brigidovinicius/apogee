"use client";

import { useEffect, useState } from "react";
import { ArrowRight, LoaderCircle } from "lucide-react";

export function CheckoutSubmit({ preview = false }: { preview?: boolean }) {
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => { if (event.persisted) setPending(false); };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);
  return <button data-ap-button="checkout" type={preview ? "button" : "submit"} aria-disabled={preview || undefined} disabled={pending} aria-busy={pending} onClick={event => {
    if (preview) return;
    const form = event.currentTarget.form;
    if (!form || pending || !form.reportValidity()) return;
    event.preventDefault();
    setPending(true);
    form.requestSubmit();
  }}>{pending ? "Abrindo checkout…" : "Assinar plano anual"}{pending ? <LoaderCircle size={18} aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}</button>;
}

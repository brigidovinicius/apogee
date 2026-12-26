"use client";

import { ActionButton } from "@/components/ui/actions";
import { actionLabels } from "@/lib/action-labels";
import { useEffect, useState } from "react";
import { ArrowRight, LoaderCircle } from "lucide-react";

export function CheckoutSubmit({ preview = false, className, label = actionLabels.subscribe }: { preview?: boolean; className?: string; label?: string }) {
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => { if (event.persisted) setPending(false); };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);
  return <ActionButton variant="checkout" className={className} type={preview ? "button" : "submit"} aria-disabled={preview || undefined} busy={pending} onClick={event => {
    if (preview) return;
    const form = event.currentTarget.form;
    if (!form || pending || !form.reportValidity()) return;
    event.preventDefault();
    setPending(true);
    form.requestSubmit();
  }}>{pending ? actionLabels.paying : label}{pending ? <LoaderCircle size={18} aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}</ActionButton>;
}

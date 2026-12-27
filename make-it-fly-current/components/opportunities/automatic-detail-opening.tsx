"use client";

import { useEffect, useRef } from "react";
import { ActionButton } from "@/components/ui/actions";
import { actionLabels } from "@/lib/action-labels";
import { flushBehavior, trackBehavior } from "@/components/analytics/behavior-client";

type Props = {
  action: string | (() => Promise<void>);
  checkout?: boolean;
};

// Mounting follows an actual navigation. Fetching/prefetching the page alone
// cannot claim the free opportunity or create a Stripe Checkout Session.
export function AutomaticDetailOpening({ action, checkout = false }: Props) {
  const form = useRef<HTMLFormElement>(null);
  const submitted = useRef(false);
  const status = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (form.current && !submitted.current) {
      submitted.current = true;
      if (status.current) status.current.textContent = checkout ? actionLabels.paying : "Abrindo detalhes…";
      if (checkout) { trackBehavior("action", "checkout_start"); void flushBehavior(); }
      form.current.requestSubmit();
    }
  }, [checkout]);

  return <form ref={form} action={action} method={typeof action === "string" ? "post" : undefined} data-radar-detail-opening>
    <p ref={status} data-ap-notice="" role="status" />
    <noscript>{checkout
      ? <ActionButton variant="checkout" type="submit">{actionLabels.pay}</ActionButton>
      : <ActionButton variant="primary" type="submit">Ver detalhes</ActionButton>}</noscript>
  </form>;
}

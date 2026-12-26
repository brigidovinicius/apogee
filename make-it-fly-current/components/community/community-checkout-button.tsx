import { actionLabels } from "@/lib/action-labels";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { communityBillingEnabled } from "@/lib/billing/community-config";
import { annualSummaryPath, communityReturnPath } from "@/lib/billing/community-navigation";
import { CheckoutSubmit } from "./checkout-submit";

export function CommunityCheckoutButton({ preview = false, signedIn = false, subscribed = false, next }: {
  preview?: boolean;
  signedIn?: boolean;
  subscribed?: boolean;
  next?: string;
}) {
  if (subscribed) return <Link data-ap-button="primary" href="/membros" prefetch={false}>Acessar meus recursos</Link>;
  if (preview) return <div data-annual-checkout><CheckoutSubmit preview /></div>;
  if (!communityBillingEnabled()) return null;

  const destination = communityReturnPath(next ?? "/membros");
  if (!signedIn && process.env.COMMUNITY_GUEST_CHECKOUT_ENABLED !== "true") return <div data-annual-checkout>
    <Link data-ap-button="checkout" href={annualSummaryPath(destination)} prefetch={false} data-behavior-action="annual_choose">
      {actionLabels.subscribe} <ArrowRight size={18} aria-hidden="true" />
    </Link>
  </div>;

  const action = signedIn ? "/api/comunidade/assinatura/checkout" : "/api/comunidade/assinatura/iniciar";
  return <form data-annual-checkout action={`${action}?next=${encodeURIComponent(destination)}`} method="post" data-behavior-action="checkout_start">
    <CheckoutSubmit />
  </form>;
}

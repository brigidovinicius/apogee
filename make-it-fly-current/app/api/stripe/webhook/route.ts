import { communityProcessingRequired } from "@/lib/billing/community-config";
import { fulfillCommunityEvent } from "@/lib/billing/community-fulfillment";
import { fulfillCourseEvent } from "@/lib/billing/course-fulfillment";
import { radarBillingEnabled } from "@/lib/billing/config";
import { BillingError, webhookSecret } from "@/lib/billing/config";
import { fulfillRadarEvent } from "@/lib/billing/fulfillment";
import { billingFailure, billingResponse, webhookBody } from "@/lib/billing/http";
import { stripeClient } from "@/lib/billing/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const signature = request.headers.get("stripe-signature");
    if (!signature) throw new BillingError(400, "Assinatura obrigatória.");
    const stripe = stripeClient();
    const secret = webhookSecret();
    const raw = await webhookBody(request);
    let event;
    try { event = stripe.webhooks.constructEvent(raw, signature, secret); }
    catch { throw new BillingError(400, "Assinatura inválida."); }
    if(communityProcessingRequired()) await fulfillCommunityEvent(event);
    if(radarBillingEnabled()) await fulfillRadarEvent(event);
    await fulfillCourseEvent(stripe, event);
    return billingResponse({ received: true });
  } catch (error) { return billingFailure(error); }
}

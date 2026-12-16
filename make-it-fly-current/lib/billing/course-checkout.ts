import "server-only";
import { AI_TEAM_PRICE_CENTS, AI_TEAM_SLUG, type Product } from "@/content/products";
import { applicationOrigin, memberMailAvailable } from "@/lib/members/mail";
import { webhookSecret } from "./config";
import { COURSE_PATH, courseConfig, type CourseConfig } from "./course-store";
import { stripeClient } from "./stripe";

type Checkout = Product["offer"]["checkout"];

// A link pasted into a page could point to a different price than the webhook
// accepts. Always use the URL returned by Stripe for the fulfillment link ID.
async function resolveLink(config: CourseConfig, origin: string): Promise<Checkout> {
  const link = await stripeClient().paymentLinks.retrieve(config.link, {
    expand: ["line_items.data.price.product"],
  }, { timeout: 3500, maxNetworkRetries: 0 });
  const items = link.line_items;
  const item = items?.data[0];
  const price = item?.price;
  const product = price?.product;
  const pattern = config.livemode ? /^https:\/\/buy\.stripe\.com\/[a-zA-Z0-9]+$/ :
    /^https:\/\/buy\.stripe\.com\/test_[a-zA-Z0-9]+$/;
  if (link.id !== config.link || !link.active || link.livemode !== config.livemode ||
      !pattern.test(link.url) || link.currency !== "brl" || link.allow_promotion_codes ||
      link.automatic_tax.enabled || link.optional_items?.length || link.shipping_options.length ||
      link.after_completion.type !== "redirect" || link.after_completion.redirect?.url !== origin + COURSE_PATH ||
      !items || items.has_more || items.data.length !== 1 || !item || item.quantity !== 1 ||
      item.adjustable_quantity?.enabled || item.amount_subtotal !== AI_TEAM_PRICE_CENTS ||
      item.amount_total !== AI_TEAM_PRICE_CENTS || !price || !price.active || price.id !== config.price ||
      price.livemode !== config.livemode || price.currency !== "brl" || price.type !== "one_time" ||
      price.unit_amount !== AI_TEAM_PRICE_CENTS || !product || typeof product === "string" || product.deleted ||
      product.id !== config.product || !product.active || product.livemode !== config.livemode ||
      (config.livemode && product.metadata.course_slug !== AI_TEAM_SLUG)) return;
  return { priceInCents: AI_TEAM_PRICE_CENTS, url: link.url as `https://${string}` };
}

// Coalesce concurrent visits without caching the page or any visitor data.
let cached: { key: string; expires: number; result: Promise<Checkout> } | undefined;

export async function courseCheckout(): Promise<Checkout> {
  if (process.env.STRIPE_GROK_SALES_ENABLED !== "true") return;
  try {
    const config = courseConfig();
    if (!config || !memberMailAvailable() || !process.env.DATABASE_URL) return;
    const origin = applicationOrigin();
    const preview = process.env.APOGEE_LOCAL_PREVIEW === "1";
    if (config.livemode
      ? preview || process.env.MEMBERS_SANDBOX_RECIPIENT !== undefined || origin !== "https://www.apogee.community"
      : !preview || !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin)) return;
    webhookSecret();
    const key = JSON.stringify([config, origin]);
    if (!cached || cached.key !== key || cached.expires <= Date.now()) {
      cached = { key, expires: Date.now() + 30_000, result: resolveLink(config, origin) };
    }
    const checkout = await cached.result;
    if (!checkout) console.warn("Oferta do curso indisponível. Confira o catálogo Stripe.");
    return checkout;
  } catch {
    console.warn("Não foi possível validar o checkout do curso.");
  }
}

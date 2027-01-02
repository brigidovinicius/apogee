import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductSalesPage } from "@/components/products/product-sales-page";
import { AI_TEAM_SLUG, findProduct, productTitle } from "@/content/products";
import { metaReady } from "@/lib/billing/grok-attribution";
import { courseCheckout } from "@/lib/billing/course-checkout";
import { offerLink } from "@/lib/grok-campaign";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }>; searchParams?: Promise<Record<string,string|string[]|undefined>> };

async function getProduct({ params }: Props) {
  const { slug } = await params;
  return findProduct(slug) ?? notFound();
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const product = await getProduct(props);
  const title = `${productTitle(product.title)} | Apogee`;
  const { description, cover } = product;
  const images = cover ? [cover] : [];
  const url = `/produtos/${product.slug}`;
  return {
    title, description,
    robots: { index: false, follow: false },
    alternates: { canonical: url },
    openGraph: { title, description, url, images, siteName: "Apogee", locale: "pt_BR", type: "website" },
    twitter: { card: cover ? "summary_large_image" : "summary", title, description, images },
  };
}

export default async function ProductPage(props: Props) {
  const product = await getProduct(props);
  if (product.slug !== AI_TEAM_SLUG) return <ProductSalesPage product={product} />;
  const link = await courseCheckout();
  // Never mutate the cached Stripe response or share an edition between requests.
  const checkout = link && { ...link, url: offerLink(link.url, await props.searchParams ?? {}) };
  const meta = metaReady();
  const pixelId = meta && checkout && process.env.APOGEE_LOCAL_PREVIEW !== "1" &&
    process.env.APOGEE_GROK_BEHAVIOR_ENABLED === "true" && process.env.APOGEE_BEHAVIOR_ENABLED === "true"
    ? process.env.GROK_META_DATASET_ID : undefined;
  return <ProductSalesPage meta={meta} pixelId={pixelId} product={{ ...product, offer: { ...product.offer, checkout } }} />;
}

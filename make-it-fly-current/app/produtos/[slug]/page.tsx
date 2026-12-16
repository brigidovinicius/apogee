import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductSalesPage } from "@/components/products/product-sales-page";
import { AI_TEAM_PRICE_CENTS, AI_TEAM_SLUG, findProduct, productTitle } from "@/content/products";

type Props = { params: Promise<{ slug: string }> };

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
  // A test link can only be previewed locally. Product/price IDs alone never open sales.
  const url = process.env.STRIPE_GROK_TEST_CHECKOUT_URL;
  if (product.slug === AI_TEAM_SLUG && process.env.APOGEE_LOCAL_PREVIEW === "1" &&
      process.env.STRIPE_MODE === "test" && process.env.STRIPE_GROK_PAYMENT_LINK_ID &&
      url?.startsWith("https://buy.stripe.com/test_") && /^https:\/\/buy\.stripe\.com\/test_[a-zA-Z0-9]+$/.test(url)) {
    return <ProductSalesPage product={{ ...product, offer: { ...product.offer,
      checkout: { priceInCents: AI_TEAM_PRICE_CENTS, url: url as `https://${string}` },
    } }} />;
  }
  return <ProductSalesPage product={product} />;
}

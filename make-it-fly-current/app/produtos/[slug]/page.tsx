import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductSalesPage } from "@/components/products/product-sales-page";
import { findProduct, productTitle } from "@/content/products";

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
  return <ProductSalesPage product={await getProduct(props)} />;
}

import { notFound } from "next/navigation";
import { localOfferPreview } from "@/lib/offer-preview";

export const metadata = { title: "Prévia local | Apogee", robots: { index: false, follow: false } };

export default async function PreviewPage({ params }: { params: Promise<{ screen: string }> }) {
  if (process.env.NODE_ENV === "development" && localOfferPreview()) {
    const { screen } = await params;
    if (screen === "botoes") {
      const { ActionCatalogue } = await import("@/components/ui/action-catalogue");
      return <ActionCatalogue />;
    }
    if (screen !== "radar" && screen !== "membros" && screen !== "entrada") return notFound();
    const { OfferPreviewPage } = await import("@/components/community/offer-preview");
    return <OfferPreviewPage screen={screen} />;
  }
  return notFound();
}

import type { Metadata } from "next";
import { communityReturnPath } from "@/lib/billing/community-navigation";
import { hasPublicBenefits } from "@/lib/benefits/store";
import { localStaticOfferPreview } from "@/lib/offer-preview";
import { CommunitySalesPage } from "@/components/community/community-sales-page";
import { getSessionCookie } from "better-auth/cookies";
import { headers } from "next/headers";
import { getCurrentMember } from "@/lib/members/dal";
import { publishedResourceAvailability } from "@/lib/members/resource-availability";
import { communityAccess } from "@/lib/billing/community-store";

const description = "Veja um projeto por dentro, compare a conta gratuita e o plano anual e escolha por onde começar na Apogee.";

export const metadata: Metadata = {
  title: "Comunidade Apogee | Trilhas de IA, ferramentas e encontros",
  description,
  robots: { index: true, follow: true },
  alternates: { canonical: "https://www.apogee.community/comunidade" },
  openGraph: {
    title: "Comunidade Apogee | Trilhas de IA, ferramentas e encontros",
    description,
    locale: "pt_BR",
    type: "website",
  },
  twitter: { card: "summary", title: "Comunidade Apogee | Trilhas de IA, ferramentas e encontros", description },
};

export default async function CommunityPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const preview = localStaticOfferPreview();
  const member = !preview && getSessionCookie(await headers()) ? await getCurrentMember() : null;
  const annual = member ? await communityAccess(member.id, process.env.STRIPE_MODE !== "test") : null;
  const resources = preview ? { ferramentas: true } : await publishedResourceAvailability();
  const checkoutStatus = params.checkout_error === "429" ? "limited"
    : params.checkout_error === "503" ? "unavailable"
    : params.payment === "cancelled" ? "cancelled"
    : undefined;
  return <CommunitySalesPage resources={resources} checkoutStatus={checkoutStatus} preview={preview} signedIn={Boolean(member)} subscribed={annual?.active} requiresEmailVerification={annual?.requiresEmailVerification} next={communityReturnPath(params.next ?? "/membros")} hasBenefits={preview ? null : await hasPublicBenefits()} />;
}

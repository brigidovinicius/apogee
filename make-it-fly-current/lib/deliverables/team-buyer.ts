import "server-only";
import { communityAccess } from "@/lib/billing/community-store";
import { courseAccess } from "@/lib/billing/course-store";
import { requireSignedInMember } from "@/lib/members/dal";

// Only the Equipe IA chapter and its two directory shortcuts may use this exception.
// Keep the annual entitlement unchanged for every other page, API and file.
export async function standaloneTeamBuyer(next: string) {
  if (!process.env.STRIPE_GROK_PAYMENT_LINK_ID) return null;
  const member = await requireSignedInMember(next, { allowRadarSetup: true });
  if (member.role === "admin" || await courseAccess(member.id).catch(() => null) !== "granted") return null;
  if ((await communityAccess(member.id, process.env.STRIPE_MODE !== "test")).active) return null;
  return member;
}

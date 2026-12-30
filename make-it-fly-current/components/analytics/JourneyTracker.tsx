import { getSessionCookie } from "better-auth/cookies";
import { headers } from "next/headers";
import { getCurrentMember } from "@/lib/members/dal";
import { journeyEnabled, journeyPreference } from "@/lib/members/journey";
import { BehaviorTracker } from "./BehaviorTracker";

// Runtime gates. Public requests never need to look up a member.
export async function JourneyTracker() {
  if (process.env.APOGEE_BEHAVIOR_ENABLED !== "true") return null;
  const ctaEnabled = process.env.APOGEE_CTA_ENABLED === "true";
  const pilot = ctaEnabled && process.env.APOGEE_BEHAVIOR_PILOT_ENABLED === "true";
  const contentEnabled = ctaEnabled && process.env.APOGEE_CONTENT_JOURNEYS_ENABLED === "true";
  const signed = (journeyEnabled() || pilot || contentEnabled) && getSessionCookie(await headers());
  const member = signed ? await getCurrentMember().catch(() => null) : null;
  if (pilot && signed && member?.role !== "member") return null;
  const allowPosts = contentEnabled && (!signed || member?.role === "member");
  const choice = journeyEnabled() && member?.role === "member" ? await journeyPreference(member.id).catch(() => null) : null;
  return <div data-ap-interface="" data-ap-theme="sistema" style={{ display: "contents" }}><BehaviorTracker grokEnabled={process.env.APOGEE_GROK_BEHAVIOR_ENABLED === "true"}
    contentEnabled={allowPosts} pilotEnabled={pilot} ctaEnabled={ctaEnabled} manage={Boolean(choice?.eligible)} grant={choice?.eligible ? choice.grant_id : null} /></div>;
}

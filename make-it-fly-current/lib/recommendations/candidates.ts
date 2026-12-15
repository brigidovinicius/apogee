import "server-only";
import type { Sql, TransactionSql } from "postgres";
import { communityAccess } from "@/lib/billing/community-store";
import { matchRadarProfile } from "@/lib/opportunities/profile-match";
import type { RadarPreferences } from "@/lib/opportunities/radar-preferences";
import type { StudentOpportunity } from "@/lib/opportunities/types";
import { catalogueCandidates } from "./catalogues";
import { itemKey, radarCandidate } from "./ranking";
import type { Candidate, Source, Topic } from "./types";

export async function memberCandidates(sql: Sql | TransactionSql, userId: string, settings: RadarPreferences,
  radar: readonly StudentOpportunity[], now: Date, sources: readonly Topic[]): Promise<Candidate[]> {
  const [account] = await sql`select role from "user" where id=${userId} and not blocked`;
  if (!account || (!settings.profiles.length && !settings.interests.length)) return [];
  // Pass the worker transaction through. The members pool can have only one connection.
  const tools = sources.includes("tool") &&
    (account.role === "admin" || (await communityAccess(userId, process.env.STRIPE_MODE !== "test", sql)).active);
  const benefits = sources.includes("benefit");
  const hidden = await sql<{source: Source; item_id: string}[]>`
    select 'radar' as source, opportunity_id as item_id from radar_recommendation_dismissal where user_id=${userId}
    union all select source, item_id from member_notification where user_id=${userId} and dismissed_at is not null`;
  const excluded = new Set(hidden.map(row => itemKey(row.source, row.item_id)));
  const opportunities = sources.includes("radar") || sources.includes("deadline")
    ? matchRadarProfile(radar, settings, new Set(), now).map(radarCandidate) : [];
  const catalogue = tools || benefits ? await catalogueCandidates(sql, userId, settings, tools, benefits) : [];
  return [...opportunities, ...catalogue].filter(item => !excluded.has(itemKey(item.source, item.itemId)));
}

import "server-only";
import { cache } from "react";
import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "@/lib/members/db";
import { radarPreference, radarPreferenceDelivery, radarRecommendationDismissal } from "@/lib/members/schema";
import { EMPTY_RADAR_PREFERENCES, type RadarPreferences } from "./radar-preferences";

export const getRadarPreference = cache(async (userId: string) => {
  const [preference] = await getDb().select().from(radarPreference).where(eq(radarPreference.userId, userId));
  return preference;
});

export async function saveRadarPreference(userId: string, settings: Partial<RadarPreferences>) {
  await getDb().transaction(async tx => {
    await tx.insert(radarPreference)
      .values({
        userId, settings: { ...EMPTY_RADAR_PREFERENCES, ...settings },
      })
      .onConflictDoUpdate({
        target: radarPreference.userId,
        set: {
          inboxCheckedAt: null,
          settings: sql`${radarPreference.settings} || ${JSON.stringify(settings)}::jsonb`,
        },
      });
    await tx.update(radarPreferenceDelivery).set({ subject: "", body: "" }).where(and(
      eq(radarPreferenceDelivery.userId, userId), isNull(radarPreferenceDelivery.sentAt),
    ));
  });
}

export async function dismissedRadarOpportunities(userId: string) {
  const saved = await getDb().select({ id: radarRecommendationDismissal.opportunityId })
    .from(radarRecommendationDismissal).where(eq(radarRecommendationDismissal.userId, userId));
  return new Set(saved.map(({ id }) => id));
}

export async function dismissRadarOpportunity(userId: string, id: string) {
  await getDb().transaction(async tx => {
    await tx.update(radarPreference).set({ inboxCheckedAt: null }).where(eq(radarPreference.userId, userId));
    await tx.insert(radarRecommendationDismissal)
      .select(tx.select({ userId: radarPreference.userId, opportunityId: sql<string>`${id}`.as("opportunity_id") })
        .from(radarPreference).where(eq(radarPreference.userId, userId)))
      .onConflictDoNothing();
  });
}

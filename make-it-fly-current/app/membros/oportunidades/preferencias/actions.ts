"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSignedInMember } from "@/lib/members/dal";
import { saveRadarPreference } from "@/lib/opportunities/radar-preference-store";
import { parseRadarPreferences, RADAR_FOR_YOU, RADAR_PREFERENCES } from "@/lib/opportunities/radar-preferences";

export async function saveRadarPreferences(_: { error?: string }, data: FormData): Promise<{ error?: string }> {
  const member = await requireSignedInMember(RADAR_PREFERENCES);
  const parsed = parseRadarPreferences(data);
  if ("error" in parsed) return { error: parsed.error };
  try {
    // Delivery choices are managed separately. A stale Radar form cannot re-enable mail.
    await saveRadarPreference(member.id, parsed.settings);
  } catch {
    return { error: "Não conseguimos salvar suas preferências. Tente novamente." };
  }
  revalidatePath(RADAR_PREFERENCES);
  revalidatePath(RADAR_FOR_YOU);
  redirect(RADAR_FOR_YOU);
}

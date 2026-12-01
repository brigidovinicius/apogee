"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSignedInMember } from "@/lib/members/dal";
import { radarPreferenceMailSecret } from "@/lib/opportunities/radar-preference-mail-config";
import { getRadarPreference, saveRadarPreference } from "@/lib/opportunities/radar-preference-store";
import { parseRadarPreferences, RADAR_FOR_YOU, RADAR_PREFERENCES } from "@/lib/opportunities/radar-preferences";

export async function saveRadarPreferences(_: { error?: string }, data: FormData): Promise<{ error?: string }> {
  const member = await requireSignedInMember(RADAR_PREFERENCES);
  const parsed = parseRadarPreferences(data);
  if ("error" in parsed) return { error: parsed.error };
  let email = data.has("email") ? parsed.email : undefined;
  try {
    if (email && email !== "off" && !radarPreferenceMailSecret()) {
      const existing = await getRadarPreference(member.id);
      if (existing?.emailOption !== email) return { error: "Os avisos por e-mail estão temporariamente indisponíveis." };
      email = undefined;
    }
    await saveRadarPreference(member.id, parsed.settings, email);
  } catch {
    return { error: "Não conseguimos salvar suas preferências. Tente novamente." };
  }
  revalidatePath(RADAR_PREFERENCES);
  revalidatePath(RADAR_FOR_YOU);
  redirect(RADAR_FOR_YOU);
}

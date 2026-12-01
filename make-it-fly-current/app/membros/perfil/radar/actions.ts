"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSignedInMember } from "@/lib/members/dal";
import { radarSetupDestination } from "@/lib/members/radar-onboarding";
import { saveRadarPreference } from "@/lib/opportunities/radar-preference-store";
import {
  missingRadarProfileFields, parseMemberProfileAnswers, PROFILE_PREFERENCES, RADAR_FOR_YOU, RADAR_PROFILE_REQUIRED_MESSAGE,
} from "@/lib/opportunities/radar-preferences";

export async function saveProfileAnswers(
  _previous: { error?: string }, data: FormData,
): Promise<{ error?: string }> {
  const member = await requireSignedInMember(PROFILE_PREFERENCES, { allowRadarSetup: true });
  const parsed = parseMemberProfileAnswers(data);
  if ("error" in parsed) return { error: parsed.error };
  if (member.radarProfileRequired && missingRadarProfileFields(parsed.settings)) {
    return { error: RADAR_PROFILE_REQUIRED_MESSAGE };
  }
  try {
    await saveRadarPreference(member.id, parsed.settings);
  } catch {
    return { error: "Não conseguimos salvar seu perfil. Tente novamente." };
  }
  const profilePath = `/membros/perfil/${encodeURIComponent(member.username)}`;
  revalidatePath(PROFILE_PREFERENCES);
  revalidatePath(RADAR_FOR_YOU);
  revalidatePath(profilePath);
  redirect(member.radarProfileRequired && data.has("next") ? radarSetupDestination(data.get("next")) : profilePath);
}

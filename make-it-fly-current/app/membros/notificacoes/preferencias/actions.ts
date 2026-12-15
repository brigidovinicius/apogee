"use server";

import { revalidatePath } from "next/cache";
import { requireSignedInMember } from "@/lib/members/dal";
import { radarPreferenceMailSecret } from "@/lib/opportunities/radar-preference-mail-config";
import { parseNotificationSettings, storeNotificationSettings } from "@/lib/recommendations/settings";
import { NOTIFICATIONS, NOTIFICATION_SETTINGS } from "@/lib/recommendations/types";

export async function saveNotificationSettings(_: { error?: string; saved?: boolean }, form: FormData) {
  const member = await requireSignedInMember(NOTIFICATION_SETTINGS);
  const next = parseNotificationSettings(form);
  if ("error" in next) return { error: next.error };
  try {
    const result = await storeNotificationSettings(member.id, next, Boolean(radarPreferenceMailSecret()));
    if ("error" in result) return { error: result.error };
  } catch {
    return { error: "Não foi possível salvar. Tente novamente." };
  }
  revalidatePath(NOTIFICATION_SETTINGS);
  revalidatePath(NOTIFICATIONS);
  return { saved: true };
}

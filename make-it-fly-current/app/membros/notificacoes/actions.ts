"use server";

import { revalidatePath } from "next/cache";
import { requireSignedInMember } from "@/lib/members/dal";
import { RADAR_FOR_YOU } from "@/lib/opportunities/radar-preferences";
import { updateNotification } from "@/lib/recommendations/inbox";
import { NOTIFICATIONS } from "@/lib/recommendations/types";

export async function changeNotification(_: { ok: boolean } | null, form: FormData) {
  const member = await requireSignedInMember(NOTIFICATIONS);
  const intent = form.get("intent");
  if (intent !== "read" && intent !== "all" && intent !== "dismiss") return { ok: false };
  if (intent === "all" && form.get("sessionKey") !== member.radarPromptSession) return { ok: false };
  const id = String(form.get("id") ?? "");
  if (intent !== "all" && !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) return { ok: false };
  try {
    if (!await updateNotification(member.id, intent, id)) return { ok: false };
  } catch {
    return { ok: false };
  }
  revalidatePath(NOTIFICATIONS);
  if (intent === "dismiss") revalidatePath(RADAR_FOR_YOU);
  return { ok: true };
}

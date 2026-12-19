"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getCurrentMember } from "@/lib/members/dal";
import { journeySettingsAvailable, setJourneyPreference } from "@/lib/members/journey";

export async function changeJourney(previous: string, form: FormData) {
  const member = await getCurrentMember();
  const choice = form.get("choice");
  if (!member || form.get("session") !== member.radarPromptSession || !journeySettingsAvailable() ||
      (choice !== "allow" && choice !== "remove")) return "error";
  const h = await headers();
  if (choice === "allow" && (h.get("dnt") === "1" || h.get("sec-gpc") === "1")) return "refused";
  try {
    await setJourneyPreference(member.id, choice === "allow");
    revalidatePath("/", "layout");
    return choice === "allow" ? "saved" : "removed";
  } catch { return "error"; }
}

"use server";

import { revalidatePath } from "next/cache";
import { requireSignedInMember } from "@/lib/members/dal";
import { dismissRadarOpportunity } from "@/lib/opportunities/radar-preference-store";
import { RADAR_FOR_YOU } from "@/lib/opportunities/radar-preferences";

export type DismissalResult = { kind: "dismissed" | "error"; opportunityId: string } | null;

export async function dismissRecommendation(_previous: DismissalResult, form: FormData): Promise<DismissalResult> {
  const member = await requireSignedInMember(RADAR_FOR_YOU);
  const opportunityId = form.get("opportunityId");
  if (typeof opportunityId !== "string" || !/^radar-[A-Za-z0-9_-]{1,194}$/.test(opportunityId)) {
    return { kind: "error", opportunityId: "" };
  }
  try {
    await dismissRadarOpportunity(member.id, opportunityId);
  } catch {
    return { kind: "error", opportunityId };
  }
  revalidatePath(RADAR_FOR_YOU);
  return { kind: "dismissed", opportunityId };
}

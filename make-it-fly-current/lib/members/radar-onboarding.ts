import "server-only";
import { missingRadarProfileFields, PROFILE_PREFERENCES } from "@/lib/opportunities/radar-preferences";
import { getRadarPreference } from "@/lib/opportunities/radar-preference-store";
import { safeNextPath } from "./validation";

export function radarProfileRequiredFor(createdAt: Date | string) {
  const from = process.env.APOGEE_RADAR_PROFILE_REQUIRED_FROM;
  if (!from || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(from)) return false;
  const cutoff = Date.parse(from);
  const registration = typeof createdAt === "string" ? Date.parse(createdAt) : createdAt?.getTime();
  return Number.isFinite(cutoff) && registration >= cutoff;
}

export function radarSetupDestination(value: unknown) {
  const next = safeNextPath(value);
  const pathname = next.split(/[?#]/, 1)[0].replace(/\/$/, "");
  return pathname === PROFILE_PREFERENCES || pathname === "/membros/perfil/configurar" ? "/membros" : next;
}

export function radarSetupPath(next?: string) {
  return `${PROFILE_PREFERENCES}?next=${encodeURIComponent(radarSetupDestination(next))}`;
}

export async function needsRadarSetup(member: { id: string; radarProfileRequired: boolean }) {
  if (!member.radarProfileRequired) return false;
  const preference = await getRadarPreference(member.id);
  return Boolean(missingRadarProfileFields(preference?.settings));
}

import "server-only";
import { isUrgent } from "@/lib/recommendations/ranking";
import { NOTIFICATION_SETTINGS, type Candidate } from "@/lib/recommendations/types";
import type { RadarEmail } from "./radar-preferences";
import { dateInBrazil } from "./types";

const hour = 3_600_000;
const day = 24 * hour;
const brDate = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo", dateStyle: "short",
});
const labels = { radar: "Radar", tool: "Caixa de Ferramentas", benefit: "Benefícios" };

// Preserve the original Radar keys in the delivery history.
export function deliveryId(item: Candidate) {
  return item.source === "radar" ? item.itemId : `${item.source}:${item.itemId}`;
}

export function candidatesForMail(items: readonly Candidate[], now: Date, enabledAt: Date | string, sources: readonly string[]) {
  const time = now.getTime();
  const from = Math.max(time - 7 * day, new Date(enabledAt).getTime());
  return items.filter(item => {
    if (!sources.includes(item.source) || !item.canNotify || item.checkRequirements ||
        !(item.publishedAt >= from && item.publishedAt <= time)) return false;
    if (item.source !== "radar") return true;
    return item.deadline !== undefined && Number.isFinite(item.deadline) && item.deadline >= time + 6 * hour &&
      item.verifiedAt !== undefined && item.verifiedAt >= time - 7 * day && item.verifiedAt <= time;
  });
}

function digestText(items: Candidate[], origin: string) {
  const entries = items.map(item => {
    const link = new URL(item.href, origin);
    if (link.origin !== origin || !link.pathname.startsWith("/membros/")) throw new Error("Destino de recomendação inválido.");
    const lines = [`${labels[item.source]} · ${item.title}`.replace(/[\r\n]+/g, " "), item.reason.replace(/[\r\n]+/g, " ")];
    if (item.source === "radar" && item.deadline) {
      const date = item.hasDeadlineTime
        ? new Date(item.deadline).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) + " (Brasília)"
        : brDate.format(item.deadline);
      lines.push(`Prazo de inscrição: ${date}`);
    }
    return [...lines, link.href].join("\n");
  });
  return [...entries, "Confira as condições de cada recomendação na Apogee.",
    `Gerenciar preferências: ${new URL(NOTIFICATION_SETTINGS, origin).href}`].join("\n\n");
}

export function planRecommendationDigest(matches: readonly Candidate[], email: RadarEmail, now: Date, sent: {
  keys: ReadonlySet<string>; opportunityIds: ReadonlySet<string>;
}, origin: string) {
  const actionable = matches.filter(item => !sent.opportunityIds.has(deliveryId(item))).sort((a, b) =>
    b.score - a.score || (a.deadline ?? Infinity) - (b.deadline ?? Infinity) ||
    b.publishedAt - a.publishedAt || deliveryId(a).localeCompare(deliveryId(b)));
  if (email === "off" || !actionable.length) return null;
  const today = dateInBrazil(now);
  const week = new Date(`${today}T00:00:00Z`);
  week.setUTCDate(week.getUTCDate() - (week.getUTCDay() + 6) % 7);
  const weeklyKey = `weekly-${week.toISOString().slice(0, 10)}`;
  const urgentKey = `urgent-${today}`;
  const regular = !sent.keys.has(weeklyKey);
  if (!regular && (email !== "urgent" || sent.keys.has(urgentKey))) return null;

  // Keep the highest-ranked match of each subscribed catalogue before filling the digest.
  const pool = regular ? actionable : actionable.filter(item => isUrgent(item, now.getTime()));
  const firstBySource = new Map<Candidate["source"], Candidate>();
  for (const item of pool) if (!firstBySource.has(item.source)) firstBySource.set(item.source, item);
  const selectedById = new Map<string, Candidate>();
  for (const item of [...firstBySource.values(), ...pool]) {
    selectedById.set(deliveryId(item), item);
    if (selectedById.size === 5) break;
  }
  const selected = [...selectedById.values()];
  if (!selected.length) return null;
  return {
    key: regular ? weeklyKey : urgentKey,
    opportunityIds: selected.map(deliveryId),
    subject: regular ? "Apogee para você · Recomendações da semana" : "Radar Apogee · Prazos próximos",
    body: digestText(selected, origin),
  };
}

// A retry must send the same payload, and only while every included item is still eligible.
export function digestStillValid(delivery: { delivery_key: string; opportunity_ids: string[]; body: string },
  eligible: readonly Candidate[], email: RadarEmail, now: Date, origin: string) {
  const urgent = delivery.delivery_key.startsWith("urgent-");
  if (email === "off" || (urgent && email !== "urgent")) return false;
  const byId = new Map(eligible.map(item => [deliveryId(item), item]));
  const items: Candidate[] = [];
  for (const id of delivery.opportunity_ids) {
    const item = byId.get(id);
    if (!item || (urgent && !isUrgent(item, now.getTime()))) return false;
    items.push(item);
  }
  return items.length > 0 && digestText(items, origin) === delivery.body;
}

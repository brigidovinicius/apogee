import { surfaces, zoneNames, actionNames, validCta } from "../cta-contract";
import { shiftBehaviorDay, type BehaviorDailyRow } from "./behavior-insights";

export type CtaFilters = { pagina?: string | string[]; dias?: string | string[]; dispositivo?: string | string[] };

export function buildCtaReport(today: string, rows: BehaviorDailyRow[], filters: CtaFilters, range?: { days: number; end: string }) {
  const page = typeof filters.pagina === "string" && Object.hasOwn(surfaces, filters.pagina) ? filters.pagina : "home";
  const days = range?.days ?? (filters.dias === "7" ? 7 : 30);
  const end = range?.end ?? today;
  const device = filters.dispositivo === "mobile" || filters.dispositivo === "desktop" ? filters.dispositivo : "all";
  const from = shiftBehaviorDay(end, 1 - days);
  const counts = new Map<string, number>();
  let first: string | null = null;
  const daily = Array.from({length: days}, (_, i) => ({ day: shiftBehaviorDay(from, i), views: 0, acted: 0 }));
  for (const row of rows) {
    if (row.page !== page || (device !== "all" && device !== row.device) || !validCta(page, row.event, row.target)) continue;
    if (row.event === "reading_start" && (!first || row.day < first)) first = row.day;
    if (row.day < from || row.day > end) continue;
    const key = row.event + "/" + row.target;
    const value = Number(row.total);
    const total = (counts.get(key) ?? 0) + value;
    if (!Number.isSafeInteger(total) || value < 0) throw new Error("Invalid CTA count");
    counts.set(key, total);
    if (row.event === "reading_start" || row.event === "reading_action") {
      const day = daily.find(d => d.day === row.day)!;
      if (row.event === "reading_start") day.views += value;
      else day.acted += value;
    }
  }
  const count = (event: string, key = "view") => counts.get(event + "/" + key) ?? 0;
  const zones = surfaces[page].zones.map(k => ({
    name: zoneNames[k], views: count("zone_view", k), pauses: count("zone_pause", k),
    last: count("last_zone", k), quiet: count("last_quiet", k),
  }));
  const buttons = surfaces[page].actions.map(k => ({
    name: actionNames[k], views: count("cta_view", k), clicks: count("cta_click", k),
  })).filter(b => b.views || b.clicks).sort((a,b) => b.views - a.views);
  return { page, days, device, first, partial: end === today, daily, zones, buttons, views: count("reading_start"), acted: count("reading_action") };
}

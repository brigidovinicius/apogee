import "server-only";
import { buildCtaReport, type CtaFilters } from "./cta-report";
import { buildGrokReport, type GrokReport } from "./grok-insights";
import { requireAdmin } from "./access";
import { getSql } from "@/lib/members/db";
import { buildBehaviorInsights, type BehaviorDailyRow, type BehaviorInsights, type BehaviorSummaryRow } from "./behavior-insights";
export type { BehaviorSummaryRow } from "./behavior-insights";
type Overview = { state: "disabled" | "unavailable"; rows: BehaviorSummaryRow[] } | { state: "ready"; rows: BehaviorSummaryRow[]; insights: BehaviorInsights; grok: GrokReport | null; cta: ReturnType<typeof buildCtaReport> | null };
type Snapshot = { today: string; first_day: string | null; records: BehaviorDailyRow[] };
export async function getBehaviorOverview(filters: CtaFilters = {}): Promise<Overview> {
  await requireAdmin("/admin/comportamento");
  if (process.env.APOGEE_BEHAVIOR_ENABLED !== "true") return { state: "disabled", rows: [] };
  try {
    const [snapshot] = await getSql()<Snapshot[]>`with reference as (
        select (now() at time zone 'America/Sao_Paulo')::date as today
      ) select today::text,
      (select min(day)::text from apogee_behavior_daily where day <= reference.today) as first_day,
      coalesce((select jsonb_agg(jsonb_build_object('day', day::text, 'page', page, 'event', event,
        'target', target, 'device', device, 'total', count::text) order by day, page, event, target, device)
        from apogee_behavior_daily where day between reference.today - 29 and reference.today), '[]'::jsonb) as records
      from reference`;
    if (!snapshot) throw new Error("Aggregate snapshot unavailable");
    const overview = buildBehaviorInsights(snapshot.today, snapshot.first_day, snapshot.records);
    const grok = process.env.APOGEE_GROK_BEHAVIOR_ENABLED === "true"
      ? buildGrokReport(snapshot.today, snapshot.records) : null;
    const cta = process.env.APOGEE_CTA_ENABLED === "true"
      ? buildCtaReport(snapshot.today, snapshot.records, filters) : null;
    return { state: "ready", ...overview, grok, cta };
  } catch { return { state: "unavailable", rows: [] }; }
}

import "server-only";
import { requireAdmin } from "./access";
import { getSql } from "@/lib/members/db";
import type { BehaviorDailyRow } from "./behavior-insights";
import { parseBehaviorParams, type BehaviorParams } from "./behavior-scope";
import { buildBehaviorReport, type BehaviorReport } from "./behavior-report";

export type { BehaviorSummaryRow } from "./behavior-insights";
type Overview = { state: "disabled" | "unavailable" | "invalid"; rows: [] } | ({ state: "ready"; pilot: boolean; content:boolean } & BehaviorReport);
type Snapshot = { today: string; records: BehaviorDailyRow[] };

export async function getBehaviorOverview(params: BehaviorParams = {}): Promise<Overview> {
  await requireAdmin("/admin/comportamento");
  if (process.env.APOGEE_BEHAVIOR_ENABLED !== "true") return { state: "disabled", rows: [] };
  const filter = parseBehaviorParams(params);
  if (!filter) return { state: "invalid", rows: [] };
  try {
    // Only retained daily counters, including history for first dates and closed-period comparisons.
    // No search text reaches SQL. Only the display page is paginated.
    const [snapshot] = await getSql()<Snapshot[]>`with reference as (
        select (now() at time zone 'America/Sao_Paulo')::date as today
      ) select today::text,
      coalesce((select jsonb_agg(jsonb_build_object('day', day::text, 'page', page, 'event', event,
        'target', target, 'device', device, 'total', count::text))
        from apogee_behavior_daily where day between reference.today - 89 and reference.today
          and (${filter.pagina}::text = 'all' or page = ${filter.pagina})
          and (${filter.dispositivo}::text = 'all' or device = ${filter.dispositivo})), '[]'::jsonb) as records
      from reference`;
    if (!snapshot) throw new Error("Aggregate snapshot unavailable");
    const overview = buildBehaviorReport(snapshot.today, snapshot.records, filter, {
      grok: process.env.APOGEE_GROK_BEHAVIOR_ENABLED === "true",
      cta: process.env.APOGEE_CTA_ENABLED === "true",
    });
    return overview ? { state: "ready", content:process.env.APOGEE_CONTENT_JOURNEYS_ENABLED==="true" && overview.enabled.cta, pilot: process.env.APOGEE_BEHAVIOR_PILOT_ENABLED === "true" && overview.enabled.cta, ...overview } : { state: "invalid", rows: [] };
  } catch { return { state: "unavailable", rows: [] }; }
}

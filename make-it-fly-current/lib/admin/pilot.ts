import "server-only";
import { requireAdmin } from "./access";
import { getSql } from "@/lib/members/db";
import { pilotActive } from "@/lib/pilot-store";
import { pilotPages } from "@/lib/pilot-contract";
import { buildPilotReport, parsePilot, safeTotal, type LegacyRow, type PilotReport, type PilotRow } from "./pilot-report";
import { reportRange, type BehaviorParams } from "./behavior-scope";

type Snapshot = { today:string; records:PilotRow[] };
export type Operations = { mode:"test"|"live"; annual:number; refunded:number; guestSessions:number; claimed:number;
  coursePaid:number; courseAssigned:number; courseRefunded:number };
export type PilotOverview =
  | { state:"disabled"|"invalid"|"unavailable" }
  | { state:"ready"; report:PilotReport; active:boolean; grok:boolean; operations:Operations | null };

// Independent operational cohorts. No linkage between browser events, people and orders.
async function operationalCounts(report: PilotReport): Promise<Operations | null> {
  const mode = process.env.STRIPE_MODE;
  if (process.env.APOGEE_PILOT_OPERATIONS_ENABLED !== "true" || (mode !== "live" && mode !== "test") ||
      report.filter.dispositivo !== "all" || !["all","P010","P027","P024","P042"].includes(report.filter.pagina)) return null;
  const { start,end } = report.range;
  try {
    const [row] = await getSql()`with bounds as (
      select ${start}::date::timestamp at time zone 'America/Sao_Paulo' as a,
        (${end}::date+1)::timestamp at time zone 'America/Sao_Paulo' as b
    ), annual as (
      select count(*) filter (where i.status='paid' and not i.fraud_review_required) as paid,
        count(*) filter (where i.status='refunded') as refunded
      from community_invoice i join community_subscription s on s.id=i.subscription_id cross join bounds
      where s.livemode=${mode === "live"} and i.period_start>=a and i.period_start<b and i.period_start<=now()
    ), guest as (
      select count(*) filter (where session_id is not null) as sessions,
        count(*) filter (where status='complete' and claimed_at is not null) as claimed
      from community_guest_checkout cross join bounds where livemode=${mode === "live"} and created_at>=a and created_at<b
    ), course as (
      select count(*) filter (where status='paid') as course_paid,
        count(*) filter (where status='paid' and user_id is not null) as assigned,
        count(*) filter (where status='refunded') as course_refunded
      from course_purchase cross join bounds where livemode=${mode === "live"} and course_slug='sua-equipe-de-funcionarios-ia'
        and recorded_at>=a and recorded_at<b
    ) select * from annual cross join guest cross join course`;
    return {mode,annual:safeTotal(row.paid),refunded:safeTotal(row.refunded),guestSessions:safeTotal(row.sessions),
      claimed:safeTotal(row.claimed),coursePaid:safeTotal(row.course_paid),courseAssigned:safeTotal(row.assigned),
      courseRefunded:safeTotal(row.course_refunded)};
  } catch { return null; }
}

export async function getPilotOverview(params: BehaviorParams, includeOperations = true): Promise<PilotOverview> {
  await requireAdmin("/admin/comportamento");
  const filter = parsePilot(params);
  if (!filter) return {state:"invalid"};
  const active = pilotActive();
  if (!active && process.env.APOGEE_BEHAVIOR_PILOT_REPORT !== "true") return {state:"disabled"};
  try {
    const sql = getSql();
    const [snapshot] = await sql<Snapshot[]>`with reference as (
        select (now() at time zone 'America/Sao_Paulo')::date as today
      ) select today::text,
      coalesce((select jsonb_agg(jsonb_build_object('day',day::text,'page',page,'event',event,'target',target,
        'device',device,'total',count::text) order by day,page,event,target,device)
        from apogee_behavior_pilot_daily where day between reference.today - 89 and reference.today
          and (${filter.pagina}::text = 'all' or page = ${filter.pagina})
          and (${filter.dispositivo}::text = 'all' or device = ${filter.dispositivo})), '[]'::jsonb) as records
      from reference`;
    const range = reportRange(snapshot.today, filter);
    if (!range) return {state:"invalid"};
    const legacy = filter.pagina === "all" ? "all" : pilotPages[filter.pagina].legacy;
    const previous = legacy ? await sql<LegacyRow[]>`select page, sum(count)::text as total
      from apogee_behavior_daily where day between ${range.start}::date and ${range.end}::date and event='page_view'
        and (${legacy}::text = 'all' or page = ${legacy})
        and (${filter.dispositivo}::text = 'all' or device = ${filter.dispositivo}) group by page` : [];
    const report = buildPilotReport(snapshot.today, snapshot.records, filter, previous);
    if (!report) return {state:"invalid"};
    return {state:"ready", report, active, grok:process.env.APOGEE_GROK_BEHAVIOR_ENABLED === "true",
      operations:includeOperations ? await operationalCounts(report) : null};
  } catch { return {state:"unavailable"}; }
}

import "server-only";
import { requireAdmin } from "./access";
import { getSql } from "@/lib/members/db";
import { pagesActive } from "../page-store";
import { shiftBehaviorDay } from "./behavior-insights";
import { reportRange, type BehaviorParams } from "./behavior-scope";
import { buildPilotReport, safeTotal, type PilotReport, type PilotRow } from "./pilot-report";
import { limitedModels, parsePageReport, sourceMetrics, type PageOverview, type SourceKey } from "./page-report";

// Independent source totals. Never join to the browser series, a person or an individual item.
async function sourceCounts(report:PilotReport){
  const {range,filter}=report;
  if(process.env.APOGEE_PAGE_OPERATIONS_ENABLED!=="true" || filter.dispositivo!=="all" ||
    (filter.pagina!=="all" && !Object.values(sourceMetrics).some(([id])=>id===filter.pagina)))return null;
  try{
    const rows=await getSql()<{metric:SourceKey;total:string}[]>`
      with bounds as (
        select ${range.start}::date::timestamp at time zone 'America/Sao_Paulo' as a,
               (${range.end}::date+1)::timestamp at time zone 'America/Sao_Paulo' as b
      ), records as (
        select 'store' as metric, consented_at as at_time from store_drop_signup,bounds where consented_at>=a and consented_at<b
        union all select 'redeemed',started_at from member_benefit_redemption,bounds where started_at>=a and started_at<b
        union all select 'verified',reviewed_at from member_benefit_redemption,bounds where status='confirmed' and reviewed_at>=a and reviewed_at<b
        union all select 'saved',created_at from member_benefit_saved,bounds where created_at>=a and created_at<b
        union all select 'collections',created_at from radar_calendar_collection,bounds where created_at>=a and created_at<b
        union all select 'surveys',created_at from apogee_survey_response,bounds where created_at>=a and created_at<b and expires_at>now()
        union all select 'vouchers',linked_at from workshop_voucher_assignment,bounds where linked_at>=a and linked_at<b
      ), daily as (
        select metric,(at_time at time zone 'America/Sao_Paulo')::date as day,count(*) as n
        from records group by 1,2 having count(*)>=5
      ) select metric,sum(n)::text as total from daily group by metric`;
    const totals:Partial<Record<SourceKey,number>>={};
    for(const r of rows)if(filter.pagina==="all" || sourceMetrics[r.metric][0]===filter.pagina)totals[r.metric]=safeTotal(r.total);
    return totals;
  }catch{return null;}
}

export async function getPageOverview(params:BehaviorParams,includeOperations=true):Promise<PageOverview>{
  await requireAdmin("/admin/comportamento");
  const filter=parsePageReport(params);
  if(!filter)return {state:"invalid"};
  const active=pagesActive();
  if(!active && process.env.APOGEE_PAGE_JOURNEYS_REPORT!=="true")return {state:"disabled"};
  try{
    const sql=getSql();
    const [{today}]=await sql<{today:string}[]>`select (now() at time zone 'America/Sao_Paulo')::date::text as today`;
    const range=reportRange(today,filter);
    if(!range)return {state:"invalid"};
    const {pagina,dispositivo}=filter;
    const prior=shiftBehaviorDay(range.start,-range.days);
    const start=!range.partial && prior>=shiftBehaviorDay(today,-89) ? prior : range.start;
    // Protection is evaluated before adding up days and devices, including the previous period and CSV.
    const [snapshot]=await sql<{records:PilotRow[];hidden:string[]}[]>`with selected as (
        select day,page,device,event,target,count,
          coalesce(max(count) filter(where event='view') over(partition by page,day,device),0) as openings
        from apogee_page_daily
        where day between ${start}::date and ${range.end}::date
          and (${pagina}::text='all' or page=${pagina}) and (${dispositivo}::text='all' or device=${dispositivo})
          and (${pagina}::text<>'all' or event in ('view','reading','any_click','goal_seen','goal'))
      ), classified as (
        select *,openings<5 and page in (select jsonb_array_elements_text(${JSON.stringify(limitedModels)}::text::jsonb)) as masked
        from selected
      ), visible as (
        select day::text,page,device,event,target,count::text as total from classified where not masked
      ) select coalesce((select jsonb_agg(v order by day,page,device,event,target) from visible v),'[]'::jsonb) as records,
        coalesce((select jsonb_agg(distinct page) from classified where masked and day>=${range.start}::date),'[]'::jsonb) as hidden`;
    const report=buildPilotReport(today,snapshot.records,filter,[],false,true);
    if(!report)return {state:"invalid"};
    return {state:"ready",report,active,hidden:snapshot.hidden,operations:includeOperations ? await sourceCounts(report) : null};
  }catch{return {state:"unavailable"};}
}

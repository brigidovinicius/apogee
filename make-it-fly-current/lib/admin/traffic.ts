import "server-only";
import { requireAdmin } from "./access";
import { getSql } from "@/lib/members/db";
import { isTraffic } from "../traffic";
import { trafficEnabled } from "../traffic-store";
import { isPageEvent } from "../page-contract";
import { isPilotRecord } from "../pilot-contract";
import { isContentSignal } from "../content-contract";
import { validBehaviorEvent } from "../behavior-contract";
import { limitedModels } from "./page-report";
import { parseTraffic, specs, type TrafficRow } from "./traffic-report";
import { reportRange, type BehaviorParams } from "./behavior-scope";

const protectedPages = [...new Set([...limitedModels,...Object.keys(specs).filter(key=>
  specs[key].minimal || specs[key].path.startsWith("/membros")),
  "member_learning","member_events","member_toolbox","member_benefits","login","signup","password_recovery",
  "radar_saved","radar_calendar","radar_access","collections","collection_detail","annual_summary"])];
function validRow({version,page,event,target,device,traffic,total}:TrafficRow){
  const row={page,event,target,device};
  if(!isTraffic(traffic) || !Number.isSafeInteger(Number(total)) || Number(total)<=0) return false;
  if(version===4)return isPageEvent(row);
  if(version===3)return isContentSignal(row);
  if(version===2)return isPilotRecord(row);
  return version===1 && (validBehaviorEvent(row) ||
    (page==="signup" && event==="action" && target==="signup_confirmed") ||
    (page==="store" && event==="drop_signup_completed" && target==="waitlist"));
}

export async function getTrafficOverview(params:BehaviorParams) {
  await requireAdmin("/admin/comportamento");
  const filter=parseTraffic(params);
  if(!filter || (params.versao!==undefined && params.versao!=="trafego"))return {state:"invalid"} as const;
  if(!trafficEnabled() || process.env.APOGEE_BEHAVIOR_ENABLED!=="true")return {state:"disabled"} as const;
  try {
    const sql=getSql();
    const [{today}]=await sql<{today:string}[]>`select (now() at time zone 'America/Sao_Paulo')::date::text as today`;
    const range=reportRange(today,filter);
    if(!range)return {state:"invalid"} as const;
    const {pagina,item,legacy,dispositivo}=filter;
    // Suppress at the finest opening grain, before aggregating classes, posts, devices or days.
    const [snapshot]=await sql<{rows:TrafficRow[];masked:boolean;title:string|null;first:string|null}[]>`
      with selected as (
        select version,day,page,item,device,event,target,traffic,count,
          coalesce(max(count) filter(where event in ('page_view','view'))
            over(partition by version,day,page,item,device,traffic),0) as openings
        from apogee_traffic_daily
        where day between ${range.start}::date and ${range.end}::date
          and (version=1)=${legacy}::boolean
          and (${pagina}::text='all' or page=${pagina})
          and (${item}::text='' or item=${item})
          and (${dispositivo}::text='all' or device=${dispositivo})
      ), cells as (
        select *, openings<5 and (version=3 or
          page in(select jsonb_array_elements_text(${JSON.stringify(protectedPages)}::text::jsonb))) as hidden
        from selected
      ), totals as (
        select version,page,device,event,target,traffic,sum(count)::text as total
        from cells where not hidden group by version,page,device,event,target,traffic
      ) select coalesce((select jsonb_agg(t order by page,event,target,device,traffic) from totals t),'[]'::jsonb) as rows,
        exists(select 1 from cells where hidden) as masked,
        (select min(day)::text from cells where not hidden) as first,
        (select title from apogee_content_registry where code=${item}) as title`;
    if(item && !snapshot.title) return {state:"invalid"} as const;
    if(!snapshot.rows.every(validRow))return {state:"unavailable"} as const;
    return {state:"ready",filter,range,today,...snapshot} as const;
  } catch {
    return {state:"unavailable"} as const;
  }
}
export type TrafficOverview=Awaited<ReturnType<typeof getTrafficOverview>>;

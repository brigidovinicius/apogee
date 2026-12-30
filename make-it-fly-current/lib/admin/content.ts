import "server-only";
import {requireAdmin} from "./access";
import {getSql} from "@/lib/members/db";
import {contentActive} from "../content-store";
import {contentCode,contentId} from "../content-contract";
import {reportRange,type BehaviorParams} from "./behavior-scope";
import {shiftBehaviorDay} from "./behavior-insights";
import {buildPilotReport,safeTotal,type PilotRow} from "./pilot-report";
import {contentSize,parseContent,type ContentOverview,type ItemTotal} from "./content-report";

type Snapshot={records:PilotRow[];items:ItemTotal[];found:string;attributed:string;protected:boolean;catalogued:string};

export async function getContentOverview(params:BehaviorParams,exportPosts=false):Promise<ContentOverview>{
  await requireAdmin("/admin/comportamento");
  const filter=parseContent(params);
  if(!filter || (exportPosts && filter.item))return {state:"invalid"};
  const active=contentActive();
  if(!active && process.env.APOGEE_CONTENT_JOURNEYS_REPORT!=="true")return {state:"disabled"};
  try{
    const sql=getSql();
    const [{today}]=await sql<{today:string}[]>`select (now() at time zone 'America/Sao_Paulo')::date::text as today`;
    const range=reportRange(today,filter);
    if(!range)return {state:"invalid"};
    const {pagina:page,item,dispositivo:device}=filter;
    // An item link can retain its previous list position, but that context never restricts the item.
    const term=item ? "" : filter.busca, bloco=item ? 1 : filter.bloco;
    const summary=!item;
    const from=shiftBehaviorDay(range.start,-range.days);
    const start=!range.partial && from>=shiftBehaviorDay(today,-89) ? from : range.start;
    // Fixed day/device cells enforce the same visibility at every level, including exports.
    // No raw title, slug or form input is used to construct SQL fragments.
    const [s]=await sql<Snapshot[]>`with windowed as (
      select day,page,item,device,event,target,count from apogee_content_daily
      where day between ${start}::date and ${range.end}::date
        and (${page}::text='all' or page=${page}) and (${item}::text='' or item=${item})
        and (${device}::text='all' or device=${device})
        and (not ${summary}::boolean or event in ('view','reading','any_click','goal_seen','goal'))
    ), cells as (
      select day,page,item,device, coalesce(max(count) filter (where event='view'),0)>=5 as ok
      from windowed group by day,page,item,device
    ), eligible as (
      select w.* from windowed w join cells using(day,page,item,device) where ok
    ), totals as (
      select day::text,page,device,event,target,sum(count)::text as total
      from eligible group by day,page,device,event,target
    ), metrics as (
      select item, sum(count) filter(where event='view') as views,
        sum(count) filter(where event='reading') as reading,
        sum(count) filter(where event='any_click') as clicked,
        sum(count) filter(where event='goal_seen') as seen, sum(count) filter(where event='goal') as goal
      from eligible where day>=${range.start}::date group by item
    ), hidden as (select distinct item from cells where not ok and day>=${range.start}::date),
    posts as (
      select code,title,canonical,true as active from apogee_content_registry
      union all
      select distinct item,'Post fora de publicação',null::text,false from cells
      where not exists(select 1 from apogee_content_registry where code=cells.item)
    ), catalog as (
      select c.code,c.title,c.canonical,c.active,coalesce(m.views,0) as views,coalesce(m.reading,0) as reading,
        coalesce(m.clicked,0) as clicked,coalesce(m.seen,0) as seen,coalesce(m.goal,0) as goal,h.item is not null as protected
      from posts c left join metrics m on m.item=c.code left join hidden h on h.item=c.code
      where (${item}::text='' or c.code=${item}) and
        (${term}::text='' or strpos(lower(c.title),lower(${term}))>0 or strpos(lower(c.code),lower(${term}))>0)
    ), visible as (
      select * from catalog order by views desc,code limit ${exportPosts ? null : contentSize}::integer offset ${exportPosts ? 0 : (bloco-1)*contentSize}
    )
    select coalesce((select jsonb_agg(t order by day,page,event,target,device) from totals t),'[]') as records,
      coalesce((select jsonb_agg(v order by views desc,code) from visible v),'[]') as items,
      (select count(*)::text from catalog) as found,
      (select count(*)::text from apogee_content_registry) as catalogued,
      (select coalesce(sum(views),0)::text from metrics) as attributed,
      exists(select 1 from hidden) as protected`;
    if(!s || s.items.some(r=>!contentCode(r.code) || (r.active && (!r.canonical || contentId(r.canonical)!=="P004")) ||
      ![r.views,r.reading,r.clicked,r.seen,r.goal].every(v=>Number.isSafeInteger(v) && v>=0)))return {state:"unavailable"};
    const chosen=contentCode(item) ? s.items[0] : null;
    if(contentCode(item) && (!chosen || chosen.code!==item))return {state:"invalid"};
    const report=buildPilotReport(today,s.records,filter,[],true);
    const attributed=safeTotal(s.attributed);
    if(!report || report.count("view")!==attributed)return {state:"unavailable"};
    return {state:"ready",active,report,filter,items:s.items,found:safeTotal(s.found),chosen,protected:s.protected,
      catalogued:safeTotal(s.catalogued)};
  }catch{return {state:"unavailable"};}
}

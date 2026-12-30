import "server-only";
import type { Traffic } from "./traffic";
import { recordTraffic } from "./traffic-store";
import { getSql } from "./members/db";
import { contentCode,contentId,isContentEvent,type ContentEvent } from "./content-contract";

export function contentActive(){
  return process.env.APOGEE_BEHAVIOR_ENABLED==="true" && process.env.APOGEE_CTA_ENABLED==="true" &&
    process.env.APOGEE_CONTENT_JOURNEYS_ENABLED==="true";
}
// Called only after the page has resolved the actual entity. No lookup by client-provided slug.
export async function contentMarker(page:string,postId:number,path:string){
  if(!contentActive() || contentId(path)!==page)return {};
  try {
    const [entry]=await getSql()`select code from apogee_content_registry where post_id=${postId} and canonical=${path.replace(/^\/membros/,"")}`;
    if (!entry || !contentCode(entry.code)) return {};
    return {"data-cj-page":page,"data-cj-path":path,"data-cj-item":entry.code};
  }catch{return {};}
}
export function contentBatch(events:unknown[]){
  if(!events.length || events.length>20 || !events.every(isContentEvent))return null;
  const keys=new Set<string>();
  const first=events[0];
  for(const e of events){
    const key=e.event+"/"+e.target;
    if((keys.has(key) && e.event!=="repeat")||e.page!==first.page||e.device!==first.device||e.item!==first.item)return null;
    keys.add(key);
  }
  return events;
}
export async function storeContent(rows:ContentEvent[], traffic?: Traffic){
  const batch=contentBatch(rows);
  if(!batch || !contentActive())return false;
  const {item}=batch[0];
  return getSql().begin(async tx=>{
    await tx`set local statement_timeout='3s'`;
    const [approved]=await tx`select 1 from apogee_content_registry where code=${item}`;
    if(!approved)return false;
    await recordTraffic(tx,3,batch,traffic);
    if (traffic === "internal") return true;
    await tx`delete from apogee_content_daily where day < (now() at time zone 'America/Sao_Paulo')::date-89`;
    await tx`insert into apogee_content_daily(day,page,item,event,target,device,count)
      select (now() at time zone 'America/Sao_Paulo')::date,page,item,event,target,device,count(*)
      from jsonb_to_recordset(${JSON.stringify(batch)}::text::jsonb) as e(page text,item text,event text,target text,device text)
      group by page,item,event,target,device
      order by event,target on conflict (page,item,day,device,event,target)
      do update set count=apogee_content_daily.count+excluded.count`;
    return true;
  });
}

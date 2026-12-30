import "server-only";
import type { Traffic } from "./traffic";
import { recordTraffic } from "./traffic-store";
import { getSql } from "./members/db";
import { isPageEvent } from "./page-contract";
import type { PilotEvent } from "./pilot-contract";

export const pagesActive=()=>process.env.APOGEE_BEHAVIOR_ENABLED==="true" &&
  process.env.APOGEE_CTA_ENABLED==="true" && process.env.APOGEE_PAGE_JOURNEYS_ENABLED==="true";

export function pageBatch(input:unknown[]){
  if(!input.length || input.length>20 || !input.every(isPageEvent))return null;
  const keys=new Set<string>();
  for(const e of input){
    const key=e.event+"/"+e.target;
    if((keys.has(key) && e.event!=="repeat" && e.event!=="result") || e.page!==input[0].page || e.device!==input[0].device)return null;
    keys.add(key);
  }
  return input;
}

export async function storePages(rows:PilotEvent[], traffic?: Traffic){
  const batch=pageBatch(rows);
  if(!batch || !pagesActive())return false;
  await getSql().begin(async tx=>{
    await tx`set local statement_timeout='3s'`;
    await recordTraffic(tx,4,batch,traffic);
    if (traffic === "internal") return;
    await tx`delete from apogee_page_daily where day < (now() at time zone 'America/Sao_Paulo')::date-89`;
    await tx`insert into apogee_page_daily(day,page,event,target,device,count)
      select (now() at time zone 'America/Sao_Paulo')::date,page,event,target,device,count(*)
      from jsonb_to_recordset(${JSON.stringify(batch)}::text::jsonb) as item(page text,event text,target text,device text)
      group by page,event,target,device
      order by event,target on conflict (page,day,device,event,target)
      do update set count=apogee_page_daily.count+excluded.count`;
  });
  return true;
}

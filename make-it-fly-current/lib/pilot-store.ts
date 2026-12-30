import "server-only";
import type { Traffic } from "./traffic";
import { recordTraffic } from "./traffic-store";
import { getSql } from "@/lib/members/db";
import { isPilotEvent, pilotIds, pilotPages, type PilotEvent } from "./pilot-contract";

export const pilotActive = () => process.env.APOGEE_BEHAVIOR_ENABLED === "true" &&
  process.env.APOGEE_CTA_ENABLED === "true" && process.env.APOGEE_BEHAVIOR_PILOT_ENABLED === "true";
export function pilotAccepts(id: string) {
  return pilotActive() && Object.hasOwn(pilotPages,id) &&
    (id !== "P024" || process.env.APOGEE_GROK_BEHAVIOR_ENABLED === "true");
}
export function replacedLegacyPage(page: string) {
  return pilotActive() && pilotIds.some(id => pilotPages[id].legacy === page && pilotAccepts(id));
}

export function pilotBatch(events: unknown[]) {
  if (!events.length || events.length > 20 || !events.every(isPilotEvent)) return null;
  const counts = new Map<string, PilotEvent & { count: number }>();
  for (const row of events) {
    if (row.page !== events[0].page || row.device !== events[0].device) return null;
    const key = row.event + "/" + row.target;
    const prior = counts.get(key);
    if (prior) {
      if (row.event !== "attempt" && row.event !== "repeat") return null;
      prior.count++;
    } else counts.set(key, { ...row, count: 1 });
  }
  return [...counts.values()].sort((a,b) => a.event.localeCompare(b.event) || a.target.localeCompare(b.target));
}

export async function storePilot(counts: (PilotEvent & { count: number })[], traffic?: Traffic) {
  await getSql().begin(async tx => {
    await tx`set local statement_timeout = '3s'`;
    await recordTraffic(tx,2,counts,traffic);
    if (traffic === "internal") return;
    await tx`delete from apogee_behavior_pilot_daily where day < (now() at time zone 'America/Sao_Paulo')::date - 89`;
    // Bind the serialized batch as text so postgres.js does not encode the JSON a second time.
    await tx`insert into apogee_behavior_pilot_daily(day,page,event,target,device,count)
      select (now() at time zone 'America/Sao_Paulo')::date, page,event,target,device,count
      from jsonb_to_recordset(${JSON.stringify(counts)}::text::jsonb)
        as item(page text,event text,target text,device text,count bigint)
      order by page,event,target,device
      on conflict (day,page,event,target,device) do update
        set count=apogee_behavior_pilot_daily.count + excluded.count`;
  });
}

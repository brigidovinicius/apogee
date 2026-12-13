import "server-only";
import { getSql } from "./db";
import type { StudentOpportunity } from "@/lib/opportunities/types";

export const ACTIVITY_PATH = "/membros/minha-atividade";

export function participationEditions(item: StudentOpportunity) {
  const editions = item.discovery?.editions ?? [];
  if (!editions.length) return [{ id: "", name: "", date: item.eventStartsAt || null }];
  return editions.map(edition => ({
    id: edition.id, name: edition.name,
    date: edition.stages.find(stage => stage.kind === "event")?.start ?? item.eventStartsAt ?? null,
  }));
}

export function started(date: string | null, now = Date.now()) {
  if (!date) return true;
  return Date.parse(date.length === 10 ? date + "T00:00:00-03:00" : date) <= now;
}

export async function activityFor(userId: string, id?: string) {
  const sql = getSql();
  const favorites = await sql<{opportunity_id: string; title: string}[]>`
    select opportunity_id, title from member_favorite where user_id=${userId}
    and (${id ?? null}::text is null or opportunity_id=${id ?? null}) order by created_at desc`;
  const participations = await sql<{id: string; item_id:string; edition:string; title:string; event_date:string|null; confirmed:boolean}[]>`
    select id, item_id, edition, title, event_date::text, confirmed_at is not null as confirmed
    from member_participation where user_id=${userId}
    and (${id ?? null}::text is null or item_id=${id ?? null}) order by declared_at desc`;
  return { favorites, participations };
}

import "server-only";
import { getSql } from "@/lib/members/db";
import type { RadarPreferences } from "@/lib/opportunities/radar-preferences";
import { openProfile } from "./profile-access";
import { listRadarOpportunities } from "@/lib/opportunities/radar-client";
import { primaryOpportunityCategory } from "@/lib/opportunities/types";

export async function privateProfile(id:string) {
  const account = await openProfile(id,"profile");
  if (!account?.allowed) return {account,settings:null};
  type Profile = Partial<Pick<RadarPreferences, "profiles"|"interests"|"workArea"|"workAreaOther"|
    "employer"|"jobTitle"|"institution"|"stage"|"course"|"languages">>;
  const [row] = await getSql()<{settings:Profile}[]>`
    select jsonb_object_agg(field.key,field.value) as settings
    from radar_preference p cross join lateral jsonb_each(p.settings) field
    where p.user_id=${id} and field.key in
      ('profiles','interests','workArea','workAreaOther','employer','jobTitle','institution','stage','course','languages')`;
  const settings:Profile = row?.settings ?? {};
  return {account,settings};
}

type Saved = {id:string; title:string; org:string|null; date:string|null; deadline:string|null;
  agenda:boolean; collection:boolean; favorite:boolean};

export async function privateRadar(id:string) {
  const account = await openProfile(id,"radar");
  if (!account?.allowed) return {account,items:null};
  const items = await getSql()<Saved[]>`
    with items as (
      select opportunity_id as id,snapshot->>'title' as title,snapshot->>'organization' as org,
        snapshot->>'eventStartsAt' as date,snapshot->>'deadline' as deadline,'agenda' as source
        from radar_saved_opportunity where user_id=${id} and removed_at is null
      union all select opportunity_id,title,null,null,null,'favorite' from member_favorite where user_id=${id}
      union all select i.opportunity_id,i.title,null,null,null,'collection'
        from radar_calendar_collection c join radar_calendar_collection_item i on c.id=i.collection_id
        where c.user_id=${id} and c.archived_at is null
    )
    select id,max(title) as title,max(org) as org,max(date) as date,max(deadline) as deadline,
      bool_or(source='agenda') as agenda,bool_or(source='collection') as collection,bool_or(source='favorite') as favorite
    from items group by id order by max(title)`;
  const catalog = items.length ? await listRadarOpportunities(true).catch(() => []) : [];
  const current = new Map(catalog.map(item => [item.id,item]));
  return {account,items:items.map(entry => {
    const item = current.get(entry.id);
    return {...entry, title:item?.title ?? entry.title, org:item?.organization ?? entry.org,
      date:item ? item.eventStartsAt : entry.date, deadline:item ? item.deadline : entry.deadline,
      kind:item ? (primaryOpportunityCategory(item)==="eventos" ? "Evento" : item.kind) : "Registro salvo"};
  })};
}

export async function privateAttendance(id:string) {
  const account = await openProfile(id,"attendance");
  if (!account?.allowed) return {account,records:null};
  const records = await getSql()<{id:string; title:string; date:string|null; confirmed:boolean}[]>`
    select id,title,event_date::text as date, confirmed_at is not null as confirmed
    from member_participation where user_id=${id} order by declared_at desc`;
  return {account, records};
}

import "server-only";
import { getSql } from "@/lib/members/db";
import { requireAdmin } from "./access";
import { PROFILES } from "./profile-access";
import { radarProfileRequiredFor } from "@/lib/members/radar-onboarding";

type Totals = Record<"members"|"accounts"|"all_basic"|"basic"|"extra"|"complete"|"empty"|"photo"|"bio"|
  "profiles"|"interests"|"work"|"stage"|"course"|"employer"|"job"|"institution"|
  "before"|"after"|"before_basic"|"after_basic",number>;
type Option = { field:string; label:string; n:number };
type Activity = {
  users:number; pairs:number; agenda:number; favorites:number; collected:number;
  confirmed:number; declared:number;
  popular: {title:string;n:number}[]; attendance: {title:string;confirmed:number;declared:number}[];
};

export async function profileInsights() {
  await requireAdmin(PROFILES);
  const cutoff = radarProfileRequiredFor(new Date(8640000000000000)) ? process.env.APOGEE_RADAR_PROFILE_REQUIRED_FROM ?? null : null;
  const sql = getSql();
  return sql.begin("isolation level repeatable read read only", async tx => {
    const [result] = await tx<{totals:Totals; options:Option[]}[]>`
      with base as (
        select u.role='member' as member, u.created_at >= ${cutoff}::timestamptz as recent,
          coalesce(trim(u.image),'')<>'' as photo, coalesce(trim(u.bio),'')<>'' as bio,
          case when jsonb_typeof(settings->'profiles')='array' then settings->'profiles' else '[]'::jsonb end as profiles,
          case when jsonb_typeof(settings->'interests')='array' then settings->'interests' else '[]'::jsonb end as interests,
          coalesce(trim(settings->>'workArea'),'') as work, coalesce(trim(settings->>'stage'),'') as stage,
          coalesce(trim(settings->>'course'),'')<>'' as course, coalesce(trim(settings->>'employer'),'')<>'' as employer,
          coalesce(trim(settings->>'jobTitle'),'')<>'' as job, coalesce(trim(settings->>'institution'),'')<>'' as institution
        from "user" u left join radar_preference p on p.user_id=u.id
      ), flags as (
        select *, profiles<>'[]'::jsonb and interests<>'[]'::jsonb as basic,
          (work<>'' or stage<>'' or course) as extra from base
      ), totals as (
        select count(*) as accounts, count(*) filter(where member) as members,
          count(*) filter(where basic) as all_basic, count(*) filter(where member and basic) as basic,
          count(*) filter(where member and basic and extra) as extra,
          count(*) filter(where member and basic and work<>'' and stage<>'' and course) as complete,
          count(*) filter(where member and profiles='[]'::jsonb and interests='[]'::jsonb and not extra and not employer and not job and not institution) as empty,
          count(*) filter(where member and photo) as photo, count(*) filter(where member and bio) as bio,
          count(*) filter(where member and profiles<>'[]'::jsonb) as profiles,
          count(*) filter(where member and interests<>'[]'::jsonb) as interests,
          count(*) filter(where member and work<>'') as work, count(*) filter(where member and stage<>'') as stage,
          count(*) filter(where member and course) as course, count(*) filter(where member and employer) as employer,
          count(*) filter(where member and job) as job, count(*) filter(where member and institution) as institution,
          count(*) filter(where member and recent) as after, count(*) filter(where member and not recent) as before,
          count(*) filter(where member and recent and basic) as after_basic,
          count(*) filter(where member and not recent and basic) as before_basic
        from flags
      ), choices as (
        select x.field, x.label, count(*) as n from flags f cross join lateral (
          select distinct 'profiles' as field, jsonb_array_elements_text(f.profiles) as label
          union all select distinct 'interests', jsonb_array_elements_text(f.interests)
          union all select 'work',f.work where f.work<>''
          union all select 'stage',f.stage where f.stage<>''
        ) x where member group by x.field,x.label
      )
      select to_jsonb(totals) as totals, coalesce((select jsonb_agg(choices order by n desc,label) from choices),'[]') as options from totals`;
    const [activity] = await tx<Activity[]>`
      with members as (select id from "user" where role='member'),
      items as (
        select user_id,opportunity_id,snapshot->>'title' as title,'agenda' as source from radar_saved_opportunity where removed_at is null
        union all select user_id,opportunity_id,title,'favorite' from member_favorite
        union all select c.user_id,i.opportunity_id,i.title,'collection' from radar_calendar_collection c
          join radar_calendar_collection_item i on i.collection_id=c.id where c.archived_at is null
      ), unique_items as (
        select user_id, opportunity_id,max(title) as title, bool_or(source='agenda') as agenda,
          bool_or(source='favorite') as favorite,bool_or(source='collection') as collected
        from items join members on id=user_id group by user_id,opportunity_id
      ), popular as (
        select max(title) as title,count(*) as n from unique_items group by opportunity_id order by n desc,opportunity_id limit 10
      ), attendance as (
        select max(title) as title,count(*) filter(where confirmed_at is not null) as confirmed,
          count(*) filter(where confirmed_at is null) as declared from member_participation p
          join members m on m.id=p.user_id group by item_id,edition
      )
      select count(distinct user_id)::int as users, count(*)::int as pairs, count(*) filter(where agenda)::int as agenda,
        count(*) filter(where favorite)::int as favorites, count(*) filter(where collected)::int as collected,
        (select coalesce(sum(confirmed),0)::int from attendance) as confirmed,
        (select coalesce(sum(declared),0)::int from attendance) as declared,
        coalesce((select jsonb_agg(popular order by n desc,title) from popular),'[]') as popular,
        coalesce((select jsonb_agg(attendance order by title) from attendance),'[]') as attendance
      from unique_items`;
    return { ...result, activity, cutoff, at:new Date() };
  });
}

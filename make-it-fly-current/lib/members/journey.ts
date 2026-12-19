import "server-only";
import { getSql } from "./db";
import type { Reading } from "../cta-contract";

export function journeyEnabled() {
  return process.env.APOGEE_BEHAVIOR_ENABLED === "true" && process.env.APOGEE_CTA_ENABLED === "true" &&
    process.env.APOGEE_MEMBER_JOURNEY_ENABLED === "true";
}
export function journeySettingsAvailable() {
  return ["true", "paused"].includes(process.env.APOGEE_MEMBER_JOURNEY_ENABLED ?? "");
}
export async function journeyPreference(id: string) {
  const [row] = await getSql()<{grant_id: string | null; eligible: boolean}[]>`
    select p.grant_id, (u.adult_declared and u.role='member' and not u.blocked) as eligible
    from "user" u left join member_journey_permission p on p.user_id=u.id and p.notice='member-v1' where u.id=${id}`;
  return row;
}
export async function setJourneyPreference(id: string, allow: boolean) {
  const sql = getSql();
  if (!allow) {
    // Cascading deletion invalidates all old tabs, even after opting in again.
    await sql`delete from member_journey_permission where user_id=${id}`;
    return;
  }
  if (!journeyEnabled()) throw Error("Jornada indisponível");
  const [row] = await sql`insert into member_journey_permission (user_id)
    select id from "user" where id=${id} and adult_declared and not blocked and role='member'
    on conflict (user_id) do update set notice=excluded.notice returning user_id`;
  if (!row) throw Error("Escolha indisponível");
}
export async function storeReading(id: string, r: Reading) {
  await getSql().begin(async tx => {
    await tx`set local statement_timeout='3s'`;
    const [permission] = await tx`select p.grant_id from member_journey_permission p
      join "user" u on u.id=p.user_id where p.user_id=${id} and p.grant_id=${r.grant}::uuid
      and p.notice='member-v1' and u.adult_declared and u.role='member' and not u.blocked for share of p`;
    if (!permission) return;
    await tx`delete from member_journey_reading where started_at < now() - interval '30 days'`;
    await tx`insert into member_journey_reading as current_reading
      (permission_id,view_id,revision,page,seconds,depth,path,pauses,impressions,clicks)
      values (${permission.grant_id},${r.view},${r.revision},${r.page},${r.seconds},${r.depth},
        ${tx.array(r.path)}::text[],${tx.array(r.pauses)}::text[],${tx.array(r.impressions)}::text[],${tx.array(r.clicks)}::text[])
      on conflict (permission_id,view_id) do update set revision=excluded.revision, seconds=excluded.seconds,
        depth=excluded.depth, path=excluded.path, pauses=excluded.pauses, impressions=excluded.impressions,
        clicks=excluded.clicks, updated_at=clock_timestamp()
      where current_reading.page=excluded.page and current_reading.revision < excluded.revision`;
  });
}

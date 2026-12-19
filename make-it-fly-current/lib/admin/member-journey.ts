import "server-only";
import { getSql } from "@/lib/members/db";
import { journeyEnabled } from "@/lib/members/journey";
import type { Reading } from "@/lib/cta-contract";
import { openProfile } from "./profile-access";

export type JourneyRow = Pick<Reading, "page" | "depth" | "seconds" | "path" | "clicks" | "impressions" | "pauses"> &
  { started: string; updated: string };

export async function privateJourney(id: string) {
  if (!journeyEnabled()) return { account: null, rows: null };
  const account = await openProfile(id, "journey");
  if (!account?.allowed) return { account, rows: null };
  try {
    const rows = await getSql()<JourneyRow[]>`
      select r.page,r.depth,r.seconds,r.path,r.clicks,r.impressions,r.pauses,
        to_char(r.started_at at time zone 'America/Sao_Paulo','DD/MM HH24:MI') as started,
        to_char(r.updated_at at time zone 'America/Sao_Paulo','DD/MM HH24:MI') as updated
      from member_journey_reading r join member_journey_permission p on p.grant_id=r.permission_id
      join "user" u on u.id=p.user_id and u.adult_declared and not u.blocked and u.role='member'
      where p.user_id=${id} and p.notice='member-v1' and r.started_at >= now() - interval '30 days'
      order by r.updated_at desc limit 100`;
    return { account, rows };
  } catch { return { account, rows: null, unavailable: true }; }
}

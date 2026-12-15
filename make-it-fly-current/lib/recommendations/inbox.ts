import "server-only";
import { getSql } from "@/lib/members/db";
import { listRadarOpportunities } from "@/lib/opportunities/radar-client";
import { profileTags, type RadarPreferences } from "@/lib/opportunities/radar-preferences";
import { languageLabels } from "@/lib/opportunities/language-labels";
import { dateInBrazil } from "@/lib/opportunities/types";
import { memberCandidates } from "./candidates";
import { compareCandidates, HISTORY_DAYS, isUrgent, itemKey, selectNotifications, type Previous } from "./ranking";
import type { InboxItem, Source, Topic } from "./types";

type Preference = { settings: RadarPreferences; app_sources: Topic[] };
type RecordRow = Previous & { id: string; created_at: Date | string; read_at: Date | null; visible: boolean };
const empty = { items: [] as InboxItem[], partial: false, hasProfile: false, tags: profileTags(), languages: [] as string[] };

// Load the catalogue outside the transaction. Per-account locking serializes simultaneous
// tabs, dismissals, preference updates and mail checks without holding a connection during fetch.
export async function memberInbox(userId: string) {
  const sql = getSql();
  const [pref] = await sql<Preference[]>`select settings, app_sources from radar_preference where user_id=${userId}`;
  if (!pref) return empty;
  const radarEnabled = pref.app_sources.some(value => value === "radar" || value === "deadline");
  const catalogue = radarEnabled && (pref.settings.profiles.length || pref.settings.interests.length)
    ? await listRadarOpportunities().catch(() => null) : [];
  const partial = catalogue === null;
  return sql.begin(async tx => {
    const [current] = await tx<Preference[]>`
      select settings, app_sources from radar_preference where user_id=${userId} for update`;
    if (!current) return empty;
    const { settings, app_sources: topics } = current;
    const hasProfile = Boolean(settings.profiles.length || settings.interests.length);
    const now = new Date();
    const candidates = topics.length && hasProfile
      ? await memberCandidates(tx, userId, settings, catalogue ?? [], now, topics) : [];
    const history = await tx<Previous[]>`
      select source, item_id, urgent,
        (created_at at time zone 'America/Sao_Paulo')::date = ${dateInBrazil(now)}::date as today
      from member_notification where user_id=${userId}`;
    // Reserve room for a missed deadline until the Radar recovers.
    const selected = selectNotifications(candidates, topics, history, now.getTime(), partial ? 1 : 0);
    for (const { item, urgent } of selected) {
      await tx`insert into member_notification (user_id, source, item_id, urgent, created_at)
        values (${userId}, ${item.source}, ${item.itemId}, ${urgent}, ${now.toISOString()})
        on conflict (user_id, source, item_id, urgent) do nothing`;
    }

    const rows = await tx<RecordRow[]>`
      select id, source, item_id, urgent, created_at, read_at, visible from member_notification
      where user_id=${userId} and dismissed_at is null
        and created_at >= now() - ${HISTORY_DAYS} * interval '1 day'
      `;
    const byKey = new Map(candidates.map(item => [itemKey(item.source, item.itemId), item]));
    // A batch shares the same creation time. Resolve ties by affinity rather than random UUID.
    rows.sort((a, b) => {
      const left = byKey.get(itemKey(a.source, a.item_id));
      const right = byKey.get(itemKey(b.source, b.item_id));
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime() ||
        Number(b.urgent) - Number(a.urgent) ||
        (left && right ? compareCandidates(left, right) : Number(Boolean(right)) - Number(Boolean(left)));
    });
    const items: InboxItem[] = [];
    const changed: string[] = [];
    for (const row of rows) {
      const key = itemKey(row.source, row.item_id);
      const item = byKey.get(key);
      // Show only the latest live event per item. Never return a stored snapshot after
      // expiry, a profile change, redemption, loss of access or an editorial withdrawal.
      const visible = Boolean(item && item.score >= 10 && (row.urgent
        ? topics.includes("deadline") && isUrgent(item, now.getTime())
        : topics.includes(row.source)));
      if (visible !== row.visible) changed.push(row.id);
      if (!visible || !item) continue;
      byKey.delete(key);
      const { source, title, href, reason, checkRequirements, deadline, hasDeadlineTime } = item;
      items.push({ id: row.id, source, title, href, reason, checkRequirements, deadline, hasDeadlineTime,
        urgent: row.urgent, createdAt: new Date(row.created_at).getTime(), read: Boolean(row.read_at) });
    }
    if (changed.length) await tx`update member_notification set visible = not visible
      where user_id=${userId} and id in ${tx(changed)}`;
    await tx`update radar_preference set inbox_checked_at=now() where user_id=${userId}`;
    return { items, hasProfile, partial, tags: profileTags(settings), languages: languageLabels(settings.languages) };
  });
}

// Do not load the Radar on each menu navigation. Full inbox views always revalidate.
export async function unreadCount(userId: string) {
  const sql = getSql();
  const [cached] = await sql`select inbox_checked_at >= now() - interval '15 minutes'
      and (inbox_checked_at at time zone 'America/Sao_Paulo')::date =
          (now() at time zone 'America/Sao_Paulo')::date as fresh,
    (select count(*)::int from member_notification where user_id=${userId} and visible
      and read_at is null and dismissed_at is null and created_at >= now() - ${HISTORY_DAYS} * interval '1 day') as unread
    from radar_preference where user_id=${userId}`;
  if (!cached) return 0;
  if (cached.fresh) return cached.unread as number;
  return (await memberInbox(userId)).items.filter(item => !item.read).length;
}

export async function updateNotification(userId: string, intent: "read" | "all" | "dismiss", id: string) {
  const sql = getSql();
  return sql.begin(async tx => {
    await tx`select user_id from radar_preference where user_id=${userId} for update`;
    if (intent === "all") {
      await tx`update member_notification set read_at=now() where user_id=${userId} and visible
        and read_at is null and dismissed_at is null`;
      return true;
    }
    const [row] = await tx<{source: Source; item_id: string}[]>`
      update member_notification set read_at=coalesce(read_at,now())
      where user_id=${userId} and id=${id} and dismissed_at is null returning source,item_id`;
    if (!row) return false;
    if (intent === "dismiss") {
      await tx`update member_notification set dismissed_at=now(), visible=false
        where user_id=${userId} and source=${row.source} and item_id=${row.item_id}`;
      if (row.source === "radar") await tx`insert into radar_recommendation_dismissal(user_id,opportunity_id)
        values (${userId},${row.item_id}) on conflict do nothing`;
    }
    return true;
  });
}

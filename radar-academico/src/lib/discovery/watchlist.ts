import { createHash } from "node:crypto";
import type { PoolClient } from "pg";
import { withAdminTransaction } from "@/lib/db/client";
import { candidateUrl, sameDiscoveryScope } from "./documents";
import type { CrawlState } from "./crawl";

export type DiscoveryTarget = {
  id: string;
  name: string;
  organizer: string;
  kind: "site" | "program" | "event_series";
  official_url: string;
  topics: string[];
  priority: number;
  enabled: boolean;
  official_verified_at: Date | null;
  official_verified_url: string | null;
  official_review_note: string | null;
  last_checked_at: Date | null;
  next_check_at: Date | null;
  last_status: "not_checked" | "checked" | "blocked" | "failed";
  evidence_url: string;
  last_changed_at?: Date | null;
  discovery_crawl?: unknown;
};

export type DiscoveryLead = {
  id: string;
  target_id: string;
  url: string;
  title: string;
  status: "new" | "reviewing" | "mapped" | "dismissed";
  processing_status: "pending" | "processing" | "retry" | "blocked" | "completed" | "ignored";
  processing_reason: string | null;
  processing_attempts: number;
  processed_at: Date | null;
  first_seen_at: Date;
  last_seen_at: Date;
};

export type EventEdition = {
  id: string;
  target_id: string;
  edition_name: string;
  starts_on: string | null;
  ends_on: string | null;
  location_text: string | null;
  status: "announced" | "past" | "cancelled" | "unconfirmed";
  evidence_url: string;
};

export async function listDiscoveryWatchlist() {
  return withAdminTransaction(async (client) => {
    const targets = await client.query<DiscoveryTarget>(`select id,name,organizer,kind,official_url,topics,priority,enabled,official_verified_at,official_verified_url,official_review_note,last_checked_at,next_check_at,last_status,evidence_url,observation.last_changed_at from discovery_targets target left join lateral (
      select max(finished_at) as last_changed_at from ingestion_runs
      where execution_metadata->>'component'='discovery-observation' and execution_metadata->>'target_id'=target.id
        and execution_metadata->>'changed'='true'
    ) observation on true order by priority desc,name`);
    const leads = await client.query<DiscoveryLead>("select id,target_id,url,title,status,first_seen_at,last_seen_at,processing_status,processing_reason,processing_attempts,processed_at from discovery_leads where status in ('new','reviewing') order by last_seen_at desc limit 100");
    const events = await client.query<EventEdition>("select id,target_id,edition_name,starts_on::text,ends_on::text,location_text,status,evidence_url from annual_event_editions order by starts_on nulls last,edition_name");
    return { targets: targets.rows, leads: leads.rows, events: events.rows };
  });
}

export async function claimDueDiscoveryTargets(limit: number): Promise<DiscoveryTarget[]> {
  return withAdminTransaction(async (client) => (await client.query<DiscoveryTarget>(
    `with due as (
       select id from discovery_targets where enabled and official_verified_at is not null
         and official_verified_url = official_url and (next_check_at is null or next_check_at <= now())
       order by next_check_at nulls first, priority desc, id limit $1 for update skip locked
     )
     update discovery_targets target set next_check_at=now() + interval '10 minutes',updated_at=now()
     from due where target.id=due.id returning target.*`,
    [limit],
  )).rows);
}

/** Register one linked, fetched calendar under the same verified organizer.
 * Existing targets, including paused/manual targets, keep their settings.
 */
export async function saveVerifiedEventCalendar(parent: DiscoveryTarget, calendar: string) {
  if (parent.id.startsWith("event-calendar-") || candidateUrl(calendar) !== calendar ||
      !sameDiscoveryScope(parent.official_url, calendar)) return 0;
  const key = "event-calendar-" + createHash("sha256").update(calendar.replace(/\/$/, "")).digest("hex").slice(0, 32);
  const parentNote = `radar:linked-event-calendar:${parent.id}`;
  return withAdminTransaction(async client => {
    await client.query("select 1 from discovery_targets where id=$1 for update", [parent.id]);
    await client.query("select pg_advisory_xact_lock(hashtextextended($1,0))", [key]);
    const result = await client.query(`
      insert into discovery_targets (id,name,organizer,kind,official_url,topics,priority,enabled,
        check_interval_hours,next_check_at,evidence_url,notes,official_verified_at,
        official_verified_url,official_verified_by,official_review_note)
      select $1, left(target.organizer, 100) || ' — Agenda de eventos',target.organizer,'site',
        $2,array(select distinct t from unnest(target.topics || array['eventos']) t),
        least(target.priority,50),true,24,now()+interval '24 hours',target.official_url,$3,now(),$2,
        'radar:discovery','Agenda pública lida pelo coletor, vinculada pela fonte institucional verificada.'
      from discovery_targets target
      where target.id=$4 and target.enabled and target.official_url=$5
        and target.official_verified_url=target.official_url and target.official_verified_at is not null
        and not exists(select 1 from discovery_targets same
          where rtrim(same.official_url,'/')=rtrim($2,'/') or same.notes=$3)
      on conflict(id) do nothing`, [key,calendar,parentNote,parent.id,parent.official_url]);
    return result.rowCount ?? 0;
  });
}

export async function knownOpportunityUrls(): Promise<Set<string>> {
  const rows = await withAdminTransaction(async client =>
    (await client.query<{ source_page_url: string }>("select distinct source_page_url from opportunity_sources")).rows);
  // Include inactive links and tombstones. Their rechecks belong to the source
  // scheduler; discovery must not spend its limited queue recreating them.
  return new Set(rows.map(row => row.source_page_url));
}

export async function completeDiscoveryTarget(id: string, status: DiscoveryTarget["last_status"], checkpoint?: CrawlState) {
  await withAdminTransaction((client) => client.query(
    `update discovery_targets set last_checked_at=now(),last_status=$2,
       next_check_at=now() + case when $4::boolean then interval '10 minutes'
         when $2='checked' then make_interval(hours => check_interval_hours)
         else interval '24 hours' end,
       discovery_crawl=coalesce($3::jsonb,discovery_crawl),updated_at=now() where id=$1`,
    [id, status, checkpoint ? JSON.stringify(checkpoint) : null, Boolean(checkpoint?.queue.length)],
  ));
}

export async function saveDiscoveryLeads(targetId: string, leads: { url: string; title: string; excerpt: string; discoveryPath?: string[] }[]) {
  return withAdminTransaction(async (client) => {
    let added = 0;
    for (const lead of leads) {
      const result = await client.query(
        `insert into discovery_leads(target_id,url,title,excerpt,discovery_path) values($1,$2,$3,$4,$5)
         on conflict (target_id,url) do nothing returning id`,
        [targetId, lead.url, lead.title, lead.excerpt, lead.discoveryPath ?? []],
      );
      if (result.rows[0]) added += 1;
      else {
        const existing = await client.query<{ id: string }>(`update discovery_leads set last_seen_at=now(),
          discovery_path=case when processing_status='processing' then discovery_path else $3 end
          where target_id=$1 and url=$2 returning id`, [targetId, lead.url, lead.discoveryPath ?? []]);
        if (existing.rows[0]) await requeueDiscoveryLeads(client, { leadId: existing.rows[0].id, reason: "rediscovered", observed: lead });
      }
    }
    return added;
  });
}

/** Re-evaluation is audited and never revives a dismissal or an active lease. */
export async function requeueDiscoveryLeads(client: PoolClient, options: {
  leadId?: string; targetId?: string;
  reason: "manual_recheck" | "configuration_changed" | "rediscovered" | "listing_changed";
  observed?: { title: string; excerpt: string };
}) {
  if (Boolean(options.leadId) === Boolean(options.targetId)) throw new Error("Escolha um link ou um alvo");
  const field = options.leadId ? "id" : "target_id";
  const result = await client.query(
    `with reset as (
       update discovery_leads set processing_status='pending',processing_next_at=now(),
         title=coalesce($3::text,title),excerpt=coalesce($4::text,excerpt),
         processing_attempts=0,processing_reason=null,processed_at=null,
         processing_lease_until=null,processing_lease_token=null
       where ${field}=$1 and status in ('new','reviewing') and processing_status in ('blocked','retry')
         -- A change to the listing is not evidence that every linked call changed.
         and ($2::text<>'listing_changed' or (processing_status='blocked' and processing_reason is null))
         and ($2::text<>'rediscovered' or (processing_status='blocked'
           and processing_reason is distinct from 'retry_exhausted'
           and processed_at<=now()-interval '24 hours'
           and (($3::text is not null and (title is distinct from $3 or excerpt is distinct from $4))
             or processing_reason='scope_unverified'
             or processed_at<=now()-case when first_seen_at>=now()-interval '30 days'
               then interval '7 days' else interval '30 days' end)))
       returning id
     ) insert into ingestion_runs(started_at,finished_at,status,execution_metadata)
       select now(),now(),'skipped',jsonb_build_object('component','discovery-requeue','lead_id',id,'reason',$2::text)
       from reset`,
    [options.leadId ?? options.targetId, options.reason, options.observed?.title ?? null, options.observed?.excerpt ?? null],
  );
  return result.rowCount ?? 0;
}

/** An immutable check/change log; failures never replace the last successful observation. */
export async function recordDiscoveryObservation(targetId: string, observation: { hash: string; excerpt: string }) {
  return withAdminTransaction(async client => {
    await client.query("select id from discovery_targets where id=$1 for update", [targetId]);
    const previous = (await client.query<{ hash: string }>(
      `select execution_metadata->>'hash' as hash from ingestion_runs
       where execution_metadata->>'component'='discovery-observation' and execution_metadata->>'target_id'=$1
       order by finished_at desc,id desc limit 1`, [targetId])).rows[0]?.hash;
    const changed = Boolean(previous && previous !== observation.hash);
    await client.query(`insert into ingestion_runs(started_at,finished_at,status,pages_checked,execution_metadata)
      values(now(),now(),'completed',1,$1::jsonb)`, [JSON.stringify({ component: "discovery-observation", target_id: targetId,
        hash: observation.hash, previous_hash: previous ?? null, changed, excerpt: observation.excerpt })]);
    return changed;
  });
}
export async function recordDiscoveryObservationChanged(targetId: string) {
  return withAdminTransaction(client => requeueDiscoveryLeads(client, { targetId, reason: "listing_changed" }));
}

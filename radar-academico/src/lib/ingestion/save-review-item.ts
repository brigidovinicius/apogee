import type { PoolClient } from "pg";
import { withAdminTransaction } from "@/lib/db/client";
import type { IngestionResult, OfficialSource, OpportunityCandidate } from "./types";
import { persistCandidate, lockSource } from "./persist-candidate";
import { deadlineIsCurrent } from "./publication";
import { eventHasNotStarted } from "./event-start";

export async function saveReviewItems(source: OfficialSource, result: IngestionResult) {
  if (!process.env.DATABASE_EDITOR_URL) return { saved: 0, published: 0, blocked: 0, created: 0, updated: 0, persistence: "skipped_no_database" };
  return withAdminTransaction(async (client) => {
    await lockSource(client, source);
    return saveLockedReviewItems(client, source, result);
  });
}

export async function saveManualCsv(rows: { source: OfficialSource; candidate: OpportunityCandidate }[]) {
  return withAdminTransaction(async (client) => {
    // Take each source lock once and in the same order for overlapping imports.
    const sources = new Map(rows.map(({ source }) => [source.id, source]));
    for (const id of [...sources.keys()].sort()) await lockSource(client, sources.get(id)!);

    let saved = 0, published = 0, blocked = 0;
    for (const { source, candidate } of rows) {
      const result = await saveLockedReviewItems(client, source, {
        sourceId: source.id, pagesChecked: 0, discovered: [candidate],
        ignored: 0, failed: 0, locationRejected: 0, warnings: ["Importação manual assistida"],
      });
      saved += result.saved;
      published += result.published;
      blocked += result.blocked;
    }
    return { received: rows.length, saved, published, blocked };
  });
}

async function saveLockedReviewItems(client: PoolClient, source: OfficialSource, result: IngestionResult) {
  let saved = 0, published = 0, blocked = 0, created = 0, updated = 0;
  for (const candidate of result.discovered) {
    const outcome = await persistCandidate(client, source, candidate, { mode: "automatic" });
    saved += outcome.saved; published += outcome.published; blocked += outcome.blocked; created += outcome.created; updated += outcome.updated;
  }
  await client.query(`insert into ingestion_runs
    (official_source_id,started_at,finished_at,status,pages_checked,items_discovered,items_created,items_updated,items_ignored,items_failed,error_summary,execution_metadata)
    values ($1,now(),now(),$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [source.id, result.failed ? "completed_with_warnings" : "completed", result.pagesChecked, result.discovered.length,
     created, updated, result.ignored, result.failed, result.warnings.join("\n") || null,
     { automatic_publish: true, published, blocked, location: { rejected: result.locationRejected } }]);
  if (result.nextListingIndex !== undefined && result.nextLinkOffset !== undefined) {
    await client.query("update official_sources set crawl_listing_index=$2,crawl_link_offset=$3 where id=$1", [source.id, result.nextListingIndex, result.nextLinkOffset]);
  }
  return { saved, published, blocked, created, updated, persistence: "postgres" };
}

function hasPublicStatus(candidate: OpportunityCandidate) {
  return candidate.reviewStatus === "approved" && Boolean(candidate.officialSourceId) &&
    !candidate.sourceConflict && ["open", "upcoming"].includes(candidate.opportunityStatus);
}

export function isPublishable(candidate: OpportunityCandidate) {
  return hasPublicStatus(candidate) && deadlineIsCurrent(candidate);
}
export function isVisiblePublicOpportunity(candidate: OpportunityCandidate, now = new Date()) {
  return hasPublicStatus(candidate) &&
    (!candidate.categories?.includes("eventos") || !candidate.eventStartsAt || eventHasNotStarted(candidate.eventStartsAt, now)) &&
    deadlineIsCurrent(candidate, now);
}

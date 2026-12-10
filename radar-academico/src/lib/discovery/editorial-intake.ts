import { withAdminTransaction } from "@/lib/db/client";
import type { PoolClient } from "pg";
import { loadActiveOfficialSources } from "@/lib/ingestion/official-source-registry";
import { supportsDiscoveryLead } from "@/lib/ingestion/editorial-rounds";
import { isOfficialSourceUrl } from "@/lib/ingestion/validate-url";
import { candidateUrl, sameDiscoveryScope } from "./documents";
import type { OfficialSource } from "@/lib/ingestion/types";

type Receipt = {
  url: string;
  title: string;
  lead_id: string | null;
  decision: "queued" | "needs_source";
};

async function queueLead(client: PoolClient, url: string, title: string, sources: OfficialSource[]) {
  if (!sources.some(source => isOfficialSourceUrl(url, [source]) && supportsDiscoveryLead(source.id, source.extractionMode, url))) return null;
  const targets = await client.query<{ id: string; official_url: string }>(`
    select id,official_url from discovery_targets
    where enabled and official_verified_at is not null and official_verified_url=official_url
      and split_part(official_url,'/',3)=split_part($1,'/',3)
    order by length(official_url) desc,priority desc,id for share`, [url]);
  const target = targets.rows.find(row => sameDiscoveryScope(row.official_url, url));
  if (!target) return null;
  const { rows: [inserted] } = await client.query<{ id: string }>(`
    insert into discovery_leads (target_id,url,title) values ($1,$2,$3)
    on conflict (target_id,url) do nothing returning id`, [target.id, url, title]);
  if (inserted) return inserted.id;
  const { rows: [existing] } = await client.query<{ id: string }>(
    "select id from discovery_leads where target_id=$1 and url=$2", [target.id, url]);
  return existing?.id ?? null;
}

export async function queueEditorialImport(sourceId: string, items: { url: string; title: string }[]) {
  return withAdminTransaction(async (client) => {
    const sources = (await loadActiveOfficialSources(client)).filter(source => source.id === sourceId);
    if (!sources.length) return null;
    let queued = 0;
    for (const item of items) {
      const url = candidateUrl(item.url);
      if (url && await queueLead(client, url, item.title, sources)) queued += 1;
    }
    return { queued, blocked: items.length - queued };
  });
}

export async function submitEditorialLead(requestId: string, url: string, title: string) {
  return withAdminTransaction(async (client) => {
    await client.query("select pg_advisory_xact_lock(hashtextextended($1,2))", [requestId]);
    const { rows: [receipt] } = await client.query<Receipt>(
      "select url,title,lead_id,decision from public.radar_editorial_lead_intake where request_id=$1", [requestId]);
    if (receipt) {
      if (receipt.url !== url || receipt.title !== title) return "conflict" as const;
      return receipt.decision;
    }

    const leadId = await queueLead(client, url, title, await loadActiveOfficialSources(client));
    const decision = leadId ? "queued" : "needs_source";
    await client.query(`
      insert into public.radar_editorial_lead_intake (request_id,url,title,lead_id,decision)
      values ($1,$2,$3,$4,$5)`, [requestId, url, title, leadId, decision]);
    return decision;
  });
}

export async function getEditorialLeadState(requestId: string) {
  return withAdminTransaction(async (client) => {
    const { rows: [result] } = await client.query<{ state: string; reason: string | null }>(`
      select case
          when intake.decision='needs_source' then 'needs_source'
          when lead.id is null or lead.status='dismissed' then 'blocked'
          when lead.processing_status='completed' and opp.published_at is not null and
            opp.deleted_at is null and opp.publication_issue is null
            then case when opp.published_at>now() then 'scheduled' else 'published' end
          when lead.processing_status='completed' then 'processed'
          when lead.processing_status in ('blocked','ignored') then 'blocked'
          when lead.processing_status='processing' then 'processing'
          else 'queued'
        end as state, lead.processing_reason as reason
      from public.radar_editorial_lead_intake intake
      left join discovery_leads lead on lead.id=intake.lead_id
      left join opportunities opp on opp.id=lead.processing_opportunity_id
      where intake.request_id=$1`, [requestId]);
    return result ?? null;
  });
}

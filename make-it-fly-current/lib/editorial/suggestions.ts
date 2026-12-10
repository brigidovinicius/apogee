import "server-only";

import { randomUUID } from "node:crypto";
import { cache } from "react";
import type postgres from "postgres";
import { getSql } from "@/lib/members/db";
import { lockEditorialWriter, requireEditorialCapability } from "./access";
import { getBlogSuggestionState, queueBlogSuggestion } from "./blog-suggestions";
import { editorialId } from "./forms";
import type { EditorialArea } from "./permissions";
import { getRadarSuggestionState, radarSuggestionsAvailable, sendRadarSuggestion } from "./radar-suggestions";
import type { SuggestionFields } from "./suggestion-fields";

export type SuggestionLocation = { id: string; revision: number };
type Suggestion = {
  id: string;
  revision: number;
  title: string;
  rationale: string;
  source_url: string | null;
  source_date: string | null;
  blog_topic: string | null;
  state: "draft" | "pending" | "queued";
  issue: string | null;
  request_id: string | null;
  candidate_id: string | null;
};
type IntakeResult = "draft" | "pending" | "queued" | "conflict" | "forbidden";

export const suggestionStorageReady = cache(async () => {
  const [row] = await getSql()`select to_regclass('public.editorial_suggestion') is not null as ready`;
  return row?.ready === true;
});

export async function listEditorialSuggestions(area: EditorialArea, page: number) {
  await requireEditorialCapability(`${area}.read`);
  if (!await suggestionStorageReady()) return { rows: [], hasNext: false };
  const rows = await getSql()<Pick<Suggestion, "id" | "title" | "state">[]>`select id,title,state
    from public.editorial_suggestion where area=${area}
    order by updated_at desc,id desc limit 25 offset ${(page - 1) * 24}`;
  return { rows: rows.slice(0, 24), hasNext: rows.length > 24 };
}

export async function getEditorialSuggestion(area: EditorialArea, id: string) {
  await requireEditorialCapability(`${area}.read`);
  if (!editorialId.test(id) || !await suggestionStorageReady()) return null;
  const [suggestion] = await getSql()<Suggestion[]>`select *,source_date::text as source_date
    from public.editorial_suggestion where id=${id}::uuid and area=${area}`;
  if (!suggestion) return null;
  const pipeline = suggestion.candidate_id ? await getBlogSuggestionState(suggestion.candidate_id)
    : suggestion.state === "queued" && suggestion.request_id ? await getRadarSuggestionState(suggestion.request_id) : null;
  return { suggestion, pipeline };
}

function sameFields(row: Suggestion, fields: SuggestionFields) {
  return row.title === fields.title && row.rationale === fields.rationale
    && (row.source_url ?? "") === fields.sourceUrl && (row.source_date ?? "") === fields.sourceDate
    && (row.blog_topic ?? "") === fields.topic;
}

function readForUpdate(tx: postgres.TransactionSql, area: EditorialArea, id: string) {
  return tx<Suggestion[]>`select *,source_date::text as source_date from public.editorial_suggestion
    where id=${id}::uuid and area=${area} for update`;
}

export async function saveEditorialSuggestion(area: EditorialArea, location: SuggestionLocation, input: SuggestionFields): Promise<IntakeResult> {
  const member = await requireEditorialCapability(`${area}.edit`);
  if (!editorialId.test(location.id) || !Number.isSafeInteger(location.revision) || location.revision < 0 || !await suggestionStorageReady()) return "conflict";
  const id = location.id;
  const fields = area === "blog" ? input : { ...input, sourceDate: "", topic: "" };
  const sql = getSql();
  const result = await sql.begin(async tx => {
    if (!await lockEditorialWriter(tx, member.id, area)) return { state: "forbidden" as const };
    if (location.revision === 0) {
      const [created] = await tx`insert into public.editorial_suggestion
        (id,area,author_id,title,rationale,source_url,source_date,blog_topic) values
        (${id}::uuid,${area},${member.id},${fields.title},${fields.rationale},${fields.sourceUrl || null},
        ${fields.sourceDate || null}::date,${fields.topic || null}) on conflict do nothing returning id`;
      if (!created) {
        const [current] = await readForUpdate(tx, area, id);
        return { state: current && sameFields(current, fields) ? current.state : "conflict" as const };
      }
    } else {
      const [current] = await readForUpdate(tx, area, id);
      if (!current || current.revision !== location.revision) return { state: "conflict" as const };
      if (current.state !== "draft") return { state: current.state };
      await tx`update public.editorial_suggestion set title=${fields.title},rationale=${fields.rationale},
        source_url=${fields.sourceUrl || null},source_date=${fields.sourceDate || null}::date,blog_topic=${fields.topic || null},
        revision=revision+1,updated_at=now() where id=${id}::uuid`;
    }
    if (area === "blog") {
      const queued = await queueBlogSuggestion(tx, id, fields);
      if ("candidate" in queued) {
        await tx`update public.editorial_suggestion set state='queued',candidate_id=${queued.candidate},issue=null,updated_at=now()
          where id=${id}::uuid`;
        return { state: "queued" as const };
      }
      await tx`update public.editorial_suggestion set issue=${queued.issue} where id=${id}::uuid`;
      return { state: "draft" as const };
    }
    if (!fields.sourceUrl || !radarSuggestionsAvailable()) {
      await tx`update public.editorial_suggestion set issue=${fields.sourceUrl ? "radar_unavailable" : "needs_source"}
        where id=${id}::uuid`;
      return { state: "draft" as const };
    }

    const requestId = randomUUID();
    await tx`update public.editorial_suggestion set state='pending',request_id=${requestId}::uuid,issue=null,updated_at=now()
      where id=${id}::uuid`;
    return { state: "reserved" as const, requestId };
  });
  if (result.state !== "reserved") return result.state;
  return finishRadarSuggestion(id, result.requestId, fields.sourceUrl, fields.title);
}

async function finishRadarSuggestion(id: string, requestId: string, url: string, title: string): Promise<IntakeResult> {
  const result = await sendRadarSuggestion(requestId, { url, title });
  if (result === "pending") return "pending";
  const state = result === "queued" ? "queued" : "draft";
  await getSql()`update public.editorial_suggestion set state=${state},
    request_id=${state === "queued" ? requestId : null}::uuid,
    issue=${result === "queued" ? null : "needs_source"},revision=revision+1,updated_at=now()
    where id=${id}::uuid and state='pending' and request_id=${requestId}::uuid`;
  return state;
}

export async function retryEditorialRadarSuggestion(location: SuggestionLocation): Promise<IntakeResult> {
  const member = await requireEditorialCapability("radar.edit");
  if (!editorialId.test(location.id) || !await suggestionStorageReady()) return "conflict";
  const current = await getSql().begin(async tx => {
    if (!await lockEditorialWriter(tx, member.id, "radar")) return null;
    const [row] = await readForUpdate(tx, "radar", location.id);
    return row;
  });
  if (!current) return "forbidden";
  if (current.state !== "pending") return current.state;
  if (current.revision !== location.revision || !current.request_id || !current.source_url) return "conflict";
  return finishRadarSuggestion(location.id, current.request_id, current.source_url, current.title);
}

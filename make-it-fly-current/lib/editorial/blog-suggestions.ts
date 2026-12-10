import "server-only";

import type postgres from "postgres";
import { dossierHash, referenceCatalog, referenceUrl } from "@/lib/blog/corroboration.mjs";
import { getSql } from "@/lib/members/db";
import { blogTopic, type SuggestionFields } from "./suggestion-fields";

const sourceWindow = 7 * 86_400_000;
type IntakeIssue = "needs_blog_details" | "source_date" | "blog_unavailable" | "needs_source" | "invalid_title";

export async function blogIntakeInstalled(sql: postgres.Sql | postgres.TransactionSql) {
  const [row] = await sql`select to_regclass('blog_worker.candidate') is not null
    and to_regclass('blog_worker.research_reference') is not null as installed`;
  return row?.installed === true;
}

export async function queueBlogSuggestion(tx: postgres.TransactionSql, id: string, input: SuggestionFields):
  Promise<{ candidate: string } | { issue: IntakeIssue }> {
  const topic = blogTopic(input.topic);
  if (!input.sourceUrl || !input.sourceDate || !topic) return { issue: "needs_blog_details" as const };
  const date = new Date(`${input.sourceDate}T00:00:00-03:00`);
  const age = Date.now() - +date;
  if (age < 0 || age >= sourceWindow) return { issue: "source_date" as const };
  if (!await blogIntakeInstalled(tx)) return { issue: "blog_unavailable" as const };

  let sourceUrl: string;
  try { sourceUrl = referenceUrl(input.sourceUrl); }
  catch { return { issue: "needs_source" as const }; }
  const source = referenceCatalog.filter(reference => {
    try { return referenceUrl(sourceUrl, reference) === sourceUrl; }
    catch { return false; }
  }).sort((a, b) => {
    const path = new URL(sourceUrl).pathname;
    const score = (value: string) => path.startsWith(new URL(value).pathname) ? new URL(value).pathname.length : 0;
    return score(b.url) - score(a.url);
  })[0];
  if (!source || source.role === "sinal_de_pauta") return { issue: "needs_source" as const };
  const sourceId = `ARTICLE_${source.id}`;

  const title = input.title.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  if (title.length < 5) return { issue: "invalid_title" as const };
  const eventKey = dossierHash(title.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim());
  const key = dossierHash(sourceUrl);
  const editoria = topic.category === "ciencia" ? "ciencia-espaco" : topic.category === "negocios" ? "startups"
    : topic.subcategory === "ia" ? "ia" : "tecnologia";
  const artifact = JSON.stringify({ research: { topic }, editorial_suggestion: id });
  await tx`insert into blog_worker.candidate
    (id,source_id,guid,url,event_key,title,editoria,score,published_at,evidence,evidence_hash,status,artifact)
    values (${key},${sourceId},${key},${sourceUrl},${eventKey},${title},${editoria},50,${date.toISOString()}::timestamptz,'[]'::jsonb,${dossierHash([])},'discovered',${artifact}::jsonb)
    on conflict do nothing`;
  const [row] = await tx<{ id: string }[]>`select id from blog_worker.candidate
    where id=${key} or url=${sourceUrl} or event_key=${eventKey}
    order by (url=${sourceUrl}) desc,id limit 1`;
  return row ? { candidate: row.id } : { issue: "blog_unavailable" as const };
}

export async function getBlogSuggestionState(id: string) {
  const sql = getSql();
  if (!await blogIntakeInstalled(sql)) return null;
  const [result] = await sql<{ state: string; reason: string | null }[]>`
    select case
      when p.status='published' and p.published_at<=now() or p.status='scheduled' and p.scheduled_at<=now() then 'published'
      when p.status='scheduled' then 'scheduled'
      when coalesce(primary_candidate.status,c.status)='held' then 'blocked'
      when p.status='draft' then 'drafting'
      else 'researching' end as state,
    coalesce(primary_candidate.reason,c.reason,primary_candidate.artifact#>>'{research,stage}',c.artifact#>>'{research,stage}') as reason
    from blog_worker.candidate c
    left join blog_worker.candidate primary_candidate on primary_candidate.id=c.artifact#>>'{research,primary_candidate}'
    left join public.blog_post p on p.id=coalesce(primary_candidate.post_id,c.post_id)
    where c.id=${id}`;
  return result ?? null;
}

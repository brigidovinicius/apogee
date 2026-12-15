import "server-only";
import type { Sql, TransactionSql } from "postgres";
import type { BenefitAudience } from "@/lib/benefits/types";
import { toolboxReturnPath } from "@/lib/billing/community-navigation";
import { identifier } from "@/lib/deliverables/validation";
import type { RadarPreferences } from "@/lib/opportunities/radar-preferences";
import { isGitHubRepository, isRepositoryCategory } from "@/lib/toolbox/repositories.mjs";
import { repositoryEditorial } from "@/lib/toolbox/repository-editorial";
import { toolUrl } from "@/lib/toolbox/validation";
import { visibleTool } from "@/lib/toolbox/visibility";
import { catalogueAffinity } from "./affinity";
import type { Candidate } from "./types";

type Publication = Date | string | null;
type Offer = { id: string; name: string; category: string | null; audience: BenefitAudience; published_at: Publication };
type Tool = { id: string; name: string; category: string; url: string; created_at: Publication };

function publishedTime(date: Publication) {
  return date ? new Date(date).getTime() || 0 : 0;
}

// The caller authenticates the member and checks toolbox access. Even in a worker,
// use only the provided connection so access checks and queries share the transaction.
export async function catalogueCandidates(
  sql: Sql | TransactionSql, userId: string, settings: RadarPreferences, includeTools: boolean, includeBenefits = true,
): Promise<Candidate[]> {
  if (!settings.interests.length && !settings.profiles.length) return [];
  const match = catalogueAffinity(settings);
  const candidates: Candidate[] = [];

  // The public preview is sufficient. A partner's latest verification is not a new publication.
  const offers = includeBenefits ? await sql<Offer[]>`select b.id,b.name,b.audience,c.slug as category,a.published_at
    from member_benefit b
    left join member_benefit_organization o on o.benefit_id=b.id
    left join member_benefit_category c on c.id=o.category_id
    left join (
      select entity_id,min(created_at) as published_at from member_deliverable_audit
      where entity_type='benefit' and status='published' group by entity_id
    ) a on a.entity_id=b.id
    where public.member_benefit_is_available(b)
    and not exists (select 1 from member_benefit_redemption r where r.user_id=${userId} and r.benefit_id=b.id)
    order by b.sort_order,b.name,b.id` : [];
  for (const offer of offers) {
    const affinity = match({ source: "benefit", id: offer.id, category: offer.category, audience: offer.audience });
    if (!affinity || !identifier.safeParse(offer.id).success) continue;
    candidates.push({
      source: "benefit", itemId: offer.id, title: offer.name, publishedAt: publishedTime(offer.published_at),
      href: `/membros/beneficios/${encodeURIComponent(offer.id)}`, ...affinity,
    });
  }

  if (!includeTools) return candidates;
  const tools = await sql<Tool[]>`select t.id,t.name,t.url,c.slug as category,t.created_at
    from member_tool t join member_tool_category c on c.id=t.category_id
    where t.status='published' and c.status='published' and ${visibleTool(sql)}
    order by c.sort_order,c.name,c.id,t.sort_order,t.name,t.id`;
  for (const tool of tools) {
    // Apply the same URL rules as the destination before recommending a card.
    try { toolUrl(tool.url); } catch { continue; }
    const project = isRepositoryCategory(tool.category);
    if (project && !isGitHubRepository(tool.url)) continue;
    const title = project ? repositoryEditorial(tool.url)?.title ?? tool.name : tool.name;
    const affinity = match({ source: "tool", title, category: tool.category });
    if (!affinity) continue;
    candidates.push({
      source: "tool", itemId: tool.id, title, publishedAt: publishedTime(tool.created_at),
      href: `${toolboxReturnPath(tool.category)}#ferramenta-${encodeURIComponent(tool.id)}`, ...affinity,
    });
  }
  return candidates;
}

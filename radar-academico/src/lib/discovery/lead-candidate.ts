import { isCnpqOfficialNotice, readCnpqOfficialNotice } from "@/lib/ingestion/cnpq-official-notice";
import { sinterLeadAliases } from "@/lib/ingestion/normalize-sinter-discovery-20261030";
import { fetchOfficialResource } from "@/lib/ingestion/fetch-source";
import { normalizeOpportunity } from "@/lib/ingestion/normalize-opportunity";
import { normalizeProgrammeCatalogue, programmeCataloguePageCount, programmeSupplementUrl } from "@/lib/ingestion/programme-catalogue";
import { isOfficialSourceUrl } from "@/lib/ingestion/validate-url";
import { publicationIssue } from "@/lib/ingestion/publication";
import { eventHasNotStarted } from "@/lib/ingestion/event-start";
import { parsePdf } from "@/lib/ingestion/parse-pdf";
import type { OfficialSource, OpportunityCandidate } from "@/lib/ingestion/types";
import { isDiscoveredPageSource, singleOpportunityArticle, discoveredPageFailureReason } from "@/lib/ingestion/discovered-page";
import { prepareDiscoveredPage } from "@/lib/ingestion/international-discovered-page";
import { editorialRoundEvidence, normalizeEditorialRound, supportsDiscoveryLead } from "@/lib/ingestion/editorial-rounds";

type Lead = { id: string; target_id: string; url: string; title: string; excerpt?: string };
type Prepared = { source: OfficialSource; candidate: OpportunityCandidate } | { reason: string; retry?: boolean };

function scopeScore(url: string, source: OfficialSource) {
  const path = new URL(url).pathname;
  return (source.baseUrl === url ? 100_000 : 0) +
    Math.max(...source.allowedPathPrefixes.filter(prefix => path.startsWith(prefix)).map(prefix => prefix.length));
}

export async function prepareLeadCandidate(lead: Lead, sources: OfficialSource[]): Promise<Prepared> {
  const matches = sources.filter(source => isOfficialSourceUrl(lead.url, [source]))
    .sort((a, b) => scopeScore(lead.url, b) - scopeScore(lead.url, a));
  if (!matches.length) return { reason: "scope_unverified" };
  if (matches.length > 1 && scopeScore(lead.url, matches[0]) === scopeScore(lead.url, matches[1])) {
    return { reason: "listing_or_ambiguous" };
  }
  const source = matches[0];
  if (!supportsDiscoveryLead(source.id, source.extractionMode, lead.url)) return { reason: "unsupported_source" };
  const pages = programmeCataloguePageCount(source.id);
  let candidate: OpportunityCandidate | null = null;
  const editorial = editorialRoundEvidence(source.id);
  if (editorial === lead.url) {
    const page = await fetchOfficialResource(editorial, source, 2 * 1024 * 1024);
    if (page.finalUrl !== editorial) return { reason: "source_changed" };
    if (!/text\/html|application\/xhtml/i.test(page.contentType)) return { reason: "unsupported_content" };
    candidate = normalizeEditorialRound(page.body.toString("utf8"), editorial, source);
  } else if (isDiscoveredPageSource(source)) {
    const page = await fetchOfficialResource(lead.url, source, 2 * 1024 * 1024);
    if (!/text\/html|application\/xhtml/i.test(page.contentType)) return { reason: "unsupported_content" };
    const prepared = await prepareDiscoveredPage(page.body.toString("utf8"), source);
    if ('reason' in prepared) return { reason: prepared.reason };
    candidate = prepared.candidate;
  } else if (pages) {
    const supplementUrl = pages === 2 ? programmeSupplementUrl(source.id) : null;
    if (source.listingUrls.length !== 1 ||
      ![source.baseUrl, source.listingUrls[0], supplementUrl, ...sinterLeadAliases(source.id)].includes(lead.url)) {
      return { reason: "listing_or_ambiguous" };
    }
    const primary = await fetchOfficialResource(source.listingUrls[0], source, 2 * 1024 * 1024);
    if (!/text\/html|application\/xhtml/i.test(primary.contentType)) return { reason: "unsupported_content" };
    let supplement = "";
    if (supplementUrl) {
      const response = await fetchOfficialResource(supplementUrl, source);
      if (/application\/pdf/i.test(response.contentType)) {
        const doc = await parsePdf(new Uint8Array(response.body), 10);
        if (doc.requiresManualReview) return { reason: "candidate_unconfirmed" };
        supplement = doc.fullText.slice(0, 30_000);
      } else if (/text\/html|application\/xhtml/i.test(response.contentType)) supplement = response.body.toString("utf8");
      else return { reason: "unsupported_content" };
    }
    const candidates = normalizeProgrammeCatalogue(primary.body.toString("utf8"), supplement, source);
    if (candidates.length !== 1) return { reason: "listing_or_ambiguous" };
    candidate = candidates[0];
  } else {
    // These adapters require policy/catalogue context that cannot be replaced
    // with one arbitrary detail page. Their normal ingestion remains in charge.
    if (["evg-enap-open-courses", "acate-audited-events", "fulbright-ruth-cardoso-selection-2026",
      "braskem-internship-programme", "sed-novos-valores-2026"].includes(source.id)) return { reason: "unsupported_source" };
    if (source.listingUrls.includes(lead.url) || new URL(lead.url).pathname === "/") return { reason: "listing_or_ambiguous" };
    const resource = await fetchOfficialResource(lead.url, source, 2 * 1024 * 1024);
    if (!/text\/html|application\/xhtml/i.test(resource.contentType)) return { reason: "unsupported_content" };
    if (isCnpqOfficialNotice(source, lead.url)) {
      if (resource.finalUrl !== lead.url) return { reason: "source_changed" };
      const verified = await readCnpqOfficialNotice(resource.body.toString("utf8"), lead.url, source);
      if (!verified) return { reason: "application_route_unconfirmed" };
      const issue = publicationIssue(verified, source);
      return issue ? { reason: issue } : { source, candidate: verified };
    }
    const article = singleOpportunityArticle(resource.body.toString("utf8"));
    if (!article) return { reason: "detail_layout_unrecognized" };
    candidate = normalizeOpportunity({ ...article, url: lead.url, source });
    if (!candidate) return { reason: discoveredPageFailureReason(resource.body.toString('utf8'), source) };
  }
  if (!candidate || candidate.requiresManualReview) return { reason: "candidate_unconfirmed" };
  if (candidate.categories?.includes("eventos") && candidate.eventStartsAt && !eventHasNotStarted(candidate.eventStartsAt)) {
    return { reason: "event_started" };
  }
  const issue = publicationIssue(candidate, source);
  return issue ? { reason: issue } : { source, candidate };
}

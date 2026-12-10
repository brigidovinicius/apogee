import { readEmployment } from "../../../contracts/employment";
import { parseDiscovery } from "@/lib/ingestion/discovery";
import crypto from "node:crypto";
import type { PoolClient } from "pg";
import { isDeepStrictEqual } from "node:util";
import { parseEventStart } from "@/lib/ingestion/event-start";
import { withAdminTransaction } from "@/lib/db/client";
import { loadOfficialSource } from "@/lib/ingestion/official-source-registry";
import { candidateColumns, findCandidate, lockSource, persistCandidate, type CandidateField, type StoredOpportunity } from "@/lib/ingestion/persist-candidate";
import { publicationIssue } from "@/lib/ingestion/publication";
import { normalizeBrazilianLocation } from "@/lib/location";
import type { OpportunityCandidate } from "@/lib/ingestion/types";
import { validCategories } from "@/lib/ingestion/categories";

export class CatalogueError extends Error { constructor(message: string, public status = 400) { super(message); } }
export class PublicationRequestConflict extends Error {}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const applicants = ["undergraduate_student","postgraduate_student","high_school_student","graduate_professional","professor","researcher","company","institution","mixed"];
const routes = ["direct_student_application","direct_application","application_via_university","application_via_department","application_via_professor","application_via_project_coordinator","institutional_call","invitation_only"];
const benefits = ["employment","academic_scholarship","research_scholarship","extension_scholarship","monitor_scholarship","internship","financial_aid","housing_aid","mobility_aid","prize","project_funding","unpaid_opportunity","other"];
function text(input: Record<string, unknown>, key: string, max = 500) {
  const value = input[key];
  if (typeof value !== "string" || !value.trim() || value.length > max) throw new CatalogueError(`Campo inválido: ${key}`);
  return value.trim();
}
function choice(input: Record<string, unknown>, key: string, allowed: string[]) {
  const value = text(input, key);
  if (!allowed.includes(value)) throw new CatalogueError(`Campo inválido: ${key}`);
  return value;
}
export function parseCatalogueCandidate(input: Record<string, unknown>): OpportunityCandidate {
  const location = normalizeBrazilianLocation({ stateCode: input.stateCode || null, cityName: input.cityName || null });
  if (location.status === "invalid") throw new CatalogueError("Localização inválida");
  if (typeof input.isCourse !== "boolean" || typeof input.nationallyEligible !== "boolean") throw new CatalogueError("Classificação inválida");
  if (!validCategories(input.categories)) throw new CatalogueError("Selecione ao menos uma categoria válida, sem repetições");
  const sourcePageUrl = text(input, "officialUrl", 2000);
  const excerpt = text(input, "evidenceExcerpt", 4000);
  const evidence = { source_url: sourcePageUrl, excerpt };
  let eventStartsAt: string | null;
  try { eventStartsAt = parseEventStart(input.eventStartsAt); } catch (error) { throw new CatalogueError(error instanceof Error ? error.message : "Início do evento inválido"); }
  const candidate: OpportunityCandidate = {
    officialSourceId: text(input, "officialSourceId", 80), title: text(input, "title"), institution: text(input, "institution"), sourcePageUrl,
    applicantType: choice(input, "applicantType", applicants) as OpportunityCandidate["applicantType"],
    applicationRoute: choice(input, "applicationRoute", routes) as OpportunityCandidate["applicationRoute"],
    benefitType: choice(input, "benefitType", benefits) as OpportunityCandidate["benefitType"],
    categories: input.categories,
    opportunityStatus: choice(input, "opportunityStatus", ["open", "upcoming", "closed", "result_published"]) as OpportunityCandidate["opportunityStatus"],
    eventStartsAt,
    deadlinePrecision: choice(input, "deadlinePrecision", ["date_only", "exact_datetime", "continuous_flow", "not_informed"]) as OpportunityCandidate["deadlinePrecision"],
    deadlineAt: input.deadlineAt === null || input.deadlineAt === "" ? undefined : text(input, "deadlineAt", 50),
    requirementsText: typeof input.requirementsText === "string" && !input.requirementsText.trim() ? "Não informado na fonte oficial." : text(input, "requirementsText", 6000),
    amountText: typeof input.amountText === "string" && !input.amountText.trim() ? "Não informado na fonte oficial." : text(input, "amountText", 2000),
    stateCode: location.location.stateCode, cityName: location.location.cityName,
    isCourse: input.isCourse, nationallyEligible: input.nationallyEligible,
    reviewStatus: "approved", extractionMethod: "manual_assisted",
    evidenceJson: { deadline_at: evidence, opportunity_status: evidence, requirements: evidence, ...(input.nationallyEligible ? { national_scope: evidence } : {}) },
    contentHash: "",
  };
  if (input.employment !== undefined && input.employment !== null) {
    const job = readEmployment(input.employment);
    if (!job) throw new CatalogueError("Dados de emprego inválidos");
    candidate.employment = job;
    const proof = input.employmentEvidence as OpportunityCandidate["evidenceJson"] | undefined;
    for (const field of ["employment", "workplace", "brazil_eligibility", "registration_availability", "opportunity_status"]) {
      const e = proof?.[field];
      if (e?.source_url === sourcePageUrl && typeof e.excerpt === "string" && e.excerpt.trim()) candidate.evidenceJson[field] = e;
    }
  }
  if (candidate.eventStartsAt && !candidate.categories?.includes("eventos")) throw new CatalogueError("Início do evento exige a categoria Eventos e comunidades");
  if (candidate.eventStartsAt) candidate.evidenceJson.event_start = evidence;
  if (candidate.deadlinePrecision === "not_informed") candidate.evidenceJson.registration_availability = evidence;
  if (candidate.deadlinePrecision === "date_only" && !/^\d{4}-\d{2}-\d{2}$/.test(candidate.deadlineAt ?? "")) throw new CatalogueError("Informe a data no formato AAAA-MM-DD");
  if (candidate.deadlinePrecision === "exact_datetime" && !/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(candidate.deadlineAt ?? "")) throw new CatalogueError("Horário precisa incluir fuso");
  candidate.contentHash = crypto.createHash("sha256").update(JSON.stringify(candidate)).digest("hex");
  return candidate;
}

type CatalogueMethod = "POST" | "PATCH" | "DELETE";

export async function manageCatalogue(method: CatalogueMethod, input: Record<string, unknown>) {
  return withAdminTransaction((client) => applyCatalogue(client, method, input));
}

async function applyCatalogue(client: PoolClient, method: CatalogueMethod, input: Record<string, unknown>) {
  const actor = text(input, "actor", 128);
  if (!/^[a-zA-Z0-9:_-]+$/.test(actor)) throw new CatalogueError("Autor inválido");
  if (method !== "POST" && (typeof input.id !== "string" || !uuid.test(input.id) || !Number.isInteger(input.version) || Number(input.version) < 1)) throw new CatalogueError("Identificador ou versão inválida");
  // Recover structured data for legacy PATCH clients before validating publication.
  if (method === "PATCH") {
    const stored = (await client.query("select employment,evidence_json from opportunities where id=$1 and deleted_at is null", [input.id])).rows[0];
    if (stored?.employment) input = { ...input, employment: input.employment ?? stored.employment, employmentEvidence: stored.evidence_json };
  }
  const candidate = method === "DELETE" ? null : parseCatalogueCandidate(input);
  const source = candidate ? await loadOfficialSource(candidate.officialSourceId, client) : null;
  if (candidate && source && input.discovery !== undefined) {
    try { candidate.discovery = parseDiscovery(input.discovery, source); }
    catch (error) { throw new CatalogueError(error instanceof Error ? error.message : "Calendário inválido"); }
  }
  if (candidate) {
    const issue = source ? publicationIssue(candidate, source) : "invalid_source";
    const future = candidate.discovery?.editions.some(e=>e.stages.some(st=>Date.parse((st.end??st.start).length===10 ? (st.end??st.start)+"T23:59:59-03:00" : st.end??st.start)>=Date.now()));
    if (issue && !(source && future && ["closed","result_published"].includes(candidate.opportunityStatus) && ["status_unconfirmed","invalid_deadline"].includes(issue))) throw new CatalogueError("Confira fonte, evidência, estado e próximas etapas");
  }

  let existing: StoredOpportunity | undefined;
  if (method !== "POST") {
    // Match the ingestion lock order: source first, row second.
    const ref = await client.query<{ official_source_id: string }>("select official_source_id from opportunities where id=$1", [input.id]);
    if (!ref.rows[0]) throw new CatalogueError("Oportunidade não encontrada", 404);
    await client.query("select pg_advisory_xact_lock(hashtextextended($1,0))", [ref.rows[0].official_source_id]);
    existing = (await client.query<StoredOpportunity>("select * from opportunities where id=$1 for update", [input.id])).rows[0];
    if (!existing || existing.deleted_at) throw new CatalogueError("Oportunidade não encontrada", 404);
    if (existing.version !== input.version) throw new CatalogueError("A ficha mudou. Recarregue antes de salvar", 409);
  }
  if (method === "DELETE" && existing) {
    await client.query("update opportunities set deleted_at=now(),published_at=null,version=version+1,updated_at=now() where id=$1", [existing.id]);
    await client.query("insert into opportunity_management_events (opportunity_id,actor,action,previous_data) values ($1,$2,'delete',$3)", [existing.id, actor, existing]);
    return { id: existing.id };
  }
  if (!candidate || !source) throw new CatalogueError("Fonte inválida");
  if (existing && existing.official_source_id !== source.id) throw new CatalogueError("A fonte da ficha não pode ser trocada");
  // The current editor only exposes Brazilian location fields. Preserve an
  // audited international country and its provenance on unrelated edits.
  if (existing && candidate.stateCode === (existing.state_code ?? null) &&
      candidate.cityName === (existing.city_name ?? null) &&
      candidate.nationallyEligible === existing.nationally_eligible) {
    candidate.geographicScopeKind = existing.geographic_scope_kind as OpportunityCandidate["geographicScopeKind"];
    candidate.countryCode = existing.country_code as string | null;
    const evidence = existing.evidence_json as OpportunityCandidate["evidenceJson"] | null;
    if (evidence?.location) candidate.evidenceJson.location = evidence.location;
  }
  await lockSource(client, source);
  if (!existing && await findCandidate(client, candidate)) throw new CatalogueError("Essa ficha já existe, inclusive no histórico de exclusões", 409);
  const overrides: Partial<OpportunityCandidate> = { ...existing?.management_overrides };
  for (const [field, column] of Object.entries(candidateColumns)) {
    const value = candidate[field as CandidateField] ?? null;
    let prior = existing?.[column] ?? null;
    if (prior instanceof Date) prior = candidate.deadlinePrecision === "date_only" ? prior.toISOString().slice(0,10) : prior.toISOString();
    const same = field === "employment" ? isDeepStrictEqual(value, prior) : field === "categories" ? JSON.stringify(value) === JSON.stringify(prior) :
      field === "deadlineAt" && value && prior ? Date.parse(String(value)) === Date.parse(String(prior)) : value === prior;
    if (!same) Object.assign(overrides, { [field]: value });
  }
  if (candidate.discovery !== undefined) overrides.discovery = candidate.discovery;
  // An edited title keeps its original ingestion identity. URL changes are explicit overrides too.
  const link = existing ? (await client.query("select source_page_url from opportunity_sources where opportunity_id=$1 and is_primary limit 1", [existing.id])).rows[0] : null;
  if (!existing || link?.source_page_url !== candidate.sourcePageUrl) overrides.sourcePageUrl = candidate.sourcePageUrl;
  return persistCandidate(client, source, candidate, { mode: "admin", actor, existing, overrides });
}

export async function publishCatalogue(requestId: string, method: "POST" | "PATCH", input: Record<string, unknown>) {
  const payloadHash = crypto.createHash("sha256").update(JSON.stringify({ method, input })).digest("hex");
  const receipt = await withAdminTransaction(async (client) => {
    await client.query("select pg_advisory_xact_lock(hashtextextended($1,1))", [requestId]);
    const { rows: [previous] } = await client.query<{ opportunity_id: string | null; payload_hash: string; response_code: number }>(
      "select opportunity_id, payload_hash, response_code from public.radar_editorial_publication_receipt where request_id=$1",
      [requestId],
    );
    if (previous) {
      if (previous.payload_hash !== payloadHash) throw new PublicationRequestConflict();
      return previous;
    }

    // Record the same terminal decision for every retry, including a rejected input.
    await client.query("savepoint catalogue_publication");
    let opportunityId: string | null = null;
    let responseCode = 200;
    try {
      const result = await applyCatalogue(client, method, input);
      if (!result.id) throw new Error("Publicação sem identificador de oportunidade");
      opportunityId = result.id;
    } catch (error) {
      if (!(error instanceof CatalogueError)) throw error;
      await client.query("rollback to savepoint catalogue_publication");
      responseCode = error.status;
    }
    await client.query(
      "insert into public.radar_editorial_publication_receipt (request_id, payload_hash, opportunity_id, response_code) values ($1,$2,$3,$4)",
      [requestId, payloadHash, opportunityId, responseCode],
    );
    return { opportunity_id: opportunityId, response_code: responseCode };
  });
  if (!receipt.opportunity_id) throw new CatalogueError("Revisão recusada pelo catálogo", receipt.response_code);
  return { id: receipt.opportunity_id };
}

import { isOpportunityDate } from "./dates";
import { AREAS, isOpportunityCategory, type OpportunityCategory, type StudentOpportunity } from "./types";
import { STAGE_LABELS, SUBTYPES } from "./vocabulary";

export { AREAS, SUBTYPES };

const maxEditions = 10;
const maxStagesPerEdition = 30;
const clockToleranceMs = 60_000;

export type Stage = {
  id: string;
  name: string;
  kind: keyof typeof STAGE_LABELS;
  start: string;
  end?: string;
  sourceUrl?: string;
  checkedAt: string;
};

export type Discovery = {
  primaryType?: OpportunityCategory;
  subtype?: keyof typeof SUBTYPES;
  areas: (keyof typeof AREAS)[];
  editions: { id: string; name: string; stages: Stage[] }[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readStage(value: unknown): Stage | null {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.name !== "string") return null;
  if (!Object.hasOwn(STAGE_LABELS, String(value.kind)) || !isOpportunityDate(value.start)) return null;

  const { start, checkedAt, sourceUrl } = value;
  const end = value.end || undefined;
  if (!isOpportunityDate(checkedAt) || !checkedAt.includes("T")) return null;
  if (Date.parse(checkedAt) > Date.now() + clockToleranceMs) return null;
  if (end !== undefined) {
    if (!isOpportunityDate(end) || (end.length === 10) !== (start.length === 10)) return null;
    if (Date.parse(end) < Date.parse(start)) return null;
  }
  if (typeof sourceUrl !== "string" || !sourceUrl.startsWith("https://")) return null;

  return {
    id: value.id,
    name: value.name,
    kind: value.kind as Stage["kind"],
    start,
    ...(end ? { end } : {}),
    sourceUrl,
    checkedAt,
  };
}

/** Validate the service boundary; malformed enrichment must not manufacture facts. */
export function readDiscovery(value: unknown): Discovery {
  if (!isRecord(value)) return { areas: [], editions: [] };

  const areas = Array.isArray(value.areas)
    ? value.areas.filter((area): area is keyof typeof AREAS => typeof area === "string" && Object.hasOwn(AREAS, area))
    : [];
  const editions: Discovery["editions"] = [];
  const candidates = Array.isArray(value.editions) ? value.editions.slice(0, maxEditions) : [];
  for (const edition of candidates) {
    if (!isRecord(edition) || typeof edition.id !== "string" || typeof edition.name !== "string" || !Array.isArray(edition.stages)) continue;
    const stages = edition.stages.slice(0, maxStagesPerEdition).map(readStage).filter(stage => stage !== null);
    editions.push({ id: edition.id, name: edition.name, stages });
  }

  return {
    ...(isOpportunityCategory(value.primaryType) ? { primaryType: value.primaryType } : {}),
    ...(typeof value.subtype === "string" && Object.hasOwn(SUBTYPES, value.subtype)
      ? { subtype: value.subtype as keyof typeof SUBTYPES } : {}),
    areas: [...new Set(areas)],
    editions,
  };
}

export function displayOpportunityTitle(title: string) {
  return title.replace(/\s*\(EV\.G\)\s*$/iu,'').replace(/[,;·–—]\s*in[ií]cio\s+\d{4}-\d{2}-\d{2}\s*$/iu,'').trim() || title;
}

export function publicOpportunityPath(item: Pick<StudentOpportunity,'id'|'title'>) {
  const slug = displayOpportunityTitle(item.title).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,90).replace(/-$/,'') || 'oportunidade';
  return `/oportunidades/${slug}--${item.id}`;
}

export function stageEnd(stage: Pick<Stage, "start" | "end">) {
  const end = stage.end ?? stage.start;
  return Date.parse(end.length === 10 ? `${end}T23:59:59-03:00` : end);
}

export type CalendarEntry = { item: StudentOpportunity; edition: string; key: string; stage: Stage };

/** Registration is listed on its closing date. All other stages start on their first day. */
export function calendarEntryTarget({ stage }: CalendarEntry) {
  return stage.kind === "registration" ? stage.end ?? stage.start : stage.start;
}

function entriesForOpportunity(item: StudentOpportunity): CalendarEntry[] {
  const stages = (item.discovery?.editions ?? []).flatMap(edition =>
    edition.stages.map(stage => ({
      item, edition: edition.name, key: `${item.id}:${edition.id}:${stage.id}`, stage,
    })),
  );
  // Even past stages take precedence over fallback dates.
  if (stages.length) return stages;

  const dates = [
    { id: "registration", name: "Encerramento das inscrições", start: item.deadlineAt ?? item.deadline },
    { id: "event", name: "Início do evento", start: item.eventStartsAt },
  ] as const;
  const entries: CalendarEntry[] = [];
  for (const { id, name, start } of dates) {
    if (!isOpportunityDate(start)) continue;
    entries.push({
      item,
      edition: "",
      key: `${item.id}:${id}`,
      stage: { id, name, kind: id, start, checkedAt: item.verificationTimestamp ?? item.verifiedAt },
    });
  }
  return entries;
}

export function calendarEntries(items: readonly StudentOpportunity[], now = Date.now()): CalendarEntry[] {
  const entries: CalendarEntry[] = [];
  const processes = new Set<string>();
  for (const item of items) {
    if (item.admissionProcess) {
      if (processes.has(item.admissionProcess.id)) continue;
      processes.add(item.admissionProcess.id);
    }
    for (const entry of entriesForOpportunity(item)) {
      if (stageEnd(entry.stage) >= now) entries.push(entry);
    }
  }

  return entries.sort((a, b) =>
    Date.parse(calendarEntryTarget(a)) - Date.parse(calendarEntryTarget(b)) || a.key.localeCompare(b.key),
  );
}

export const CALENDARS = [
  {slug:'olimpiadas-cientificas',name:'Olimpíadas científicas',description:'Inscrições, provas e resultados, com datas confirmadas.',matches:(i:StudentOpportunity)=>i.discovery?.subtype==='olimpiada'},
  {slug:'vestibulares',name:'Vestibulares',description:'Acompanhe inscrições e as próximas etapas dos processos seletivos.',matches:(i:StudentOpportunity)=>i.discovery?.subtype==='vestibular' || Boolean(i.admissionProcess || i.entranceExam)},
  {slug:'eventos',name:'Eventos e encontros',description:'Encontros e experiências com data para acontecer.',matches:(i:StudentOpportunity)=>i.categories?.includes('eventos')===true},
  {slug:'hackathons',name:'Hackathons',description:'Desafios para criar, aprender e participar em equipe.',matches:(i:StudentOpportunity)=>i.discovery?.subtype==='hackathon'},
] as const;

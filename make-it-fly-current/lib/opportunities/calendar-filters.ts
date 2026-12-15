import { isOpportunityDate } from "./dates";
import { CALENDARS, calendarEntryTarget, type CalendarEntry, type Stage } from "./discovery";
import {
  dateInBrazil,
  filterOpportunities,
  opportunityFiltersFromSearchParams,
  setOpportunityFilterSearchParams,
  type OpportunityFilters,
  type StudentOpportunity,
} from "./types";
import { STAGE_LABELS } from "./vocabulary";

export { STAGE_LABELS };

export const CALENDAR_PERIODS = {
  proximas: "Próximas datas",
  hoje: "Hoje",
  "7dias": "Próximos 7 dias",
  "30dias": "Próximos 30 dias",
  mes: "Escolher mês",
} as const;

export type CalendarPeriod = keyof typeof CALENDAR_PERIODS;
export type CalendarFilters = OpportunityFilters & {
  month?: string;
  view: "month" | "list";
  stage?: Stage["kind"];
  calendar?: string;
  period?: CalendarPeriod;
  day?: string;
};

function validMonth(value: string) {
  return /^20\d{2}-(0[1-9]|1[0-2])$/.test(value);
}

export function validCalendarDate(value: string) {
  return isOpportunityDate(value) && value.length === 10 && value.startsWith("20");
}

export function readCalendarFilters(params: URLSearchParams): CalendarFilters {
  const rawPeriod = params.get("periodo") ?? "";
  const period = Object.hasOwn(CALENDAR_PERIODS, rawPeriod) ? rawPeriod as CalendarPeriod : undefined;
  const relative = period !== undefined && period !== "mes";
  const rawMonth = params.get("mes") ?? "";
  const month = !relative && validMonth(rawMonth) ? rawMonth : undefined;
  const day = params.get("dia") ?? "";
  const calendar = params.get("calendario");
  const stage = params.get("etapa") ?? "";

  return {
    ...opportunityFiltersFromSearchParams(params),
    view: !relative && params.get("visualizacao") === "mes" ? "month" : "list",
    ...(month ? { month } : {}),
    ...(period ? { period } : {}),
    ...(!relative && validCalendarDate(day) && (!month || day.startsWith(month)) ? { day } : {}),
    ...(calendar && CALENDARS.some(c => c.slug === calendar) ? { calendar } : {}),
    ...(Object.hasOwn(STAGE_LABELS, stage) ? { stage: stage as Stage["kind"] } : {}),
  };
}

function calendarFilterParams(filters: CalendarFilters) {
  const query = setOpportunityFilterSearchParams(new URLSearchParams(), filters);
  if (filters.stage) query.set("etapa", filters.stage);
  if (filters.calendar) query.set("calendario", filters.calendar);
  if (filters.period) query.set("periodo", filters.period);
  if (filters.month) query.set("mes", filters.month);
  if (filters.view === "month") query.set("visualizacao", "mes");
  return query;
}

/** Saved searches preserve relative periods, but never a selected day or unrelated URL. */
export function calendarFilterQuery(params: URLSearchParams) {
  return calendarFilterParams(readCalendarFilters(params)).toString();
}

export function calendarNavigationQuery(params: URLSearchParams) {
  const filters = readCalendarFilters(params);
  const query = calendarFilterParams(filters);
  if (params.get("catalogo") === "1") query.set("catalogo", "1");
  if (filters.day) query.set("dia", filters.day);
  return query;
}

export function filterCalendarItems(items: readonly StudentOpportunity[], filters: CalendarFilters, now = Date.now()) {
  const calendar = CALENDARS.find(c => c.slug === filters.calendar);
  // An opportunity can still have upcoming stages after registration closes.
  const filtered = filterOpportunities(items, filters, dateInBrazil(new Date(now)), true, true, now, true);
  return calendar ? filtered.filter(item => calendar.matches(item)) : filtered;
}

function civilDate(value: string) {
  return value.length === 10 ? value : dateInBrazil(new Date(value));
}

export function calendarEntryDate(entry: CalendarEntry) {
  return civilDate(calendarEntryTarget(entry));
}

type DateRange = { start: string; end: string };

function calendarEntryRange(entry: CalendarEntry): DateRange {
  const target = calendarEntryTarget(entry);
  const end = entry.stage.end ?? target;
  const start = civilDate(target);
  return { start, end: end === target ? start : civilDate(end) };
}

function overlaps(range: DateRange, start: string, end: string) {
  return range.start <= end && range.end >= start;
}

export function calendarEntryOverlaps(entry: CalendarEntry, start: string, end: string) {
  return overlaps(calendarEntryRange(entry), start, end);
}

export function shiftCalendarDate(date: string, days: number) {
  const value = new Date(date + "T12:00:00Z");
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function shiftCalendarMonth(month: string, offset: number) {
  if (!validMonth(month)) throw Error("Mês inválido");
  const value = new Date(month + "-01T12:00:00Z");
  value.setUTCMonth(value.getUTCMonth() + offset);
  const next = value.toISOString().slice(0, 7);
  return validMonth(next) ? next : null;
}

export function calendarPeriodRange(filters: CalendarFilters, today = dateInBrazil()) {
  const period = filters.period ?? (filters.month || filters.view === "month" ? "mes" : "proximas");
  if (period === "mes") {
    const month = filters.month ?? today.slice(0, 7);
    const last = new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate();
    return { start: month + "-01", end: month + "-" + String(last).padStart(2, "0") };
  }

  // Relative periods include today.
  if (period === "hoje") return { start: today, end: today };
  if (period === "7dias") return { start: today, end: shiftCalendarDate(today, 6) };
  if (period === "30dias") return { start: today, end: shiftCalendarDate(today, 29) };
  return { start: today, end: "2099-12-31" };
}

export function filterCalendarEntries(entries: readonly CalendarEntry[], filters: CalendarFilters, today = dateInBrazil()) {
  const range = calendarPeriodRange(filters, today);
  return entries.filter(entry =>
    (!filters.stage || entry.stage.kind === filters.stage) && calendarEntryOverlaps(entry, range.start, range.end),
  );
}

export function calendarMonthDays(entries: readonly CalendarEntry[], month: string) {
  if (!validMonth(month)) throw Error("Mês inválido");
  const start = new Date(month + "-01T12:00:00Z");
  const offset = (start.getUTCDay() + 6) % 7; // Monday is the first column.
  const count = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
  const total = Math.ceil((offset + count) / 7) * 7;
  const days = Array.from({ length: total }, (_, index) => {
    const day = index - offset + 1;
    const date = day > 0 && day <= count ? month + "-" + String(day).padStart(2, "0") : null;
    return { date, entries: [] as CalendarEntry[] };
  });

  // Convert timestamps once per entry, preserving the input order on every day.
  for (const entry of entries) {
    const range = calendarEntryRange(entry);
    for (const day of days) {
      if (day.date && overlaps(range, day.date, day.date)) day.entries.push(entry);
    }
  }
  return days;
}

export const BEHAVIOR_METRICS = [
  { key: "views", event: "page_view", label: "Visualizações" },
  { key: "navigation", event: "navigation", label: "Navegações" },
  { key: "actions", event: "action", label: "Ações registradas" },
  { key: "filters", event: "filter_apply", label: "Uso dos filtros" },
] as const;
export type BehaviorMetric = typeof BEHAVIOR_METRICS[number]["key"];
export type BehaviorCounts = Record<BehaviorMetric, number>;
export type BehaviorSummaryRow = { page: string; event: string; target: string; device: string; total: string };
export type BehaviorDailyRow = BehaviorSummaryRow & { day: string };
export type BehaviorDay = { day: string; available: boolean; today: boolean; counts: BehaviorCounts };
export type BehaviorWeek = { start: string; end: string; availableDays: number; complete: boolean; counts: BehaviorCounts };
export type BehaviorVariation = { current: number | null; previous: number | null; difference: number | null; percent: number | null; reason: "history" | "zero-base" | "no-events" | null };
export type BehaviorInsights = {
  today: string;
  firstDay: string | null;
  daily: BehaviorDay[];
  comparisonDays: number;
  firstByMetric: Partial<Record<BehaviorMetric, string | null>>;
  totals: BehaviorCounts;
  currentWeek: BehaviorWeek;
  previousWeek: BehaviorWeek;
  variations: Record<BehaviorMetric, BehaviorVariation>;
};

function validDay(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error("Invalid aggregate date");
  const date = new Date(`${day}T12:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day) throw new Error("Invalid aggregate date");
  return date;
}
export function shiftBehaviorDay(day: string, offset: number) {
  const date = validDay(day);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}
const emptyCounts = (): BehaviorCounts => ({ views: 0, navigation: 0, actions: 0, filters: 0 });
function add(a: number, b: number) {
  const value = a + b;
  if (!Number.isSafeInteger(value) || value < 0) throw new Error("Invalid aggregate count");
  return value;
}

// Pure calendar arithmetic over existing daily counters. No identities or new events.
export function buildBehaviorInsights(
  today: string, firstDay: string | null, records: BehaviorDailyRow[],
  range = { end: today, days: 30, partial: true },
  firstByMetric?: Partial<Record<BehaviorMetric, string | null>>,
) {
  validDay(today);
  if (firstDay !== null) { validDay(firstDay); if (firstDay > today) throw new Error("Invalid history range"); }
  const { end, days, partial } = range;
  const start = shiftBehaviorDay(end, 1 - days);
  // Keep the historical weekly comparison for the rolling views. Closed ranges compare like for like.
  const comparisonDays = partial ? 7 : days;
  const currentEnd = partial ? shiftBehaviorDay(end, -1) : end;
  const previousStart = shiftBehaviorDay(currentEnd, 1 - comparisonDays * 2);
  const calendar = new Map<string, BehaviorDay>();
  for (let day = start < previousStart ? start : previousStart; day <= end; day = shiftBehaviorDay(day, 1)) {
    calendar.set(day, { day, available: firstDay !== null && day >= firstDay, today: day === today, counts: emptyCounts() });
  }
  const daily = [...calendar.values()].filter(day => day.day >= start);
  const summary = new Map<string, BehaviorSummaryRow>();
  const totals = emptyCounts();
  for (const record of records) {
    validDay(record.day);
    const day = calendar.get(record.day);
    if (!day) continue;
    if (!day.available || !/^\d+$/.test(record.total)) throw new Error("Invalid aggregate row");
    const count = add(0, Number(record.total));
    const metric = BEHAVIOR_METRICS.find(metric => metric.event === record.event);
    if (metric) day.counts[metric.key] = add(day.counts[metric.key], count);
    if (record.day < start) continue;
    if (metric) totals[metric.key] = add(totals[metric.key], count);
    const key = JSON.stringify([record.page, record.event, record.target, record.device]);
    const previous = summary.get(key);
    summary.set(key, { page: record.page, event: record.event, target: record.target, device: record.device, total: String(add(Number(previous?.total ?? 0), count)) });
  }
  const period = (until: string): BehaviorWeek => {
    const from = shiftBehaviorDay(until, 1 - comparisonDays);
    const slice = [...calendar.values()].filter(day => day.day >= from && day.day <= until);
    const counts = emptyCounts();
    for (const day of slice) for (const { key } of BEHAVIOR_METRICS) counts[key] = add(counts[key], day.counts[key]);
    return { start: from, end: until, availableDays: slice.filter(day => day.available).length,
      complete: firstDay !== null && firstDay < from, counts };
  };
  const currentWeek = period(currentEnd), previousWeek = period(shiftBehaviorDay(currentEnd, -comparisonDays));
  const variations = Object.fromEntries(BEHAVIOR_METRICS.map(({ key }) => {
    const first = firstByMetric ? firstByMetric[key] : firstDay;
    const current = first && first <= currentWeek.end ? currentWeek.counts[key] : null;
    const previous = first && first <= previousWeek.end ? previousWeek.counts[key] : null;
    let variation: BehaviorVariation;
    if (!first || first >= previousWeek.start || !previousWeek.complete) variation = { current, previous, difference: null, percent: null, reason: "history" };
    else {
      const difference = currentWeek.counts[key] - previousWeek.counts[key];
      const baseline = previousWeek.counts[key];
      variation = { current, previous, difference, percent: baseline ? (Math.round(difference / baseline * 1000) / 10 || 0) : null, reason: baseline ? null : currentWeek.counts[key] ? "zero-base" : "no-events" };
    }
    return [key, variation];
  })) as Record<BehaviorMetric, BehaviorVariation>;
  const rows = [...summary.values()].sort((a, b) => Number(b.total) - Number(a.total) ||
    a.page.localeCompare(b.page) || a.event.localeCompare(b.event) ||
    a.target.localeCompare(b.target) || a.device.localeCompare(b.device));
  return { rows, insights: { today, firstDay, daily, comparisonDays, firstByMetric: firstByMetric ?? {}, totals, currentWeek, previousWeek, variations } satisfies BehaviorInsights };
}

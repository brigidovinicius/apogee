import { BLOG_RADAR_ARTICLES } from "../behavior-contract";
import { surfaces } from "../cta-contract";
import { BEHAVIOR_METRICS, buildBehaviorInsights, shiftBehaviorDay, type BehaviorDailyRow, type BehaviorMetric } from "./behavior-insights";
import { eventTable, pages, reportRange, type Selection } from "./behavior-scope";
import { buildCtaReport } from "./cta-report";

function sum(a: number, b: number) {
  const value = a + b;
  if (!Number.isSafeInteger(value) || value < 0) throw new Error("Invalid behavior total");
  return value;
}

export function buildBehaviorReport(today: string, records: BehaviorDailyRow[], filter: Selection,
  enabled: { cta: boolean; grok: boolean }) {
  const range = reportRange(today, filter);
  if (!range) return null;
  const includes = (page: string) => filter.pagina === "all" || filter.pagina === page;
  const earliest = shiftBehaviorDay(today, -89);
  const history = records.filter(r => includes(r.page) && (filter.dispositivo === "all" || filter.dispositivo === r.device)
    && r.day >= earliest && r.day <= today);
  const firstByMetric: Partial<Record<BehaviorMetric, string | null>> = {};
  const firstByEvent = new Map<string, string>();
  const firstByPage = new Map<string, string>();
  const firstOnPage = new Map<string, string>();
  let first: string | null = null;
  for (const { day, page, event } of history) {
    if (!first || day < first) first = day;
    if (day < (firstByPage.get(page) ?? "9999-12-31")) firstByPage.set(page, day);
    const key = page + "/" + event;
    if (day < (firstOnPage.get(key) ?? "9999-12-31")) firstOnPage.set(key, day);
    if (day < (firstByEvent.get(event) ?? "9999-12-31")) firstByEvent.set(event, day);
  }
  for (const metric of BEHAVIOR_METRICS) firstByMetric[metric.key] = firstByEvent.get(metric.event) ?? null;
  const { rows, insights } = buildBehaviorInsights(today, first, history, range, firstByMetric);
  const table = eventTable(rows, filter);
  const byPage = Object.entries(pages).filter(([key]) => includes(key)).map(([page, label]) => {
    const counts = rows.filter(r => r.page === page);
    const total = (event: string) => counts.reduce((value, r) => r.event === event ? sum(value, Number(r.total)) : value, 0);
    const recorded = BEHAVIOR_METRICS.filter(m => (firstOnPage.get(page + "/" + m.event) ?? "9999-12-31") <= range.end)
      .map(m => m.key);
    return { page, label, recorded, first: firstByPage.get(page), views: total("page_view"), actions: total("action"),
      navigation: total("navigation"), filters: total("filter_apply"), readings: total("reading_start"),
      clicked: total("reading_action"), hasData: counts.length > 0 };
  }).sort((a, b) => b.views - a.views || b.readings - a.readings);
  const readings = byPage.reduce((n, p) => sum(n, p.readings), 0);
  const clicked = byPage.reduce((n, p) => sum(n, p.clicked), 0);
  const cta = enabled.cta && Object.hasOwn(surfaces, filter.pagina)
    ? buildCtaReport(today, history, filter, range) : null;
  const grok: Record<string, number> | null = enabled.grok && includes("grok_offer") ? {} : null;
  if (grok) for (const row of rows) {
    if (row.page !== "grok_offer") continue;
    const key = row.event + "/" + row.target;
    grok[key] = (grok[key] ?? 0) + Number(row.total);
    if (!Number.isSafeInteger(grok[key])) throw new Error("Invalid Grok count");
  }
  const blog = includes("blog_article") ? BLOG_RADAR_ARTICLES.map(article => {
    const relevant = history.filter(r => r.page === "blog_article" && r.target === article.key &&
      (r.event === "blog_radar_click" || r.event === "blog_radar_view"));
    const firstDay = relevant.map(r => r.day).sort()[0];
    const count = (event: string) => relevant.reduce((value, r) =>
      r.event === event && r.day >= range.start && r.day <= range.end ? sum(value, Number(r.total)) : value, 0);
    return { label: article.label, firstDay, views: count("blog_radar_view"), clicks: count("blog_radar_click") };
  }) : null;
  return { filter, range, insights, rows, table, cta, grok, blog, byPage, readings, clicked, enabled, firstByEvent };
}
export type BehaviorReport = NonNullable<ReturnType<typeof buildBehaviorReport>>;

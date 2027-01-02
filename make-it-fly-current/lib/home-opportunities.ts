import type { StudentOpportunity } from "./opportunities/types";

export type HomeOpportunityCategory = "all" | "competicoes" | "eventos";

const saoPauloDay = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });

// Share the cutoff within one preview, never across renders or requests.
function currentAt(now: Date) {
  const today = saoPauloDay.format(now);
  const time = now.getTime();
  return (item: StudentOpportunity) => {
    if (item.opportunityStatus && item.opportunityStatus !== "open") return false;
    if (item.deadlineUnknown && !item.eventStartsAt) return false;
    if (item.eventStartsAt) {
      const start = Date.parse(item.eventStartsAt.length === 10 ? `${item.eventStartsAt}T00:00:00-03:00` : item.eventStartsAt);
      if (!Number.isFinite(start) || start <= time) return false;
      if (item.deadlineUnknown && /^\d{4}-\d{2}-\d{2}$/.test(item.eventStartsAt) && item.eventStartsAt <= today) return false;
    }
    if (item.deadline && item.deadline < today) return false;
    if (item.deadlineAt) {
      const end = Date.parse(item.deadlineAt);
      if (!Number.isFinite(end) || end <= time) return false;
    }
    return true;
  };
}

export function homeOpportunityIsCurrent(item: StudentOpportunity, now: Date) {
  return currentAt(now)(item);
}

// Keep the catalogue's relative order within each group.
function selectCurrent(current: StudentOpportunity[], category: HomeOpportunityCategory = "all", limit = 6) {
  if (category !== "all") return current.filter((item) => item.categories?.includes(category)).slice(0, limit);
  const featured: StudentOpportunity[] = [];
  const other: StudentOpportunity[] = [];
  for (const item of current) {
    const highlight = item.categories?.some((value) => value === "competicoes" || value === "eventos") ||
      item.kind === "Prêmio" || item.kind === "Estágio" || item.kind === "Fomento";
    if (highlight) featured.push(item);
    else other.push(item);
  }
  return featured.concat(other).slice(0, limit);
}

export function selectHomeOpportunities(
  items: readonly StudentOpportunity[],
  now: Date,
  category?: HomeOpportunityCategory,
  limit?: number,
) {
  return selectCurrent(items.filter(currentAt(now)), category, limit);
}

export function homeOpportunitySnapshot(items: readonly StudentOpportunity[], now: Date) {
  const current = items.filter(currentAt(now));
  return [...new Map([
    ...selectCurrent(current),
    ...selectCurrent(current, "competicoes"),
    ...selectCurrent(current, "eventos"),
  ].map((item) => [item.id, item])).values()];
}

import type { ProfileMatch } from "@/lib/opportunities/profile-match";
import { opportunityDetailPath } from "@/lib/opportunities/detail-path";
import type { Candidate, Source, Topic } from "./types";

export function radarCandidate(match: ProfileMatch): Candidate {
  const item = match.opportunity;
  return {
    source: "radar", itemId: item.id, title: item.title, reason: match.reason,
    href: opportunityDetailPath(item.id, new URLSearchParams({ origem: "para-voce" })),
    checkRequirements: match.checkRequirements, canNotify: match.canNotify,
    score: match.score, publishedAt: match.publishedTime,
    verifiedAt: Date.parse(item.verificationTimestamp ?? item.verifiedAt),
    deadline: Number.isFinite(match.deadlineTime) ? match.deadlineTime : undefined,
    hasDeadlineTime: Boolean(item.deadlineAt),
  };
}

export const DAILY_LIMIT = 3;
export const HISTORY_DAYS = 30;
const hour = 3_600_000;

export function itemKey(source: Source, id: string) {
  return source + ":" + id;
}

export function isUrgent(item: Candidate, now: number) {
  return item.source === "radar" && item.canNotify && item.deadline !== undefined &&
    item.deadline > now && item.deadline <= now + 72 * hour;
}

export function compareCandidates(a: Candidate, b: Candidate) {
  return Number(a.checkRequirements) - Number(b.checkRequirements) ||
    b.score - a.score || (a.deadline ?? Infinity) - (b.deadline ?? Infinity) ||
    b.publishedAt - a.publishedAt || itemKey(a.source, a.itemId).localeCompare(itemKey(b.source, b.itemId));
}

export type Previous = { source: Source; item_id: string; urgent: boolean; today: boolean };

// A deadline can remind once, on a different day. Reading, dismissing or
// disabling a topic never frees a slot already used today.
export function selectNotifications(candidates: Candidate[], topics: Topic[], history: Previous[], now: number, reserved = 0) {
  const today = history.filter(row => row.today);
  const remaining = DAILY_LIMIT - today.length - reserved;
  if (remaining <= 0) return [];
  const seen = new Set(history.map(row => itemKey(row.source, row.item_id)));
  const reminded = new Set(history.filter(row => row.urgent).map(row => itemKey(row.source, row.item_id)));
  const selected = new Set(today.map(row => itemKey(row.source, row.item_id)));
  const sources = new Set(today.map(row => row.source));
  const ranked = candidates.flatMap(item => {
    const key = itemKey(item.source, item.itemId);
    if (item.score < 10 || selected.has(key) || reminded.has(key)) return [];
    const urgent = topics.includes("deadline") && isUrgent(item, now);
    if (!urgent && (!topics.includes(item.source) || seen.has(key))) return [];
    return [{ item, urgent, key }];
  }).sort((a, b) => Number(b.urgent) - Number(a.urgent) || compareCandidates(a.item, b.item));

  const result: typeof ranked = [];
  // Give each matching catalogue a place before repeating a source.
  for (const diversify of [true, false]) {
    for (const entry of ranked) {
      if (selected.has(entry.key) || (diversify && sources.has(entry.item.source))) continue;
      result.push(entry);
      sources.add(entry.item.source);
      selected.add(entry.key);
      if (result.length === remaining) return result;
    }
  }
  return result;
}

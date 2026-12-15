const opportunityDatePattern = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))?$/;

/** A calendar day needs no timezone. A timestamp must include its offset. */
export function isOpportunityDate(value: unknown): value is string {
  if (typeof value !== "string" || !opportunityDatePattern.test(value) || !Number.isFinite(Date.parse(value))) {
    return false;
  }

  // Check the source day before any timezone conversion. Date.parse can roll February 30 into March.
  const day = value.slice(0, 10);
  return new Date(day + "T12:00:00Z").toISOString().slice(0, 10) === day;
}

import assert from "node:assert/strict";
import test from "node:test";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const load = opportunityLoader({ "@/lib/members/db": {}, "./google-calendar-config": {} });
const { googleQueuePolicy } = load("lib/opportunities/google-calendar-queue.ts");
const { googleRetryPolicy } = load("lib/opportunities/google-calendar-retry.ts");
const { googleMetricsPolicy } = load("lib/opportunities/google-calendar-capacity.ts");

function checkLimits(policy, message, rows) {
  const limits = rows.map(([name, field, fallback, min, max, scale = 1]) =>
    ({ name, field, fallback, min, max, scale }));

  test(`${policy.name} preserves defaults, inclusive bounds, units and error messages`, t => {
    for (const { name } of limits) {
      const original = process.env[name];
      t.after(() => {
        if (original === undefined) delete process.env[name];
        else process.env[name] = original;
      });
      delete process.env[name];
    }

    // Set all bounds together so the retry maximum never falls below its base.
    for (const bound of ["fallback", "min", "max"]) {
      if (bound !== "fallback") {
        for (const limit of limits) process.env[limit.name] = String(limit[bound]);
      }
      const settings = policy();
      for (const limit of limits) {
        assert.equal(settings[limit.field], limit[bound] * limit.scale, limit.name);
      }
    }

    for (const { name, min, max } of limits) {
      for (const invalid of [min - 1, max + 1, min + 0.5, "", "invalid"]) {
        process.env[name] = String(invalid);
        assert.throws(policy, { message }, name);
      }
      process.env[name] = String(max);
    }
  });
}

checkLimits(googleQueuePolicy, "Invalid Google Calendar queue configuration", [
  ["GOOGLE_CALENDAR_SYNC_BATCH_SIZE", "batchSize", 3, 1, 20],
  ["GOOGLE_CALENDAR_SYNC_BUDGET_SECONDS", "budgetMs", 90, 1, 120, 1000],
  ["GOOGLE_CALENDAR_SYNC_MAX_LAG_SECONDS", "maxLagSeconds", 900, 1, 86400],
]);
checkLimits(googleRetryPolicy, "Invalid Google Calendar retry configuration", [
  ["GOOGLE_CALENDAR_RETRY_BASE_SECONDS", "baseMs", 60, 1, 3600, 1000],
  ["GOOGLE_CALENDAR_RETRY_MAX_SECONDS", "maxMs", 3600, 1, 86400, 1000],
  ["GOOGLE_CALENDAR_RETRY_MAX_ATTEMPTS", "maxAttempts", 8, 1, 30],
]);
checkLimits(googleMetricsPolicy, "Invalid calendar metrics configuration", [
  ["GOOGLE_CALENDAR_METRICS_WINDOW_MINUTES", "windowMinutes", 15, 1, 1440],
  ["GOOGLE_CALENDAR_METRICS_MIN_SAMPLES", "minimumSamples", 20, 5, 1000],
  ["GOOGLE_CALENDAR_WORKER_MAX_AGE_SECONDS", "workerMaxAgeSeconds", 240, 180, 3600],
]);

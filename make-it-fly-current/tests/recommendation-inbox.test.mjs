import assert from "node:assert/strict";
import test from "node:test";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const modules = opportunityLoader({ "@/lib/members/db": {} });
const { selectNotifications: select } = modules("lib/recommendations/ranking.ts");
const { APP_TOPICS: all } = modules("lib/recommendations/types.ts");
const now = Date.parse("2026-12-16T02:50:00Z");
const item = (source, itemId, score = 30) => ({
  source, itemId, score, checkRequirements: false, canNotify: score >= 30, publishedAt: now,
});
const pool = [item("radar", "a", 35), item("radar", "b", 34), item("radar", "c", 33),
  item("tool", "a"), item("benefit", "b", 20)];

test("fills up to three slots, respects sources and never claims a match for a bonus alone", () => {
  assert.deepEqual(select(pool, all, [], now).map(row => row.key), ["radar:a", "tool:a", "benefit:b"]);
  assert.deepEqual(select(pool, ["radar"], [], now).map(row => row.key), ["radar:a", "radar:b", "radar:c"]);
  assert.deepEqual(select([...pool, ...pool], ["tool"], [], now).map(row => row.key), ["tool:a"]);
  assert.deepEqual(select(pool, [], [], now), []);
  assert.equal(select(pool, all, [], now, 1).length, 2);
  assert.deepEqual(select([item("radar", "other", 6)], all, [], now), []);
  const history = pool.slice(0, 2).map(row => ({ source: row.source, item_id: row.itemId, urgent: false, today: true }));
  assert.deepEqual(select(pool, all, history, now).map(row => row.key), ["tool:a"]);
  assert.equal(select(pool, all, [...history, { source: "tool", item_id: "a", today: true }], now).length, 0);
});

test("deadline alerts require a verified match, are optional and can only remind once on a later day", () => {
  const soon = { ...pool[0], deadline: now + 72 * 3600000 };
  const yesterday = { source: "radar", item_id: "a", today: false, urgent: false };
  assert.equal(select([soon], all, [yesterday], now)[0].urgent, true);
  assert.equal(select([soon], ["radar"], [yesterday], now).length, 0);
  assert.equal(select([soon], all, [{ ...yesterday, today: true }], now).length, 0);
  assert.equal(select([soon], all, [{ ...yesterday, urgent: true }], now).length, 0);
  for (const invalid of [{ deadline: now }, { deadline: soon.deadline + 1 }, { canNotify: false }]) {
    assert.equal(select([{ ...soon, ...invalid }], ["deadline"], [], now).length, 0);
  }
});

test("preference validation separates the app and weekly digest and rejects unknown options", () => {
  const { parseNotificationSettings: parse } = modules("lib/recommendations/settings.ts");
  const form = new FormData();
  form.set("revision", "version");
  form.append("app", "deadline");
  form.append("email", "tool");
  assert.deepEqual(parse(form), { app: ["deadline"], email: ["tool"], revision: "version" });
  form.append("email", "deadline");
  assert.ok(parse(form).error);
  form.append("email", "radar");
  assert.deepEqual(parse(form).email, ["radar", "tool", "deadline"]);
  form.append("app", "admin");
  assert.ok(parse(form).error);
});

test("counter needs an authenticated same-origin request, never a supplied member ID", async () => {
  let member = null;
  const { POST } = opportunityLoader({
    "@/lib/members/dal": { getMemberFromHeaders: async () => member },
    "@/lib/recommendations/inbox": { unreadCount: id => { assert.equal(id, "self"); return 2; } },
  })("app/api/membros/notificacoes/route.ts");
  const call = headers => POST(new Request("https://example.test/api/membros/notificacoes?userId=other", { headers, method: "POST" }));
  const header = { "X-Apogee-Notifications": "1" };
  assert.equal((await call({})).status, 403);
  assert.equal((await call({ ...header, "Sec-Fetch-Site": "cross-site" })).status, 403);
  assert.equal((await call(header)).status, 401);
  member = { id: "self" };
  const response = await call(header);
  assert.match(response.headers.get("cache-control"), /no-store/);
  assert.deepEqual(await response.json(), { unread: 2 });
});

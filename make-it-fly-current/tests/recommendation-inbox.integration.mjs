import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { nativeCommunityDatabase } from "./helpers/community-native-db.mjs";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

test("concurrent inbox visits, reading, dismissals, revalidation and channel preferences stay private", async t => {
  const { sql, close } = await nativeCommunityDatabase();
  t.after(close);
  drizzle(sql);
  for (const file of ["0031_radar_preferences.sql", "0034_member_notifications.sql"]) {
    const source = await readFile(new URL("../drizzle/" + file, import.meta.url), "utf8");
    await sql.begin(tx => tx.unsafe(source));
  }
  const preferences = { profiles: ["tech"], interests: ["dados"], course: "", categories: [], format: "any",
    languages: { en: "B2" }, employer: "Private Employer" };
  for (const id of ["one", "two", "empty"]) {
    await sql`insert into "user"(id,name,email,email_verified) values(${id},'Teste',${id+"@example.test"},true)`;
    if (id !== "empty") await sql`insert into radar_preference(user_id,settings)
      values(${id},${JSON.stringify(preferences)}::jsonb)`;
  }
  let paid = true, active = true, available = true;
  const candidate = source => ({ source, itemId: source, title: source + " title", href: "/membros",
    reason: "Dados", score: 30, canNotify: true, checkRequirements: false, publishedAt: 1 });
  const load = opportunityLoader({
    "@/lib/members/db": { getSql: () => sql },
    "@/lib/opportunities/radar-client": { listRadarOpportunities: async () => {
      if (!available) throw Error("offline");
      return [{ id: "radar-match", title: "Oportunidade", kind: "Curso", level: "Público diverso",
        deadline: null, verifiedAt: "2026-12-10", eligibility: "Público geral. Exige inglês B2.", participationFormat: "online",
        opportunityStatus: "open", discovery: { areas: ["dados"], primaryType: "formacao" } }];
    } },
    "@/lib/billing/community-store": { communityAccess: async id => ({ active: paid && id === "one" }) },
    "./catalogues": { catalogueCandidates: async (_tx, _id, _prefs, includeTools) => [
      ...(includeTools ? [candidate("tool")] : []), ...(active ? [candidate("benefit")] : []),
    ] },
  });
  const { memberInbox: inbox, unreadCount, updateNotification: update } = load("lib/recommendations/inbox.ts");
  const { notificationSettings: settings, storeNotificationSettings: save } = load("lib/recommendations/settings.ts");
  const snapshots = await Promise.all(Array.from({ length: 5 }, () => inbox("one")));
  for (const snapshot of snapshots) assert.equal(snapshot.items.length, 3);
  assert.equal((await sql`select count(*)::int n from member_notification`)[0].n, 3);
  assert.equal(await unreadCount("one"), 3);
  assert.equal(await unreadCount("two"), 2);
  assert.equal((await inbox("empty")).hasProfile, false);
  assert.equal(await unreadCount("empty"), 0);
  const [first] = snapshots;
  assert.deepEqual(first.tags.interests, [{ id: "dados", label: "Dados" }]);
  assert.match(first.languages[0], /Inglês · B2/);
  assert.ok(!JSON.stringify(first).includes("Private Employer"));
  await sql`update radar_preference set settings=jsonb_set(settings, '{languages}', '{"en":"A2"}') where user_id='two'`;
  assert.deepEqual((await inbox("two")).items.map(i => i.source), ["benefit"]);
  await sql`update radar_preference set settings=settings - 'languages' where user_id='two'`;
  assert.equal((await inbox("two")).items.find(i => i.source === "radar").checkRequirements, true);
  const radar = first.items.find(row => row.source === "radar");
  assert.equal(await update("two", "dismiss", radar.id), false);
  assert.equal(await update("one", "read", radar.id), true);
  assert.equal(await unreadCount("one"), 2);
  assert.equal(await update("one", "all", ""), true);
  assert.equal(await unreadCount("one"), 0);
  assert.equal(await unreadCount("two"), 2);
  assert.equal(await update("one", "dismiss", radar.id), true);
  assert.equal((await inbox("one")).items.some(i => i.source === "radar"), false);
  assert.equal((await sql`select user_id from radar_recommendation_dismissal`)[0].user_id, "one");
  assert.equal((await inbox("two")).items.some(i => i.source === "radar"), true);
  paid = false;
  assert.deepEqual((await inbox("one")).items.map(i => i.source), ["benefit"]);
  active = false;
  assert.deepEqual((await inbox("one")).items, []);
  active = true;
  available = false;
  const offline = await inbox("two");
  assert.equal(offline.partial, true);
  assert.deepEqual(offline.items.map(i => i.source), ["benefit"]);
  const before = await settings("two");
  assert.ok((await save("one", { ...before, email: ["tool"] }, true)).error);
  assert.deepEqual((await settings("one")).email, []);
  assert.ok((await save("two", { ...before, email: ["radar"] }, false)).error);
  assert.ok((await save("two", { ...before, app: ["benefit"], email: ["tool"] }, true)).saved);
  const after = await settings("two");
  assert.deepEqual(after.email, ["tool"]);
  assert.deepEqual(after.app, ["benefit"]);
  assert.equal((await inbox("two")).partial, false);
  assert.ok((await save("two", { ...after, app: [], email: [] }, false)).saved);
  assert.equal(await unreadCount("two"), 0);
  assert.ok((await save("empty", { ...await settings("empty"), app: [] }, false)).saved);
  assert.equal((await inbox("empty")).hasProfile, false);
  await sql`delete from "user" where id='one'`;
  assert.equal((await sql`select * from member_notification where user_id='one'`).length, 0);
});

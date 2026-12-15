import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { nativeCommunityDatabase } from "./helpers/community-native-db.mjs";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

test("recommendation mail revalidates, retries idempotently and cancels by opaque token", async t => {
  const { sql, close } = await nativeCommunityDatabase();
  t.after(close);
  drizzle(sql); // Production's postgres-js timestamp parser returns strings.
  for (const file of ["0031_radar_preferences.sql", "0034_member_notifications.sql"]) {
    const migration = await readFile(new URL("../drizzle/" + file, import.meta.url), "utf8");
    await sql.begin(tx => tx.unsafe(migration));
  }

  const sent = [];
  let failed = true;
  const seed = async (id, sources) => {
    await sql`insert into "user" (id,name,email,email_verified,blocked)
      values (${id},'Pessoa de teste',${id + "@example.test"},${id !== "unverified"},${id === "blocked"})`;
    await sql`insert into radar_preference(user_id,settings,email_option,email_sources,email_enabled_at)
      values (${id},'{}','weekly',${sources},now() - interval '2 days')`;
  };
  const item = {
    source: "tool", itemId: "123", title: "Ferramenta", href: "/membros/ferramentas",
    canNotify: true, checkRequirements: false, reason: "Você acompanha IA.",
    score: 30, publishedAt: Date.now() - 3600000,
  };
  let online = true;
  const load = opportunityLoader({
    "@/lib/members/db": { getSql: () => sql },
    "@/lib/recommendations/candidates": {
      memberCandidates: async () => [item, { ...item, source: "benefit", title: "Outro catálogo" }],
    },
    "./radar-client": { listRadarOpportunities: async () => {
      if (!online) throw Error("outage");
      return [];
    } },
    "@/lib/members/mail": {
      applicationOrigin: () => "https://apogee.example.test",
      sendMemberMail: async envelope => {
        sent.push(envelope);
        if (failed) throw Error("Synthetic provider failure");
      },
    },
  });
  const { runRadarPreferenceMail: run } = load("lib/opportunities/radar-preference-mail-worker.ts");
  const { GET, POST } = load("app/recomendacoes/cancelar/route.ts");
  const { notificationSettings, storeNotificationSettings } = load("lib/recommendations/settings.ts");
  const cancel = link => POST(new Request(link, {
    method: "POST", body: new URLSearchParams({ "List-Unsubscribe": "One-Click" }),
  }));
  const retry = async id => {
    await sql`update radar_preference set mail_checked_at=now() - interval '3 hours' where user_id=${id}`;
    await run();
  };
  await seed("blocked", ["tool"]);
  await seed("unverified", ["tool"]);
  await seed("subscriber", ["tool"]);
  assert.deepEqual(await run(), { examined: 1, accepted: 0, failed: 1 });
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /Cancelar e-mails de recomendações: https:/);
  assert.ok(sent[0].text.includes(sent[0].unsubscribe));
  assert.doesNotMatch(sent[0].text, /Outro catálogo|subscriber/);
  const [pending] = await sql`select opportunity_ids,body from radar_preference_delivery`;
  assert.deepEqual(pending.opportunity_ids, ["tool:123"]);
  assert.ok(!pending.body.includes("token="));
  failed = false;
  await retry("subscriber");
  assert.deepEqual(sent[0], sent[1]);
  await run();
  assert.equal(sent.length, 2);

  await seed("expired", ["tool"]);
  failed = true;
  await run();
  item.canNotify = false;
  failed = false;
  await retry("expired");
  assert.equal(sent.length, 3, "an ineligible item no longer reaches the provider");
  item.canNotify = true;

  await seed("cancel", ["tool"]);
  failed = true;
  await run();
  assert.equal(sent.length, 4);
  const url = sent.at(-1).unsubscribe;
  const oldForm = await notificationSettings("cancel");
  const response = GET(new Request(url));
  assert.equal(response.status, 200);
  assert.doesNotMatch(await response.text(), /token=|cancel@example/);
  assert.equal((await sql`select email_option from radar_preference where user_id='cancel'`)[0].email_option, "weekly");
  assert.equal((await cancel(url)).status, 200);
  assert.equal((await cancel(url)).status, 200);
  const [row] = await sql`select email_option,email_enabled_at,app_sources,email_sources,body,subject
    from radar_preference join radar_preference_delivery using (user_id) where user_id='cancel'`;
  assert.deepEqual({ ...row }, {
    email_option: "off", email_enabled_at: null, email_sources: [], app_sources: ["radar", "tool", "benefit", "deadline"],
    body: "", subject: "",
  });
  assert.equal((await sql`select email_option from radar_preference where user_id='subscriber'`)[0].email_option, "weekly");
  await retry("cancel");
  assert.equal(sent.length, 4);

  assert.ok((await storeNotificationSettings("cancel", oldForm, true)).error, "a stale form cannot reverse opt-out");
  const next = { ...await notificationSettings("cancel"), email: ["benefit"] };
  assert.ok((await storeNotificationSettings("cancel", next, true)).saved);
  assert.equal((await cancel(url)).status, 400, "old links cannot revoke the new subscription");
  assert.deepEqual((await notificationSettings("cancel")).email, ["benefit"]);
  await run();
  assert.equal(sent.length, 4, "subscription does not send older suggestions");
  await seed("outage", ["radar", "tool"]);
  failed = true;
  await run();
  assert.equal(sent.length, 5);
  online = false;
  await retry("outage");
  assert.equal((await run()).examined, 0, "failed Radar reads do not monopolize the retry queue");
  online = true;
  failed = false;
  await retry("outage");
  assert.deepEqual(sent[4], sent[5]);
});

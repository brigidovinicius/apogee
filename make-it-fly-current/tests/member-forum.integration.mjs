import assert from "node:assert/strict";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { drizzle } from "drizzle-orm/postgres-js";
import { nativeCommunityDatabase } from "./helpers/community-native-db.mjs";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

test("concurrent removals count the same reply once and preserve other authors' messages", async () => {
  const db = await nativeCommunityDatabase();
  const { sql } = db;
  try {
    const orm = drizzle(sql);
    const forum = opportunityLoader({ "./db": { getDb: () => orm } })("lib/members/forum.ts");
    await sql`insert into "user" (id, name, email) values
      ('a', 'Ana', 'a@example.test'), ('b', 'Bia', 'b@example.test')`;
    const [category] = await sql`insert into forum_category (slug, name) values ('test', 'Teste') returning id`;
    const topic = await forum.createTopic({ authorId: "a", categoryId: category.id, title: "Fórum", body: "Início" });
    const topicId = topic.id;
    const [opening] = await sql`select id from forum_post where topic_id=${topicId} and is_opening`;
    const first = await forum.createReply({ authorId: "a", topicId, body: "Primeira" });
    const other = await forum.createReply({ authorId: "b", topicId, body: "Segunda" });
    const remove = (postId, authorId = "a") => forum.deleteOwnPost({ postId, authorId });
    assert.equal((await remove(other.id)).status, "not-found");

    // Hold the row until both requests have reached PostgreSQL, independent of scheduling.
    let requests;
    await sql.begin(async tx => {
      await tx`select id from forum_post where id=${first.id} for update`;
      requests = Promise.allSettled([remove(first.id), remove(first.id)]);
      const deadline = Date.now() + 10_000;
      while (true) {
        const [row] = await sql`select count(*)::int as waiting from pg_stat_activity
          where datname=current_database() and wait_event_type='Lock' and query like '%forum_post%'`;
        if (row.waiting >= 2) break;
        assert.ok(Date.now() < deadline, "both transactions should be waiting for the reply");
        await delay(10);
      }
    });
    const outcomes = (await requests).map(result => {
      if (result.status === "rejected") throw result.reason;
      return result.value.status;
    });
    const [state] = await sql`select reply_count from forum_topic where id=${topicId}`;
    assert.equal(state.reply_count, 1, "one other reply remains");
    assert.deepEqual(outcomes.sort(), ["deleted", "not-found"]);
    assert.equal((await remove(opening.id)).status, "has-replies");

    // Previously inconsistent counters must never authorize removing somebody else's reply.
    await sql`update forum_topic set reply_count=0 where id=${topicId}`;
    assert.equal((await remove(opening.id)).status, "has-replies");
    assert.equal((await remove(other.id, "b")).status, "deleted");
    assert.equal((await remove(opening.id)).topicDeleted, true);
  } finally {
    await db.close();
  }
});

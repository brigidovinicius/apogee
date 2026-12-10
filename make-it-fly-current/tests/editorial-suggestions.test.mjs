import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { migrateEditorialAccess } from "../scripts/editorial-access-migrate.mjs";
import { mcpTestDatabase } from "./helpers/mcp-test-database.mjs";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

test("suggestions enter the native queues only with editorial permissions and enough source information", async (t) => {
  const { pg, sql, close } = await mcpTestDatabase();
  t.after(close);
  await pg.exec(await readFile(new URL("../drizzle/0002_rapid_queen_noir.sql", import.meta.url), "utf8"));
  await migrateEditorialAccess(sql);
  await pg.exec(await readFile(new URL("../../blog-worker/sql/001-initial.sql", import.meta.url), "utf8"));
  await pg.exec(`create table blog_worker.research_reference (id text primary key, definition jsonb);
    insert into public."user" (id,name,email,email_verified,role) values
      ('blog-editor','Editoria Blog','blog-editor@example.test',true,'member'),
      ('radar-editor','Editoria Radar','radar-editor@example.test',true,'member'),
      ('ordinary','Membro','ordinary@example.test',true,'member');
    insert into public.editorial_role_grant(user_id,role,granted_by) values
      ('blog-editor','blog_editor','fixture'),('radar-editor','radar_editor','fixture');`);
  let member = { id: "ordinary", role: "member" };
  const load = opportunityLoader({
    "@/lib/members/dal": { getCurrentMember: async () => member },
    "@/lib/members/db": { getSql: () => sql },
    "next/navigation": {
      notFound() { throw new Error("not found"); },
      redirect(path) { throw new Error(`redirect ${path}`); },
    },
  });
  const { saveEditorialSuggestion, getEditorialSuggestion, retryEditorialRadarSuggestion } = load("lib/editorial/suggestions.ts");
  const pitch = {
    title: "Novos recursos de inteligência artificial para desenvolvedores",
    rationale: "Conferir a disponibilidade e cruzar material independente.",
    sourceUrl: "", sourceDate: "", topic: "",
  };
  const location = { id: randomUUID(), revision: 0 };
  await assert.rejects(saveEditorialSuggestion("blog", location, pitch), /not found/);
  member = { id: "blog-editor", role: "member" };
  assert.equal(await saveEditorialSuggestion("blog", location, pitch), "draft");
  assert.equal(await saveEditorialSuggestion("blog", location, pitch), "draft");
  assert.equal((await getEditorialSuggestion("blog", location.id)).suggestion.issue, "needs_blog_details");
  assert.equal((await sql`select id from blog_worker.candidate`).length, 0);
  const ready = { ...pitch, sourceUrl: "https://openai.com/index/synthetic-editorial-fixture/?utm_source=test",
    sourceDate: new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date(Date.now() - 86_400_000)),
    topic: "tecnologia:ia" };
  assert.equal(await saveEditorialSuggestion("blog", { ...location, revision: 1 }, ready), "queued");
  const second = { id: randomUUID(), revision: 0 };
  assert.equal(await saveEditorialSuggestion("blog", second, { ...ready, title: "Outro título para a mesma fonte" }), "queued");
  const firstState = await getEditorialSuggestion("blog", location.id);
  assert.deepEqual(firstState.pipeline, { state: "researching", reason: null });
  assert.equal(firstState.suggestion.candidate_id, (await getEditorialSuggestion("blog", second.id)).suggestion.candidate_id);
  const [candidate] = await sql`select status,url,evidence,post_id,artifact from blog_worker.candidate`;
  assert.equal(candidate.status, "discovered");
  assert.equal(candidate.url, "https://openai.com/index/synthetic-editorial-fixture/");
  assert.deepEqual(candidate.evidence, []);
  assert.equal(candidate.post_id, null);
  assert.deepEqual(candidate.artifact.research.topic, { category: "tecnologia", subcategory: "ia" });
  assert.equal((await sql`select id from public.blog_post`).length, 0);
  await assert.rejects(getEditorialSuggestion("radar", location.id), /not found/);

  const variable = "RADAR_ACADEMICO_INTAKE_API_TOKEN";
  const original = process.env[variable];
  process.env[variable] = "synthetic-dedicated-editorial-intake-token";
  t.after(() => { if (original === undefined) delete process.env[variable]; else process.env[variable] = original; });
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const target = new URL(url);
    assert.equal(target.origin + target.pathname, "http://radar-academico:3000/api/internal/editorial/suggestions");
    if (init.method === "POST") {
      calls.push({ id: init.headers["Idempotency-Key"], body: init.body });
      if (calls.length === 1) throw new Error("Synthetic lost response");
      return Response.json({ requestId: calls[0].id, status: "queued" });
    }
    return Response.json({ requestId: calls[0].id, state: "blocked", reason: "invalid_deadline" });
  });
  member = { id: "radar-editor", role: "member" };
  const radar = { id: randomUUID(), revision: 0 };
  const indication = { ...pitch, title: "Edital para bolsas de pesquisa", sourceUrl: "https://instituicao.example.edu.br/edital" };
  assert.equal(await saveEditorialSuggestion("radar", radar, indication), "pending");
  const pending = (await getEditorialSuggestion("radar", radar.id)).suggestion;
  await sql`delete from public.editorial_role_grant where role='radar_editor'`;
  await assert.rejects(retryEditorialRadarSuggestion(pending), /not found/);
  await sql`insert into public.editorial_role_grant(user_id,role,granted_by) values ('radar-editor','radar_editor','fixture')`;
  assert.equal(await retryEditorialRadarSuggestion(pending), "queued");
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0], calls[1]);
  assert.deepEqual((await getEditorialSuggestion("radar", radar.id)).pipeline, { state: "blocked", reason: "invalid_deadline" });
});

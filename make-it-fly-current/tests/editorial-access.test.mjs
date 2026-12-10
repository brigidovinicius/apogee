import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { migrateEditorialAccess } from "../scripts/editorial-access-migrate.mjs";
import { mcpTestDatabase } from "./helpers/mcp-test-database.mjs";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

test("editorial roles, private revisions and revocation use the server's current account", async (t) => {
  const { pg, sql, close } = await mcpTestDatabase();
  t.after(close);
  let member = null;
  const load = opportunityLoader({
    "@/lib/members/dal": { getCurrentMember: async () => member },
    "@/lib/members/db": { getSql: () => sql },
    "next/navigation": {
      notFound() { throw new Error("not found"); },
      redirect(path) { throw new Error(`redirect ${path}`); },
    },
    "next/cache": { revalidatePath() {} },
  });
  const access = load("lib/editorial/access.ts");
  const drafts = load("lib/editorial/drafts.ts");
  const actions = load("app/membros/editorial/actions.ts");
  const articlesSql = await readFile(new URL("../drizzle/0002_rapid_queen_noir.sql", import.meta.url), "utf8");
  await pg.exec(articlesSql);
  await pg.exec(`insert into public."user" (id, name, email, role, email_verified, can_manage_admins) values
    ('editor', 'Editor Teste', 'editor@example.test', 'member', true, false),
    ('pending', 'Pendente', 'pending@example.test', 'member', false, false),
    ('admin', 'Admin Teste', 'admin@example.test', 'admin', true, false),
    ('manager', 'Gestor Teste', 'manager@example.test', 'admin', true, true);
    insert into public.blog_post (title, slug, excerpt, body, category, status, published_at, author_name)
      values ('Título público', 'publico', 'Resumo publicado', 'Texto publicado', 'tecnologia', 'published', now(), 'Apogee');`);

  member = { id: "editor", role: "member" };
  await assert.rejects(access.requireEditorialCapability("blog.read"), /not found/);
  await migrateEditorialAccess(sql);
  await migrateEditorialAccess(sql);
  await assert.rejects(access.requireEditorialCapability("blog.read"), /not found/);

  const grant = (actorId, area, email) => access.changeEditorialGrant({ actorId, area, target: { action: "grant", email } });
  assert.equal(await grant("admin", "blog", "editor@example.test"), "forbidden");
  assert.equal(await grant("manager", "blog", "pending@example.test"), "invalid_account");
  assert.equal(await grant("manager", "blog", "editor@example.test"), "changed");
  assert.equal(await grant("manager", "blog", "editor@example.test"), "unchanged");
  assert.equal((await sql`select role from public."user" where id = 'editor'`)[0].role, "member");

  await access.requireEditorialCapability("blog.read");
  await assert.rejects(access.requireEditorialManager(), /not found/);
  await assert.rejects(access.requireEditorialCapability("radar.read"), /not found/);
  await assert.rejects(actions.saveRadarDraft({ id: randomUUID(), revision: 0 }, null, {}, new FormData()), /not found/);

  const location = { id: randomUUID(), revision: 0 };
  const form = new FormData();
  form.set("title", "Sugestão privada do editor");
  form.set("category", "tecnologia");
  form.set("intent", "publish");
  assert.equal((await actions.saveBlogDraft(location, { id: "1", revision: 1 }, {}, form)).message, "Ação inválida para a revisão privada.");
  assert.equal((await drafts.listEditorialDrafts("blog", 1)).rows.length, 0);
  form.set("intent", "save");
  await assert.rejects(actions.saveBlogDraft(location, { id: "1", revision: 1 }, {}, form), /redirect/);
  await assert.rejects(actions.saveBlogDraft(location, { id: "1", revision: 1 }, {}, form), /redirect/);
  const initial = await drafts.getEditorialDraft("blog", location.id);
  assert.equal(initial.baseId, "1");
  assert.equal(initial.baseRevision, 1);
  assert.equal(initial.revision, 1);
  assert.equal(initial.payload.title, "Sugestão privada do editor");

  form.set("title", "Sugestão atualizada pelo editor");
  const originalRevision = { id: location.id, revision: 1 };
  await assert.rejects(actions.saveBlogDraft(originalRevision, null, {}, form), /redirect/);
  assert.match((await actions.saveBlogDraft(originalRevision, null, {}, form)).message, /Outra pessoa salvou/);
  assert.equal((await drafts.getEditorialDraft("blog", location.id)).revision, 2);
  const versions = await sql`select actor_id, revision, payload->>'title' as title
    from public.editorial_draft_revision where draft_id = ${location.id} order by revision`;
  assert.deepEqual(versions, [
    { actor_id: "editor", revision: 1, title: "Sugestão privada do editor" },
    { actor_id: "editor", revision: 2, title: "Sugestão atualizada pelo editor" },
  ]);
  assert.deepEqual(await sql`select title, status, revision from public.blog_post`,
    [{ title: "Título público", status: "published", revision: 1 }]);
  const pitch = new FormData();
  pitch.set("title", "Pauta para a equipe");
  pitch.set("source", "https://example.test/referencia");
  pitch.set("rationale", "Conferir a fonte primária e entrevistar a equipe.");
  const pitchLocation = { id: randomUUID(), revision: 0 };
  await assert.rejects(actions.savePitch(pitchLocation, {}, pitch), /redirect/);
  assert.equal((await drafts.getEditorialDraft("blog", pitchLocation.id)).kind, "pitch");
  assert.match((await actions.saveBlogDraft({ id: pitchLocation.id, revision: 1 }, null, {}, form)).message, /Outra pessoa salvou/);

  assert.equal(await grant("manager", "radar", "editor@example.test"), "changed");
  const radar = new FormData();
  for (const [key, value] of Object.entries({
    title: "Oportunidade revisada", institution: "Instituição Teste", officialSourceId: "instituicao",
    officialUrl: "https://instituicao.example.test/oportunidade", benefitType: "research_scholarship",
    applicantType: "undergraduate_student", applicationRoute: "direct_application",
    opportunityStatus: "open", deadlinePrecision: "date_only", deadlineAt: "2027-02-28",
    evidenceExcerpt: "Inscrições até 28 de fevereiro.", categories: "bolsas",
  })) radar.set(key, value);
  const radarLocation = { id: randomUUID(), revision: 0 };
  radar.set("deadlineAt", "2027-02-30");
  assert.match((await actions.saveRadarDraft(radarLocation, null, {}, radar)).error, /datas/);
  radar.set("deadlineAt", "2027-02-28");
  await assert.rejects(actions.saveRadarDraft(radarLocation, null, {}, radar), /redirect/);
  assert.equal((await drafts.getEditorialDraft("radar", radarLocation.id)).payload.deadlineAt, "2027-02-28");
  assert.equal(await drafts.getEditorialDraft("blog", radarLocation.id), null);

  const revoke = (area) => access.changeEditorialGrant({ actorId: "manager", area, target: { action: "revoke", userId: "editor" } });
  assert.equal(await revoke("blog"), "changed");
  await assert.rejects(drafts.getEditorialDraft("blog", location.id), /not found/);
  await assert.rejects(actions.saveBlogDraft(originalRevision, null, {}, form), /not found/);
  await access.requireEditorialCapability("radar.read");
  assert.equal(await sql.begin((tx) => access.lockEditorialWriter(tx, "editor", "blog")), false);
  assert.equal(await revoke("blog"), "unchanged");
  assert.deepEqual(await sql`select action, actor_id from public.editorial_role_event where role = 'blog_editor' order by occurred_at`,
    [{ action: "grant", actor_id: "manager" }, { action: "revoke", actor_id: "manager" }]);

  member = null;
  await assert.rejects(access.requireEditorialCapability("radar.read"), /membros\/entrar/);
});

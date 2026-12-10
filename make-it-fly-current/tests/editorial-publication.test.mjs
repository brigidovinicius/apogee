import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { migrateEditorialAccess } from "../scripts/editorial-access-migrate.mjs";
import { mcpTestDatabase } from "./helpers/mcp-test-database.mjs";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

test("delegated publishers apply saved revisions and the original Radar request survives an uncertain response", async (t) => {
  const { db, pg, sql, close } = await mcpTestDatabase();
  t.after(close);
  await pg.exec(await readFile(new URL("../drizzle/0002_rapid_queen_noir.sql", import.meta.url), "utf8"));
  await migrateEditorialAccess(sql);
  await pg.exec(`
    insert into public."user" (id, name, email, role, email_verified, can_manage_admins) values
      ('manager', 'Gestor', 'manager@example.test', 'admin', true, true),
      ('editor', 'Editor', 'editor@example.test', 'member', true, false),
      ('publisher', 'Publicador', 'publisher@example.test', 'member', true, false);
    insert into public.blog_post (title, slug, excerpt, body, category, status, published_at, author_name, cover_media_id)
      values ('Título público', 'artigo-publico', 'Resumo original', 'Texto original', 'tecnologia', 'published',
        '2024-01-05T12:00:00Z', 'Redação', 'fixture-cover');
    insert into public.blog_media (id, post_id, alt, width, height, image)
      values ('fixture-cover', 1, 'Capa de teste', 1, 1, decode('ff', 'hex'));
    create schema blog_worker;
    create table blog_worker.control(singleton boolean primary key);
    insert into blog_worker.control values (true);
    create function blog_worker.test_require_review() returns trigger language plpgsql as $$
      begin
        if new.status = 'published' and new.title = 'Artigo com revisão factual pendente' then
          raise exception using errcode = 'P0001', message = 'blog_factual_review_required';
        end if;
        return new;
      end
    $$;
    create trigger test_require_review before insert or update on public.blog_post
      for each row execute function blog_worker.test_require_review();
  `);
  let member = { id: "editor", role: "member" };
  const invalidated = [];
  const load = opportunityLoader({
    "@/lib/members/dal": { getCurrentMember: async () => member },
    "@/lib/members/db": {
      getSql: () => sql,
      getDb: () => ({
        execute: async (statement) => (await db.execute(statement)).rows,
        transaction: (work) => db.transaction((tx) => {
          // The production Postgres.js driver returns rows directly from execute.
          const execute = tx.execute.bind(tx);
          tx.execute = async (statement) => (await execute(statement)).rows;
          return work(tx);
        }),
      }),
    },
    "next/navigation": {
      notFound() { throw new Error("not found"); },
      redirect(path) { throw new Error(`redirect ${path}`); },
    },
    "next/cache": { revalidatePath(path) { invalidated.push(path); } },
  });
  const access = load("lib/editorial/access.ts");
  const drafts = load("lib/editorial/drafts.ts");
  const actions = load("app/membros/editorial/actions.ts");
  const { publishEditorialDraft } = load("lib/editorial/publications.ts");
  for (const area of ["blog", "radar"]) {
    for (const [email, permission] of [["editor@example.test", "edit"], ["publisher@example.test", "publish"]]) {
      assert.equal(await access.changeEditorialGrant({
        actorId: "manager", area, permission, target: { action: "grant", email },
      }), "changed");
    }
  }

  const blog = new FormData();
  for (const [key, value] of Object.entries({
    title: "Título da revisão aprovada", slug: "artigo-publico", category: "tecnologia", intent: "save",
    excerpt: "Resumo confirmado com base nas fontes.", body: "Texto sintético da nova revisão para validar a publicação no banco de teste.",
  })) blog.set(key, value);
  const createBlog = async (base = null) => {
    const id = randomUUID();
    await assert.rejects(actions.saveBlogDraft({ id, revision: 0 }, base, {}, blog), /salvo=1$/);
    return { id, revision: 1 };
  };
  const article = await createBlog({ id: "1", revision: 1 });
  const staleArticle = await createBlog({ id: "1", revision: 1 });
  blog.set("title", "Artigo com revisão factual pendente");
  blog.set("slug", "revisao-factual");
  const needsReview = await createBlog();
  await assert.rejects(publishEditorialDraft("blog", article), /not found/);

  const radar = new FormData();
  for (const [key, value] of Object.entries({
    title: "Oportunidade privada revisada", institution: "Instituto Teste", officialSourceId: "instituicao",
    officialUrl: "https://instituicao.example.test/oportunidade", benefitType: "research_scholarship",
    applicantType: "undergraduate_student", applicationRoute: "direct_application", opportunityStatus: "open",
    deadlinePrecision: "date_only", deadlineAt: "2099-02-28", evidenceExcerpt: "Inscrições até 28 de fevereiro.",
    categories: "bolsas",
  })) radar.set(key, value);
  const opportunity = { id: randomUUID(), revision: 1 };
  await assert.rejects(actions.saveRadarDraft({ ...opportunity, revision: 0 }, null, {}, radar), /salvo=1$/);

  member = { id: "publisher", role: "member" };
  assert.equal((await drafts.getEditorialDraft("blog", article.id)).payload.title, "Título da revisão aprovada");
  await assert.rejects(actions.saveBlogDraft(article, null, {}, blog), /not found/);
  await assert.rejects(actions.publishRevision("blog", article, new FormData()), /publicacao=confirm$/);
  const confirming = new FormData();
  confirming.set("confirmar", "on");
  confirming.set("title", "Campo enviado pelo navegador e ignorado");
  await assert.rejects(actions.publishRevision("blog", article, confirming), /publicacao=applied$/);
  assert.deepEqual(await publishEditorialDraft("blog", article), { status: "applied", target: "1", slug: "artigo-publico" });
  assert.ok(invalidated.includes("/blog/artigo-publico"));
  const [post] = await sql`select title, status, revision, cover_media_id, author_name,
    published_at = '2024-01-05T12:00:00Z'::timestamptz as same_date from public.blog_post`;
  assert.deepEqual(post, { title: "Título da revisão aprovada", status: "published", revision: 2,
    cover_media_id: "fixture-cover", author_name: "Redação", same_date: true });
  assert.deepEqual(await sql`select actor_id, action from public.blog_post_event`, [{ actor_id: "publisher", action: "publish" }]);
  assert.deepEqual(await publishEditorialDraft("blog", staleArticle), { status: "stale" });
  assert.deepEqual(await publishEditorialDraft("blog", needsReview), { status: "review" });
  assert.equal((await sql`select id from public.blog_post`).length, 1);
  assert.equal((await sql`select target_id from public.editorial_publication`).length, 1);

  const token = "synthetic-radar-publication-credential-for-tests";
  const originalToken = process.env.RADAR_ACADEMICO_PUBLICATION_API_TOKEN;
  process.env.RADAR_ACADEMICO_PUBLICATION_API_TOKEN = token;
  t.after(() => {
    if (originalToken === undefined) delete process.env.RADAR_ACADEMICO_PUBLICATION_API_TOKEN;
    else process.env.RADAR_ACADEMICO_PUBLICATION_API_TOKEN = originalToken;
  });
  const requests = [];
  const opportunityId = randomUUID();
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "http://radar-academico:3000/api/internal/editorial/publication");
    assert.equal(options.headers.Authorization, `Bearer ${token}`);
    const requestId = options.headers["Idempotency-Key"];
    requests.push({ requestId, body: options.body });
    if (requests.length === 1) throw new Error("Synthetic disconnect after submission");
    return Response.json({ requestId, status: "applied", id: opportunityId });
  });
  assert.deepEqual(await publishEditorialDraft("radar", opportunity), { status: "pending" });
  member = { id: "editor", role: "member" };
  assert.match((await actions.saveRadarDraft(opportunity, null, {}, radar)).error, /está em publicação/);
  member = { id: "publisher", role: "member" };
  assert.deepEqual(await publishEditorialDraft("radar", opportunity), { status: "applied", target: opportunityId });
  assert.equal(requests.length, 2);
  assert.deepEqual(requests[0], requests[1]);
  const [receipt] = await sql`select status, target_id, submitted_by, applied_by from public.editorial_publication
    where draft_id = ${opportunity.id}`;
  assert.deepEqual(receipt, { status: "applied", target_id: opportunityId, submitted_by: "publisher", applied_by: "publisher" });

  assert.equal(await access.changeEditorialGrant({
    actorId: "manager", area: "radar", permission: "publish", target: { action: "revoke", userId: "publisher" },
  }), "changed");
  await assert.rejects(publishEditorialDraft("radar", opportunity), /not found/);
  await access.requireEditorialCapability("blog.publish");
});

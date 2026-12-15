import { test } from "node:test";
import assert from "node:assert/strict";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

test("materiais do curso revalidam sessão e direito antes de ler qualquer arquivo", async () => {
  const slug = "curso";
  let member = null, access = "missing", reads = 0;
  const load = opportunityLoader({
    "@/lib/billing/course-store": { COURSE_SLUG: slug, courseAccess: async () => access },
    "@/lib/members/dal": { getMemberFromHeaders: async () => member },
    "@/lib/billing/course-material": { courseMaterial: async () => {
      reads++;
      return { type: "video/mp4", content: Buffer.from("012345") };
    } },
  });
  const route = load("app/api/members/courses/[slug]/[asset]/route.ts");
  const call = (method, product = slug, range = "bytes=2-4") => route[method](
    new Request("https://example.test", { method, headers: { range } }),
    { params: Promise.resolve({ slug: product, asset: "aula.mp4" }) },
  );
  assert.equal((await call("GET")).status, 401);
  member = { id: "student" };
  for (access of ["verify", "missing", "inactive"]) {
    for (const method of ["GET", "HEAD"]) {
      const response = await call(method);
      assert.equal(response.status, 403);
      assert.equal(await response.text(), "");
      assert.match(response.headers.get("cache-control"), /private, no-store/);
    }
  }
  access = "granted";
  assert.equal((await call("GET", "another")).status, 404);
  assert.equal(reads, 0);
  const video = await call("GET");
  assert.equal(video.status, 206);
  assert.equal(video.headers.get("content-range"), "bytes 2-4/6");
  assert.equal(await video.text(), "234");
  assert.equal((await call("GET", slug, "bytes=7-")).status, 416);
  access = "missing";
  assert.equal((await call("GET")).status, 403);
  assert.equal(reads, 2);
});

test("arquivos fictícios exigem origem, banco e modo locais e lista fechada", async t => {
  const before = { ...process.env };
  t.after(() => { process.env = before; });
  let reads = 0;
  const { courseMaterial } = opportunityLoader({
    "node:fs/promises": { readFile: async () => { reads++; return Buffer.from("fixture"); } },
  })("lib/billing/course-material.ts");
  Object.assign(process.env, {
    APOGEE_COURSE_FIXTURE: "1", APOGEE_LOCAL_PREVIEW: "1", BETTER_AUTH_URL: "http://127.0.0.1:4381",
    DATABASE_URL: "postgres://127.0.0.1/test", STRIPE_MODE: "test",
  });
  assert.equal(await courseMaterial("../aula.mp4"), null);
  assert.equal(await courseMaterial("aula.html"), null);
  for (const [key, value] of Object.entries({ APOGEE_COURSE_FIXTURE: "0", APOGEE_LOCAL_PREVIEW: "0",
    BETTER_AUTH_URL: "https://example.test", DATABASE_URL: "postgres://example.test/db", STRIPE_MODE: "live" })) {
    const previous = process.env[key];
    process.env[key] = value;
    assert.equal(await courseMaterial("aula.mp4"), null);
    process.env[key] = previous;
  }
  assert.equal(reads, 0);
  assert.equal((await courseMaterial("exercicio.csv")).type, "text/csv; charset=utf-8");
});

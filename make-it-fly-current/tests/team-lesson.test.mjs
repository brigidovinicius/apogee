import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const path = "/membros/trilha/implementacao/aula-interativa";

test("interactive lesson uses chapter 2 access before reading private content", async t => {
  const old = process.env.STRIPE_GROK_PAYMENT_LINK_ID;
  t.after(() => {
    if (old === undefined) delete process.env.STRIPE_GROK_PAYMENT_LINK_ID;
    else process.env.STRIPE_GROK_PAYMENT_LINK_ID = old;
  });
  process.env.STRIPE_GROK_PAYMENT_LINK_ID = "test";
  let user = null, active = false, purchase = "missing", reads = 0, modelReads = 0;
  const requireMember = async next => {
    assert.equal(next, path);
    if (!user) throw new Error("login");
    return user;
  };
  const load = opportunityLoader({
    "node:fs/promises": { readFile: (...args) => {
      if (args[0].endsWith("/.next/cache/apogee/action-model")) {
        modelReads++;
        return Promise.resolve("C");
      }
      reads++;
      return readFile(...args);
    } },
    "next/navigation": { redirect: href => { throw new Error("redirect " + href); } },
    "@/lib/members/db": {},
    "@/lib/members/dal": { requireSignedInMember: requireMember, requireMember },
    "@/lib/billing/community-store": { communityAccess: async () => ({ active }) },
    "@/lib/billing/course-store": { courseAccess: async () => purchase },
  });
  const { GET } = load("app" + path + "/route.ts");
  await assert.rejects(GET(), { message: "login" });
  user = { role: "member", id: "student" };
  const locked = { message: "redirect /membros/trilha/implementacao?capitulo=2" };
  await assert.rejects(GET(), locked);
  purchase = "revoked";
  await assert.rejects(GET(), locked);
  assert.equal(reads, 0);
  assert.equal(modelReads, 0);

  const content = await readFile("content/learning/equipe-ia.html", "utf8");
  assert.match(content, /O que é um agente de IA/);
  assert.match(content, /Como o Big Boss delega/);
  const scripts = [...content.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 1);
  const hash = createHash("sha256").update(scripts[0][1]).digest("base64");
  const open = async () => {
    const res = await GET();
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type"), "text/html; charset=utf-8");
    assert.equal(res.headers.get("cache-control"), "private, no-store");
    assert.equal(res.headers.get("x-robots-tag"), "noindex, nofollow");
    const policy = res.headers.get("content-security-policy");
    assert.ok(policy.includes("script-src 'sha256-" + hash + "';"));
    assert.ok(policy.includes("default-src 'none'"));
    assert.ok(policy.includes("frame-ancestors 'none'"));
    assert.equal(await res.text(), content);
  };
  purchase = "granted";
  await open();
  delete process.env.STRIPE_GROK_PAYMENT_LINK_ID;
  await assert.rejects(GET(), locked);
  active = true;
  await open();
  active = false;
  user = { role: "admin", id: "editor" };
  await open();
  assert.equal(reads, 3);
  assert.equal(modelReads, 3);
});

import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

test("the presentation is private, never executable as an API document and restricted to the course audience", async () => {
  let user = null, active = false, purchase = "missing";
  const load = opportunityLoader({
    "@/lib/members/dal": { getMemberFromHeaders: async () => user },
    "@/lib/billing/community-store": { communityAccess: async () => ({ active }) },
    "@/lib/billing/course-store": { courseAccess: async () => purchase },
  });
  const { GET } = load("app/api/membros/trilha/equipe/apresentacao/route.ts");
  const get = () => GET(new Request("https://example.test/api/membros/trilha/equipe/apresentacao"));
  const denied = async status => {
    const response = await get();
    assert.equal(response.status, status);
    assert.match(response.headers.get("Cache-Control"), /private, no-store/);
    assert.equal(await response.text(), "");
  };
  await denied(401);
  user = { id: "example", role: "member" };
  for (purchase of ["missing", "inactive", "verify"]) await denied(403);
  const file = await readFile(new URL("../content/learning/out-of-office.html", import.meta.url), "utf8");
  for (const title of ["Out of Office", "Cronograma", "A corrida dos agentes", "O que é um agente", "Casos de uso com o Grok Bot",
    "Implementação prática de Grok Bot", "Referências"]) assert.ok(file.includes(title));
  const approved = async () => {
    const response = await get();
    assert.equal(response.status, 200);
    assert.match(response.headers.get("Content-Type"), /^text\/plain/);
    assert.equal(response.headers.get("Cross-Origin-Resource-Policy"), "same-origin");
    assert.match(response.headers.get("Content-Security-Policy"), /sandbox/);
    assert.match(response.headers.get("Cache-Control"), /private, no-store/);
    assert.ok((await response.text()) === file);
  };
  purchase = "granted";
  await approved();
  purchase = "missing";
  await denied(403);
  active = true;
  await approved();
  active = false;
  user.role = "admin";
  await approved();
});

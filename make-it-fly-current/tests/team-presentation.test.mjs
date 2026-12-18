import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

function checkBigBoss(html) {
  const url = "https://x.ai/bot/3PfrUkn-FSAQHLWGd2S5X";
  assert.equal(html.split(url).length - 1, 1);
  assert.ok(html.includes('href="' + url + '" target="_blank" rel="noopener noreferrer">Abrir Big Boss'));
  assert.ok(!html.includes("event-entry"));
}

test("the presentation is private, matches the uploaded file and runs only in a sandbox", async () => {
  let user = null, active = false, purchase = "missing";
  const load = opportunityLoader({
    "@/lib/members/dal": { getMemberFromHeaders: async () => user },
    "@/lib/billing/community-store": { communityAccess: async () => ({ active }) },
    "@/lib/billing/course-store": { courseAccess: async () => purchase },
  });
  const { GET } = load("app/api/membros/trilha/equipe/apresentacao/route.ts");
  const get = () => GET(new Request("https://example.test/api/membros/trilha/equipe/apresentacao"));
  const show = (mode = "") => GET(new Request("https://example.test/api/membros/trilha/equipe/apresentacao?exibir=1" + mode));
  const denied = async status => {
    const document = await show();
    assert.equal(document.status, status);
    for (const mode of ["slides", "leitura"]) {
      const denied = await show("&modo=" + mode);
      assert.equal(denied.status, status);
      assert.equal(await denied.text(), "");
    }
    assert.equal(await document.text(), "");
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
    const document = await show();
    assert.equal(document.status, 200);
    assert.match(document.headers.get("Content-Type"), /^text\/html/);
    assert.equal(document.headers.get("X-Frame-Options"), "SAMEORIGIN");
    assert.match(document.headers.get("Cache-Control"), /private, no-store/);
    const policy = document.headers.get("Content-Security-Policy");
    assert.match(policy, /frame-ancestors 'self'/);
    assert.match(policy, /sandbox allow-scripts/);
    assert.doesNotMatch(policy, /allow-same-origin/);
    assert.equal(createHash("sha256").update(Buffer.from(await document.arrayBuffer())).digest("hex"),
      "2f309c99d6e2c2355d0a6171239351fddf75e925d74e6795be16911b4715509d");
  };
  purchase = "granted";
  for (const mode of ["slides", "leitura"]) {
    const projected = await show("&modo=" + mode);
    assert.equal(projected.status, 200);
    assert.match(projected.headers.get("Cache-Control"), /private, no-store/);
    assert.doesNotMatch(projected.headers.get("Content-Security-Policy"), /allow-same-origin/);
    const player = await projected.text();
    checkBigBoss(player);
    const assets = html => new Set([...html.matchAll(/data:[^;]{1,26};base64,[A-Za-z0-9+/=]+/g)].map(m =>
      createHash("sha256").update(m[0]).digest("hex")));
    assert.deepEqual(assets(player), assets(file));
    assert.ok(player.indexOf('id="podium"') > 0 && player.indexOf('id="podium"') < 450000);
    assert.ok(player.includes('id="switch-mode"'));
    assert.ok(player.length < 5500000);
    assert.equal(player.match(/img data-photo="/g).length, 49);
  }
  await approved();
  purchase = "missing";
  await denied(403);
  active = true;
  await approved();
  active = false;
  user.role = "admin";
  await approved();
});

test("event access needs a valid invitation and a signed-in account before expiry", async () => {
  let user = null;
  const dal = { getMemberFromHeaders: async () => user };
  const load = opportunityLoader({ "@/lib/members/dal": dal });
  const { safeNextPath } = load("lib/members/validation.ts");
  const path = "/sala/" + "A".repeat(22);
  assert.equal(safeNextPath(path), path);
  assert.equal(safeNextPath(path + "/outro"), "/membros");
  assert.equal(safeNextPath("https://example.com" + path), "/membros");
  const { eventInvitation, guestDeadline } = load("lib/deliverables/event-presentation.ts");
  assert.equal(guestDeadline, Date.parse("2026-12-19T03:00:00Z"));
  for (const input of ["", "out-of-office", "A".repeat(22), "../out-of-office.html"]) assert.equal(eventInvitation(input), false);
  const page = load("app/sala/[convite]/route.ts");
  const request = new Request("https://example.test/sala/invalid");
  const open = () => page.GET(request, { params: Promise.resolve({ convite: "invalid" }) });
  assert.equal((await open()).status, 404);
  for (const [deadline, status] of [[0, 410], [Infinity, 307], [Infinity, 200]]) {
    user = status === 200 ? { id: "free", role: "member" } : null;
    const view = opportunityLoader({
      "@/lib/members/dal": dal,
      "@/lib/deliverables/event-presentation": { eventInvitation: () => true, guestDeadline: deadline },
    })("app/sala/[convite]/route.ts");
    const result = await view.GET(request, { params: Promise.resolve({ convite: "example" }) });
    assert.equal(result.status, status);
    if (status === 307) {
      assert.equal(result.headers.get("Location"), "/membros/entrar?next=%2Fsala%2Fexample");
      assert.equal(result.body, null);
    }
    assert.equal(result.headers.get("X-Frame-Options"), "DENY");
    assert.match(result.headers.get("Cache-Control"), /no-store/);
    assert.match(result.headers.get("X-Robots-Tag"), /noindex/);
    assert.equal(result.headers.get("Set-Cookie"), null);
    const html = await result.text();
    assert.equal(html.includes("A corrida dos agentes"), status === 200);
    if (status === 200) checkBigBoss(html);
    else assert.ok(!html.includes("x.ai/bot/"));
    assert.equal(result.headers.get("Referrer-Policy"), "no-referrer");
    assert.doesNotMatch(html, /Materiais complementares|Fundamentos de IA|<iframe/i);
    for (const path of ["/membros/", "/api/membros/", "/api/members/", "/admin/", "/trilha/"]) {
      assert.equal(html.includes(path), false, path);
    }
  }
});

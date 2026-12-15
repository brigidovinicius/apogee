import assert from "node:assert/strict";
import { test } from "node:test";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const load = opportunityLoader();
const { candidatesForMail, planRecommendationDigest } = load("lib/opportunities/radar-preference-digest.ts");
const origin = "https://apogee.example.test";
const now = new Date("2026-12-15T14:00:00Z");
const hour = 3600_000;
const enabled = new Date(+now - 48 * hour);
const item = {
  source: "tool", itemId: "abc", score: 30, title: "Teste", href: "/membros/ferramentas",
  reason: "Você acompanha IA.", canNotify: true, checkRequirements: false, publishedAt: +now - hour,
};
const benefit = { ...item, source: "benefit", href: "/membros/beneficios/abc" };
const radar = {
  ...item, source: "radar", itemId: "radar-abc", href: "/membros/oportunidades/radar-abc",
  deadline: +now + 20 * hour, verifiedAt: +now - hour,
};

test("only high-confidence items published after subscription and within the requested scope enter a digest", () => {
  const all = [item, benefit, radar, { ...item, canNotify: false }, { ...item, checkRequirements: true },
    { ...item, publishedAt: +now - 49 * hour }, { ...item, publishedAt: +now + hour },
    { ...radar, deadline: +now + 5 * hour }, { ...radar, verifiedAt: +now - 8 * 24 * hour }];
  assert.deepEqual(candidatesForMail(all, now, enabled, ["radar"]), [radar]);
  assert.deepEqual(candidatesForMail(all, now, enabled.toISOString(), ["tool", "benefit"]), [item, benefit]);
  assert.deepEqual(candidatesForMail(all, now, enabled, []), []);
});

test("weekly mail balances sources, keeps five distinct matches and restricts urgent messages to Radar", () => {
  const items = [item, { ...item }, ...[1, 2, 3, 4, 5].map(i => ({ ...item, itemId: "id" + i, score: i + 30 })), radar, benefit];
  const sent = { keys: new Set(), opportunityIds: new Set() };
  const weekly = planRecommendationDigest(items, "weekly", now, sent, origin);
  assert.deepEqual(weekly.opportunityIds, ["tool:id5", "radar-abc", "benefit:abc", "tool:id4", "tool:id3"]);
  assert.match(weekly.body, /Caixa de Ferramentas/);
  assert.equal(weekly.body.match(/Prazo de inscrição/g).length, 1);
  sent.keys.add(weekly.key);
  assert.equal(planRecommendationDigest(items, "weekly", now, sent, origin), null);
  assert.deepEqual(planRecommendationDigest(items, "urgent", now, sent, origin).opportunityIds, [radar.itemId]);
  sent.opportunityIds.add(radar.itemId);
  assert.equal(planRecommendationDigest(items, "urgent", now, sent, origin), null);
});

test("the unsubscribe page overrides site defaults and its URL is excluded from request logs", async () => {
  const config = load("next.config.ts").default;
  const path = "/recomendacoes/cancelar";
  const url = path + "?token=" + "a".repeat(64);
  const rules = (await config.headers()).filter(rule => ["/:path*", path].includes(rule.source));
  const headers = new Headers();
  for (const rule of rules) {
    for (const { key, value } of rule.headers) headers.set(key, value);
  }
  assert.equal(headers.get("referrer-policy"), "no-referrer");
  assert.match(headers.get("cache-control"), /no-store/);
  assert.match(headers.get("content-security-policy"), /default-src 'none'/);
  assert.ok(config.logging.incomingRequests.ignore.some(pattern => pattern.test(url)));
});

test("a passive visit does not cancel, and one-click accepts both RFC 8058 form encodings", async () => {
  const calls = [];
  const route = opportunityLoader({
    "@/lib/members/db": { getSql: () => ({
      begin: async update => update(async (_parts, token) => { calls.push(token); return [{ user_id: "one" }]; }),
    }) },
  })("app/recomendacoes/cancelar/route.ts");
  const token = "a".repeat(64);
  const url = origin + "/recomendacoes/cancelar?token=" + token;
  const page = route.GET(new Request(url));
  assert.equal(page.headers.get("referrer-policy"), "no-referrer");
  assert.match(page.headers.get("cache-control"), /no-store/);
  assert.ok(!(await page.text()).includes(token));
  const post = body => route.POST(new Request(url, { method: "POST", body }));
  assert.equal((await post(new URLSearchParams({ submit: "1" }))).status, 400);
  assert.equal((await post(new URLSearchParams({ "List-Unsubscribe": "One-Click", junk: "a".repeat(5000) }))).status, 400);
  assert.equal(calls.length, 0);
  for (const body of [new FormData(), new URLSearchParams()]) {
    body.set("List-Unsubscribe", "One-Click");
    assert.equal((await post(body)).status, 200);
  }
  assert.deepEqual(calls, [token, "one", token, "one"]);
});

test("provider unsubscribe headers only accompany recommendation email", async t => {
  const payloads = [];
  t.mock.method(globalThis, "fetch", async (_url, options) => {
    payloads.push(JSON.parse(options.body));
    return Response.json({ id: "synthetic" });
  });
  const config = {
    MEMBERS_EMAIL_ENABLED: "true", MEMBERS_RESEND_DOMAIN_VERIFIED: "true",
    MEMBERS_RESEND_API_KEY: "re_synthetic_only", MEMBERS_RESEND_FROM: "contato@apogee.community",
  };
  for (const [key, value] of Object.entries(config)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => { if (previous === undefined) delete process.env[key]; else process.env[key] = previous; });
  }
  const { sendMemberMail } = load("lib/members/mail.ts");
  const message = { to: "user@example.test", subject: "Teste", text: "Teste" };
  const unsubscribe = origin + "/recomendacoes/cancelar?token=" + "a".repeat(64);
  await sendMemberMail(message);
  await sendMemberMail({ ...message, unsubscribe });
  assert.equal(payloads[0].headers, undefined);
  assert.deepEqual(payloads[1].headers, {
    "List-Unsubscribe": "<" + unsubscribe + ">",
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  });
});

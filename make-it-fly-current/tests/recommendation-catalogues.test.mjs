import assert from "node:assert/strict";
import test from "node:test";
import { heldRepositoryHashes } from "../lib/toolbox/repository-security.mjs";
import { renderToStaticMarkup } from "react-dom/server";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const load = opportunityLoader();
const { EMPTY_RADAR_PREFERENCES } = load("lib/opportunities/radar-preferences.ts");
const { catalogueAffinity } = load("lib/recommendations/affinity.ts");
const { catalogueCandidates } = load("lib/recommendations/catalogues.ts");
const preferences = fields => ({ ...EMPTY_RADAR_PREFERENCES, ...fields });
const data = { source: "tool", title: "Painel", category: "github-dados-e-apresentacoes" };
const offer = { source: "benefit", id: "github-education-datacamp", category: "aprendizagem", audience: "estudantes" };

test("interest and profile set the tier once, with small course, work and education refinements", () => {
  const score = fields => catalogueAffinity(preferences(fields))(data);
  assert.equal(score({ interests: ["dados"] }).score, 20);
  assert.equal(score({ profiles: ["researcher"] }).score, 10);
  assert.equal(score({ profiles: ["researcher"] }).canNotify, false);
  assert.equal(score({ interests: ["dados"], profiles: ["researcher", "tech"] }).score, 30);
  const fields = { interests: ["dados"], profiles: ["student", "tech"], stage: "undergraduate",
    course: "Estatística", workArea: "technology", employer: "Empresa privada" };
  const result = catalogueAffinity(preferences(fields))(offer);
  assert.equal(result.score, 36);
  assert.equal(result.checkRequirements, true);
  assert.equal(result.canNotify, false);
  assert.match(result.reason, /Dados.*Estudante/);
  assert.doesNotMatch(result.reason, /Estatística|Empresa privada/);
  assert.equal(score(fields).score, 35);
  assert.equal(score(fields).canNotify, true);
  assert.equal(score({ course: fields.course, workArea: fields.workArea }), null);
});

test("exact tasks override broad categories, free text and unknown category names never trigger a suggestion", () => {
  const match = catalogueAffinity(preferences({ interests: ["ia", "dados"], profiles: ["ai"] }));
  assert.equal(match({ ...data, title: "Crie apresentações com slides interativos" }), null);
  assert.equal(match({ ...data, title: "ChatGPT", category: "texto-e-pesquisa" }).score, 30);
  for (const category of ["desconhecida", "constructor", "foto-ia"]) {
    assert.equal(match({ ...data, category, title: "Fotografia com IA para dados" }), null);
  }
  assert.equal(match({ ...offer, audience: "geral" }).score, 20);
});

test("restricted audiences require compatible declarations and never imply verified entitlement", () => {
  const find = (audience, fields) => catalogueAffinity(preferences({ interests: ["dados"], ...fields }))({ ...offer, audience });
  assert.equal(find("estudantes", {}), null);
  assert.equal(find("estudantes", { profiles: ["student"], stage: "graduate" }), null);
  assert.equal(find("estudantes", { stage: "highSchool" }).score, 21);
  assert.equal(find("startups", { profiles: ["builder"] }), null);
  assert.equal(find("startups", { profiles: ["founder"] }).canNotify, false);
  assert.equal(find("startups", { profiles: ["entrepreneur"] }).checkRequirements, true);
  assert.equal(find("organizacoes-sem-fins-lucrativos", { workArea: "public" }), null);
  assert.equal(find("unknown", { profiles: ["admin"] }), null);
});

const publishedAt = "2026-12-15T10:00:00Z";
const availableOffer = { id: "dev", name: "Benefício de exemplo", category: "desenvolvimento",
  audience: "geral", published_at: publishedAt, redemption_url: "https://example.org/privado" };

test("no catalogue read without signals and no toolbox query or private details without access", async () => {
  const queries = [];
  const sql = (parts, ...values) => {
    queries.push({ query: parts.join("?"), values });
    return [availableOffer, { ...availableOffer, id: "legacy", published_at: null },
      { ...availableOffer, id: ".." }, { ...availableOffer, id: "restricted", audience: "estudantes" }];
  };
  assert.deepEqual(await catalogueCandidates(sql, "u1", preferences({}), true), []);
  assert.deepEqual(await catalogueCandidates(sql, "u1", preferences({ interests: ["dados"] }), false, false), []);
  assert.equal(queries.length, 0);
  const result = await catalogueCandidates(sql, "u1", preferences({ interests: ["tecnologia"], profiles: ["tech"] }), false);
  assert.equal(queries.length, 1);
  assert.deepEqual(queries[0].values, ["u1"]);
  assert.match(queries[0].query, /member_benefit_is_available\(b\)/);
  assert.match(queries[0].query, /not exists.*member_benefit_redemption.*r\.user_id=\?.*r\.benefit_id=b\.id/);
  assert.doesNotMatch(queries[0].query, /member_tool|redemption_url|eligibility|evidence|monthly_detail|verified_at/);
  assert.deepEqual(result.map(item => item.publishedAt), [Date.parse(publishedAt), 0]);
  assert.equal(result[0].href, "/membros/beneficios/dev");
  assert.doesNotMatch(JSON.stringify(result), /privado|restricted/);
});

test("tool candidates retain the visibility filter and resolve to an internal card in each section", async () => {
  const tools = [
    { id: "p1", name: "Perspective", category: data.category, url: "https://github.com/perspective-dev/perspective" },
    { id: "s1", name: "Skill de demonstração", category: "skills", url: "https://example.org/skill" },
    { id: "a1", name: "ChatGPT", category: "texto-e-pesquisa", url: "https://chatgpt.com" },
  ];
  const sql = (parts, ...values) => {
    if (!Object.hasOwn(parts, "raw")) {
      assert.deepEqual(parts, [...heldRepositoryHashes]);
      return parts;
    }
    const query = parts.join("?");
    assert.doesNotMatch(query, /member_benefit/);
    if (query.includes("sha256")) {
      assert.match(query, /not in \?/);
      assert.deepEqual(values, [[...heldRepositoryHashes]]);
      return "visibility";
    }
    assert.match(query, /t\.status='published' and c\.status='published'/);
    assert.deepEqual(values, ["visibility"]);
    return [...tools, { ...tools[0], id: "invalid", url: "https://example.org" },
      { ...tools[2], id: "invalid-tool", url: "https://example.invalid/" }]
      .map(tool => ({ ...tool, created_at: new Date(publishedAt) }));
  };
  const result = await catalogueCandidates(sql, "u2", preferences({ interests: ["dados", "ia"] }), true, false);
  assert.equal(result.length, 3);
  assert.match(result[0].title, /dashboards interativos/);
  assert.doesNotMatch(JSON.stringify(result), /https?:\/\//);

  const page = opportunityLoader({
    "next/link": { __esModule: true, default: () => null },
    "@/lib/toolbox/store": { memberToolbox: async category => ({
      member: {}, access: { allowed: true }, categories: [{ slug: category, name: category }],
      tools: tools.filter(tool => tool.category === category).map(tool => ({ ...tool, categorySlug: category })),
    }) },
    "@/components/members/member-workspace": { MemberWorkspace: ({ children }) => children },
    "@/components/members/resource-header": { ResourceHeader: () => null },
    "./repository-prompt": { RepositoryPrompt: () => null },
    "./repository-preview": { RepositoryPreview: () => null },
  })("app/membros/ferramentas/page.tsx").default;
  for (const candidate of result) {
    const url = new URL(candidate.href, "https://example.org");
    assert.equal(url.pathname, "/membros/ferramentas");
    assert.equal(candidate.publishedAt, Date.parse(publishedAt));
    const html = renderToStaticMarkup(await page({ searchParams: Promise.resolve(Object.fromEntries(url.searchParams)) }));
    assert.ok(html.includes(`id="${url.hash.slice(1)}"`));
  }
});

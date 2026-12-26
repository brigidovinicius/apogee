import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { getURLFromRedirectError } from "next/dist/client/components/redirect.js";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const survey = "/pesquisas/out-of-office";
const destination = survey + "?origem=whatsapp#inicio";

function page(route, member = null) {
  const load = opportunityLoader({
    "@/lib/members/dal": { getCurrentMember: async () => member },
    "@/lib/billing/course-store": { COURSE_PATH: "/membros/curso" },
    "@/app/membros/actions": { signIn: async () => ({}), signUp: async () => ({}) },
    "better-auth/client": { createAuthClient: () => ({}) },
  });
  const Page = load(`app/membros/${route}/page.tsx`).default;
  return async params => renderToStaticMarkup(await Page({ searchParams: Promise.resolve(params) }));
}

test("Out of Office offers free signup before asking for a password", async () => {
  const html = await page("entrar")({ next: destination, senha: "redefinida" });
  assert.match(html, /Out of Office/);
  assert.match(html, /respostas ficam vinculadas/);
  assert.match(html, /Criar conta gratuita/);
  assert.ok(html.indexOf("Criar conta gratuita") < html.indexOf('name="email"'));
  assert.ok(html.includes(`href="/membros/cadastro?next=${encodeURIComponent(destination)}"`));
  assert.ok(html.includes(`href="/membros/esqueci-senha?next=${encodeURIComponent(destination)}"`));
  assert.ok(html.includes(`name="next" value="${destination}"`));
  assert.match(html, /Senha redefinida/);
  assert.match(html, /Entrar com Google/);
  assert.match(html, /autoComplete="current-password"/i);
});

test("signup offers Google and email, and returning to login keeps the survey", async () => {
  const html = await page("cadastro")({ next: destination });
  assert.ok(html.includes(`href="/membros/entrar?next=${encodeURIComponent(destination)}"`));
  assert.ok(html.includes(`name="next" value="${destination}"`));
  assert.match(html, /Criar conta com Google/);
  assert.match(html, /name="confirmEmail"/);
  assert.match(html, /autoComplete="new-password"/i);
  assert.doesNotMatch(html, /Já comprei o Radar|consultas por mês|planos/);
});

test("only the exact survey uses this invitation, with safe destinations and session redirects", async () => {
  for (const route of ["entrar", "cadastro"]) {
    const render = page(route);
    for (const next of ["/membros", survey + "-copy", "/pesquisas/codex-florianopolis", "https://example.org" + survey]) {
      assert.doesNotMatch(await render({ next }), /survey-access-title|example\.org/);
    }
    assert.match(await render({ next: survey + "/" }), /survey-access-title/);
    await assert.rejects(page(route, { id: "fixture" })({ next: survey }), error => getURLFromRedirectError(error) === survey);
  }
});

test("Out of Office album uses a dedicated login and free registration with the same return path", async () => {
  const next = "/membros/eventos/out-of-office?origem=convite";
  for (const route of ["entrar", "cadastro"]) {
    const other = route === "entrar" ? "cadastro" : "entrar";
    const html = await page(route)({ next });
    assert.match(html, /Fotos e vídeos/);
    assert.match(html, /Criar conta gratuita/);
    assert.match(html, /com Google/);
    assert.doesNotMatch(html, /Pesquisa|Radar|respostas ficam vinculadas/);
    assert.ok(html.includes(`href="/membros/${other}?next=${encodeURIComponent(next)}"`));
    assert.ok(html.includes(`name="next" value="${next}"`));
    assert.doesNotMatch(await page(route)({ next: "/membros/eventos/out-of-office-extra" }), /Fotos e vídeos/);
  }
});

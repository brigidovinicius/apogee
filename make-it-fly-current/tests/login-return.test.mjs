import assert from "node:assert/strict";
import test from "node:test";
import * as navigation from "next/navigation.js";
import { getRedirectTypeFromError, getURLFromRedirectError } from "next/dist/client/components/redirect.js";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const { safeNextPath } = opportunityLoader()("lib/members/validation.ts");

test("login preserves protected admin and gallery destinations including query and hash", () => {
  for (const path of ["/admin", "/admin/posts", "/admin/usuarios?pagina=2#resultados", "/gerenciar-galeria", "/pesquisas/codex-florianopolis"])
    assert.equal(safeNextPath(path), path);
});

test("allowing admin returns does not allow external origins or lookalike paths", () => {
  for (const path of ["https://evil.example/admin", "//evil.example/admin", "javascript:alert(1)",
    "/administrator", "/admin-external", "/admin/../../loja", "/admin/%2e%2e/login",
    "/admin\\evil", "/gerenciar-galeria-extra", "/gerenciar-galeria/extra"])
    assert.equal(safeNextPath(path), "/membros", path);
});

test("authentication and recovery return destinations cannot loop back to transient forms", () => {
  for (const path of ["/membros/entrar", "/membros/cadastro?next=%2Fmembros%2Fentrar", "/membros/entrar/google/concluir", "/membros/esqueci-senha", "/membros/redefinir-senha?token=private", "/membros/integracoes/mcp/entrar", "/membros/entrar/", "/membros/\ntrilha", "/membros/" + "x".repeat(4096)]) assert.equal(safeNextPath(path), "/membros", path);
  for (const path of ["/membros/suporte", "/membros/beneficios", "/membros/assinatura?next=%2Fmembros%2Fbeneficios"]) assert.equal(safeNextPath(path), path);
});

function loginAction(authenticate) {
  return opportunityLoader({
    "next/headers": { headers: async () => new Headers() },
    // A Server Action defaults to push. Supply that request context here;
    // keep Next's real redirect error so the action's history policy is tested.
    "next/navigation": { ...navigation, redirect: (path, type = navigation.RedirectType.push) => navigation.redirect(path, type) },
    "next/cache": {},
    "@/lib/members/auth": { getAuth: () => ({ api: { signInEmail: authenticate } }) },
    "@/lib/members/dal": { clientIp: async () => "127.0.0.1" },
    "@/lib/members/rate-limit": { consumeRateLimit: async () => true },
    "@/lib/members/forum": {},
    "@/lib/billing/config": {},
    "@/lib/billing/store": {},
  })("app/membros/actions.ts").signIn;
}

test("successful password login replaces the login history entry with the filtered destination", async () => {
  const signIn = loginAction(async () => ({}));
  const form = new FormData();
  form.set("email", "navigation@example.invalid");
  form.set("password", "local-test-password");
  form.set("next", "/membros/oportunidades?categoria=competicoes&busca=Teste+local&pagina=2");
  await assert.rejects(signIn({}, form), error => {
    assert.equal(getURLFromRedirectError(error), "/membros/oportunidades?categoria=competicoes&busca=Teste+local&pagina=2");
    assert.equal(getRedirectTypeFromError(error), "replace");
    return true;
  });
});

test("rejected password login stays on the form without redirecting", async () => {
  const signIn = loginAction(async () => { throw { status: "UNAUTHORIZED", body: { code: "INVALID_EMAIL_OR_PASSWORD" } }; });
  const form = new FormData();
  form.set("email", "navigation@example.invalid");
  form.set("password", "incorrect-password");
  form.set("next", "/admin/posts");
  const result = await signIn({}, form);
  assert.equal(result.message, "E-mail ou senha incorretos.");
});

test("a safe admin return still refuses a signed-in member at the actual admin guard", async () => {
  const { requireAdmin } = opportunityLoader({
    "next/navigation": navigation,
    "@/lib/members/dal": { getCurrentMember: async () => ({ id: "local-member", role: "member" }) },
  })("lib/admin/access.ts");
  await assert.rejects(requireAdmin("/admin/posts"), error => {
    assert.equal(getURLFromRedirectError(error), "/admin/acesso-negado");
    return true;
  });
});

function signupAction(authenticate) {
  return opportunityLoader({
    "next/headers": { headers: async () => new Headers() },
    "next/navigation": { ...navigation, redirect: (path, type = navigation.RedirectType.push) => navigation.redirect(path, type) },
    "next/cache": {},
    "@/lib/members/auth": { getAuth: () => ({ api: { signUpEmail: authenticate } }) },
    "@/lib/members/dal": { clientIp: async () => "127.0.0.1" },
    "@/lib/members/rate-limit": { consumeRateLimit: async () => true },
    "@/lib/members/forum": {},
    "@/lib/members/protection": { supervisedRegistrationEnabled: () => false },
    "@/lib/billing/config": { RADAR_ACCESS_PATH: "/membros/radar/acesso", radarBillingEnabled: () => true, billingConfig: () => ({ livemode: false }) },
    "@/lib/billing/store": { radarPurchaseNeedsVerification: async () => true },
  })("app/membros/actions.ts").signUp;
}

function signupForm(confirmEmail) {
  const form = new FormData();
  for (const [key, value] of Object.entries({ name: "Pessoa Teste", username: "pessoa_teste", email: "buyer@example.test", password: "Synthetic-password-123!", next: "/membros/oportunidades/radar-second" })) form.set(key, value);
  if (confirmEmail !== undefined) form.set("confirmEmail", confirmEmail);
  return form;
}

test("signup blocks a mistyped or missing confirmation before creating an account", async () => {
  let count = 0;
  const signUp = signupAction(async () => { count++; return { user: { id: "buyer" } }; });
  for (const confirmation of ["buyerr@example.test", undefined]) {
    const result = await signUp({}, signupForm(confirmation));
    assert.ok(result.errors.confirmEmail);
    assert.equal(result.values.email, "buyer@example.test");
    assert.equal(result.values.password, undefined);
  }
  assert.equal(count, 0);
});

test("signup awaiting purchase verification preserves the selected opportunity and replaces login history", async () => {
  const signUp = signupAction(async ({ body }) => {
    assert.equal(body.email, "buyer@example.test");
    assert.equal("confirmEmail" in body, false);
    return { user: { id: "buyer" } };
  });
  const form = signupForm(" BUYER@EXAMPLE.TEST ");
  await assert.rejects(signUp({}, form), error => {
    const target = new URL(getURLFromRedirectError(error), "https://apogee.test");
    assert.equal(target.pathname, "/membros/radar/acesso");
    assert.equal(target.searchParams.get("next"), "/membros/oportunidades/radar-second");
    assert.equal(getRedirectTypeFromError(error), "replace");
    return true;
  });
});

test("a signed-in visitor on signup continues to the selected detail instead of the forum", async () => {
  const Page = opportunityLoader({
    "next/navigation": navigation,
    "@/lib/members/dal": { getCurrentMember: async () => ({ id: "member" }) },
    "@/components/members/auth-forms": { SignUpForm: "SignUpForm" },
  })("app/membros/cadastro/page.tsx").default;
  await assert.rejects(Page({ searchParams: Promise.resolve({ next: "/membros/oportunidades/radar-first" }) }), error => {
    assert.equal(getURLFromRedirectError(error), "/membros/oportunidades/radar-first");
    return true;
  });
});

test("Out of Office signup returns straight to the album, even for accounts with Radar steps pending", async t => {
  const key = "APOGEE_RADAR_PROFILE_REQUIRED_FROM";
  const old = process.env[key];
  process.env[key] = "2026-11-30T00:00:00Z";
  t.after(() => { if (old === undefined) delete process.env[key]; else process.env[key] = old; });
  const next = "/membros/eventos/out-of-office";
  const form = signupForm("buyer@example.test");
  form.set("next", next);
  const signUp = signupAction(async ({ body }) => {
    assert.equal(body.callbackURL, next);
    return { user: { id: "member", createdAt: new Date("2026-12-26") } };
  });
  await assert.rejects(signUp({}, form), error => getURLFromRedirectError(error) === next);
});

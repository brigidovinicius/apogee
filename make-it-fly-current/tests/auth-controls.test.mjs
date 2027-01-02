import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { parseFragment } from "parse5";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const load = opportunityLoader({
  "@/lib/members/dal": { getCurrentMember: async () => null },
  "@/lib/billing/course-store": { COURSE_PATH: "/membros/curso" },
  "@/app/membros/actions": { signIn: async () => ({}), signUp: async () => ({}) },
  "@/app/membros/esqueci-senha/actions": { resetPassword: async () => ({}) },
  "better-auth/client": { createAuthClient: () => ({}) },
  "@better-auth/oauth-provider/client": { oauthProviderClient: () => ({}) },
});
const attr = (node, name) => node.attrs?.find(a => a.name === name)?.value;
function elements(node) {
  return [node, ...(node.childNodes ?? []).flatMap(elements)];
}

function verifyLogin(html, href) {
  const nodes = elements(parseFragment(html));
  const password = nodes.find(node => attr(node, "name") === "password");
  const toggle = nodes.find(node => attr(node, "data-ap-auth-action") === "visibility");
  const recovery = nodes.filter(node => attr(node, "href") === href);
  assert.equal(attr(password, "type"), "password");
  assert.equal(attr(password, "autocomplete"), "current-password");
  assert.equal(toggle.parentNode, password.parentNode);
  assert.equal(attr(toggle, "type"), "button");
  assert.equal(attr(toggle, "aria-controls"), attr(password, "id"));
  assert.equal(attr(toggle, "aria-label"), "Mostrar senha");
  assert.equal(recovery.length, 1);
  assert.equal(attr(recovery[0], "data-ap-button"), undefined);
  assert.equal(recovery[0].parentNode.parentNode, password.parentNode.parentNode);
  assert.ok(nodes.indexOf(password) < nodes.indexOf(toggle) && nodes.indexOf(toggle) < nodes.indexOf(recovery[0]));
  const google = nodes.filter(node => attr(node, "data-ap-auth-action") === "google");
  assert.equal(google.length, 1);
  assert.equal(attr(google[0], "type"), "button");
  assert.ok(google[0].childNodes.some(node => node.tagName === "svg"));
  assert.equal(nodes.filter(node => attr(node, "type") === "submit").length, 1);
}

test("member and event sign-in keep the password controls together and preserve the return path", async () => {
  const page = load("app/membros/entrar/page.tsx").default;
  for (const next of ["/membros", "/membros/oportunidades?origem=site#item", "/pesquisas/out-of-office", "/membros/eventos/out-of-office"]) {
    const html = renderToStaticMarkup(await page({ searchParams: Promise.resolve({ next }) }));
    assert.match(html, /data-ap-auth=""/);
    verifyLogin(html, "/membros/esqueci-senha?next=" + encodeURIComponent(next));
  }
});

test("MCP has the same controls without forwarding the signed OAuth query to recovery", () => {
  const { McpLogin } = load("components/members/mcp-login.tsx");
  verifyLogin(renderToStaticMarkup(createElement(McpLogin)), "/membros/esqueci-senha");
});

test("signup and reset use new-password and each eye targets its own field", () => {
  const { SignUpForm } = load("components/members/auth-forms.tsx");
  const { ResetPasswordForm } = load("components/members/password-recovery-forms.tsx");
  for (const [Form, count] of [[SignUpForm, 1], [ResetPasswordForm, 2]]) {
    const html = renderToStaticMarkup(createElement(Form, { next: "/membros", token: "fixture" }));
    const nodes = elements(parseFragment(html));
    const fields = nodes.filter(node => attr(node, "autocomplete") === "new-password");
    assert.equal(fields.length, count);
    for (const input of fields) {
      const toggle = input.parentNode.childNodes.find(node => attr(node, "data-ap-auth-action") === "visibility");
      assert.equal(attr(toggle, "aria-controls"), attr(input, "id"));
      assert.equal(attr(toggle, "type"), "button");
    }
    assert.doesNotMatch(html, /Esqueci minha senha/);
  }
});

test("a pending invitation offers both entry paths and retains its destination", async () => {
  const page = opportunityLoader({
    "@/lib/members/dal": { getCurrentMember: async () => null },
    "@/lib/members/invitations": { previewInvitation: async () => ({ role: "member", status: "pending" }) },
  })("app/membros/convite/page.tsx").default;
  const html = renderToStaticMarkup(await page({ searchParams: Promise.resolve({ token: "fixture" }) }));
  const next = encodeURIComponent("/membros/convite?token=fixture");
  assert.match(html, /data-ap-auth=""/);
  for (const path of ["entrar", "cadastro"]) {
    assert.ok(html.includes(`href="/membros/${path}?next=${next}"`));
  }
  assert.equal((html.match(/data-ap-button="primary"/g) ?? []).length, 1);
});

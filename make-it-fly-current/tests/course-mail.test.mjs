import { test } from "node:test";
import assert from "node:assert/strict";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

test("a prévia do curso identifica o teste e limita inclusive os e-mails de autenticação", async t => {
  const before = { ...process.env };
  t.after(() => { process.env = before; });
  const to = "student@example.test";
  const mail = opportunityLoader()("lib/members/mail.ts");
  const sent = [];
  t.mock.method(globalThis, "fetch", async (_, request) => {
    sent.push(JSON.parse(request.body));
    return Response.json({ id: "accepted" });
  });
  Object.assign(process.env, {
    MEMBERS_SANDBOX_RECIPIENT: to, MEMBERS_EMAIL_ENABLED: "true", MEMBERS_RESEND_DOMAIN_VERIFIED: "true",
    MEMBERS_RESEND_API_KEY: "re_synthetic_not_a_credential", MEMBERS_RESEND_FROM: "contato@apogee.community",
    STRIPE_MODE: "test", APOGEE_LOCAL_PREVIEW: "1", BETTER_AUTH_URL: "http://127.0.0.1:4381",
  });
  const msg = { to, subject: "Confirme seu e-mail", text: "Abra o link." };
  await mail.sendMemberMail(msg);
  assert.match(sent[0].subject, /TESTE.*sem cobrança real/);
  assert.match(sent[0].text, /sem cobrança real/);
  await assert.rejects(mail.sendMemberMail({ ...msg, to: "other@example.test" }));
  await assert.rejects(mail.sendMemberMailBatch([msg], "disabled"));
  process.env.STRIPE_MODE = "live";
  await assert.rejects(mail.sendMemberMail(msg));
  process.env.STRIPE_MODE = "test";
  process.env.BETTER_AUTH_URL = "https://example.test";
  await assert.rejects(mail.sendMemberMail(msg));
  assert.equal(sent.length, 1);
  delete process.env.MEMBERS_SANDBOX_RECIPIENT;
  await mail.sendMemberMail(msg);
  assert.equal(sent[1].subject, msg.subject);
  assert.equal(sent[1].text, msg.text);
  assert.equal(sent[1].html, undefined);
});

test("o botão anual preserva o link de teste, recusa outro destino e identifica a prévia", async t => {
  const before = { ...process.env };
  t.after(() => { process.env = before; });
  const to = "annual@example.test";
  const origin = "http://127.0.0.1:4381";
  Object.assign(process.env, {
    MEMBERS_SANDBOX_RECIPIENT: to, MEMBERS_EMAIL_ENABLED: "true", MEMBERS_RESEND_DOMAIN_VERIFIED: "true",
    MEMBERS_RESEND_API_KEY: "re_synthetic_not_a_credential", MEMBERS_RESEND_FROM: "contato@apogee.community",
    STRIPE_MODE: "test", APOGEE_LOCAL_PREVIEW: "1", BETTER_AUTH_URL: origin,
  });
  const { sendMemberMail } = opportunityLoader()("lib/members/mail.ts");
  const sent = [];
  t.mock.method(globalThis, "fetch", async (_, request) => {
    sent.push(JSON.parse(request.body));
    return Response.json({ id: "accepted" });
  });
  const annualVerificationUrl = new URL("/api/auth/verify-email?token=example&callbackURL=%2Fmembros%2Fassinatura", origin);
  const message = { to, subject: "Confirme seu e-mail", text: annualVerificationUrl.href, annualVerificationUrl };
  await sendMemberMail(message);
  assert.match(sent[0].html, /sem cobrança real/);
  assert.match(sent[0].html, /background-color:#1a3574.*>Confirmar meu e-mail<\/a>/);
  assert.ok(sent[0].html.includes(`href="${annualVerificationUrl.href.replaceAll("&", "&amp;")}"`));
  assert.ok(sent[0].text.includes(annualVerificationUrl.href));
  for (const url of ["https://example.org/api/auth/verify-email?token=example", "/membros", "/api/auth/verify-email"]) {
    await assert.rejects(sendMemberMail({ ...message, annualVerificationUrl: new URL(url, origin) }), /Link de confirmação inválido/);
  }
  assert.equal(sent.length, 1);
});

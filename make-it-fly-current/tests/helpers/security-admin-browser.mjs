import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";
import { inspectContent } from "../../scripts/security-artifacts.mjs";

const origin = "https://localhost";
const random = () => randomBytes(32).toString("hex");

export async function adminBrowser(t, dir, owner) {
  const { chromium } = createRequire(import.meta.url)(process.env.APOGEE_BROWSER_TEST_MODULE);
  const listener = createServer().listen(0, "127.0.0.1");
  await once(listener, "listening");
  const { port } = listener.address();
  await new Promise(done => listener.close(done));
  const local = "http://127.0.0.1:" + port;
  const markers = { BETTER_AUTH_SECRET: random(), APOGEE_SECURITY_HMAC: random(),
    APPLICATION_EXPORT_TOKEN: random(), STRIPE_WEBHOOK_SECRET: random() };
  const runtime = resolve(".next/standalone");
  const child = spawn(process.execPath, ["server.js"], {
    cwd: runtime, stdio: "ignore", env: {
      PATH: process.env.PATH, PORT: String(port), HOSTNAME: "127.0.0.1", NODE_ENV: "production",
      DATABASE_URL: "postgres:///security_test", PGHOST: dir, PGUSER: "apogee_web_runtime",
      DATABASE_SSL_MODE: "disable", NEXT_TELEMETRY_DISABLED: "1", ...markers,
      APPLICATION_HOSTING_PROVIDER: "caddy", BETTER_AUTH_URL: origin,
    },
  });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const exit = once(child, "exit");
      child.kill("SIGTERM");
      await exit;
    }
  });
  let ready = false;
  for (let i = 0; i < 40 && child.exitCode === null; i++) {
    await sleep(250);
    try {
      const response = await fetch(local + "/", { redirect: "error", signal: AbortSignal.timeout(4000) });
      if (response.ok) { ready = true; break; }
    } catch { /* starting */ }
  }
  assert.ok(ready, "synthetic standalone must start");
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  t.after(() => browser.close());
  const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 390, height: 844 } });
  const failures = new Set();
  let checked = 0;
  const inspect = value => {
    try { inspectContent(value, Object.values(markers)); }
    catch { failures.add("possible secret"); }
  };
  // A secure test origin for the virtual passkey. The only upstream is this test's
  // loopback child. Never follow redirects from the server to a third party.
  const inspectRoute = async route => {
    const req = route.request();
    const url = new URL(req.url());
    inspect(JSON.stringify([req.url(), req.headers(), req.postData()]));
    if (url.origin !== origin) return route.abort();
    const path = url.pathname + url.search;
    const res = await route.fetch({ url: local + path, maxRedirects: 0, headers: {
      ...await req.allHeaders(), "x-apogee-client-ip": "127.0.0.1", "x-forwarded-proto": "https",
      "x-forwarded-host": "localhost",
    } });
    const headers = res.headers();
    inspect(JSON.stringify(headers));
    if (/javascript|text|json|xml/.test(headers["content-type"] || "")) {
      inspect(await res.text());
      checked++;
    }
    if (headers.location?.startsWith(local + "/")) headers.location = origin + headers.location.slice(local.length);
    await route.fulfill({ response: res, headers });
    await res.dispose();
  };
  await context.route("**/*", async route => {
    try {
      await inspectRoute(route);
    } catch {
      // A raw browser error may include cookies or request headers in the CI log.
      failures.add("browser inspection failed");
      await route.abort().catch(() => {});
    }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const device = await context.newCDPSession(page);
  await device.send("WebAuthn.enable");
  await device.send("WebAuthn.addVirtualAuthenticator", { options: {
    protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true,
    isUserVerified: true, automaticPresenceSimulation: true,
  } });
  const visit = async (path, heading, expected = path) => {
    const res = await page.goto(origin + path, { waitUntil: "load" });
    assert.equal(res.status(), 200, "render " + path);
    // Next can redirect after the initial document loads. Inspect the final document.
    await page.waitForURL(url => url.origin === origin && url.pathname === expected, { waitUntil: "load" });
    await page.getByRole("heading", { name: heading, exact: true }).waitFor();
    inspect(await page.content());
    inspect(await page.evaluate(() => JSON.stringify([sessionStorage, localStorage, document.cookie])));
    assert.deepEqual([...failures], []);
  };
  const expectDenied = async () => {
    await visit("/admin/seguranca", "Esta área exige papel administrativo.", "/admin/acesso-negado");
    assert.equal(new URL(page.url()).pathname, "/admin/acesso-negado");
    assert.equal(await page.getByText("Iscas", { exact: true }).count(), 0);
    assert.equal((await owner`select count(*)::int n from apogee_security.verified`)[0].n, 0);
  };
  const post = (path, body) => page.evaluate(async ({ path, body }) => {
    const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body), redirect: "error" });
    return res.status;
  }, { path, body });

  await visit("/membros/entrar", "Entrar");
  const person = { email: "fixture@example.test", name: "Conta Sintética", username: "fixture_test", password: random() };
  const signup = "/api/auth/sign-up/email";
  assert.equal(await post(signup, { ...person, role: "admin" }), 400);
  assert.equal((await owner`select count(*)::int n from "user" where email=${person.email}`)[0].n, 0);
  assert.equal(await post(signup, person), 200, "member registration via Better Auth");
  const [member] = await owner`select id,role from "user" where email=${person.email}`;
  assert.equal(member.role, "member");
  await expectDenied();

  await owner`update "user" set email_verified=true,role='admin' where id=${member.id}`;
  await context.clearCookies();
  assert.equal(await post("/api/auth/sign-in/email", { email: person.email, password: person.password }), 200);
  await visit("/admin/seguranca", "Confirme o acesso administrativo", "/admin/confirmar");
  assert.equal(new URL(page.url()).pathname, "/admin/confirmar");
  assert.equal((await owner`select count(*)::int n from apogee_security.verified`)[0].n, 0);
  const approval = random();
  const digest = createHash("sha256").update(approval).digest("hex");
  await owner`insert into apogee_security.enrollment(member_id,digest,expires_at)
    values (${member.id},${digest},now()+interval '10 minutes')`;
  await page.getByText("Cadastrar uma chave com autorização").click();
  await page.getByLabel("Código de uso único do responsável").fill(approval);
  await page.getByRole("button", { name: "Cadastrar chave" }).click();
  await page.getByText(/Chave cadastrada\. Confirme/).waitFor();
  assert.equal((await owner`select count(*)::int n from apogee_security.enrollment`)[0].n, 0);
  await page.getByRole("button", { name: "Usar chave de acesso" }).click();
  await page.waitForURL(origin + "/admin", { waitUntil: "load" });
  assert.equal((await owner`select count(*)::int n from apogee_security.verified where member_id=${member.id}`)[0].n, 1);
  await page.setViewportSize({ width: 1440, height: 900 });
  await visit("/admin/seguranca", "Segurança");
  await page.getByText("Iscas", { exact: true }).waitFor();
  await owner`update "user" set role='member' where id=${member.id}`;
  await expectDenied();
  inspect(JSON.stringify(await context.storageState()));
  // Stop new requests and finish inspecting outstanding responses before closing the context.
  await page.close();
  await context.unrouteAll({ behavior: "wait" });
  assert.deepEqual([...failures], []);
  assert.ok(checked > 10);
  t.diagnostic("Authenticated flow checked " + checked + " textual responses");
  await context.close();
}

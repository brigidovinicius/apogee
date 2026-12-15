import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";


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
      DATABASE_URL: "postgres:///security_test", PGHOST: dir, PGUSER: "apogee_app",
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
    try { for (const m of Object.values(markers)) assert.ok(!value.includes(m)); }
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
  const addDevice = () => device.send("WebAuthn.addVirtualAuthenticator", { options: {
    protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true,
    isUserVerified: true, automaticPresenceSimulation: true,
  } });
  const firstDevice = await addDevice();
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
  const post = (path, body) => page.evaluate(async ({ path, body }) => {
    const res = await fetch(path, { method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify(body), redirect:"error" });
    return res.status;
  }, { path, body });
  const endpoint="/api/membros/seguranca";
  const setup="/admin/confirmar";
  const screen = async name => {
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if (process.env.APOGEE_SETUP_SHOTS)
      await page.screenshot({path:resolve(process.env.APOGEE_SETUP_SHOTS,name+".png"),fullPage:true});
  };
  await visit("/membros/entrar","Entrar");
  assert.equal(await post(endpoint,{action:"authenticate"}),403);
  for (const n of [1,2]) {
    await context.clearCookies();
    await visit("/membros/entrar","Entrar");
    const email="setup"+n+"@example.test";
    const password=random();
    const person={email,password,name:"Pessoa Teste",username:"contateste"+n};
    assert.equal(await post("/api/auth/sign-up/email",person),200);
    assert.equal(await post(endpoint,{action:"authenticate"}),403);
    const [member]=await owner`update "user" set email_verified=true,role='admin' where email=${email} returning id`;
    await context.clearCookies();
    assert.equal(await post("/api/auth/sign-in/email",{email,password}),200);
    await visit("/admin/cursos","Sua equipe de funcionários IA");
    await visit(setup,"Chaves de acesso");
    await screen(n===1?"chaves-mobile":"chaves-desktop");
    const approval=random();
    const digest=createHash("sha256").update(approval).digest("hex");
    await owner`insert into apogee_security.enrollment(member_id,digest,expires_at)
      values(${member.id},${digest},now()+interval '10 minutes')`;
    assert.equal(await post(endpoint,{action:"register",code:random()}),403);
    await page.getByLabel("Código de uso único do responsável").fill(approval);
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(()=>document.activeElement.textContent),"Cadastrar chave");
    await page.keyboard.press("Enter");
    await page.getByText(/Chave cadastrada\. Agora/).waitFor();
    assert.equal(await post(endpoint,{action:"register",code:approval}),403);
    assert.equal((await owner`select count(*)::int n from apogee_security.enrollment where member_id=${member.id}`)[0].n,0);
    await page.getByRole("button",{name:"Testar chave"}).click();
    await page.getByText(/Chave testada com sucesso/).waitFor();
    assert.equal((await owner`select count(*)::int n from apogee_security.admin_key where member_id=${member.id}
      and tested_at is not null and revoked_at is null`)[0].n,1);
    await screen("chaves-confirmadas-"+n);
    await visit("/admin/cursos","Sua equipe de funcionários IA");
    await visit("/membros/notificacoes","O que você quer acompanhar?");
    if(n===1) {
      await device.send("WebAuthn.removeVirtualAuthenticator", {authenticatorId:firstDevice.authenticatorId});
      await addDevice();
      await page.setViewportSize({width:1440,height:900});
      await page.emulateMedia({colorScheme:"dark"});
    }
  }
  const [total]=await owner`select count(distinct member_id)::int n from apogee_security.admin_key
    where tested_at is not null and revoked_at is null`;
  assert.equal(total.n,2);
  assert.equal((await owner`select count(distinct signature)::int n from apogee_security.key_audit`)[0].n,4);
  await owner`update "user" set role='member' where email='setup2@example.test'`;
  assert.equal(await post(endpoint,{action:"authenticate"}),403);
  assert.equal((await owner`select count(*)::int n from apogee_security.admin_key where revoked_at is null`)[0].n,1);
  await owner`update "user" set email_verified=false where email='setup1@example.test'`;
  await page.close();
  await context.unrouteAll({behavior:"wait"});
  assert.deepEqual([...failures],[]);
  t.diagnostic("Two separate admins and devices verified, old access retained, revocation and signed records checked. Responses: "+checked);
  await context.close();
}

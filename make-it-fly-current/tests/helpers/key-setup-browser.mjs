import { readFileSync } from "node:fs";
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
  const child = spawn(process.execPath, ["--import",new URL("./recovery-test-mail.mjs",import.meta.url).href,"server.js"], {
    cwd: runtime, stdio: "ignore", env: {
      PATH: process.env.PATH, PORT: String(port), HOSTNAME: "127.0.0.1", NODE_ENV: "production",
      DATABASE_URL: "postgres:///security_test", PGHOST: dir, PGUSER: "apogee_app",
      DATABASE_SSL_MODE: "disable", NEXT_TELEMETRY_DISABLED: "1", ...markers,
      APPLICATION_HOSTING_PROVIDER: "caddy", BETTER_AUTH_URL: origin,
      MEMBERS_EMAIL_ENABLED:"true", MEMBERS_RESEND_DOMAIN_VERIFIED:"true",
      MEMBERS_RESEND_API_KEY:"re_synthetic_no_network_recovery_test", MEMBERS_RESEND_FROM:"contato@apogee.community",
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
  let currentDevice = await addDevice();
  let other;
  const notices=()=>readFileSync(resolve(dir,"notices"),"utf8");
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
    // Apply the same two slots to the newly registered browser accounts in this disposable database.
    await owner`delete from apogee_security.key_recovery where member_id=${"seed"+n}`;
    await owner`insert into apogee_security.key_recovery(member_id) values(${member.id})`;
    await context.clearCookies();
    assert.equal(await post("/api/auth/sign-in/email",{email,password}),200);
    await visit("/admin/cursos","Sua equipe de funcionários IA");
    await visit(setup,"Chaves de acesso");
    await screen(n===1?"rec-cadastro-mobile":"rec-cadastro-desktop");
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
    assert.equal(await post(endpoint,{action:"issue"}),403);
    await page.getByRole("button",{name:"Testar chave"}).click();
    await page.getByText(/Chave testada com sucesso/).waitFor();
    assert.equal((await owner`select count(*)::int n from apogee_security.admin_key where member_id=${member.id}
      and tested_at is not null and revoked_at is null`)[0].n,1);
    await screen(n===1?"recuperacao-mobile":"recuperacao-desktop");
    await page.getByRole("button",{name:"Gerar códigos de reserva"}).click();
    const codes=page.locator("section[aria-labelledby='recovery-title'] code");
    await codes.first().waitFor();
    const list=await codes.allTextContents();
    assert.equal(new Set(list).size,5);
    assert.ok(list.every(value=>/^[0-9A-F]{4}(-[0-9A-F]{4}){7}$/.test(value)));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const [staged]=await owner`select staged,active from apogee_security.key_recovery where member_id=${member.id}`;
    assert.ok(staged.staged.every(value=>/^[0-9a-f]{64}$/.test(value)));
    assert.equal(staged.active.length,0);
    await page.getByRole("checkbox",{name:"Guardei a lista em local seguro."}).check();
    await page.getByRole("button",{name:"Ocultar e conferir"}).click();
    await page.getByLabel("Código de confirmação inicial").waitFor();
    assert.equal(await codes.count(),0);
    const stored=await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage,document.cookie,document.body.innerHTML]));
    assert.ok(list.every(value=>!stored.includes(value)));
    assert.equal(await post(endpoint,{action:"confirm",code:list[1]}),403);
    await page.getByLabel("Código de confirmação inicial").fill(list[0]);
    await page.getByRole("button",{name:"Confirmar minha cópia"}).click();
    await page.getByText(/Recuperação configurada/).waitFor();
    assert.equal((await owner`select remaining from apogee_security.recovery_status where member_id=${member.id}`)[0].remaining,4);
    assert.equal(await post(endpoint,{action:"confirm",code:list[0]}),403);
    assert.equal(notices(),n===1?"1 confirmation\n":"1 confirmation\n2 confirmation\n");
    if (n===1) {
      other=list[1];
      await owner`insert into public.session(id,user_id,expires_at,token) values('keep',${member.id},now()+interval '1 day',${random()})`;
    } else {
      await device.send("WebAuthn.removeVirtualAuthenticator",{authenticatorId:currentDevice.authenticatorId});
      currentDevice=await addDevice();
      // Advance the test window so setup and simulated device loss are independent.
      await owner`update rate_limit set last_request=0 where key=${"action:passkey:"+member.id}`;
      await owner`insert into public.session(id,user_id,expires_at,token) values('old',${member.id},now()+interval '1 day',${random()})`;
      await visit(setup,"Chaves de acesso");
      await page.getByRole("button",{name:"Perdi minha chave"}).click();
      await owner`update public.session set created_at=now()-interval '20 minutes' where user_id=${member.id}`;
      assert.equal(await post(endpoint,{action:"replace",code:list[1]}),409);
      await owner`update public.session set created_at=now() where user_id=${member.id}`;
      assert.equal(await post(endpoint,{action:"replace",code:other}),403);
      assert.equal(await post(endpoint,{action:"replace",code:list[0]}),403);
      await page.getByLabel("Código de reserva",{exact:true}).fill(list[1]);
      await page.getByRole("button",{name:"Cadastrar chave substituta"}).click();
      const prove=page.getByRole("button",{name:"Testar e substituir chave"});
      await prove.waitFor();
      assert.equal(await post(endpoint,{action:"replace",code:list[1]}),403);
      const revoked=async()=> (await owner`select count(*)::int n from apogee_security.admin_key
        where member_id=${member.id} and revoked_at is not null`)[0].n;
      const oldSessions=async()=> (await owner`select id from public.session where id in ('old','keep') order by id`).map(x=>x.id);
      assert.equal(await revoked(),0);
      await owner`update apogee_security.key_recovery set recovery_until=now()-interval '1 minute' where member_id=${member.id}`;
      await prove.click();
      await page.getByText(/Não foi possível confirmar a troca/).waitFor();
      await owner`update apogee_security.key_recovery set recovery_until=now()+interval '2 minutes' where member_id=${member.id}`;
      assert.equal(await revoked(),0);
      assert.deepEqual(await oldSessions(),["keep","old"]);
      assert.equal(notices(),"1 confirmation\n2 confirmation\n");
      await visit(setup,"Chaves de acesso");
      await prove.click();
      await page.getByText(/Nova chave testada/).waitFor();
      assert.equal(await revoked(),1);
      assert.deepEqual(await oldSessions(),["keep"]);
      assert.equal(notices(),"1 confirmation\n2 confirmation\n2 replacement\n");
      assert.equal((await owner`select remaining from apogee_security.recovery_status where member_id=${member.id}`)[0].remaining,3);
      assert.equal((await owner`select remaining from apogee_security.recovery_status where member_id<>${member.id}`)[0].remaining,4);
    }
    await visit("/admin/cursos","Sua equipe de funcionários IA");
    await visit("/membros/notificacoes","O que você quer acompanhar?");
    if(n===1) {
      await device.send("WebAuthn.removeVirtualAuthenticator", {authenticatorId:currentDevice.authenticatorId});
      currentDevice=await addDevice();
      await page.setViewportSize({width:1440,height:900});
      await page.emulateMedia({colorScheme:"dark"});
    }
  }
  const [total]=await owner`select count(distinct member_id)::int n from apogee_security.admin_key
    where tested_at is not null and revoked_at is null`;
  assert.equal(total.n,2);
  assert.equal((await owner`select count(distinct signature)::int n from apogee_security.key_audit`)[0].n,7);
  await owner`update "user" set role='member' where email='setup2@example.test'`;
  assert.equal(await post(endpoint,{action:"authenticate"}),403);
  assert.equal((await owner`select count(*)::int n from apogee_security.admin_key where revoked_at is null`)[0].n,1);
  await owner`update "user" set email_verified=false where email='setup1@example.test'`;
  assert.equal((await owner`select count(*)::int n from apogee_security.recovery_status`)[0].n,0);
  await page.close();
  await context.unrouteAll({behavior:"wait"});
  assert.deepEqual([...failures],[]);
  t.diagnostic("Two separate admins and devices verified, old access retained, revocation and signed records checked. Responses: "+checked);
  await context.close();
}

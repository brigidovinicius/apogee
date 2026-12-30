// Local-only authenticated preview. No .env, production DB, real account or mail.
import { createServer as httpServer } from "node:http";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { serializeSignedCookie } from "better-call";
import postgres from "postgres";

const { chromium } = await import(process.env.BEHAVIOR_PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("../", import.meta.url));
const directory = mkdtempSync(path.join(tmpdir(), "apogee-grok-metrics-"));
const pgData = path.join(directory, "data");
const output = path.join(root, "outputs/behavior-validation");
mkdirSync(output, { recursive: true });
const secret = randomBytes(32).toString("hex");
const token = randomBytes(32).toString("hex");
function run(command, args) {
  const result = spawnSync(command, args, { encoding: "utf8", env: { PATH: process.env.PATH, LC_ALL: "C" } });
  if (result.status !== 0) throw Error(`${command} failed: ${result.stderr || result.stdout}`);
}
async function freePort() {
  const server = createServer(); server.listen(0, "127.0.0.1"); await once(server, "listening");
  const port = server.address().port; await new Promise(resolve => server.close(resolve)); return port;
}
const databasePort = await freePort(), webPort = 4381;
const origin = `http://127.0.0.1:${webPort}`;
let pgStarted = false, sql, child, browser;
let serverLog = "";
let fixture;
const reviewCta = process.env.CTA_REVIEW === "1";
try {
  const probe = createServer(); probe.listen(webPort,"127.0.0.1"); await once(probe,"listening"); await new Promise(resolve=>probe.close(resolve));
  run("initdb", ["-D", pgData, "-A", "trust", "-U", "insights_preview", "--no-locale", "--encoding=UTF8"]);
  run("pg_ctl", ["-D", pgData, "-l", path.join(directory, "postgres.log"), "-o", `-k ${directory} -p ${databasePort} -c listen_addresses='127.0.0.1' -c max_connections=12 -c shared_buffers=16MB`, "-w", "start"]);
  pgStarted = true;
  const databaseUrl = `postgres://insights_preview@127.0.0.1:${databasePort}/postgres`;
  sql = postgres(databaseUrl, { ssl: false, max: 1, prepare: false, onnotice() {} });
  const [identity] = await sql`select current_user as role, current_database() as db, inet_server_port() as port`;
  assert.deepEqual({ ...identity }, { role: "insights_preview", db: "postgres", port: databasePort });
  const journal = JSON.parse(readFileSync(path.join(root, "drizzle/meta/_journal.json"), "utf8"));
  for (const entry of journal.entries) await sql.unsafe(readFileSync(path.join(root, `drizzle/${entry.tag}.sql`), "utf8"));
  for (const migration of ["daily","annual-funnel","blog-radar","store-drop","calendar","grok-offer"]) {
    await sql.unsafe(readFileSync(path.join(root, "sql/behavior-" + migration + ".sql"), "utf8"));
  }
  await sql`insert into "user" (id,name,email,email_verified,username,role,adult_declared) values ('insights-preview-admin','Synthetic Preview','preview@example.test',true,'insights_preview','admin',true)`;
  await sql`insert into "session" (id,token,user_id,expires_at) values ('insights-preview-session',${token},'insights-preview-admin',now()+interval '1 hour')`;

  if (reviewCta) {
    for (const migration of ["0032_member_activity","0033_course_purchase","0034_member_notifications","0035_member_team_progress"]) {
      await sql.begin(tx => tx.unsafe(readFileSync(path.join(root, "drizzle", migration + ".sql"), "utf8")));
    }
    await sql.unsafe(readFileSync(path.join(root,"sql/behavior-cta.sql"), "utf8"));
    await sql.unsafe(readFileSync(path.join(root,"sql/member-journey.sql"), "utf8"));
  }
  const site = origin, slug = "sua-equipe-de-funcionarios-ia", link = "https://buy.stripe.com/test_local";
  const routePath = "/produtos/" + slug;
  const mock = path.join(directory, "catalog-fixture.cjs");
  writeFileSync(mock, `
    const https = require("node:https"), http = require("node:http"), assert = require("node:assert/strict");
    const original = https.request;
    https.request = function(options, ...args) {
      if (options?.host !== "api.stripe.com") return original.call(this, options, ...args);
      assert.equal(process.env.STRIPE_MODE, "test");
      assert.equal(process.env.STRIPE_SECRET_KEY, "sk_test_fixture");
      assert.equal(options.method, "GET");
      assert(options.path.startsWith("/v1/payment_links/plink_local"));
      return http.request({ host: "127.0.0.1", port: Number(process.env.CATALOG_PORT), path: "/catalog", method: "GET" }, ...args);
    };
  `);
  const item = {
    id: "plink_local", active: true, livemode: false, url: link, currency: "brl",
    allow_promotion_codes: false, automatic_tax: { enabled: false }, shipping_options: [],
    after_completion: { type: "redirect", redirect: { url: site + "/membros/cursos/" + slug } },
    line_items: { has_more: false, data: [{
      quantity: 1, amount_subtotal: 9700, amount_total: 9700,
      price: {
        id: "price_local", active: true, type: "one_time", currency: "brl", unit_amount: 9700,
        livemode: false, product: { id: "prod_local", active: true, livemode: false },
      },
    }] },
  };
  fixture = httpServer((request, response) => {
    response.setHeader("content-type","application/json");
    response.end(JSON.stringify(item));
  });
  fixture.listen(0, "127.0.0.1");
  await once(fixture,"listening");

  const env = {
    PATH: process.env.PATH, TMPDIR: process.env.TMPDIR, NODE_ENV: "production",
    NODE_OPTIONS: "--max-old-space-size=900 --require=" + mock, CATALOG_PORT: String(fixture.address().port),
    NEXT_TELEMETRY_DISABLED: "1", APPLICATION_HOSTING_PROVIDER: "caddy", APOGEE_LOCAL_PREVIEW: "1",
    APOGEE_BEHAVIOR_ENABLED: "true", APOGEE_GROK_BEHAVIOR_ENABLED: "true",
    APOGEE_CTA_ENABLED: String(reviewCta), APOGEE_MEMBER_JOURNEY_ENABLED: String(reviewCta),
    DATABASE_URL: databaseUrl, DATABASE_SSL_MODE: "disable", BETTER_AUTH_URL: site, BETTER_AUTH_SECRET: secret,
    STRIPE_MODE: "test", STRIPE_SECRET_KEY: "sk_test_fixture", STRIPE_WEBHOOK_SECRET: "whsec_fixture",
    STRIPE_GROK_SALES_ENABLED: "true", STRIPE_GROK_PRODUCT_ID: "prod_local",
    STRIPE_GROK_PRICE_ID: "price_local", STRIPE_GROK_PAYMENT_LINK_ID: "plink_local",
    MEMBERS_EMAIL_ENABLED: "true", MEMBERS_RESEND_API_KEY: "re_fixture_invalid_local",
    MEMBERS_RESEND_DOMAIN_VERIFIED: "true", MEMBERS_RESEND_FROM: "contato@apogee.community",
    MEMBERS_SANDBOX_RECIPIENT: "test@example.invalid",
  };
  child = spawn(process.execPath, [path.join(root, "node_modules/next/dist/bin/next"), "start", "--hostname", "127.0.0.1", "--port", String(webPort)], {
    cwd: root, stdio: ["ignore", "pipe", "pipe"], env,
  });
  child.stdout.on("data", data => { serverLog += data; }); child.stderr.on("data", data => { serverLog += data; });
  for (let attempt = 0; attempt < 150; attempt++) {
    if (child.exitCode !== null) throw Error(`Local preview exited: ${serverLog}`);
    try { if ((await fetch(origin)).ok) break; } catch { /* Our own server is starting. */ }
    if (attempt === 149) throw Error("Preview startup timed out");
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  browser = await chromium.launch({ channel: "chrome", headless: true });
  if (reviewCta) {
    const { testJourney } = await import("./test-cta-journey.mjs");
    await testJourney({ browser, sql, site, secret, token, output, routePath, link });
  } else {
  const history = [], sent = [], errors = [], responses = [];
  const screen = { viewport: { width: 390, height: 844 }, locale: "pt-BR",
    extraHTTPHeaders: { "x-apogee-client-ip": "127.0.0.1" }, reducedMotion: "reduce" };
  async function openContext(signal) {
    const context = await browser.newContext(screen);
    await context.route("**/*", async route => {
      const request = route.request();
      if (request.url() === link) {
        history.push("checkout");
        return route.fulfill({ status: 200, contentType: "text/html", body: "Checkout de teste" });
      }
      if (new URL(request.url()).origin !== site) return route.abort();
      if (request.method() === "POST") {
        if (request.url() !== site + "/api/behavior") return route.abort();
        sent.push({ headers: await request.allHeaders(), events: request.postDataJSON().events });
      }
      return route.continue();
    });
    context.on("response", response => {
      if (response.url() === site + "/api/behavior") responses.push(response.status());
    });
    if (signal) await context.addInitScript(name => {
      Object.defineProperty(navigator, name, { get: () => name === "doNotTrack" ? "1" : true });
      localStorage.setItem("apogee:behavior-choice:v1", "allow");
    }, signal);
    const page = await context.newPage();
    page.setDefaultTimeout(9000);
    page.on("pageerror", error => errors.push(error.message));
    return page;
  }
  const loadPage = page => page.goto(site + routePath + "?email=secret%40example.invalid&utm_source=private#top", { waitUntil: "networkidle" });
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const until = async (ready, label) => {
    for (let i=0; i<120; i++) {
      if (await ready()) return;
      await wait(100);
    }
    assert.fail(label + " " + JSON.stringify({ responses, errors, targets:events().map(e => e.target) }));
  };
  const events = () => sent.flatMap(batch => batch.events);
  const count = (event, target) => events().filter(e => e.event === event && e.target === target).length;
  const pref = "Preferências de medição";
  const press = (p, name) => p.getByRole("button", { name, exact: true }).click();
  for (const signal of ["doNotTrack", "globalPrivacyControl"]) {
    const p = await openContext(signal);
    await loadPage(p);
    await p.getByText("Medição de uso desativada pelo navegador").waitFor();
    await p.locator("#duvidas summary").first().click();
    await wait(1150);
    assert.equal(sent.length, 0);
    await p.context().close();
  }
  console.log("PASS DNT and GPC override an earlier opt-in");
  const p = await openContext();
  await p.context().addCookies([{ name: "synthetic", value: "private", url: site }]);
  await loadPage(p);
  const buy = p.locator("a[data-ap-button=checkout]");
  assert.equal(await buy.count(), 1);
  assert.equal(await p.locator("main > section:last-child#oferta a[data-ap-button=checkout]").count(), 1);
  assert.equal(await p.locator("#duvidas + #oferta [data-grok-price]").count(), 1);
  assert.equal(await buy.getAttribute("href"), link);
  assert.equal((await p.locator("body").innerText()).match(/R\$\s*97,00/g)?.length, 1);
  await p.getByRole("button", { name: "Recusar" }).waitFor();
  for (const width of [320,390,768,1440]) {
    await p.setViewportSize({ width, height: 844 });
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.emulateMedia({ colorScheme: width === 320 || width === 768 ? "dark" : "light" });
    const [b, c, faq] = await Promise.all([buy.boundingBox(), p.locator("[data-measurement-choice]").boundingBox(), p.locator("#duvidas").boundingBox()]);
    assert(b.height >= 44 && b.y > faq.y + faq.height && c.y < faq.y);
    assert(b.x >= 0 && b.x + b.width <= width + 1);
    if (width === 390 || width === 1440) {
      await p.screenshot({ path: path.join(output,"consent-" + width + ".png") });
      await p.locator("#oferta").screenshot({ path: path.join(output,"offer-" + width + ".png"), animations: "disabled" });
      await p.evaluate(() => scrollTo({top:0, behavior:"instant"}));
    }
  }
  await press(p,"Recusar");
  await p.locator("#conteudo summary").first().click();
  await wait(1150);
  assert.equal(sent.length, 0);
  await p.setViewportSize({width:390,height:844});
  await press(p,pref);
  await press(p,"Permitir medição");
  await p.evaluate(() => scrollTo({top:0, behavior:"instant"}));
  await until(() => count("grok_view","hero") > 0, "First permitted batch");
  assert.equal(count("page_view","view"),1);
  assert.equal(count("grok_click","module_agents"),0);
  assert.equal(count("grok_view","buy_header"),0);
  assert.equal(count("grok_view","buy_hero"),0);
  await p.locator("h1").click();
  await p.locator("#equipe button").first().click();
  await p.locator("#equipe button[aria-pressed]").nth(1).click();
  await wait(180);
  await p.locator("#sobre h2").scrollIntoViewIfNeeded();
  await wait(170);
  const moduleToggle = p.locator("#conteudo summary").nth(1);
  await moduleToggle.focus(); await moduleToggle.press("Enter");
  await wait(220);
  const question = p.locator("#duvidas summary").nth(1);
  for (let i=0;i<3;i++) { await question.click(); await wait(100); }
  await p.locator("footer").scrollIntoViewIfNeeded();
  await wait(200);
  await p.locator("[data-grok-price]").scrollIntoViewIfNeeded();
  await wait(180);
  await buy.scrollIntoViewIfNeeded();
  await wait(160);
  await buy.click();
  await p.waitForURL(link);
  // After a redirect Chrome may hide a keepalive response. Verify the committed row.
  await until(async () => {
    const [row] = await sql`select count from apogee_behavior_daily where page='grok_offer' and target='buy_card' and event='grok_click'`;
    return count("grok_click","buy_card") > 0 && Number(row?.count) === 1;
  }, "Checkout persisted");
  assert.equal(history.length, 1);
  for (const [event, target] of [["grok_click","buy_card"],["grok_click","buy_any"],["grok_view","buy_card"],
    ["grok_static","hero"],["grok_view","demo"],["grok_view","offer"],["grok_click","team"],["grok_click","demo"],["grok_click","module_setup"],
    ["grok_click","faq_cost"],["scroll_depth","75"],["grok_view","footer"]]) {
    assert.equal(count(event,target),1,event+"/"+target+" "+JSON.stringify(events().map(e=>e.target)));
  }
  for (const batch of sent) {
    assert(!batch.headers.cookie && !batch.headers.referer);
    assert.equal(batch.headers["x-apogee-measurement"],"allow-v1");
    assert(!/secret|example|private|stripe|utm_|\?|@/.test(JSON.stringify(batch.events)));
    for (const e of batch.events) {
      assert.deepEqual(Object.keys(e).sort(),["device","event","page","target"]);
      assert.equal(e.page,"grok_offer");
      assert.equal(e.device,"mobile");
    }
  }
  assert(responses.length && responses.every(status => status === 202),JSON.stringify(responses));
  const [stored] = await sql`select sum(count)::int as clicks from apogee_behavior_daily where page='grok_offer' and target='buy_card' and event='grok_click'`;
  assert.equal(stored.clicks,1);
  console.log("PASS mobile opt-in, checkout, trusted taps, repeat FAQ, keyboard, PostgreSQL and payload privacy");
  await p.setViewportSize({width:1440,height:1000});
  await loadPage(p);
  await until(() => count("page_view","view") === 2, "Stored permission");
  assert.equal(count("page_view","view"),2);
  const before = sent.length;
  await p.locator("#duvidas summary").last().click();
  await press(p,pref);
  await press(p,"Recusar");
  await wait(1150);
  await p.reload({ waitUntil:"networkidle" });
  await wait(1100);
  assert.equal(sent.length, before);
  assert.deepEqual(errors,[]);
  console.log("PASS revoked consent, dropped pending events and persisted refusal");
  await p.context().close();
  const admin = await openContext();
  const adminUrl = site + "/admin/comportamento";
  await admin.goto(adminUrl, { waitUntil:"networkidle" });
  assert(admin.url().includes("/membros/entrar"));
  const signedCookie = await serializeSignedCookie("better-auth.session_token", token, secret, { path:"/",httpOnly:true,secure:false });
  await admin.context().addCookies([{ name:"better-auth.session_token", value:signedCookie.split(";")[0].slice("better-auth.session_token=".length),url:site }]);
  await admin.goto(adminUrl, { waitUntil:"networkidle" });
  console.log("Admin",new URL(admin.url()).pathname);
  const panel = admin.locator("#grok-bot");
  await panel.waitFor();
  assert.equal(await panel.locator("dd").first().innerText(),"2");
  assert.equal(await panel.locator("table[aria-label='Desempenho dos botões de compra'] tbody tr").count(), 1);
  assert.equal(await admin.getByText("Visualizações do site", { exact: true }).count(), 1);
  const applyScope = async (device, days) => {
    await admin.locator("#acoes select[name=dias]").selectOption(days);
    await admin.locator("#acoes select[name=dispositivo]").selectOption(device);
    await admin.locator("#acoes").getByRole("button", { name: "Ver resultados" }).click();
    await admin.waitForURL(url => url.searchParams.get("dispositivo") === device && url.searchParams.get("dias") === days);
  };
  await applyScope("mobile", "30");
  assert.equal(await panel.locator("dd").first().innerText(),"1");
  assert.equal(await panel.locator("dd").last().innerText(),"100%");
  await applyScope("desktop", "30");
  assert.equal(await panel.locator("dd").last().innerText(),"0%");
  console.log("PASS live panel reads actual local browser counters by device");
  const other = await openContext();
  await other.setViewportSize({width:1440,height:890});
  await loadPage(other);
  await press(other,"Permitir medição");
  const finalButton = other.locator("a[data-ap-button=checkout]");
  assert.equal(await finalButton.count(), 1);
  await other.locator("#duvidas summary").last().focus();
  await other.keyboard.press("Tab");
  assert(await finalButton.evaluate(el => document.activeElement === el && getComputedStyle(el).outlineStyle !== "none"));
  await other.keyboard.press("Enter");
  await other.waitForURL(link);
  await until(async () => {
    const [row] = await sql`select count from apogee_behavior_daily where page='grok_offer' and target='buy_card' and event='grok_click' and device='desktop'`;
    return count("grok_click","buy_card") === 2 && Number(row?.count) === 1;
  }, "Desktop card checkout");
  assert(!events().some(e => ["buy_header", "buy_hero"].includes(e.target)));
  assert.equal(count("grok_click","buy_any"),2);
  assert.equal(history.length,2);
  assert(sent.every(request => !request.headers.cookie && !request.headers.referer));
  await loadPage(other);
  await other.locator("[data-grok-subscriber]").click();
  await until(() => count("grok_click","subscriber") > 0, "Annual access");
  assert.equal(count("grok_click","subscriber"),1);
  assert.equal(count("grok_click","buy_any"),2);
  await other.context().close();
  const afterCheckout = sent.length;
  console.log("PASS final checkout only, desktop keyboard, no retired events and separate subscriber link");
  // Replace only this temporary database with a deterministic example for visual review.
  await sql`delete from apogee_behavior_daily`;
  await admin.reload({ waitUntil:"networkidle" });
  await panel.getByText(/Ainda não há visualizações/).waitFor();
  for (const [device, factor, age] of [["mobile", 1, 1], ["desktop", 2, 10]]) {
    for (const [event, values] of Object.entries({
      page_view: {view: 200},
      grok_view: {hero:198,team:170,demo:140,about:124,contents:115,offer:96,faq:56,footer:31,buy_header:188,buy_hero:194,buy_card:83},
      grok_click: {hero:12,team:68,demo:32,about:25,contents:55,offer:15,faq:35,footer:2,buy_header:4,buy_hero:10,buy_card:15,buy_any:27,subscriber:2,
        module_agents:22,module_setup:43,module_examples:27,faq_delivery:11,faq_cost:26,faq_video:16,faq_coding:5,faq_membership:8,faq_access:6},
      grok_static: {hero:2,team:1,demo:4,about:6,contents:2,offer:12,faq:2},
      scroll_depth: {"25":154,"50":113,"75":84,"100":29},
      engaged_time: {"15s":149,"30s":102,"60s":61},
    })) for (const [target, amount] of Object.entries(values)) {
      await sql`insert into apogee_behavior_daily(day,page,event,target,device,count) values
        ((now() at time zone 'America/Sao_Paulo')::date - ${age}::integer, 'grok_offer', ${event}, ${target}, ${device}, ${amount * factor})`;
    }
  }
  await admin.reload({ waitUntil:"networkidle" });
  await applyScope("all", "7");
  assert.equal(await panel.locator("dd").first().innerText(),"200");
  await applyScope("desktop", "7");
  await panel.getByText(/Ainda não há visualizações/).waitFor();
  await applyScope("all", "30");
  assert.equal(await panel.locator("dd").first().innerText(),"600");
  assert.equal(await panel.locator("dd").last().innerText(),"13,5%");
  await panel.locator("summary").press("Enter");
  assert.equal(await panel.locator("details").getAttribute("open"),"");
  assert.equal(await panel.locator("ul").last().locator("li").first().innerText().then(s=>s.includes("Custos extras")),true);
  // Watermark is local to screenshots; no simulated data or messages ship to visitors.
  await panel.locator("h2").evaluate(h => { h.nextElementSibling.textContent = "Simulação local com dados fictícios · Não representa o tráfego da Apogee"; });
  for (const width of [1440,1024,768,390,320]) {
    await admin.setViewportSize({width,height:1050});
    await wait(130);
    const box = await panel.boundingBox();
    assert(box && box.x >= 0 && box.x + box.width <= width+1,JSON.stringify({width,box}));
    assert(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    if (width === 1440 || width === 390) {
      await panel.locator("h2").click();
      await admin.setViewportSize({width, height: Math.ceil(box.height) + 470});
      await panel.evaluate(el => el.scrollIntoView({block:"center",behavior:"instant"}));
      await wait(190);
      await panel.screenshot({ path:path.join(output,"grok-" + width + ".png"),animations:"disabled" });
    }
  }
  await sql`update "user" set role='member' where id='insights-preview-admin'`;
  await admin.reload({ waitUntil:"networkidle" });
  assert(admin.url().includes("/admin/acesso-negado"));
  assert.equal(sent.length,afterCheckout);
  assert.deepEqual(errors,[]);
  console.log("PASS periods, missing data, ranking, 5 widths, keyboard and admin-only access");
  }
} finally {
  fixture?.close();
  if (browser) await browser.close();
  if (child && child.exitCode === null && child.signalCode === null) { child.kill("SIGTERM"); await once(child, "exit"); }
  if (sql) await sql.end();
  if (pgStarted) run("pg_ctl", ["-D", pgData, "-m", "fast", "-w", "stop"]);
  writeFileSync(path.join(output, "grok-preview.log"), serverLog);
  console.log(`Isolated preview artifact: ${directory}`);
}

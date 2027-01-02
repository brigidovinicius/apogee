// Called with CTA_REVIEW=1 by test-grok-behavior-browser.mjs, using its isolated PostgreSQL and Stripe fixture.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { serializeSignedCookie } from "better-call";

export async function testJourney({ browser, sql, site, secret, token, output, routePath, link }) {
  const member = randomBytes(32).toString("hex");
  await sql`insert into "user" (id,name,email,email_verified,username,role,adult_declared)
    values ('member-demo','Conta de demonstração','demo@example.test',true,'demonstracao','member',true)`;
  await sql`insert into "session" (id,token,user_id,expires_at)
    values ('member-session',${member},'member-demo',now()+interval '1 hour')`;
  await sql`update "user" set can_manage_admins=true where id='insights-preview-admin'`;
  const ctx = await browser.newContext({ viewport:{width:390,height:844}, reducedMotion:"reduce",
    extraHTTPHeaders:{"x-apogee-client-ip":"127.0.0.1"} });
  const errors = [], events = [], visits = [], failures = [];
  const settings = "/membros/notificacoes/preferencias";
  const login = async value => {
    const name = "better-auth.session_token";
    const signed = await serializeSignedCookie(name, value, secret, { path:"/", httpOnly:true, secure:false });
    await ctx.addCookies([{ name, value:signed.split(";")[0].slice(name.length+1), url:site }]);
  };
  await ctx.route("**/*", async route => {
    const req = route.request(), url = new URL(req.url());
    if (url.href === link) return route.fulfill({status:200,body:"Local test"});
    if (url.origin !== site || req.headers()["next-router-prefetch"]) return route.abort();
    if (req.method() === "POST") {
      const headers = await req.allHeaders();
      if (url.pathname === "/api/behavior") {
        assert(!headers.cookie && !headers.referer);
        events.push(...req.postDataJSON().events);
      } else if (url.pathname === "/api/membros/jornada") {
        assert(headers.cookie && !headers.referer);
        visits.push(req.postDataJSON());
      } else if (url.pathname !== settings || !headers["next-action"]) return route.abort();
    }
    return route.continue();
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8500);
  page.on("pageerror",e => errors.push(e.message));
  page.on("response",res => {
    if (res.status()>=400 && ["/api/membros/jornada","/api/behavior"].includes(new URL(res.url()).pathname))
      failures.push([new URL(res.url()).pathname,res.status()]);
  });
  const go = pathname => page.goto(site+pathname,{waitUntil:"domcontentloaded",timeout:18000});
  const wait = ms => new Promise(resolve => setTimeout(resolve,ms));
  const until = async (ready,label) => {
    for (let i=0;i<70;i++) {
      if (await ready()) return;
      await wait(125);
    }
    assert.fail(JSON.stringify({label, errors, failures, location:new URL(page.url()).pathname,
      lastEvents:events.slice(-10),visits:visits.length}));
  };
  const has = (p,e,k) => events.some(v=>v.page===p && v.event===e && v.target===k);
  const total = async () => (await sql`select count(*)::int n from member_journey_reading`)[0].n;
  const screenshot = async (part, name, width) => {
    await page.setViewportSize({width,height:1400});
    await page.emulateMedia({colorScheme:width===390?"light":"dark"});
    await wait(300);
    const box = await part.boundingBox();
    assert(box && box.x>=0 && box.x+box.width<=width+1 && await part.evaluate(el=>el.scrollWidth<=el.clientWidth+1),JSON.stringify(box));
    await page.setViewportSize({width,height:Math.max(1400,Math.ceil(box.height)+400)});
    await part.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
    await wait(200);
    await part.screenshot({path:path.join(output,name+"-"+width+".png"),animations:"disabled"});
  };
  // Slow bundles must not hold the painted hands still or replay the approach.
  const early = await ctx.newPage();
  await early.emulateMedia({ reducedMotion: "no-preference" });
  let release;
  const bundle = new Promise(resolve => { release = resolve; });
  await early.route("**/_next/static/chunks/**", async route => {
    await bundle;
    await route.continue();
  });
  try {
    await early.goto(site + "/", { waitUntil: "commit" });
    await early.waitForFunction(() => document.querySelector("[data-skin]")?.getAnimations()
      .some(animation => animation.id === "apogee-approach" && animation.playState === "finished"));
    assert.equal(await early.locator("[data-creation-journey][data-ready]").count(), 0);
  } finally {
    release();
  }
  await early.locator("[data-creation-journey][data-ready]").waitFor();
  await early.waitForFunction(() => document.querySelector("[data-skin]").style.transform !== "");
  assert(await early.locator("[data-skin]").evaluate(el => new DOMMatrix(getComputedStyle(el).transform).m41 >= -1));
  await early.close();

  await go("/?email=secret%40example.invalid");
  await wait(1150);
  assert.equal(events.length+visits.length,0);
  const decision=page.locator("[data-measurement-choice]");
  await decision.waitFor();
  assert.equal(await decision.count(), 1);
  assert.equal(await page.locator("[aria-labelledby=home-title] [data-measurement-choice]").count(), 0);
  for (const width of [1280,768,320,390]) {
    await page.setViewportSize({width,height:844});
    await wait(180);
    assert(await decision.evaluate(el => {
      const rect = el.getBoundingClientRect();
      return el.scrollWidth <= el.clientWidth + 1 && rect.height <= 60 && Math.abs(rect.bottom - innerHeight) <= 1;
    }));
    const actions = page.locator("[aria-labelledby=home-title] a");
    assert.equal(await actions.count(), 1);
    assert(await actions.evaluateAll(links => links.every(link => {
      const rect = link.getBoundingClientRect();
      return link.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
    })));
    await page.screenshot({path:path.join(output,"home-"+width+".png")});
  }
  const stageTop = async () => (await page.locator("[data-stage]").boundingBox()).y;
  const initialStageTop = await stageTop();
  await decision.locator("summary").press("Enter");
  assert(await decision.locator('a[href="/privacidade"]').isVisible());
  assert.equal(await stageTop(), initialStageTop);
  await decision.locator("summary").press("Enter");
  assert.equal(events.length + visits.length, 0);
  await page.getByRole("button",{name:"Permitir medição"}).click();
  assert.equal(await stageTop(), initialStageTop);
  await page.evaluate(()=>scrollTo({top:0,behavior:"instant"}));
  await until(()=>has("home","cta_view","home_join") && has("home","zone_view","opening"),"Home buttons");
  await page.locator('[aria-labelledby=home-title] a[href="/comunidade#planos"]').press("Enter");
  await page.waitForURL(site+"/comunidade#planos");
  await until(()=>has("home","cta_click","home_join") && has("annual_offer","zone_view","plans"),"Home to plans");
  assert.equal(visits.length,0);
  await go("/comunidade");
  await page.locator('#inicio a[href="#planos"]').click();
  await page.locator("#plano-anual").scrollIntoViewIfNeeded();
  await until(()=>has("annual_offer","zone_pause","annual"),"Visible annual plan for five seconds");
  await go("/loja");
  await page.locator("[data-behavior-action=store_interest]").first().click();
  await until(()=>has("store","cta_click","interest") && has("store","zone_view","waitlist"),"Store dialog");
  await go("/evento-openai");
  await until(()=>has("event_page","reading_start","view"),"Separate event page");
  console.log("PASS anonymous home, keyboard, plans, five-second pause, store dialog and separate event");
  await login(member);
  await go("/");
  await wait(1400);
  assert.equal(visits.length,0);
  await go(settings); await wait(650);
  await page.getByRole("button",{name:"Autorizar jornada vinculada"}).click();
  await page.getByText("Autorização registrada.").waitFor();
  const preference = page.locator("#jornada");
  for (const width of [1280,390]) await screenshot(preference,"preference",width);
  await page.setViewportSize({width:390,height:844});
  await go("/");
  await until(async()=>await total()===1,"First authorized reading");
  await go(routePath+"?token=never-send");
  const cost = page.locator("[data-grok-open=faq_cost]");
  const question = cost.locator("summary");
  await question.press("Enter");
  await wait(1100);
  assert.ok(await cost.locator("p").isVisible());
  assert.equal(await page.locator("dialog[open]").count(), 0);
  assert.ok(await question.evaluate(el => el === document.activeElement));
  await question.click();
  assert.ok(await cost.locator("p").isHidden());
  await question.click();
  await page.locator("#oferta").evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
  await until(()=>has("grok_offer","zone_pause","offer"),"Offer pause");
  await page.locator("a[data-ap-button=checkout]").press("Enter");
  await page.waitForURL(link);
  await until(async()=> (await sql`select 1 from member_journey_reading where page='grok_offer' and 'buy'=any(clicks) and 'offer'=any(pauses)`).length,"Click saved");
  assert.equal(await total(),2);
  assert.equal(events.filter(v=>v.event==="cta_click"&&v.target==="faq_cost").length,1);
  assert(!/never-send|secret|example|\?|@|stripe/.test(JSON.stringify([events,visits])));
  assert.deepEqual(failures,[]);
  console.log("PASS two consent layers, authorized readings, repeated FAQ, mock checkout and no raw content");
  const profile = "/admin/usuarios/perfis/member-demo?aba=jornada";
  await login(token);
  await go(profile);
  await page.getByText("Última leitura registrada").waitFor();
  const details = page.locator("section").filter({has:page.getByText("Última leitura registrada")}).last();
  assert.match(await details.innerText(),/Comprar o curso/);
  assert.equal((await sql`select 1 from member_profile_access where area='journey'`).length,1);
  await details.locator("h2").evaluate(el=>el.textContent="Simulação · Última leitura registrada");
  for(const width of [1280,390]) await screenshot(details,"reading",width);
  await sql`update "user" set can_manage_admins=false where id='insights-preview-admin'`;
  await go(profile);
  assert.doesNotMatch(await page.locator("body").innerText(),/Comprar o curso|Última leitura registrada/);
  // A week of synthetic counts makes the trend readable in the review screenshots.
  // Only the throwaway PostgreSQL fixture receives these rows.
  for (const [i, n] of [56,81,72,92,110,104].entries()) {
    for (const [event, values] of Object.entries({
      reading_start: {view:1}, reading_action: {view:.32},
      zone_view: {opening:.98,creation:.92,resources:.67,integrations:.51,partners:.44,collection:.31,events:.26,footer:.17},
      zone_pause: {opening:.37,creation:.42,resources:.43,integrations:.21,partners:.05,collection:.16,events:.18,footer:.04},
      last_zone: {opening:.17,creation:.08,resources:.19,integrations:.09,partners:.02,collection:.07,events:.11,footer:.11},
      last_quiet: {opening:.08,creation:.07,resources:.12,integrations:.06,partners:.01,collection:.05,events:.06,footer:.07},
      cta_view: {home_join:.74,home_signup:.74,radar:.37,track:.24,codex:.26},
      cta_click: {home_join:.09,home_signup:.12,radar:.05,track:.06,codex:.04},
    })) for (const [target,ratio] of Object.entries(values)) {
      await sql`insert into apogee_behavior_daily(day,page,event,target,device,count)
        values ((now() at time zone 'America/Sao_Paulo')::date - ${6-i}::int,'home',${event},${target},'desktop',${Math.round(n*ratio)})`;
    }
  }
  await go("/admin/comportamento");
  const panel=page.locator("#leituras");
  const filters=page.locator("#acoes");
  await filters.locator("select[name=pagina]").selectOption("home");
  await filters.getByRole("button",{name:"Ver resultados"}).click();
  await page.waitForURL(/pagina=home/);
  await panel.getByText("Comparar planos",{exact:true}).waitFor();
  await filters.locator("select[name=dias]").selectOption("7");
  await filters.getByRole("button",{name:"Ver resultados"}).press("Enter");
  await page.waitForURL(/dias=7/);
  assert.match(await panel.innerText(), /518 leituras em foco/);
  await panel.locator("h2").evaluate(el=>el.textContent="Simulação · Onde a leitura termina");
  for(const width of [1280,390,320]) await screenshot(panel,"cta",width);
  console.log("PASS authorized profile, access log, permission removal, filters, responsive desktop/mobile");
  await login(member);
  await go(settings); await wait(650);
  await page.getByRole("button",{name:"Desativar e apagar histórico"}).click();
  await page.getByText("Autorização retirada e histórico apagado.").waitFor();
  assert.equal(await total(),0);
  await go("/");
  const before = visits.length;
  await wait(1600);
  assert.equal(visits.length,before);
  assert.deepEqual(errors,[]);
  assert.deepEqual(failures,[]);
  await ctx.close();
  console.log("PASS revocation deletes linked readings, aggregate counters remain independent");
}

import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const load = opportunityLoader();
const { readGuideEditorial } = load("lib/deliverables/spacesheep-guide-editorial.ts");
const { readGuideLayout, readCachedGuideLayout } = load("lib/deliverables/spacesheep-guide-layout.ts");
const { createSpacesheepGuideSync } = load("lib/deliverables/spacesheep-guide-sync.ts");
const { spacesheepDocument } = load("components/community/first-deploy/spacesheep-document.ts");
const makeDocument = (lead = "Primeira edição", extra = "") => `<html><body>
  <p data-ss-id="hero-lead">${lead}</p>
  <h2 data-ss-id="title-etapa-1">Defina a primeira versão</h2>
  <p data-ss-id="desc-prd">Escreva o <strong>PRD</strong>.</p>
  <div data-ss-id="box-case"><p>Um exemplo fictício.</p></div>
  <h2 data-ss-id="title-etapa-2">Escolha o caminho</h2>
  <p data-ss-id="lead-comandos">Use a documentação do <a href="https://git-scm.com/downloads/" target="_self" style="color:red">Git</a>.</p>
  <p data-ss-id="para-drizzle-intro">Sobre o Drizzle.</p>
  <p data-ss-id="para-drizzle-safety">Valide as migrações.</p>
  <h2 data-ss-id="title-etapa-3">Valide a entrega</h2>
  <h2 data-ss-id="title-catalogo">Catálogo oficial</h2>
  <p data-ss-id="desc-catalogo">Links oficiais.</p>
  <div id="prompt-text-1">Implemente a primeira versão.<br>Leia o PRD.</div>
  <div id="prompt-text-2">Confira a entrega.</div>
  <script>/* scripts and storage authored outside the slots are ignored */</script>
  ${extra}
</body></html>`;

const makeLayout = (color = "#b9d3ee", extra = "") => `<!doctype html><html><head>
  <style>.comparison { display: grid; gap: 1rem; background: ${color}; } #etapa-1 { margin: 2rem; }</style>
  </head><body>
  <header><span data-ss-id="badge-trail">Apogee</span><h1>Guia do projeto</h1></header>
  <nav data-ss-id="nav-toc"></nav>
  <main>
    <section id="etapa-2"><h2>Infraestrutura</h2><p data-ss-id="desc-infra">Aviso da fonte</p>
      <div data-ss-id="tabs-track"></div><div id="track-next-indicator"></div>
      <button onclick="resumeNext();">Retomar</button><div id="vps-offer"></div><div id="checklist-container"></div>
    </section>
    ${extra}
    <section id="etapa-1"><h2>Primeira versão</h2><div data-ss-id="card-form-prd"><form action="https://example.invalid"></form></div></section>
    <section id="etapa-3"><h2 data-ss-id="title-etapa-3">Valide a entrega</h2><p data-ss-id="desc-valida">Orientação</p>
      <div data-ss-id="card-prompt-1"><div id="prompt-text-1">Implemente a primeira versão</div></div>
      <div data-ss-id="card-prompt-2"><div id="prompt-text-2">Confira a entrega</div></div>
      <div data-ss-id="card-auditoria"></div>
    </section>
    <section id="catalogo"><h2>Catálogo</h2><input id="resource-search"><p id="resource-count"></p><div id="resource-grid"></div></section>
  </main><footer><p data-ss-id="note-footer">localStorage</p></footer>
  <script src="https://example.invalid/tracker.js"></script>
  </body></html>`;

test("the bundled and synced guides share three modules and their handoffs", () => {
  for (const layout of [undefined, readGuideLayout(makeLayout())]) {
    const html = spacesheepDocument(undefined, layout);
    const navigation = html.match(/<div class="guide-modules">([\s\S]*?)<\/div>/)?.[1];
    assert.ok(navigation);
    assert.deepEqual([...navigation.matchAll(/href="(#.*?)"[^>]*>([^<]+)</g)].map(match => match.slice(1)), [
      ["#primeira-versao", "Módulo 1 · Caixa de PRD"],
      ["#infraestrutura", "Módulo 2 · Infraestrutura web"],
      ["#valide-entrega", "Módulo 3 · Como deployar seu projeto"],
    ]);
    assert.match(html, /href="#infraestrutura">Avançar para infraestrutura web/);
    assert.match(html, /git init -b main/);
    assert.match(html, /git remote add origin URL_DO_REPOSITORIO/);
    assert.match(html, /href="#valide-entrega">Avançar para o deploy/);
    assert.match(html, /<h2[^>]+id="validation-title">Como deployar seu projeto<\/h2>/);
    assert.match(html, /docker compose up -d --build --no-deps --wait web/);
    assert.match(html, /restaure a última versão funcional/);
    assert.match(html, /href="#catalogo" class="toc-link"/);
    assert.doesNotMatch(html, /href="#(?:primeira-versao|infraestrutura|valide-entrega)" class="toc-link"/);
  }
});

test("renders the source order, styles, and new sections with only Apogee's interactive controls", () => {
  const source = makeLayout("#07182d", `<section class="comparison" style="padding: 2rem">
    <h2>Custos &amp; autonomia</h2><details><summary>Exemplo</summary><p>Compare os custos.</p></details>
    <a href="#etapa-1">PRD</a><a href="https://git-scm.com/downloads/">Git</a><a href="https://example.invalid">Externo</a>
    <button onclick="alert(1)">Botão da fonte</button><iframe src="https://example.invalid"></iframe>
    <form id="sample"><input name="sensitive"></form><img src="https://example.invalid/pixel.png" onerror="alert(1)">
    <p id="validation-title" data-context="payments" contenteditable="true">Mais contexto</p>
    <span data-apogee-widget="AUDIT"></span>
  </section>`);
  const layout = readGuideLayout(source);
  assert.deepEqual(layout.sections.map(({ id }) => id), ["infraestrutura", "secao-custos-autonomia", "primeira-versao", "valide-entrega", "catalogo"]);
  assert.match(layout.css, /#primeira-versao \{ margin/);
  assert.match(layout.body, /<details><summary>Exemplo/);
  assert.match(layout.body, /href="#primeira-versao">PRD/);
  assert.match(layout.body, /target="_blank" rel="noopener noreferrer">Git/);
  assert.doesNotMatch(layout.body, /example\.invalid|onclick|iframe|<form|<input|<script|contenteditable|data-context|Botão da fonte|localStorage/);
  assert.deepEqual(readCachedGuideLayout(JSON.parse(JSON.stringify(layout))), layout);

  const html = spacesheepDocument(undefined, layout);
  assert.match(html, /class="comparison" style="padding: 2rem"/);
  assert.match(html, /\.comparison \{ display: grid; gap: 1rem; background: #07182d/);
  assert.match(html, /href="#secao-custos-autonomia" class="toc-link">Custos &amp; autonomia/);
  assert.match(html, /form id="prd-form"[^>]*autocomplete="off"/);
  assert.match(html, /Receber pagamentos com Stripe/);
  assert.match(html, /O resumo e o checklist reiniciam ao recarregar ou sair/);
  assert.match(html, /default-src 'none'.*form-action 'none'/);
  assert.doesNotMatch(html, /data-apogee-widget|example\.invalid|localStorage|sessionStorage/);
  assert.equal((html.match(/<script>/g) || []).length, 1);
});

test("upgrades the previous snapshot, then syncs author layout edits without changing the app", async t => {
  const dir = await mkdtemp(join(tmpdir(), "apogee-guide-layout-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const cachePath = join(dir, "editorial.json");
  let version = "version-before";
  let source = makeLayout();
  let time = 0;
  await writeFile(cachePath, JSON.stringify({ version, editorial: readGuideEditorial(makeDocument()) }));
  const fetcher = async input => {
    const url = new URL(input);
    assert.equal(url.hostname, "spacesheep.dev");
    if (url.pathname.endsWith("/versions")) return Response.json({ versions: [{ id: version }] });
    assert.equal(url.searchParams.get("version"), version);
    const path = url.pathname.split("/files/")[1];
    assert.ok(["index.html", "styles/guide.css"].includes(path));
    const content = path === "index.html" ? source : ".comparison { padding: 1rem; }";
    return Response.json({ file: { path, content }, next_offset: "0", version: { id: version } });
  };
  const options = { cachePath, fetcher, now: () => time, warn: () => {} };
  const sync = createSpacesheepGuideSync(options);
  const initial = await sync("test");
  assert.equal(initial.layout.sections.length, 4);
  version = "version-after";
  source = makeLayout("#eef5fc", '<section id="custos"><h2>Custos do projeto</h2><p>Confira o orçamento.</p></section>')
    .replace("</head>", '<link rel="stylesheet" href="./styles/guide.css" media="(max-width: 600px)"><link rel="stylesheet" href="https://example.invalid/third-party.css"></head>');
  assert.equal((await sync("test")).version, "version-before");
  time += 300_000;
  const updated = await sync("test");
  assert.equal(updated.version, "version-after");
  assert.deepEqual(updated.layout.sections[1], { id: "custos", title: "Custos do projeto" });
  assert.match(updated.layout.css, /#eef5fc/);
  assert.match(updated.layout.css, /@media \(max-width: 600px\) \{\n\.comparison \{ padding: 1rem/);
  version = "version-invalid";
  source = makeLayout().replace('id="checklist-container"', "");
  time += 300_000;
  assert.deepEqual((await createSpacesheepGuideSync(options)("test")).layout, updated.layout);
  assert.equal(JSON.parse(await readFile(cachePath, "utf8")).version, "version-after");
});

test("imports editorial blocks only and renders entities and allowed links safely", () => {
  const editorial = readGuideEditorial(makeDocument("Use &lt;exemplo&gt; e <em>confira</em>"));
  assert.equal(editorial.HERO_LEAD, "Use &lt;exemplo&gt; e <em>confira</em>");
  assert.match(editorial.HOSTING_INTRO, /target="_blank" rel="noopener noreferrer"/);
  assert.doesNotMatch(editorial.HOSTING_INTRO, /style=/);
  assert.equal(editorial.PROMPT_1, "Implemente a primeira versão.\nLeia o PRD.");
  assert.equal(Object.keys(editorial).length, 13);
  assert.throws(() => readGuideEditorial(makeDocument('<a href="https://unapproved.invalid">Link</a>')), /unapproved_link/);
  assert.throws(() => readGuideEditorial(makeDocument("Resumo <iframe></iframe>")), /unsupported_element/);
  assert.throws(() => readGuideEditorial(makeDocument("Resumo", '<p data-ss-id="hero-lead">Duplicado</p>')), /missing_or_duplicate_block/);
});

test("refreshes once per interval, uses a pinned paginated file, and falls back to the last good version on restart", async t => {
  const dir = await mkdtemp(join(tmpdir(), "apogee-guide-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const cachePath = join(dir, "editorial.json");
  let time = 0;
  let version = "version-first";
  let content = makeDocument();
  let unavailable = false;
  let calls = 0;
  const warnings = [];
  const fakeKey = "test-token-not-a-secret";
  const fetcher = async (input, options) => {
    calls++;
    const url = new URL(input);
    assert.equal(url.hostname, "spacesheep.dev");
    assert.equal(options.headers.Authorization, `Bearer ${fakeKey}`);
    assert.equal(options.redirect, "error");
    if (unavailable) return Response.json({ message: "upstream response" }, { status: 503 });
    if (url.pathname.endsWith("/versions")) return Response.json({ versions: [{ id: version }] });
    assert.equal(url.searchParams.get("version"), version);
    const offset = url.searchParams.get("offset");
    const next_offset = offset === "0" ? "85" : "0";
    const source = offset === "0" ? content.slice(0, 85) : content.slice(85);
    return Response.json({ version: { id: version }, next_offset, file: { path: "index.html", content: source } });
  };
  const makeSync = () => createSpacesheepGuideSync({ cachePath, fetcher, now: () => time, warn: code => warnings.push(code) });
  const sync = makeSync();
  assert.equal(await sync(undefined), undefined);
  assert.equal(calls, 0);
  const initial = await Promise.all(Array.from({ length: 4 }, () => sync(fakeKey)));
  assert.ok(initial.every(snapshot => snapshot.editorial.HERO_LEAD === "Primeira edição"));
  assert.equal(calls, 3);
  time += 300_000;
  await sync(fakeKey);
  assert.equal(calls, 4);
  version = "version-second";
  content = makeDocument("Segunda edição");
  time += 300_000;
  assert.equal((await sync(fakeKey)).editorial.HERO_LEAD, "Segunda edição");
  version = "version-invalid";
  content = makeDocument("<input>");
  time += 300_000;
  assert.equal((await sync(fakeKey)).version, "version-second");
  unavailable = true;
  assert.equal((await makeSync()(fakeKey)).version, "version-second");
  assert.deepEqual(warnings, ["unsupported_element", "http_503"]);
  assert.doesNotMatch(await readFile(cachePath, "utf8"), /test-token-not-a-secret|upstream response|<script/);
});

test("bundled and synced guides keep the local reading and display fonts, including the standalone build", async () => {
  const faces = [
    ["Public Sans", "public-sans-variable-latin.woff2"],
    ["Apogee Editorial", "apogee-editorial-latin-400.woff2"],
  ];
  const routes = load("next.config.ts").default.outputFileTracingIncludes;
  const layout = readGuideLayout(makeLayout().replace("<style>", "<style>:root { --font-sans: serif; }"));
  for (const [family, file] of faces) {
    const path = "./app/fonts/" + file;
    const bytes = await readFile(new URL("../" + path, import.meta.url));
    assert.equal(bytes.subarray(0, 4).toString(), "wOF2");
    for (const route of ["/admin/trilha/primeiro-deploy", "/membros/trilha/primeiro-deploy"]) {
      assert.ok(routes[route].includes(path), route);
    }
    for (const version of [undefined, layout]) {
      const html = spacesheepDocument(undefined, version);
      assert.ok(html.includes("font-family: '" + family + "'; src: url(data:font/woff2;base64," + bytes.toString("base64") + ")"));
      assert.equal(html.match(/@font-face/g)?.length, 2);
      assert.match(html, /--font-serif: "Apogee Editorial", Georgia, serif;/);
      assert.match(html, /--font-sans: "Public Sans",/);
      if (version) assert.ok(html.indexOf(layout.css) >= 0 && html.indexOf(layout.css) < html.indexOf('id="guide-type"'));
    }
  }
});

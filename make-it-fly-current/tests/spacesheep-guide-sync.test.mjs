import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const load = opportunityLoader();
const { readGuideEditorial } = load("lib/deliverables/spacesheep-guide-editorial.ts");
const { createSpacesheepGuideSync } = load("lib/deliverables/spacesheep-guide-sync.ts");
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

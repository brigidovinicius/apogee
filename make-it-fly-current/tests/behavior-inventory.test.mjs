import test from "node:test";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const load = opportunityLoader();
const inventory = load("contracts/behavior-inventory.json");
const navigation = load("contracts/navigation.json");
const { behaviorPage, GROK_OFFER_PATH } = load("lib/behavior-contract.ts");
const { pages } = load("lib/admin/behavior-scope.ts");

test("every Apogee page model has a reviewed measurement decision and the recorded legacy scope", () => {
  const identities = new Set();
  for (const [id, row] of Object.entries(inventory)) {
    assert.ok([1,2,3,4].includes(row.stage), id);
    assert.match(id, /^P\d{3}$/);
    const identity = row.app + row.path;
    assert.ok(!identities.has(identity), identity);
    identities.add(identity);
    assert.ok(["mínima","detalhada","atalho","operacional","teste"].includes(row.mode));
    if (row.app !== "Apogee" || !Object.hasOwn(navigation, row.path)) continue;
    const path = row.path === "/produtos/[slug]" ? GROK_OFFER_PATH :
      row.path === "/guias/[slug]" ? "/guias/testar-agente-ia" : row.path.replace(/\[[^\]]+\]/g,"radar-exemplo");
    assert.equal(behaviorPage(path,true,true),row.legacy,id);
  }
  for (const path of Object.keys(navigation)) assert.ok(identities.has("Apogee"+path),path);
  assert.deepEqual(new Set(Object.values(inventory).map(r=>r.legacy).filter(Boolean)),new Set(Object.keys(pages)));
  assert.deepEqual([1,2,3,4].map(stage=>Object.values(inventory).filter(r=>r.stage===stage).length),[18,32,35,55]);
});

test("previews, design review, alternate home and admin do not enter the public tracker", () => {
  for (const key of ["P017","P089","P090","P091","P097","P139","P140"]) {
    assert.equal(behaviorPage(inventory[key].path.replace("[screen]","teste"),true,true),null,key);
  }
  const design = readFileSync(new URL("../public/design-system/revisao.html",import.meta.url),"utf8");
  assert.doesNotMatch(design,/api\/behavior|trackBehavior/);
});

test("public, protected and archived shortcuts navigate to their expected destinations",async()=>{
  const exits=[];
  const redirect=to=>exits.push(to);
  const app=opportunityLoader({
    "next/navigation":{redirect,permanentRedirect:redirect},
    "@/lib/admin/access":{requireAdmin:async()=>{}},
    "@/lib/members/validation":{safeNextPath:()=>"/membros"},
  });
  for(const id of ["P083","P084","P087","P088"]) {
    await app("app"+inventory[id].path+"/page.tsx").default({searchParams:Promise.resolve({})});
  }
  assert.deepEqual(exits,["/evento-openai","/membros/entrar?next=%2Fmembros","/admin/radar","/membros/editorial/blog/sugestoes/nova"]);
  const denied=opportunityLoader({
    "next/navigation":{redirect},
    "@/lib/admin/access":{requireAdmin:async()=>{throw Error("denied")}},
  });
  for(const id of ["P087","P088"])await assert.rejects(denied("app"+inventory[id].path+"/page.tsx").default(),/denied/);
  assert.equal(exits.length,4);
  const redirects=await load("next.config.ts").default.redirects();
  for(const [id,dest] of [["P129","/oportunidades"],["P130","/comunidade"],["P131","/comunidade"]])
    assert.equal(redirects.find(r=>r.source===inventory[id].path)?.destination,dest);
  for(const id of ["P085","P086"])assert.match(inventory[id].path,/^\/makeitfly(\/|$)/);
});

test("lesson shortcut never opens unpublished or unauthorized materials",async()=>{
  for(const [allowed,published,status] of [[false,true,403],[true,false,404],[true,true,307]]){
    const lesson=opportunityLoader({
      "@/lib/deliverables/implementation-access":{canOpenChapter:()=>true},
      "@/lib/deliverables/education-tracks":{educationTracks:{implementacao:{href:"/membros/trilha/implementacao"}}},
      "@/lib/deliverables/invoice-package":{invoicePublished:async()=>published},
      "@/lib/deliverables/store":{deliverableMember:async()=>({access:{allowed},member:{role:"member"}})},
    })("app"+inventory.P132.path+"/route.ts");
    const result=await lesson.GET();
    assert.equal(result.status,status);
    assert.equal(result.headers.get("location"),status===307?"/membros/trilha/nota-fiscal/aula":null);
  }
});

test("standalone Radar inventory and redirects match the independent app",{
  skip:!existsSync(new URL("../../radar-academico/contracts/navigation.json",import.meta.url)),
},()=>{
  const radar=load("../radar-academico/contracts/navigation.json");
  assert.deepEqual(new Set(Object.values(inventory).filter(r=>r.app==="Radar").map(r=>r.path)),new Set(Object.keys(radar)));
  const exits=[];
  const app=opportunityLoader({"next/navigation":{redirect:to=>exits.push(to)}});
  app("../radar-academico/src/app/page.tsx").default();
  app("../radar-academico/src/app/oportunidades/[id]/page.tsx").default();
  assert.deepEqual(exits,["https://apogee.community/oportunidades","https://apogee.community/membros/oportunidades"]);
});

test("Next redirects before mounting, and the destination emits a single page view with permission", async t => {
  const { unstable_getResponseFromNextConfig, getRedirectUrl } = await import("next/experimental/testing/server.js");
  const destinations = new Map();
  const nextConfig = load("next.config.ts").default;
  const origin = "https://example.test";
  const resolve = async path => getRedirectUrl(await unstable_getResponseFromNextConfig({ url: origin + path, nextConfig }));
  for (const id of ["P085", "P086", "P129", "P130", "P131"]) {
    const path = inventory[id].path.replace(":path*", "arquivo/edicao");
    const destination = id === "P129" ? "/oportunidades" : "/comunidade";
    const resolved = await resolve(path);
    assert.equal(resolved, origin + destination, id);
    assert.equal(await resolve(destination), null, id);
    destinations.set(id, resolved);
  }
  // Only the resolved page mounts. Exercise its real tracking effect with a fake DOM and no network.
  const globals = {
    window: Object.assign(new EventTarget(), { innerHeight: 800, setInterval: () => 1, clearInterval: () => {} }),
    document: Object.assign(new EventTarget(), { documentElement: { scrollHeight: 800 }, querySelectorAll: () => [] }),
  };
  for (const [key, value] of Object.entries(globals)) {
    const before = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (before) Object.defineProperty(globalThis, key, before);
      else delete globalThis[key];
    });
  }
  let pathname, consent;
  const cleanups = [], emitted = [];
  const { BehaviorTracker } = opportunityLoader({
    react: {
      useSyncExternalStore: () => consent,
      useEffect: fn => { const stop = fn(); if (stop) cleanups.push(stop); },
    },
    "next/navigation": { usePathname: () => pathname },
    "./behavior-client": {
      configureBehavior: () => {}, flushBehavior: () => {},
      trackBehavior: (event, target, page) => emitted.push([event, target, page]),
    },
    "./grok-behavior": {}, "./cta-observer": {},
  })("components/analytics/BehaviorTracker.tsx");
  function mount(url, choice) {
    pathname = new URL(url).pathname;
    consent = choice;
    BehaviorTracker();
    for (const stop of cleanups.splice(0)) stop();
    return emitted.splice(0);
  }
  for (const [id, resolved] of destinations) {
    assert.deepEqual(mount(resolved, "allow"), [["page_view", "view", id === "P129" ? "radar_list" : "annual_offer"]]);
    assert.deepEqual(mount(resolved, "deny"), []);
  }
  for (const id of ["P017", "P089", "P090", "P091", "P097", "P139", "P140"]) {
    assert.deepEqual(mount(origin + inventory[id].path.replace("[screen]", "teste"), "allow"), []);
  }
});

const frozen = new URL("../../docs/medicao/catalogo-publico-v1.csv", import.meta.url);
test("the initial public catalog keeps item keys unique, immutable and separate from the client", {
  skip: !existsSync(new URL("../../docs/medicao", import.meta.url)),
}, () => {
  const source = readFileSync(frozen, "utf8").replaceAll("\r\n", "\n");
  assert.equal(createHash("sha256").update(source).digest("hex"), "5c1d2e48151d696cca3c8debb5573419823429867f5f9d252c85b9ed4ad5484a");
  const addresses = new Set(), codes = new Set();
  const [header, ...lines] = source.trim().split("\n");
  assert.equal(header, "Página;Item;Tipo;Endereço público");
  for (const line of lines) {
    const [id, code, kind, address] = line.split(";");
    const model = inventory[id];
    assert.equal(model.app, "Apogee");
    const url = new URL(address);
    assert.equal(url.origin, "https://www.apogee.community");
    assert.equal(url.origin + url.pathname, address);
    assert.ok(!addresses.has(address), id);
    addresses.add(address);
    if (kind === "Página fixa") {
      assert.equal(code, "");
      assert.equal(url.pathname, model.path);
    } else {
      assert.match(code, /^K\d{4}$/);
      assert.ok(!codes.has(code), code);
      codes.add(code);
      assert.match(url.pathname, /^\/(blog|calendarios|guias|oportunidades)\/[a-z0-9_-]+$/);
      assert.equal(url.pathname.slice(0, url.pathname.lastIndexOf("/")) + "/[slug]", model.path);
    }
  }
  assert.equal(addresses.size, 1171);
  assert.equal(codes.size, 1158);
});

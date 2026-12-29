import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

function albumEnv(t, options) {
  for (const [key, value] of Object.entries({
    APOGEE_WORKSHOP_MEDIA_ENABLED: "true", APOGEE_WORKSHOP_MEDIA_URL: "http://127.0.0.1:8786",
    APOGEE_WORKSHOP_MEDIA_AUDIENCE: "members", APOGEE_WORKSHOP_SELFIE_ENABLED: "true",
    APOGEE_OUT_OF_OFFICE_SELFIE_ENABLED: "false", APOGEE_WORKSHOP_MEDIA_BROWSE: "true",
    ALBUM_SECRET: "synthetic-album-secret-at-least-32",
    ...options,
  })) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  }
}

test("a new member can consent and use the Workshop search while visitors and unconsented searches are denied", async t => {
  const origin = "https://apogee.test";
  const photoId = "1".repeat(32);
  let consent = false;
  albumEnv(t, { MEMBERS_SUPERVISED_REGISTRATION_ENABLED: "true", APOGEE_WORKSHOP_MEDIA_BROWSE: "false" });
  const load = opportunityLoader({
    "better-auth/cookies": { getSessionCookie: headers => headers.get("cookie") },
    "@/lib/members/dal": { getMemberFromHeaders: async headers => headers.get("cookie") ? { id: "new-member" } : null },
    "@/lib/members/mail": { applicationOrigin: () => origin },
  });
  const lookup = load("app/api/eventos/fotos/route.ts");
  const permission = load("app/api/eventos/fotos/consentimento/route.ts");
  const { PHOTO_OPT_IN, SELFIE_CONSENT } = load("lib/eventos/catalogo.ts");
  const realFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = realFetch; });
  globalThis.fetch = async (url, init) => {
    assert.match(url, /^http:\/\/127\.0\.0\.1:8786\//);
    assert.equal(init.headers.get("x-album-member"), "new-member");
    if (url.endsWith("/consent")) {
      if (init.method === "POST") consent = true;
      return Response.json({ granted: consent, indexed: consent });
    }
    assert.ok(url.endsWith("/search"));
    assert.equal(init.headers.get("x-album-consent"), SELFIE_CONSENT);
    return consent ? Response.json({ ids: [photoId] }) : Response.json({ error: "consent_required" }, { status: 403 });
  };

  const request = ({ cookie = true, method = "GET", consentHeader, body, host = origin } = {}) =>
    new Request(origin + "/api/eventos/fotos", {
      method, body, headers: {
        Origin: host, ...(cookie && { Cookie: "test-session=member" }),
        ...(consentHeader && { "X-Apogee-Consent": consentHeader }),
        ...(body && { "Content-Type": "image/jpeg" }),
      },
    });

  assert.equal((await permission.GET(request({ cookie: false }))).status, 403);
  assert.deepEqual(await (await permission.GET(request())).json(), { granted: false, indexed: false });
  assert.equal((await permission.POST(request({ method: "POST", consentHeader: PHOTO_OPT_IN, host: "https://external.test" }))).status, 403);
  assert.equal((await permission.POST(request({ method: "POST" }))).status, 400);
  const search = () => lookup.POST(request({ method: "POST", consentHeader: SELFIE_CONSENT, body: "synthetic-image" }));
  assert.equal((await search()).status, 403);
  assert.deepEqual(await (await permission.POST(request({ method: "POST", consentHeader: PHOTO_OPT_IN }))).json(), { granted: true, indexed: true });
  const response = await search();
  assert.equal(response.status, 200);
  assert.equal((await response.json()).photos[0].id, photoId);
});

test("Out of Office • private photos and saves are scoped to this event, without Workshop search", async t => {
  const origin = "https://apogee.test";
  const id = "a".repeat(32);
  albumEnv(t);
  const load = opportunityLoader({
    "better-auth/cookies": { getSessionCookie: headers => headers.get("cookie") },
    "@/lib/members/dal": { getMemberFromHeaders: async () => ({ id: "member" }) },
    "@/lib/members/mail": { applicationOrigin: () => origin },
  });
  const files = load("app/api/eventos/fotos/[id]/[variant]/route.ts");
  const gallery = load("app/api/eventos/fotos/route.ts");
  const permission = load("app/api/eventos/fotos/consentimento/route.ts");
  const { albumConfig, albumIdentity, readAlbum } = load("lib/eventos/fotos.ts");
  const config = albumConfig("out-of-office");
  const { photoUrl } = load("lib/eventos/catalogo.ts");
  assert.notEqual(albumIdentity(config, "member")["X-Album-Actor"], albumIdentity(albumConfig(), "member")["X-Album-Actor"]);
  const req = (path = "", headers = { cookie: "active", origin }) => new Request(origin + photoUrl(config.slug, path), { headers });
  const params = variant => ({ params: Promise.resolve({ id, variant }) });
  const path = "/" + id;
  const realFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = realFetch; });
  const calls = [];
  globalThis.fetch = async (url, init) => {
    assert.ok(url.startsWith("http://127.0.0.1:8786/out-of-office/"));
    calls.push([url.slice(config.base.length), init.method ?? "GET"]);
    if (url.endsWith("/photos")) return Response.json({ ids: [id], expires: null });
    if (url.includes("/saved")) {
      assert.equal(init.headers.get("X-Album-Actor"), albumIdentity(config, "member")["X-Album-Actor"]);
      return Response.json({ ids: [id] });
    }
    return new Response("test", { headers: { "Content-Type": "image/jpeg" } });
  };
  assert.equal((await files.GET(req(path + "/thumb", {}), params("thumb"))).status, 403);
  assert.equal((await files.GET(req(path + "/download", {}), params("download"))).status, 403);
  assert.equal((await files.PUT(req(path + "/salvar", { cookie: "active", origin: "https://other.test" }), params("salvar"))).status, 403);
  assert.equal((await permission.POST(req("/consentimento"))).status, 404);
  assert.equal((await gallery.POST(req())).status, 404);
  for (const value of ["unknown", "", "out-of-office&evento=other", "..%2Fother"]) {
    assert.equal((await gallery.GET(new Request(origin + "/api/eventos/fotos?evento=" + value))).status, 404);
  }
  assert.deepEqual(calls, []);
  const album = await readAlbum(config);
  assert.equal(album.photos[0].thumbnail, "/api/eventos/fotos/" + id + "/thumb?evento=out-of-office");
  assert.equal(album.photos[0].download, "/api/eventos/fotos/" + id + "/download?evento=out-of-office");
  const download = await files.GET(req(path + "/download"), params("download"));
  assert.equal(download.headers.get("cache-control"), "private, no-store");
  assert.match(download.headers.get("content-disposition"), /out-of-office-/);
  assert.equal((await files.PUT(req(path + "/salvar"), params("salvar"))).status, 200);
  assert.deepEqual((await (await gallery.GET(req())).json()).photos, album.photos);
  assert.equal((await files.DELETE(req(path + "/salvar"), params("salvar"))).status, 200);
  assert.deepEqual(calls, [["/photos","GET"], [path + "/download","GET"], ["/saved" + path,"PUT"], ["/saved","GET"], ["/saved" + path,"DELETE"]]);
  const previous = "b".repeat(32), manual = "c".repeat(32), outside = "d".repeat(32);
  globalThis.fetch = async () => Response.json({
    ids: [manual, id, previous], latest: [id, outside], previous: [previous, id], actor: "private",
  });
  const readSaved = async () => (await (await gallery.GET(req())).json()).photos;
  assert.deepEqual((await readSaved()).map(photo => photo.match), [undefined, undefined, undefined]);
  process.env.APOGEE_OUT_OF_OFFICE_SELFIE_ENABLED = "true";
  const scoped = await readSaved();
  assert.deepEqual(scoped.map(photo => [photo.id, photo.match]), [[manual, undefined], [id, "latest"], [previous, "previous"]]);
  assert.ok(scoped.every(photo => !("actor" in photo)));
  process.env.APOGEE_WORKSHOP_MEDIA_BROWSE = "false";
  assert.equal(albumConfig("out-of-office"), null);
  assert.equal(albumConfig().selfie, true);
});

test("Out of Office • consent, search and withdrawal use only the selected album and member", async t => {
  const origin = "https://apogee.test";
  albumEnv(t, {
    APOGEE_WORKSHOP_MEDIA_AUDIENCE: "allowlist", APOGEE_WORKSHOP_MEDIA_MEMBER_IDS: "member",
    APOGEE_WORKSHOP_SELFIE_ENABLED: "false", APOGEE_OUT_OF_OFFICE_SELFIE_ENABLED: "true",
  });
  const load = opportunityLoader({
    "better-auth/cookies": { getSessionCookie: headers => headers.get("cookie") },
    "@/lib/members/dal": { getMemberFromHeaders: async headers => ({ id: headers.get("cookie") }) },
    "@/lib/members/mail": { applicationOrigin: () => origin },
  });
  const { OUT_OF_OFFICE, WORKSHOP, PHOTO_OPT_IN, SELFIE_CONSENT, photoUrl } = load("lib/eventos/catalogo.ts");
  const { albumConfig, albumIdentity } = load("lib/eventos/fotos.ts");
  const permission = load("app/api/eventos/fotos/consentimento/route.ts");
  const gallery = load("app/api/eventos/fotos/route.ts");
  const config = albumConfig(OUT_OF_OFFICE.slug);
  const actor = albumIdentity(config, "member")["X-Album-Actor"];
  const id = "b".repeat(32);
  const consent = photoUrl(config.slug, "/consentimento");
  const search = photoUrl(config.slug);
  const req = (path, method, optIn, cookie = "member", host = origin) => new Request(origin + path, {
    method, headers: { origin: host, cookie, "Content-Type": "image/jpeg", "X-Apogee-Consent": optIn || "" },
    body: method === "POST" && !path.includes("consentimento") ? "synthetic" : undefined,
  });
  const realFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = realFetch; });
  const calls = [];
  let granted = false;
  let indexed = false;
  globalThis.fetch = async (url, init) => {
    calls.push(url);
    assert.equal(init.headers.get("X-Album-Member"), "member");
    assert.equal(init.headers.get("X-Album-Actor"), actor);
    if (url === config.base + "/consent") {
      assert.equal(init.headers.get("X-Album-Consent"), PHOTO_OPT_IN);
      if (init.method !== "GET") granted = init.method === "POST";
      return Response.json({ granted, indexed: granted && indexed });
    }
    assert.equal(url, config.base + "/search");
    assert.equal(init.headers.get("X-Album-Consent"), SELFIE_CONSENT);
    if (!granted) return Response.json({ error: "consent_required" }, { status: 400 });
    if (!indexed) return Response.json({ error: "not_enrolled" }, { status: 409 });
    return Response.json({ ids: [id] });
  };
  assert.equal(config.selfie, true);
  assert.equal(albumConfig().selfie, false);
  assert.equal(photoUrl(WORKSHOP.slug, "", "validar"), "/api/eventos/fotos?modo=validar");
  assert.equal(consent, "/api/eventos/fotos/consentimento?evento=out-of-office");
  assert.equal((await permission.GET(req(photoUrl(WORKSHOP.slug, "/consentimento"), "GET"))).status, 404);
  assert.equal((await permission.GET(req(consent, "GET", "", ""))).status, 403);
  assert.equal((await permission.POST(req(consent, "POST", PHOTO_OPT_IN, "other"))).status, 403);
  assert.equal((await permission.POST(req(consent, "POST", SELFIE_CONSENT))).status, 400);
  assert.equal((await permission.DELETE(req(consent, "DELETE", "", "member", "https://other.test"))).status, 403);
  assert.equal((await gallery.POST(req(search, "POST", PHOTO_OPT_IN))).status, 400);
  assert.equal((await gallery.POST(req(search, "POST", SELFIE_CONSENT, "member", "https://other.test"))).status, 403);
  for (const suffix of ["&evento=out-of-office", "&modo=validar", "&modo=invalid", "&modo=validar&modo=validar"]) {
    assert.equal((await gallery.POST(req(search + suffix, "POST", SELFIE_CONSENT))).status, 404);
  }
  assert.deepEqual(calls, []);
  const find = () => gallery.POST(req(search, "POST", SELFIE_CONSENT));
  assert.equal((await find()).status, 400);
  assert.deepEqual(await (await permission.POST(req(consent, "POST", PHOTO_OPT_IN))).json(), { granted: true, indexed: false });
  assert.equal((await find()).status, 409);
  indexed = true;
  assert.deepEqual(await (await permission.GET(req(consent, "GET"))).json(), { granted: true, indexed: true });
  const result = await find();
  assert.equal(result.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await result.json(), { photos: [{
    id, thumbnail: photoUrl(config.slug, "/" + id + "/thumb"), download: photoUrl(config.slug, "/" + id + "/download"),
  }] });
  assert.deepEqual(await (await permission.DELETE(req(consent, "DELETE"))).json(), { granted: false, indexed: false });
  assert.equal((await find()).status, 400);
  delete process.env.APOGEE_OUT_OF_OFFICE_SELFIE_ENABLED;
  assert.equal(albumConfig(config.slug).selfie, false);
});

test("camera exceptions are limited to the two private album documents", async () => {
  const load = opportunityLoader();
  const { OUT_OF_OFFICE_PHOTOS, WORKSHOP_MEDIA_PATH } = load("lib/eventos/catalogo.ts");
  const rules = await load("next.config.ts").default.headers();
  const camera = rules.filter(rule => rule.headers.some(header => header.key === "Permissions-Policy" && header.value.includes("camera=(self)")));
  assert.deepEqual(camera.map(rule => rule.source).sort(), [WORKSHOP_MEDIA_PATH, OUT_OF_OFFICE_PHOTOS.href].sort());
});

test("Out of Office • the optional search keeps all photos visible and Workshop management separate", async t => {
  albumEnv(t);
  const load = opportunityLoader({
    "better-auth/cookies": {},
    "next/navigation": {},
    "@/lib/members/dal": { requireSignedInMember: async () => ({ id: "admin", role: "admin" }) },
    "@/components/members/activity-actions": { ActivityActions: () => null },
    "@/components/members/member-workspace": { MemberWorkspace: ({ children }) => children },
  });
  const realFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = realFetch; });
  globalThis.fetch = async () => Response.json({ ids: ["a".repeat(32)], expires: null });
  const page = load("app/membros/eventos/[slug]/page.tsx").default;
  const { OUT_OF_OFFICE, WORKSHOP } = load("lib/eventos/catalogo.ts");
  const render = async slug => renderToStaticMarkup(await page({ params: Promise.resolve({ slug }) }));
  assert.doesNotMatch(await render(OUT_OF_OFFICE.slug), /Encontrar minhas fotos/);
  process.env.APOGEE_OUT_OF_OFFICE_SELFIE_ENABLED = "true";
  const html = await render(OUT_OF_OFFICE.slug);
  assert.match(html, /Encontrar minhas fotos/);
  assert.match(html, /Todas as fotos/);
  assert.match(html, /thumb\?evento=out-of-office/);
  assert.doesNotMatch(html, /Gerenciar marcações autorizadas|Vídeos do evento|<video/);
  assert.doesNotMatch(html, /Solicitar exclusão de fotos ou dados do álbum|mailto:contato@apogee.community\?subject=Excluir/);
  const workshop = await render(WORKSHOP.slug);
  assert.match(workshop, /Gerenciar marcações autorizadas/);
  assert.match(workshop, /Solicitar exclusão de fotos ou dados do álbum/);
});

test("Assistir starts playback in the click handler and only retries muted if sound is blocked", async () => {
  const ref = { current: null };
  const attempts = [];
  const player = {
    muted: false,
    scrollIntoView() {},
    async play() {
      attempts.push(this.muted);
      if (!this.muted) throw new DOMException("Sound blocked", "NotAllowedError");
    },
  };
  const load = opportunityLoader({
    react: { useRef: () => ref, useState: value => [value, () => {}] },
    "react-dom": { flushSync: update => { update(); ref.current = player; } },
  });
  const { VideosDoEvento } = load("components/eventos/videos-do-evento.tsx");
  const tree = VideosDoEvento({ videos: [{ slug: "legendado", title: "V1", duration: "1:08", bytes: 375830844 }] });
  function findButton(node) {
    if (node?.type === "button") return node;
    return [node?.props?.children].flat().filter(Boolean).map(findButton).find(Boolean);
  }
  findButton(tree).props.onClick();
  assert.deepEqual(attempts, [false]);
  await Promise.resolve();
  assert.deepEqual(attempts, [false, true]);
});

test("Out of Office videos require an active session and album on each play, seek and download", async t => {
  albumEnv(t, { APOGEE_WORKSHOP_MEDIA_AUDIENCE: "allowlist", APOGEE_WORKSHOP_MEDIA_MEMBER_IDS: "member" });
  const files = new Map([["legendado",375830844], ["sem-legenda",379973503], ["compilado",586587847], ["sunset-party",207572113]]);
  const previews = new Map([["legendado",16165938], ["sem-legenda",16394048], ["compilado",20959897], ["sunset-party",9059263]]);
  const titles = new Map([
    ["legendado", "Out of Office V1 Com Legenda"],
    ["sem-legenda", "Out of Office V2 Sem legenda"],
    ["compilado", "Out of Office Compilado"],
    ["sunset-party", "Out of Office Sunset Party"],
  ]);
  const { Readable } = await import("node:stream");
  let expired = false;
  const reads = [];
  const streams = [];
  const load = opportunityLoader({
    "better-auth/cookies": { getSessionCookie: headers => headers.get("cookie") },
    "@/lib/members/dal": {
      getMemberFromHeaders: async headers => headers.get("cookie") === "expired" ? null : { id: headers.get("cookie") },
      requireSignedInMember: async (_, options) => { assert.equal(options.allowRadarSetup, true); return { id: "member" }; },
    },
    "@/components/members/activity-actions": {},
    "@/components/members/member-workspace": { MemberWorkspace: ({ children }) => children },
    "node:fs/promises": { lstat: async path => {
      reads.push(path);
      const [, slug, preview] = path.match(/^\/run\/apogee\/out-of-office\/([a-z-]+?)(-720p)?\.mp4$/);
      return { isFile: () => true, size: (preview ? previews : files).get(slug) };
    } },
    "node:fs": { createReadStream: (path, { start, end }) => {
      streams.push(path);
      assert.deepEqual([start, end], [4, 7]);
      return Readable.from([Buffer.from("ftyp")]);
    } },
  });
  const realFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = realFetch; });
  globalThis.fetch = async url => {
    if (url.endsWith("/workshop-codex-community-florianopolis/video")) return new Response("Codex", { headers: { "Content-Type": "video/mp4" } });
    assert.match(url, /\/out-of-office\/photos$/);
    return Response.json({ ids: [], expires: expired ? 1 : null });
  };
  const { GET } = load("app/api/eventos/video/route.ts");
  const url = "https://apogee.test/api/eventos/video";
  const query = "?evento=out-of-office&video=";
  function get(params, cookie = "member", range, method = "GET") {
    return GET(new Request(url + params, { method, headers: { ...(cookie && { cookie }), ...(range && { range }) } }));
  }
  for (const cookie of ["", "expired", "other"]) {
    for (const suffix of ["", "&baixar=1"]) assert.equal((await get(query + "legendado" + suffix, cookie, "bytes=4-7")).status, 403);
  }
  for (const params of ["?video=compilado", "?evento=out-of-office", query + "../outro", query + "legendado&video=compilado", query + "compilado&evento=out-of-office"]) {
    assert.equal((await get(params)).status, 404);
  }
  expired = true;
  assert.equal((await get(query + "legendado")).status, 404);
  assert.equal(reads.length, 0);
  expired = false;
  for (const [slug, size] of files) {
    const r = await get(query + slug + "&baixar=1", "member", null, "HEAD");
    assert.equal(r.headers.get("content-length"), String(size));
    assert.equal(r.headers.get("content-disposition"), `attachment; filename="${titles.get(slug)}.mp4"`);
    assert.equal(r.headers.get("cache-control"), "private, no-store");
    assert.equal(r.body, null);
    const small = await get(query + slug, "member", null, "HEAD");
    assert.equal(small.headers.get("content-length"), String(previews.get(slug)));
    assert.equal(small.headers.get("content-disposition"), `inline; filename="${titles.get(slug)} 720p.mp4"`);
    assert.equal(small.body, null);
    for (const download of [false, true]) {
      const part = await get(query + slug + (download ? "&baixar=1" : ""), "member", "bytes=4-7");
      assert.equal(part.status, 206);
      assert.equal(part.headers.get("content-range"), `bytes 4-7/${download ? size : previews.get(slug)}`);
      assert.equal(part.headers.get("cache-control"), "private, no-store");
      assert.equal(await part.text(), "ftyp");
      assert.equal(streams.at(-1), `/run/apogee/out-of-office/${slug}${download ? "" : "-720p"}.mp4`);
    }
    assert.equal((await get(query + slug, "member", `bytes=${previews.get(slug)}-`)).status, 416);
  }
  assert.equal(streams.length, 8);
  assert.equal((await get(query + "legendado-720p&baixar=1")).status, 404);
  assert.equal(await (await get("")).text(), "Codex");
  const page = load("app/membros/eventos/[slug]/page.tsx").default;
  const html = renderToStaticMarkup(await page({ params: Promise.resolve({ slug: "out-of-office" }) }));
  assert.match(html, /Vídeos do evento \(4\)/);
  assert.match(html, /aria-controls="fotos-do-album"[^>]*>Ver minhas fotos<\/button>.*Vídeos do evento.*id="fotos-do-album"/s);
  assert.match(html, /Assistir 720p · Baixar 4K/);
  assert.doesNotMatch(html, /drive.google.com|<video|\/run\/apogee/);
  assert.deepEqual([...html.matchAll(/<h3[^>]*>([^<]*)<\/h3>/g)].map(match => match[1]), [...titles.values()]);
  for (const [slug, title] of titles) {
    assert.ok(html.includes("video=" + slug + "&amp;baixar=1"));
    assert.ok(html.includes('aria-label="Baixar · ' + title + '"'));
    assert.ok(html.includes('aria-label="Assistir · ' + title + '"'));
  }
  previews.set("legendado", 10);
  assert.equal((await get(query + "legendado")).status, 404);
  assert.equal((await get(query + "legendado&baixar=1", "member", null, "HEAD")).status, 200);
  files.clear();
  assert.equal((await get(query + "compilado")).status, 404);
  assert.equal((await get(query + "legendado")).status, 404);
});

test("Out of Office • asynchronous receipt, progress and acknowledgement are private and tied to the current account", async t => {
  albumEnv(t, { APOGEE_OUT_OF_OFFICE_SELFIE_ENABLED: "true", APOGEE_WORKSHOP_MEDIA_AUDIENCE: "allowlist",
    APOGEE_WORKSHOP_MEDIA_MEMBER_IDS: "member" });
  const origin = "https://apogee.test";
  const load = opportunityLoader({
    "better-auth/cookies": { getSessionCookie: h => h.get("cookie") },
    "@/lib/members/dal": { getMemberFromHeaders: async h => ({ id: h.get("cookie") }) },
    "@/lib/members/mail": { applicationOrigin: () => origin },
    "@/lib/recommendations/inbox": { unreadCount: async () => 2 },
  });
  const search = load("app/api/eventos/fotos/busca/route.ts");
  const gallery = load("app/api/eventos/fotos/route.ts");
  const bell = load("app/api/membros/notificacoes/route.ts");
  const { SELFIE_CONSENT, photoUrl, searchMessage } = load("lib/eventos/catalogo.ts");
  const { albumConfig, albumIdentity } = load("lib/eventos/fotos.ts");
  const config = albumConfig("out-of-office");
  const actor = albumIdentity(config, "member")["X-Album-Actor"];
  const state = { ticket: "f".repeat(32), state: "queued", processed: 0, total: 0, found: 0, added: 0, updated: 1798600000, unread: false };
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push(init.method);
    assert.equal(url, config.base + "/search");
    assert.equal(init.headers.get("X-Album-Member"), "member");
    assert.equal(init.headers.get("X-Album-Actor"), actor);
    if (init.method === "POST") {
      assert.equal(init.headers.get("Prefer"), "respond-async");
      return Response.json(state, { status: 202 });
    }
    if (init.method === "PATCH") {
      assert.equal(init.headers.get("X-Album-Ticket"), state.ticket);
      state.unread = false;
    }
    return Response.json({ ...state, private: "not forwarded" });
  };
  const path = photoUrl(config.slug, "/busca");
  const req = (method, headers = {}, route = path) => new Request(origin + route, {
    method, headers: { origin, cookie: "member", ...headers },
    body: method === "POST" ? "synthetic" : undefined,
  });
  assert.equal((await search.GET(req("GET", { cookie: "" }))).status, 403);
  assert.equal((await search.GET(req("GET", { cookie: "other" }))).status, 403);
  assert.equal((await search.GET(req("GET", {}, path + "&evento=out-of-office"))).status, 404);
  assert.equal((await search.GET(req("GET", {}, "/api/eventos/fotos/busca"))).status, 404);
  assert.equal((await search.PATCH(req("PATCH", { origin: "https://other.test", "x-apogee-ticket": state.ticket }))).status, 403);
  assert.equal((await search.PATCH(req("PATCH"))).status, 403);
  assert.deepEqual(calls, []);
  const receipt = await gallery.POST(req("POST", { "Content-Type": "image/jpeg",
    "X-Apogee-Consent": SELFIE_CONSENT, Prefer: "respond-async" }, photoUrl(config.slug)));
  assert.equal(receipt.status, 202);
  assert.deepEqual(await receipt.json(), { search: state });
  const count = async () => (await bell.POST(req("POST", { "X-Apogee-Notifications": "1" }))).json();
  assert.deepEqual(await count(), { unread: 2, photoPending: true });
  Object.assign(state, { state: "ready", processed: 345, total: 345, found: 5, unread: true });
  const done = await search.GET(req("GET"));
  assert.match(done.headers.get("cache-control"), /no-store/);
  assert.deepEqual(await done.json(), state);
  assert.match(searchMessage(state), /já estavam salvas/);
  assert.deepEqual(await count(), { unread: 3 });
  assert.equal((await search.PATCH(req("PATCH", { "X-Apogee-Ticket": state.ticket }))).status, 200);
  assert.deepEqual(await count(), { unread: 2 });
  state.found = 0;
  assert.match(searchMessage(state), /Não encontramos/);
  state.total = 900;
  assert.equal((await search.GET(req("GET"))).status, 503);
  assert.deepEqual(await count(), { unread: 2 });
});

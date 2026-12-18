import assert from "node:assert/strict";
import test from "node:test";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

test("a new member can consent and use the Workshop search while visitors and unconsented searches are denied", async t => {
  const origin = "https://apogee.test";
  const photoId = "1".repeat(32);
  let consent = false;
  for (const [key, value] of Object.entries({
    APOGEE_WORKSHOP_MEDIA_ENABLED: "true", APOGEE_WORKSHOP_MEDIA_URL: "http://127.0.0.1:8786",
    APOGEE_WORKSHOP_MEDIA_AUDIENCE: "members", APOGEE_WORKSHOP_SELFIE_ENABLED: "true",
    ALBUM_SECRET: "synthetic-album-secret-at-least-32",
    MEMBERS_SUPERVISED_REGISTRATION_ENABLED: "true",
  })) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  }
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
  for (const [key, value] of Object.entries({
    APOGEE_WORKSHOP_MEDIA_ENABLED: "true", APOGEE_WORKSHOP_MEDIA_URL: "http://127.0.0.1:8786",
    APOGEE_WORKSHOP_MEDIA_AUDIENCE: "members", APOGEE_WORKSHOP_SELFIE_ENABLED: "true",
    APOGEE_WORKSHOP_MEDIA_BROWSE: "true", ALBUM_SECRET: "synthetic-album-secret-at-least-32",
  })) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  }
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
  process.env.APOGEE_WORKSHOP_MEDIA_BROWSE = "false";
  assert.equal(albumConfig("out-of-office"), null);
  assert.equal(albumConfig().selfie, true);
});

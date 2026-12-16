import assert from "node:assert/strict";
import test from "node:test";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const origin = "https://www.apogee.community";
const memberRoute = "app/membros/trilha/nota-fiscal/[...arquivo]/route.ts";
const adminRoute = "app/admin/trilha/nota-fiscal/route.ts";
const dal = "@/lib/members/dal";
const bundle = "@/lib/deliverables/invoice-package";
const context = arquivo => ({ params: Promise.resolve({ arquivo }) });

test("invoice lesson and files deny even active subscribers for GET, HEAD and ranges", async () => {
  let reads = 0, signedIn = false, active = false;
  const member = { id: "member", role: "member" };
  const handlers = opportunityLoader({
    [dal]: {
      requireSignedInMember: async next => {
        assert.equal(next, "/membros/trilha/implementacao");
        if (!signedIn) throw Error("SIGN_IN_REQUIRED");
        return member;
      },
      requireMember: async () => member,
    },
    "@/lib/billing/community-store": { communityAccess: async () => ({ active }) },
    "@/lib/members/db": { getSql: () => assert.fail("Unexpected database read") },
    [bundle]: { invoiceAsset: async () => { reads++; return Buffer.from("012345"); } },
  })(memberRoute);
  for (const method of ["GET", "HEAD"]) {
    for (const path of [["aula"], ["content.js"], ["materiais", "sample.csv"], ["media", "clip.mp4"]]) {
      const request = new Request(origin, { method, headers: { range: "bytes=1-3" } });
      const serve = () => handlers[method](request, context(path));
      const before = reads;
      signedIn = false;
      member.role = "member";
      await assert.rejects(serve(), /SIGN_IN_REQUIRED/);
      signedIn = true;
      assert.equal((await serve()).status, 403);
      assert.equal(reads, before);
      const expected = path.at(-1).endsWith(".mp4") ? 206 : 200;
      for (const subscribed of [true, false]) {
        active = subscribed;
        const denied = await serve();
        assert.equal(denied.status, 403);
        assert.match(denied.headers.get("cache-control"), /private, no-store/);
        assert.equal(denied.body, null);
        assert.equal(reads, before);
      }
      member.role = "admin";
      const response = await serve();
      assert.equal(response.status, expected);
      if (path[0] === "materiais") assert.equal(response.headers.get("content-disposition"), "attachment");
      assert.equal(reads, before + 1);
    }
  }
});

test("private lesson supports seeking, isolates browser state and hides unregistered files", async () => {
  let id = "one";
  const entries = new Map([
    ["index.html", Buffer.from("__APOGEE_SCOPE__")],
    ["clip.mp4", Buffer.from("0123456789")],
  ]);
  const { GET, HEAD } = opportunityLoader({
    "@/lib/deliverables/store": { deliverableMember: async () => ({ member: { id, role: "admin" }, access: { allowed: true } }) },
    [bundle]: { invoiceAsset: async key => entries.get(key) },
  })(memberRoute);
  const get = (name, range) => GET(new Request(origin, { headers: range ? { range } : {} }), context([name]));
  const first = await (await get("aula")).text();
  assert.match(first, /^[a-f0-9]{64}$/);
  id = "two";
  assert.notEqual(await (await get("aula")).text(), first);
  for (const name of ["index.html", "aula.zip", "missing.txt"]) assert.equal((await get(name)).status, 404);
  const partial = await get("clip.mp4", "bytes=1-3");
  assert.equal(partial.status, 206);
  assert.equal(partial.headers.get("content-range"), "bytes 1-3/10");
  assert.match(partial.headers.get("cache-control"), /private, no-store/);
  assert.equal(await partial.text(), "123");
  assert.equal(await (await get("clip.mp4", "bytes=-2")).text(), "89");
  assert.equal(await (await get("clip.mp4", "bytes=8-")).text(), "89");
  assert.equal((await get("clip.mp4", "bytes=10-")).status, 416);
  const head = await HEAD(new Request(origin, { method: "HEAD" }), context(["clip.mp4"]));
  assert.equal(head.headers.get("accept-ranges"), "bytes");
  assert.equal(head.body, null);
});

test("changing visibility requires same origin and an administrator", async () => {
  let admin = false;
  let changes = 0;
  const { POST } = opportunityLoader({
    [dal]: { requireAdmin: async () => { if (!admin) throw Error("ADMIN_REQUIRED"); } },
    [bundle]: { PACKAGE_SIZE: 100, unpublishInvoice: async () => { changes++; } },
  })(adminRoute);
  const hide = source => POST(new Request(origin + "/admin/trilha/nota-fiscal", {
    method: "POST", body: new URLSearchParams({ acao: "ocultar" }),
    headers: { host: new URL(origin).host, origin: source, "content-length": "12" },
  }));
  assert.equal((await hide("https://example.org")).status, 403);
  await assert.rejects(hide(origin), /ADMIN_REQUIRED/);
  assert.equal(changes, 0);
  admin = true;
  assert.equal((await hide(origin)).status, 303);
  assert.equal(changes, 1);
});

test("unapproved packages of the correct size cannot reach storage", async () => {
  const { PACKAGE_SIZE, publishInvoice } = opportunityLoader({
    "node:fs/promises": { writeFile: () => assert.fail("unexpected write") },
  })("lib/deliverables/invoice-package.ts");
  assert.equal(await publishInvoice(Buffer.alloc(PACKAGE_SIZE)), false);
});

test("admin upload rejects a different ZIP before writing or replacing any file", async () => {
  const load = opportunityLoader({
    [dal]: { requireAdmin: async () => true },
    "node:fs/promises": {
      writeFile: () => assert.fail("unexpected write"),
      rename: () => assert.fail("unexpected rename"),
      unlink: () => assert.fail("unexpected unlink"),
    },
  });
  const { POST } = load(adminRoute);
  const { PACKAGE_SIZE } = load("lib/deliverables/invoice-package.ts");
  const body = new FormData();
  body.set("acao", "publicar");
  body.set("pacote", new Blob([new Uint8Array(PACKAGE_SIZE)], { type: "application/zip" }), "aula.zip");
  const response = await POST(new Request(origin + "/admin/trilha/nota-fiscal", {
    method: "POST", body, headers: { host: new URL(origin).host, origin },
  }));
  assert.equal(response.status, 303);
  assert.equal(response.headers.get("location"), "/admin/trilha?pacote=invalido#nota-fiscal");
});

test("a prévia da NF só encaminha administradores para a aula publicada", async () => {
  let allowed = false, published = false, checks = 0, role;
  const handlers = opportunityLoader({
    "@/lib/deliverables/store": { deliverableMember: async () => ({ member: { role }, access: { allowed } }) },
    [bundle]: { invoicePublished: async () => { checks++; return published; } },
  })("app/membros/trilha/nota-fiscal/route.ts");
  for (const method of ["GET", "HEAD"]) {
    role = "member";
    allowed = false;
    const before = checks;
    const denied = await handlers[method]();
    assert.equal(denied.status, 403);
    assert.equal(denied.headers.get("location"), null);
    assert.equal(checks, before);
    allowed = true;
    published = true;
    assert.equal((await handlers[method]()).status, 403);
    assert.equal(checks, before);
    role = "admin";
    published = false;
    assert.equal((await handlers[method]()).status, 404);
    published = true;
    const response = await handlers[method]();
    assert.equal(response.status, 307);
    assert.match(response.headers.get("cache-control"), /private, no-store/);
    assert.equal(response.headers.get("location"), "/membros/trilha/nota-fiscal/aula");
  }
});

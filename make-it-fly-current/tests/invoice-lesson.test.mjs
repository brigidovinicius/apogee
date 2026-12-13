import assert from "node:assert/strict";
import test from "node:test";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const origin = "https://www.apogee.community";
const memberRoute = "app/membros/trilha/nota-fiscal/[...arquivo]/route.ts";
const adminRoute = "app/admin/trilha/nota-fiscal/route.ts";
const dal = "@/lib/members/dal";
const bundle = "@/lib/deliverables/invoice-package";
const context = arquivo => ({ params: Promise.resolve({ arquivo }) });

test("member verification precedes every lesson lookup, including HEAD and ranges", async () => {
  let reads = 0;
  const handlers = opportunityLoader({
    [dal]: { requireSignedInMember: async () => { throw Error("SIGN_IN_REQUIRED"); } },
    [bundle]: { invoiceAsset: async () => { reads++; } },
  })(memberRoute);
  for (const method of ["GET", "HEAD"]) {
    for (const path of [["aula"], ["content.js"], ["materiais", "sample.csv"], ["media", "clip.mp4"]]) {
      const request = new Request(origin, { method, headers: { range: "bytes=1-3" } });
      await assert.rejects(handlers[method](request, context(path)), /SIGN_IN_REQUIRED/);
    }
  }
  assert.equal(reads, 0);
});

test("private lesson supports seeking, isolates browser state and hides unregistered files", async () => {
  let id = "one";
  const entries = new Map([
    ["index.html", Buffer.from("__APOGEE_SCOPE__")],
    ["clip.mp4", Buffer.from("0123456789")],
  ]);
  const { GET, HEAD } = opportunityLoader({
    [dal]: { requireSignedInMember: async () => ({ id }) },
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

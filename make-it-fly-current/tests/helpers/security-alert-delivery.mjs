import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { readFileSync, writeFileSync } from "node:fs";
import { request as httpsRequest } from "node:https";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { createForwarder } from "../../scripts/security-forwarder.mjs";
import { opportunityLoader } from "./load-opportunity-module.mjs";

const secret = () => randomBytes(32).toString("hex");

export async function alertDelivery(t, dir, web, forwarder) {
  const key = secret();
  const env = { PATH: process.env.PATH, SECURITY_FORWARD_KEY: key };
  const old = { ...process.env };
  t.after(() => { process.env = old; });
  Object.assign(process.env, {
    APOGEE_SECURITY_MODE: "enforce", APOGEE_SECURITY_HMAC: secret(), APPLICATION_HOSTING_PROVIDER: "caddy",
  });

  writeFileSync(join(dir, "fixture.cnf"), `[req]
distinguished_name=dn
x509_extensions=extensions
prompt=no
[dn]
CN=127.0.0.1
[extensions]
subjectAltName=IP:127.0.0.1
basicConstraints=critical,CA:true
`);
  execFileSync("openssl", ["req", "-x509", "-nodes", "-days", "1", "-newkey", "rsa:2048",
    "-config", "fixture.cnf", "-keyout", "fixture.key", "-out", "fixture.crt"],
  { cwd: dir, env, stdio: "ignore" });
  const ca = readFileSync(join(dir, "fixture.crt"));
  const helper = fileURLToPath(new URL("./alert-loopback.py", import.meta.url));
  const fixture = spawn("python3", ["-IB", helper], {
    cwd: dir, env, stdio: ["pipe", "pipe", "inherit"], timeout: 30000,
  });
  const result = once(fixture, "exit");
  t.after(async () => {
    fixture.stdin.end();
    await result;
  });
  const lines = createInterface({ input: fixture.stdout })[Symbol.asyncIterator]();
  const port = Number((await lines.next()).value);
  assert.ok(port > 0 && port < 65536);
  const url = "https://127.0.0.1:" + port + "/v1/events";
  const send = async (target, options) => {
    assert.equal(options.redirect, "error");
    if (target === "http://web:3000/") {
      assert.equal(options.method, "HEAD");
      return { ok: true };
    }
    assert.equal(target, url);
    assert.doesNotMatch(options.body, /synthetic-private|192\.0\.2\.|private-user/);
    return new Promise((resolve, reject) => {
      const req = httpsRequest(url, { ca, rejectUnauthorized: true, method: options.method,
        signal: options.signal, headers: { ...options.headers, "Content-Length": Buffer.byteLength(options.body) } },
      res => {
        res.resume();
        res.once("end", () => resolve({ status: res.statusCode }));
      });
      req.once("error", reject);
      req.end(options.body);
    });
  };
  const load = opportunityLoader({ "@/lib/members/db": { getSql: () => web } });
  const route = load("app/api/internal/legacy-console/route.ts");
  for (const name of ["legacy-console", ...Array(5).fill("config-denied")]) {
    const req = new Request("https://example.test/api/internal/" + name + "?marker=synthetic-private", {
      headers: { "x-apogee-client-ip": "192.0.2.8", authorization: "synthetic-private" },
    });
    assert.equal((await route.GET(req)).status, 404);
  }
  const depth = async () => (await forwarder`select pending::int from apogee_security.queue_size`)[0].pending;
  assert.equal(await depth(), 6);
  const options = { sql: forwarder, key, url, watchBilling: true, request: send };
  assert.throws(() => createForwarder({ ...options, url: url + "?secret=x" }));
  const wrong = createForwarder({ ...options, key: secret() });
  await assert.rejects(wrong.flush(), /Entrega pendente/);
  assert.equal(await depth(), 6);

  let first = true;
  let clock = Date.now();
  const worker = createForwarder({ ...options, now: () => clock, request: async (target, init) => {
    const response = await send(target, init);
    if (target === url && first) {
      assert.equal(response.status, 204);
      first = false;
      throw Error("lost reply");
    }
    return response;
  } });
  for (let i = 0; i < 60; i++) worker.record(Buffer.from("throttle: 1"));
  worker.record(Buffer.from("adminredirect: 1"));
  await assert.rejects(worker.flush(), /lost reply/);
  assert.equal(await depth(), 6);
  clock += 2000;
  worker.record(Buffer.from("adminredirect: 1"));
  await worker.flush();
  assert.equal(await depth(), 0);
  for (let i = 0; i < 41; i++) worker.record(Buffer.from("throttle: 1"));
  clock += 1000;
  await worker.flush();
  fixture.stdin.end("check\n");
  assert.equal((await lines.next()).value, "ok");
  assert.deepEqual(await result, [0, null]);
  t.diagnostic("Verified loopback HTTPS, 5 primary SMTP messages and one critical backup at 600s");
}

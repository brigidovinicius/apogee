import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

const web = new URL("../", import.meta.url);
const dockerfile = readFileSync(new URL("Dockerfile", web), "utf8");
const cmd = JSON.parse(dockerfile.match(/^CMD (\[.*\])$/m)[1]);
const launch = (env) => spawnSync(process.execPath, [...cmd.slice(1, -1), "-e", 'console.log("started")'], {
  cwd: web, env, encoding: "utf8", timeout: 5000,
});

test("the production image includes the guard before starting the web server", () => {
  assert.deepEqual(cmd, ["node", "--import", "./scripts/validate-auth-env.mjs", "server.js"]);
  assert.match(dockerfile, /^COPY .*\/app\/scripts\/validate-auth-env\.mjs \.\/scripts\/validate-auth-env\.mjs$/m);
});

const origin = "https://members.example.test/check";
const random = randomBytes(32).toString("base64");
for (const [label, secret, extra] of [
  ["missing", ""], ["short", "too-short"], ["repeated", "x".repeat(40)],
  ["url", origin], ["assignment", "APPLICATION_ORIGIN=" + origin],
  ["other setting", "export CONFIG=" + random], ["multiline", random + "\n" + random],
  ["public copy", random, { NEXT_PUBLIC_EXAMPLE: random }],
  ["origin copy", random, { APPLICATION_ORIGIN: random }],
  ["padding with spaces", " ".repeat(32) + "x"],
]) {
  test("web refuses " + label + " without logging the value", () => {
    const result = launch({ BETTER_AUTH_SECRET: secret, ...extra });
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /^BETTER_AUTH_SECRET inválido\.[^\n]+\n$/);
    if (secret) assert.equal(result.stderr.includes(secret), false);
  });
}
test("independent hex and padded base64 values allow startup", () => {
  for (const secret of [random, randomBytes(32).toString("hex"), "A" + randomBytes(30).toString("base64") + "=="]) {
    const result = launch({ BETTER_AUTH_SECRET: secret, BETTER_AUTH_URL: origin });
    assert.equal(result.status, 0);
    assert.equal(result.stdout, "started\n");
    assert.equal(result.stderr, "");
  }
});
test("Docker build excludes private member files and nested environments", () => {
  const rules = readFileSync(new URL(".dockerignore", web), "utf8").split("\n");
  for (const rule of ["**/.env", "**/.env.*", "**/*.env", "**/*.key", "**/*.pem", "**/*.dump",
    "**/*.sql.gz", "infra/membros/backups/", "infra/membros/certs/"]) assert.ok(rules.includes(rule));
});

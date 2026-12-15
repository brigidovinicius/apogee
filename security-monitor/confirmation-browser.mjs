// Browser requests to the reserved fixture origin only reach the local collector.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.APOGEE_BROWSER_TEST_MODULE);

async function run() {
  const { port, token } = JSON.parse(readFileSync(0, "utf8"));
  assert.ok(Number.isInteger(port) && port > 0 && port <= 65535);
  const origin = "https://alerts.example.org";
  const url = origin + "/confirmar";
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({ serviceWorkers: "block" });
    const methods = [];
    await page.route("**/*", async route => {
      const request = route.request();
      const method = request.method();
      if (request.url() !== url || !["GET", "POST"].includes(method)) {
        methods.push("unexpected");
        return route.abort();
      }
      methods.push(method);
      const headers = {};
      if (method === "POST") {
        const actual = request.headers();
        assert.equal(actual.origin, origin);
        assert.ok(!actual.referer || actual.referer === url);
        headers.origin = actual.origin;
        headers["content-type"] = actual["content-type"];
      }
      const response = await fetch("http://127.0.0.1:" + port + "/confirmar", {
        method, headers, body: request.postData() ?? undefined, redirect: "error",
      });
      await route.fulfill({
        status: response.status, headers: Object.fromEntries(response.headers), body: await response.text(),
      });
    });
    await page.goto(url + "#" + token);
    assert.ok(page.url() === url);
    assert.deepEqual(methods, ["GET"]);
    await page.getByRole("button", { name: "Confirmar recebimento" }).click();
    await page.getByText("Recebimento confirmado.").waitFor({ timeout: 5000 });
    assert.deepEqual(methods, ["GET", "POST"]);
  } finally {
    await browser.close();
  }
}

run().catch(() => {
  console.error("A confirmação no navegador falhou.");
  process.exitCode = 1;
});

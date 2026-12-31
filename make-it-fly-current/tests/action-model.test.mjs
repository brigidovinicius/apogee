import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

function setup({ value, allowed = true, fail = false } = {}) {
  const files = new Map();
  const load = opportunityLoader({
    "node:fs/promises": {
      readFile: async file => {
        if (files.has(file)) return files.get(file);
        if (value !== undefined) return value;
        throw Object.assign(new Error(), { code: "ENOENT" });
      },
      mkdir: async () => {},
      writeFile: async (file, model) => {
        if (fail) throw new Error("read only");
        files.set(file, model);
      },
      rename: async (file, target) => {
        files.set(target, files.get(file));
        files.delete(file);
      },
    },
    "@/lib/admin/access": { requireAdmin: async () => {
      if (!allowed) throw new Error("denied");
      return { id: "test" };
    } },
    "next/navigation": { redirect: path => { throw new Error(path); } },
    "next/cache": { revalidatePath: path => assert.equal(path, "/admin/botoes") },
  });
  const api = load("lib/action-model.ts");
  const { applyActionModel } = load("app/admin/botoes/actions.ts");
  const submit = (model, previous = "C") => {
    const form = new FormData();
    form.set("model", model);
    form.set("previous", previous);
    return applyActionModel(form);
  };
  const endpoint = load("app/api/design/botoes/route.ts");
  return { ...api, submit, files, endpoint };
}

test("an absent or invalid setting renders the approved C, never arbitrary markup", async () => {
  for (const value of [undefined, "", "bad", "a", "A>"]) {
    const { readActionModel, withActionModel } = setup({ value });
    assert.equal(await readActionModel(), "C");
    assert.equal(await withActionModel("<html lang='pt'>"), "<html lang='pt'>");
  }
});

test("only admins can save a known model and a stale form does not overwrite it", async () => {
  const blocked = setup({ allowed: false });
  await assert.rejects(blocked.submit("B"), /denied/);
  assert.equal(blocked.files.size, 0);
  const { submit, files, saveActionModel } = setup({ value: "A" });
  await assert.rejects(submit("B"), /estado=atualizado/);
  await assert.rejects(submit("invalid", "A"), /estado=invalido/);
  await assert.rejects(saveActionModel("invalid"), /inválido/);
  assert.equal(files.size, 0);
  await assert.rejects(setup({ fail: true }).submit("A"), /estado=erro/);
});

test("global setting round trips C → A → B → C including sandboxed HTML", async () => {
  const { submit, files, readActionModel, withActionModel, endpoint } = setup();
  assert.deepEqual(Object.keys(endpoint).sort(), ["GET", "dynamic"]);
  assert.equal(endpoint.dynamic, "force-dynamic");
  for (const model of ["A", "B", "C"]) {
    await assert.rejects(submit(model, await readActionModel()), /estado=salvo/);
    assert.equal(await readActionModel(), model);
    assert.equal(files.size, 1);
    const response = await endpoint.GET();
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { model });
    const html = await withActionModel("<!DOCTYPE html><html lang='pt'>");
    assert.ok(model === "C" ? !html.includes("data-ap-action-model") : html.includes('data-ap-action-model="' + model + '"'));
  }
  const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
  assert.match(read("app/layout.tsx"), /data-ap-action-model=\{await readActionModel\(\)\}/);
  assert.match(read("app/admin/botoes/page.tsx"), /await requireAdmin\("\/admin\/botoes"\)/);
  for (const model of ["A", "B", "C"]) {
    assert.ok(read("public/design-system/apogee.css").includes('[data-ap-action-model="' + model + '"]'));
  }
});

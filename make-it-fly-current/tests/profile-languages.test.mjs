import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const {
  EMPTY_RADAR_PREFERENCES, RADAR_LANGUAGES, LANGUAGE_LEVELS, parseMemberProfileAnswers, missingRadarProfileFields,
} = opportunityLoader()("lib/opportunities/radar-preferences.ts");

function answers(levels = {}) {
  const data = new FormData();
  data.set("profiles", "student");
  data.set("interests", "ia");
  data.set("languagesPresent", "1");
  for (const [code, level] of Object.entries(levels)) data.set(`language-${code}`, level);
  return data;
}

test("profile languages are optional, with no inferred native language or extra onboarding requirement", () => {
  const blank = parseMemberProfileAnswers(answers({ pt: "", en: "" })).settings;
  assert.deepEqual(blank.languages, {});
  assert.equal(missingRadarProfileFields(blank), null);
  const data = answers({ en: "B2", fr: "A1", libras: "native", zh: "" });
  assert.deepEqual(parseMemberProfileAnswers(data).settings.languages, { en: "B2", fr: "A1", libras: "native" });
  data.delete("profiles");
  assert.equal(missingRadarProfileFields(parseMemberProfileAnswers(data).settings).profile, true);
  data.delete("languagesPresent");
  assert.equal(Object.hasOwn(parseMemberProfileAnswers(data).settings, "languages"), false);
});

test("invalid, duplicate and inherited language keys or levels never reach persistence", () => {
  for (const [key, value] of [
    ["language-en", "C1"], ["language-es", "fluent"], ["language-es", "__proto__"],
    ["language-unknown", "A2"], ["language-__proto__", "B2"], ["language-constructor", "native"],
    ["language-de", new File(["B2"], "level")], ["languagesPresent", "0"],
  ]) {
    const data = answers({ en: "A2" });
    data.append(key, value);
    assert.match(parseMemberProfileAnswers(data).error, /idiomas/);
  }
});

test("private profile form shows all levels once per language and promotes previously saved choices", async () => {
  let preference;
  const load = opportunityLoader({
    "next/link": ({ href, children }) => createElement("a", { href }, children),
    "@/lib/members/dal": { requireSignedInMember: async () => ({ id: "one", username: "pessoa", radarProfileRequired: true }) },
    "@/lib/opportunities/radar-preference-store": { getRadarPreference: async () => preference },
    "@/components/members/member-workspace": { MemberWorkspace: ({ children }) => children },
    "@/app/membros/perfil/radar/actions": { saveProfileAnswers: async () => ({}) },
  });
  const page = load("app/membros/perfil/radar/page.tsx").default;
  const render = async () => renderToStaticMarkup(await page({ searchParams: Promise.resolve({}) }));
  const initial = await render();
  assert.match(initial, /Concluir perfil e entrar/);
  assert.match(initial, /Idiomas e níveis \(opcional\)/);
  assert.match(initial, /inclua todos os idiomas que conhece/);
  assert.match(initial, /name="languagesPresent" value="1"/);
  for (const [code, language] of Object.entries(RADAR_LANGUAGES)) {
    const fields = [...initial.matchAll(new RegExp(`<select name="language-${code}">(.*?)</select>`, "g"))];
    assert.equal(fields.length, 1, language);
    assert.match(fields[0][1], /value="" selected=""/);
    for (const label of Object.values(LANGUAGE_LEVELS)) assert.ok(fields[0][1].includes(label));
  }
  preference = { settings: { ...EMPTY_RADAR_PREFERENCES, ...parseMemberProfileAnswers(answers({ ja: "C1" })).settings } };
  const edited = await render();
  assert.match(edited, /Salvar meu perfil/);
  const [main, extra] = edited.split("Ver mais idiomas");
  assert.match(main, /Japonês<select name="language-ja">.*?value="C1" selected=""/);
  assert.match(extra, /name="language-fr"/);
  assert.doesNotMatch(extra, /name="language-ja"/);
});

test("server action persists and clears only the signed-in member's language map and preserves older submissions", async t => {
  const database = new PGlite();
  t.after(() => database.close());
  await database.exec(`create table "user" (id text primary key); insert into "user" values ('one'), ('two');`);
  for (const migration of ["0031_radar_preferences", "0034_member_notifications"]) {
    await database.exec(await readFile(new URL(`../drizzle/${migration}.sql`, import.meta.url), "utf8"));
  }
  const load = opportunityLoader({
    "@/lib/members/db": { getDb: () => drizzle(database) },
    "@/lib/members/dal": { requireSignedInMember: async () => ({ id: "one", username: "pessoa", radarProfileRequired: true }) },
    "next/cache": { revalidatePath() {} },
    "next/navigation": { redirect: href => { throw Error(href); } },
  });
  const { saveProfileAnswers } = load("app/membros/perfil/radar/actions.ts");
  const { getRadarPreference, saveRadarPreference } = load("lib/opportunities/radar-preference-store.ts");
  const save = data => assert.rejects(saveProfileAnswers({}, data), /\/membros\/perfil\/pessoa/);
  const read = async () => (await getRadarPreference("one")).settings.languages;
  await saveRadarPreference("two", { languages: { pt: "native" } });
  await save(answers({ es: "B1", ko: "A2" }));
  const old = answers();
  old.delete("languagesPresent");
  await save(old);
  assert.deepEqual(await read(), { es: "B1", ko: "A2" });
  assert.match((await saveProfileAnswers({}, answers({ es: "X" }))).error, /idiomas/);
  assert.deepEqual(await read(), { es: "B1", ko: "A2" });
  await save(answers({ es: "", ko: "C1" }));
  assert.deepEqual(await read(), { ko: "C1" });
  await save(answers({ ko: "" }));
  assert.deepEqual(await read(), {});
  assert.deepEqual((await getRadarPreference("two")).settings.languages, { pt: "native" });
});

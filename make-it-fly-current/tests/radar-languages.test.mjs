import assert from "node:assert/strict";
import test from "node:test";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const load = opportunityLoader();
const { matchRadarProfile } = load("lib/opportunities/profile-match.ts");
const { EMPTY_RADAR_PREFERENCES, RADAR_LANGUAGES } = load("lib/opportunities/radar-preferences.ts");
const now = new Date("2026-12-01T12:00:00Z");
const candidate = {
  id: "radar-1", title: "Oficina", kind: "Curso", level: "Público diverso", applicantType: "mixed",
  discovery: { areas: ["ia"], primaryType: "formacao" }, opportunityStatus: "open",
  deadline: "2026-12-03", participationFormat: "online", eligibility: "Aberto a todos.",
};
function match(statement, languages, overrides) {
  const item = { ...candidate, eligibility: candidate.eligibility + " " + statement, ...overrides };
  const settings = { ...EMPTY_RADAR_PREFERENCES, profiles: ["ai"], interests: ["ia"], languages };
  return matchRadarProfile([item], settings, new Set(), now)[0];
}

test("matches all questionnaire languages and compares CEFR levels without disclosing the member's level", () => {
  for (const [id, label] of Object.entries(RADAR_LANGUAGES)) {
    const clause = `Exige ${label} nível B2.`;
    assert.equal(match(clause, { [id]: "B1" }), undefined, label);
    const result = match(clause, { [id]: "C2" });
    assert.equal(result.canNotify, true, label);
    assert.ok(result.reason.includes(label.toLocaleLowerCase("pt-BR") + " B2"));
    assert.doesNotMatch(result.reason, /C2/);
  }
  assert.equal(match("B2 English required.", { en: "B2" }).canNotify, true);
  assert.equal(match("É exigido inglês no nível B2.", { en: "B2" }).canNotify, true);
  assert.equal(match("Inglês B2 ou equivalente.", { en: "native" }).canNotify, true);
  assert.equal(match("Native English required.", { en: "C2" }), undefined);
});

test("does not assume a language for a legacy profile, or silently accept an unknown level", () => {
  for (const languages of [undefined, {}, { en: "invalid" }]) {
    const result = match("Inglês B2 obrigatório.", languages);
    assert.equal(result.checkRequirements, true);
    assert.equal(result.canNotify, false);
    assert.match(result.reason, /Exige inglês B2\./);
  }
  assert.equal(match("Inglês obrigatório.", { pt: "native" }), undefined);
  assert.equal(match("Inglês obrigatório.", { en: "C1" }).canNotify, false);
});

test("explicit alternatives accept one option, conjunctions require both and mixed clauses stay pending", () => {
  const bilingual = { en: "B2", es: "C1" };
  assert.equal(match("Inglês B2 e espanhol B1.", bilingual).canNotify, true);
  assert.equal(match("English B2 and Spanish B1 required.", { en: "B2" }), undefined);
  assert.equal(match("Inglês C1 ou espanhol B2.", bilingual).canNotify, true);
  assert.equal(match("Inglês C1;\nou espanhol B2.", bilingual).canNotify, true);
  assert.equal(match("English C1 or Spanish C2 required.", bilingual), undefined);
  assert.equal(match("Inglês ou espanhol obrigatório.", { pt: "native" }), undefined);
  for (const clause of ["Inglês B2 ou francês C1 e alemão C2.", "Inglês ou francês C1.", "Inglês B2/C1."]) {
    assert.equal(match(clause, { pt: "native" }).canNotify, false);
  }
});

test("descriptive levels can rule out a mismatch but cannot confirm eligibility for automatic notices", () => {
  for (const [clause, language, lower, threshold] of [
    ["Inglês avançado obrigatório.", "en", "B2", "C1"],
    ["Fluência em inglês.", "en", "B2", "C1"],
    ["Fluent English required.", "en", "B2", "C1"],
    ["Espanhol intermediário obrigatório.", "es", "A2", "B1"],
    ["Exige francês básico.", "fr", "A1", "A2"],
  ]) {
    assert.equal(match(clause, { pt: "C2" }), undefined, clause);
    assert.equal(match(clause, { [language]: lower }), undefined, clause);
    const result = match(clause, { [language]: threshold });
    assert.equal(result.checkRequirements, true, clause);
    assert.equal(result.canNotify, false, clause);
    assert.match(result.reason, /Exige /);
    assert.ok(!result.reason.includes(threshold));
  }
});

test("cannot convert language evidence or test scores into a confirmed credential", () => {
  for (const clause of [
    "A seleção inclui prova de inglês conforme o regulamento.",
    "É preciso apresentar histórico e comprovação de inglês.",
    "Proof of English proficiency is required.",
    "Certificado de proficiência em inglês obrigatório.",
    "IELTS 7.0 ou TOEFL iBT 95.",
  ]) {
    for (const languages of [{ en: "native" }, { pt: "native" }, undefined]) {
      const result = match(clause, languages);
      assert.equal(result.checkRequirements, true, clause);
      assert.equal(result.canNotify, false, clause);
      assert.match(result.reason, /comprovação de inglês|certificação de idioma/);
      assert.doesNotMatch(result.reason, /IELTS|TOEFL|95/);
    }
  }
});

test("language, page or country mentions, optional and negated conditions do not exclude", () => {
  for (const clause of [
    "A página do programa está em inglês.", "Aulas de inglês básico.", "Inglês avançado é desejável.",
    "Não exige inglês B2.", "English B2 is not required.", "Spanish C1 preferred.", "Desejável:\nInglês B2.",
    "A inscrição dispensa prova de inglês.", "Curso oferecido em inglês.", "Visto B2 necessário.",
  ]) {
    const result = match(clause, { pt: "native" });
    assert.ok(result, clause);
    assert.doesNotMatch(result.reason, /Exige|compatível|comprovação/);
  }
  const result = match("", { pt: "native" }, { title: "English B2 required", location: "Londres" });
  assert.equal(result.canNotify, true);
  assert.doesNotMatch(result.reason, /inglês/);
});

test("a matching language never overrides uncertainty about audience, format or extra conditions", () => {
  for (const options of [
    { eligibility: "Exige inglês B2." },
    { eligibility: "Aberto a todos. Inglês B2. Exige vínculo com instituição parceira." },
    { participationFormat: null },
    { applicantType: "researcher" },
  ]) {
    const result = match("Inglês B2.", { en: "C1" }, options);
    assert.equal(result.checkRequirements, true);
    assert.equal(result.canNotify, false);
  }
  assert.equal(match("Inglês B2.", { en: "C1" }, { applicantType: "institution" }), undefined);
});

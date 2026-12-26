import assert from "node:assert/strict";
import test from "node:test";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const load = opportunityLoader();
const { skillContent, reviewedSkill } = load("lib/toolbox/skill-content.ts");
const { skillInstructions } = load("lib/toolbox/skill-instructions.ts");
const prompt = "Revise ‘texto’.\nMantenha o sentido.";
const skill = { slug: "revisao", source: "https://example.test/pasta" };

test("copy only the delimited prompt, preserving accents, inner quotes and line breaks", () => {
  assert.deepEqual(skillContent(), { example: "", prompt: null });
  assert.deepEqual(skillContent(null), { example: "", prompt: null });
  const text = "Faça uma revisão. Prompt sugerido — “" + prompt + "”";
  assert.deepEqual(skillContent(text), { example: "Faça uma revisão.", prompt });
  for (const incomplete of ["", "Exemplo", text + " outro", text + text, "Prompt sugerido — “ ”"]) {
    assert.deepEqual(skillContent(incomplete), { example: incomplete, prompt: null });
  }
});

test("unknown links never get an installation guide or a generated path", () => {
  for (const url of ["https://www.skills.sh/test/example/revisao", "https://example.test/", "javascript:void(0)", ""]) {
    assert.equal(reviewedSkill(url), null);
  }
});

test("installation and invocation are scoped to the selected agent and current project", () => {
  for (const [agent, base, command] of [["Codex", ".agents", "$"], ["Claude Code", ".claude", "/"]]) {
    const guide = skillInstructions(skill, agent, prompt);
    assert.equal(guide.folder, base + "/skills/revisao/");
    assert.ok(guide.install.includes(guide.folder + "SKILL.md"));
    assert.ok(guide.install.includes(skill.source));
    assert.ok(!guide.install.includes(prompt));
    assert.match(guide.install, /Aguarde minha confirmação/);
    assert.equal(guide.usage, command + "revisao " + prompt);
  }
});

test("Claude Code respects contextual invocation and does not promise goal registration", () => {
  const context = { ...skill, mode: "context" };
  assert.equal(skillInstructions(context, "Claude Code", prompt).mention, null);
  assert.match(skillInstructions(context, "Claude Code", prompt).usage, /^Use a skill revisao /);
  assert.equal(skillInstructions(context, "Codex", prompt).mention, "$revisao");
  assert.match(skillInstructions({ ...skill, mode: "goal" }, "Claude Code", prompt).usage, /sem registrar a meta/);
});

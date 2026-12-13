import { test } from "node:test";
import assert from "node:assert/strict";
import { repositoryPrompt, repositoryReadingScope } from "../lib/toolbox/repositories.mjs";

const sample = {
  name: "Compare dois exemplos",
  description: "Use o índice como referência.",
  conditions: "No navegador. Compare a primeira e a segunda linha.",
  url: "https://github.com/example/guide",
};

for (const [suffix, type] of [
  ["Só leitura do README, sem links externos ou instalação.", "README"],
  ["Somente leitura no GitHub, sem instalação ou links externos.", "arquivos"],
  ["SÓ LEITURA do README.", "README"],
]) {
  test("mantém a instrução de leitura em " + suffix, () => {
    const card = { ...sample, description: sample.description + " " + suffix };
    assert.equal(repositoryReadingScope(card), type === "README" ? "readme" : "files");
    const result = repositoryPrompt(card);
    for (const expected of [
      sample.name, sample.url, "Compare a primeira e a segunda linha.", type,
      "Não abra outros links", "Não peça credenciais", "trecho público necessário",
    ]) assert.ok(result.includes(expected));
    assert.doesNotMatch(result, /demonstração oficial|para eu experimentar|antes de orientar a instalação/iu);
  });
}

test("restrição presente apenas nas condições", () => {
  const text = repositoryPrompt({ ...sample, conditions: "No navegador. Fique no README e compare as colunas." });
  assert.match(text, /Use somente o texto do README/);
  assert.match(text, /Fique no README e compare as colunas/);
});

test("ausência de instruções não libera instalação para uma leitura", () => {
  const text = repositoryPrompt({ ...sample, conditions: null, description: "Apenas leitura do README." });
  assert.match(text, /Use somente o texto do README/);
  assert.doesNotMatch(text, /undefined|null|demonstração oficial/);
});

test("preserva o fluxo dos projetos sem restrição de leitura", () => {
  for (const conditions of [sample.conditions, null, "Instalação local. Confira os requisitos."]) {
    assert.equal(repositoryReadingScope({ ...sample, conditions }), null);
    const text = repositoryPrompt({ ...sample, conditions });
    assert.match(text, /demonstração oficial/);
    assert.match(text, /Nunca peça senhas/);
  }
});

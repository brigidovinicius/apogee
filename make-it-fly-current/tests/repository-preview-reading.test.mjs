import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";
import { repositoryReadingScope } from "../lib/toolbox/repositories.mjs";

const { RepositoryPreview } = opportunityLoader()("app/membros/ferramentas/repository-preview.tsx");
const project = {
  categorySlug: "github-aprendizado", name: "Aprenda a compor um cartaz",
  description: "Somente leitura no GitHub, sem instalação ou links externos.",
  url: "https://github.com/Design-Club/Poster_Study.v2",
};
function preview(item, media) {
  return renderToStaticMarkup(RepositoryPreview({ project: item, reading: repositoryReadingScope(item) !== null, media }));
}

test("o guia mostra a fonte real e o escopo em vez do exemplo genérico da categoria", () => {
  for (const slug of ["aprendizado", "programacao", "documentos-e-pesquisa", "dados-e-apresentacoes"]) {
    const html = preview({ ...project, categorySlug: "github-" + slug });
    for (const expected of ["Design-Club", "Poster_Study.v2", "Guia de leitura", "Sem instalação"]) {
      assert.ok(html.includes(expected));
    }
    assert.doesNotMatch(html, /Exemplo ilustrativo|agentes de IA|viagem|<img|<video|<a /);
  }
});

test("uma restrição nas condições também ativa o guia e não corta nomes extensos", () => {
  const repo = "a".repeat(100);
  const html = preview({ ...project, url: "https://github.com/example/" + repo,
    description: "Compare as seções.", conditions: "Fique no README." });
  assert.match(html, /data-repository-preview="reading"/);
  assert.ok(html.includes(repo));
});

test("outras ferramentas mantêm seus exemplos e a mídia oficial tem prioridade", () => {
  assert.match(preview({ ...project, description: "Faça um exercício sobre agentes." }), /Exemplo ilustrativo/);
  const html = preview(project, { file: "sample", alt: "Ilustração", caption: "Exemplo",
    source: "https://github.com/example/project" });
  assert.match(html, /data-repository-preview="official"/);
  assert.doesNotMatch(html, /data-repository-preview="reading"/);
});

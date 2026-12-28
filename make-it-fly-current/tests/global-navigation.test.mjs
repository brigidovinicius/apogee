import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { audit, matches } from "../scripts/navigation-contract.mjs";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const load = opportunityLoader();
const { blogReturn, blogSelection } = load("lib/blog/navigation.ts");
const { resultWindow, nextBatchHref, batchNumber } = load("lib/navigation/result-window.ts");
const { benefitNavigation } = load("lib/benefits/navigation.ts");
const { accessIntent } = load("lib/navigation/access.ts");
const { safeNextPath } = load("lib/members/validation.ts");

test("rotas atuais, atalhos e destinos da navegação continuam válidos", () => {
  const report = audit("web");
  assert.deepEqual(report.errors, []);
  assert.ok(report.routes >= 119);
  assert.ok(matches("/membros/trilha/nota-fiscal/aula", ["/membros/trilha/nota-fiscal/[...arquivo]"]));
  assert.ok(!matches("/blog/a/b", ["/blog/[slug]"]));
  assert.ok(!matches("/blog/", ["/blog/[slug]"]));
});

test("publicação bloqueada para página sem política, retorno inválido, área divergente ou URL retirada", () => {
  const contract = JSON.parse(readFileSync("contracts/navigation.json", "utf8"));
  delete contract["/blog"];
  contract["/membros/beneficios"].back = "https://example.test";
  contract["/admin"].area = "site";
  contract["/removida"] = { area: "site", back: "/" };
  const { errors } = audit("web", contract);
  for (const text of ["nova página", "Retorno inválido", "Área incorreta", "removida"]) {
    assert.ok(errors.some(error => error.includes(text)), text);
  }
});

test("os dois blogs levam ao mesmo item, tema e página, inclusive depois do login", () => {
  const source = { tema: "tecnologia", pagina: "2", origem: "lista", token: "nao-incluir" };
  for (const base of ["/blog", "/membros/blog"]) {
    assert.equal(blogReturn(base, source, "exemplo"), base + "?tema=tecnologia&pagina=2#artigo-exemplo");
    assert.equal(blogReturn(base, { ...source, origem: "externa" }, "exemplo"), base);
    assert.equal(blogSelection({ tema: "abc", pagina: ["2", "3"] }).articleSearch, "?origem=lista");
  }
  const next = "/membros/blog/exemplo" + blogSelection(source).articleSearch;
  assert.equal(safeNextPath(next), "/membros/blog/exemplo?tema=tecnologia&pagina=2&origem=lista");
});

test("lotes preservam os filtros e o primeiro item novo, sem duplicar os destaques", () => {
  const offers = Array.from({ length: 50 }, (_, index) => index + 1);
  const first = resultWindow(offers.slice(4), undefined, 4);
  assert.equal(first.rows.length, 20);
  assert.equal(first.firstNew, 25);
  assert.equal(resultWindow(offers.slice(4), "2", 4).firstNew, 49);
  assert.equal(resultWindow(offers, "3").firstNew, undefined);
  for (const invalid of ["0","-1","1.5","abc","10000", ["2"]]) assert.equal(batchNumber(invalid), 1);
  const saved = benefitNavigation({ q: "vídeo", lote: "2", next: "//example.test" }, "saved");
  assert.equal(saved.detailSearch, "?q=v%C3%ADdeo&lote=2&origem=salvos");
  assert.equal(nextBatchHref(saved.listHref, 2, "oferta-49"), "/membros/beneficios/salvos?q=v%C3%ADdeo&lote=3#oferta-49");
  assert.equal(benefitNavigation({ q: "nome", lote: "3" }, "history").detailSearch, "?origem=resgates");
});

test("entrada protegida não reproduz a busca, o token ou o nome do item", () => {
  assert.equal(accessIntent("/membros/beneficios/id-privado?q=dado"), "consultar as condições da oferta selecionada");
  assert.equal(accessIntent("/membros/beneficios/salvos?token=privado"), "ver suas ofertas salvas");
  assert.equal(accessIntent("/membros/beneficios-falso"), undefined);
  const event = readFileSync("components/community/event-recording-page.tsx","utf8");
  assert.doesNotMatch(event, /Lista de espera presencial|<iframe/);
  assert.match(event, /[Gg]ravação/);
});

test("somente convites pendentes encaminham para aceite, convite aceito retorna à comunidade", async () => {
  let status = "pending";
  const pages = opportunityLoader({
    "@/lib/members/invitations": { previewInvitation: async () => ({ status, role: "member" }) },
    "@/lib/members/dal": { getCurrentMember: async () => null },
    "@/components/members/invitation-acceptance": { InvitationAcceptance: () => null },
  });
  const route = pages("app/membros/convite/page.tsx").default;
  const render = async () => renderToStaticMarkup(await route({ searchParams: Promise.resolve({ token: "amostra" }) }));
  assert.match(await render(), /\/membros\/cadastro\?next=/);
  for (const end of ["expired", "revoked", "accepted"]) {
    status = end;
    const html = await render();
    assert.doesNotMatch(html, /\/membros\/cadastro|token|amostra/);
    assert.match(html, end === "accepted" ? /já foi aceito/ : /\/membros\/suporte/);
  }
});

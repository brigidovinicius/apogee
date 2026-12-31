import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const Link = ({ children, prefetch, ...props }) => { void prefetch; return React.createElement("a", props, children); };
const member = { id: "synthetic-member", name: "Pessoa Revisora", username: "revisora", role: "member", image: null };
const uiMocks = {
  "@/lib/deliverables/team-progress-store": { readSetupProgress: async () => [], readTeamProgress: async () => [], readPresentationProgress: async () => ({ position: 0, completed: false }) },
  "@/lib/courses/library": { library: async () => ({ lessons: [] }) },
  "next/link": { __esModule: true, default: Link },
  "@/components/members/member-bar": { MemberBar: () => null },
  "@/lib/deliverables/invoice-package": { invoicePublished: async () => false },
};

test("every exclusive preview is inert, decorative and contains no real action or private record", () => {
  const { LockedMemberArea } = opportunityLoader(uiMocks)("components/members/locked-member-area.tsx");
  for (const kind of ["ferramentas", "beneficios", "trilha", "forum", "calendario", "colecoes", "perfil"]) {
    const html = renderToStaticMarkup(React.createElement(LockedMemberArea, { kind, next: `/membros/${kind}` }));
    assert.match(html, /aria-hidden="true" inert="" data-locked-preview=/);
    const backdrop = html.slice(html.indexOf('data-locked-preview='), html.indexOf('class="notice"'));
    assert.doesNotMatch(backdrop, /href=|<button|<form|<input|<iframe/);
    assert.match(html, /Conhecer a assinatura anual/);
    assert.doesNotMatch(html, /labs\.google|PRIVATE_|redemption_url|resource_url/);
  }
});

const education = "/membros/trilha";
const learning = education + "/aprendizagem";
const implementation = education + "/implementacao";
const implementationProps = (modulo, capitulo, material) => ({ searchParams: Promise.resolve({ modulo, capitulo, material }) });
const workbookProps = caderno => ({ searchParams: Promise.resolve({ caderno }) });

test("saved education fragments point only to their canonical track", () => {
  const { legacyTrackDestination } = opportunityLoader()("lib/deliverables/education-tracks.ts");
  assert.equal(legacyTrackDestination("#aprendizagem"), learning);
  assert.equal(legacyTrackDestination("#implementacao"), implementation);
  assert.equal(legacyTrackDestination("#atividade-conferir-resultado"), implementation + "?capitulo=1#atividade-conferir-resultado");
  for (const number of [1, 2, 3]) {
    assert.equal(legacyTrackDestination("#capitulo-" + number, true), implementation + "?capitulo=" + number);
  }
  for (const hash of ["#capitulo-4", "#capitulo-1?modulo=x", "#aprendizagem", "#implementacao", "#modulo"]) {
    assert.equal(legacyTrackDestination(hash, true), null);
  }
  for (const hash of ["", "#experiencia", "#atividade-", "#atividade-../guia", "#atividade-a?token=private", "#https://example.org"]) {
    assert.equal(legacyTrackDestination(hash), null);
  }
});

test("education links to two independent pages and learning never fetches the implementation activity", async () => {
  const paths = [];
  const load = opportunityLoader({ ...uiMocks,
    "@/lib/deliverables/store": { deliverableMember: async path => {
      paths.push(path);
      return { member, access: { allowed: true } };
    } },
    "@/lib/deliverables/first-deploy-activity": { firstDeployActivity: () => assert.fail("Unexpected activity read") },
    "@/components/members/member-workspace": { MemberWorkspace: ({ children }) => children },
  });
  const directory = renderToStaticMarkup(await load("app/membros/trilha/page.tsx").default());
  const learningView = await load("app/membros/trilha/aprendizagem/page.tsx").default();
  assert.equal(learningView.props.current, "aprendizagem");
  const html = renderToStaticMarkup(learningView);
  assert.deepEqual(paths, [education, learning]);
  assert.ok(directory.includes('href="' + learning + '"'));
  assert.ok(directory.includes('href="' + implementation + '"'));
  assert.doesNotMatch(directory, /primeiro-deploy|#atividade-|Capítulo 1|Caixa de PRD/);
  assert.match(html, /<h1[^>]*>Trilha de Aprendizagem<\/h1>/);
  assert.match(html, /data-ap-art="trilha"/);
  assert.match(html, /Ainda não há aulas publicadas/);
  assert.doesNotMatch(html, /implementa|primeiro-deploy|Infraestrutura web|PRD|Capítulo|Atividade concluída/i);
});

test("admin preview opens all chapters from the index and retains progress", async () => {
  let activity;
  const ImplementationPage = opportunityLoader({ ...uiMocks,
    "next/link": { __esModule: true, default: props => {
      assert.ok(!props.href.includes("#capitulo-"), "A bookmarked chapter must return through a native anchor");
      return Link(props);
    } },
    "@/lib/deliverables/first-deploy-activity": { firstDeployActivity: async path => {
      assert.equal(path, implementation);
      return { member: { ...member, role: "admin" }, access: { allowed: true }, activity };
    } },
    "@/components/members/member-workspace": { MemberWorkspace: ({ current, children }) => {
      assert.equal(current, "implementacao");
      return children;
    } },
  })("app/membros/trilha/implementacao/page.tsx").default;
  const chapterView = async number => renderToStaticMarkup(await ImplementationPage(implementationProps(undefined, number)));
  const html = await chapterView("1");
  assert.match(html, /Nenhuma atividade disponível/);
  assert.doesNotMatch(html, /primeiro-deploy|Atividade concluída|Caixa de PRD|Conhecer a assinatura anual/);
  activity = { id: "ab4bc7a8-e19f-45bf-9848-bdf3b909cf09", name: "3. Confira e decida o próximo passo", completed: true };
  const published = renderToStaticMarkup(await ImplementationPage(implementationProps()));
  assert.match(published, /<h1[^>]*>Trilha de Implementação<\/h1>/);
  assert.match(published, /data-ap-art="implementacao"/);
  assert.doesNotMatch(published, /Aprendizagem|aulas publicadas|Confira e decida o próximo passo|Conhecer a assinatura anual/i);
  assert.match(published, /aria-label="Capítulos da trilha"/);
  assert.match(published, /Atividade concluída/);
  assert.equal(published.match(/Prévia administrativa/g)?.length, 2);
  assert.doesNotMatch(published, /<article|<ol|Módulo|Conteúdo pendente|primeiro-deploy|nota-fiscal|equipe-1|Revisar o guia|Do primeiro prompt/);
  const titles = ["Iniciar Projeto com IA", "Crie sua equipe de funcionários IA", "Gerar NF com IA"];
  const views = [];
  for (const [i, title] of titles.entries()) {
    const number = String(i + 1);
    assert.ok(published.includes('href="' + implementation + '?capitulo=' + number + '"'));
    assert.ok(published.includes("Capítulo " + number + "</span> " + title));
    const body = number === "2"
      ? renderToStaticMarkup(await ImplementationPage({ searchParams: Promise.resolve({ capitulo: "2", modo: "evento" }) }))
      : await chapterView(number);
    assert.equal((body.match(/<article/g) ?? []).length, 1);
    assert.equal((body.match(/<ol/g) ?? []).length, number === "2" ? 0 : 1);
    assert.ok(body.includes('id="capitulo-' + number + '"'));
    if (number !== "2") assert.ok(body.includes('aria-label="Módulos do capítulo ' + number + '"'));
    assert.ok(body.includes('href="' + implementation + '"'));
    assert.match(body, /Todos os capítulos/);
    assert.doesNotMatch(body, /Capítulos da trilha/);
    views.push(body);
  }
  for (const value of ["", "0", "4", "01", ["1", "2"]]) {
    assert.equal(await chapterView(value), published);
  }
  const [project, team, invoice] = views;
  assert.match(project, /<h2[^>]*>Capítulo 1 · Iniciar Projeto com IA<\/h2>/);
  assert.match(team, /<h2>Capítulo 2 · Crie sua equipe de funcionários IA<\/h2>/);
  assert.equal(team.match(/<iframe/g).length, 1);
  assert.match(team, /Out of Office · The Agent Era/);
  assert.match(team, /sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"/);
  assert.match(team, /Concluir apresentação/);
  assert.match(team, /Voltar ao curso/);
  const guided = await chapterView("2");
  assert.match(guided, /Instale o Grok Bot/);
  assert.match(guided, /Módulos do curso/);
  assert.match(guided, /Apresentar tudo/);
  assert.ok(guided.includes('href="' + implementation + '/aula-interativa" target="_blank" rel="noopener noreferrer"'));
  assert.match(guided, /Aula interativa/);
  assert.doesNotMatch(guided, /id="simulacao"|iframe|Casos de uso|caderno=|viagem|Out of Office/);
  assert.doesNotMatch(guided, /allow-same-origin|srcDoc=|PRIVATE_/);
  assert.doesNotMatch(team, /allow-same-origin|Módulo [123]|Abrir módulo|Copiar prompt|base64,|srcDoc=|PRIVATE_/);
  for (const id of ["equipe", "equipe-1", "equipe-2", "equipe-3"]) {
    const lesson = renderToStaticMarkup(await ImplementationPage(implementationProps(id)));
    assert.ok(lesson.includes("Módulo " + (id.split("-")[1] ?? "1") + " de 3"));
    assert.match(lesson, /Progresso do setup/);
  }
  assert.match(invoice, /<h2>Capítulo 3 · Gerar NF com IA<\/h2>/);
  assert.doesNotMatch(team + invoice, /primeiro-deploy|Atividade concluída|Revisar o guia|<form/);
  assert.equal(invoice.match(/<li>/g).length, 1);
  assert.ok(invoice.includes('href="' + implementation + '?modulo=nota-fiscal#modulo"'));
  assert.match(invoice, /Conteúdo pendente/);
  const pending = renderToStaticMarkup(await ImplementationPage(implementationProps("nota-fiscal")));
  assert.match(pending, /<h3>Nota fiscal de serviço<\/h3>/);
  assert.ok(pending.includes('href="' + implementation + '?capitulo=3"'));
  assert.match(pending, /Conteúdo pendente/);
  assert.doesNotMatch(pending, /primeiro-deploy|Atividade concluída|<button|<form|<iframe|Abrir módulo|Aprendizagem/);
  for (const modulo of ["inexistente", ["equipe-1", "nota-fiscal"]]) {
    assert.equal(renderToStaticMarkup(await ImplementationPage(implementationProps(modulo))), published);
  }
  const rows = [...project.matchAll(/<li>(.*?)<\/li>/g)].map(match => match[1]);
  assert.deepEqual(rows.map(row => row.match(/<h3>(.*?)<\/h3>/)[1].replace(/<[^>]*>/g, "")), [
    "Módulo 1 · Defina a primeira entrega no PRD", "Módulo 2 · Prepare a infraestrutura web", "Módulo 3 · Coloque seu projeto no ar",
  ]);
  for (const [index, row] of rows.entries()) {
    const target = education + "/primeiro-deploy" + ["", "#infraestrutura", "#valide-entrega"][index];
    assert.deepEqual([...row.matchAll(/href="([^"]+)"/g)].map(link => link[1]), [target]);
  }
  assert.ok(project.includes('id="atividade-' + activity.id + '"'));
  assert.match(project, /Do primeiro prompt ao primeiro deploy/);
  assert.match(project, /Atividade concluída/);
  assert.match(project, /Revisar o guia/);
  activity = { ...activity, name: "Outro título editorial", completed: false };
  const revised = await chapterView("1");
  assert.match(revised, /Outro título editorial/);
  assert.match(revised, /Criar meu PRD/);
  assert.doesNotMatch(revised, /Atividade concluída|Revisar o guia/);
});

test("admin preview checks for a published invoice before opening or redirecting", async () => {
  let published = false, allowed = true, reads = 0;
  const href = education + "/nota-fiscal/aula";
  const load = opportunityLoader({ ...uiMocks,
    "next/navigation": { redirect: target => { throw Error("REDIRECT " + target); } },
    "@/lib/deliverables/first-deploy-activity": { firstDeployActivity: async () => ({
      member: { ...member, role: "admin" }, access: { allowed }, activity: { name: "PRIVATE_ACTIVITY", completed: true },
    }) },
    "@/components/members/member-workspace": { MemberWorkspace: ({ children }) => children },
    "@/lib/deliverables/invoice-package": { invoicePublished: async () => { reads++; return published; } },
  });
  const page = load("app/membros/trilha/implementacao/page.tsx").default;
  const view = async id => renderToStaticMarkup(await page(implementationProps(id)));
  const chapterView = async number => renderToStaticMarkup(await page(implementationProps(undefined, number)));
  const index = await view();
  await chapterView("1");
  await chapterView("2");
  assert.equal(reads, 0);
  const before = await chapterView("3");
  assert.ok(!before.includes(href));
  published = true;
  assert.equal(await view(), index);
  const after = await chapterView("3");
  assert.ok(after.includes('href="' + href + '" target="_top"'));
  assert.match(after, /Acessar aula/);
  assert.doesNotMatch(after, /Conteúdo pendente|Abrir módulo/);
  await assert.rejects(view("nota-fiscal"), { message: "REDIRECT " + href });
  const currentReads = reads;
  for (const team of ["equipe-1", "equipe-2", "equipe-3"]) {
    const html = await view(team);
    assert.doesNotMatch(html, /Conteúdo pendente|nota-fiscal|Acessar aula/);
    assert.match(html, /Progresso do setup/);
  }
  allowed = false;
  for (const id of [undefined, "nota-fiscal", "equipe-1", "equipe-2", "equipe-3"]) {
    const html = await view(id);
    assert.match(html, /data-locked-preview="trilha"/);
    assert.doesNotMatch(html, /nota-fiscal|Acessar aula|PRIVATE_ACTIVITY|Grok Bot|Copiar prompt|Big Boss|Anthropic/);
  }
  for (const number of ["1", "2", "3"]) {
    const locked = await chapterView(number);
    assert.match(locked, /data-locked-preview="trilha"/);
    assert.doesNotMatch(locked, /PRIVATE_ACTIVITY|Acessar aula|Capítulo [123]|Abrir módulo|Copiar prompt/);
  }
  assert.equal(reads, currentReads);
  allowed = true;
  published = false;
  assert.equal(await chapterView("3"), before);
  assert.match(await view("nota-fiscal"), /Conteúdo pendente/);
});

test("the track and direct guide URL check annual rights before fetching activity or rendering material", async () => {
  let signedIn = false, paid = false, reads = 0, renders = 0;
  let current = member;
  const guide = "/membros/trilha/primeiro-deploy";
  const load = opportunityLoader({ ...uiMocks,
    "next/navigation": { redirect: target => { throw Error("REDIRECT " + target); } },
    "@/lib/deliverables/invoice-package": { invoicePublished: async () => {
      assert.equal(current.role, "admin", "Only reviewers can check for the private package");
      return false;
    } },
    "@/lib/members/dal": { requireSignedInMember: async next => {
      if (!signedIn) throw Error("LOGIN " + next);
      return current;
    }, requireMember: async () => current },
    "@/lib/billing/community-store": { communityAccess: async id => {
      assert.equal(id, current.id);
      return { active: paid };
    } },
    "@/lib/members/db": { getSql: () => async () => {
      reads++;
      return [{ id: "conferir-resultado", name: "PRIVATE_ACTIVITY", completed: true }];
    } },
    "@/components/members/member-workspace": { MemberWorkspace: ({ children }) => children },
    "@/components/community/first-deploy/material": { FirstDeployMaterial: () => {
      renders++;
      return React.createElement("iframe", { title: "PRIVATE_GUIDE" });
    } },
    "./progress": { FirstDeployProgress: () => null },
  });
  const directory = load("app/membros/trilha/page.tsx").default;
  const learningPage = load("app/membros/trilha/aprendizagem/page.tsx").default;
  const ImplementationPage = load("app/membros/trilha/implementacao/page.tsx").default;
  const trackPage = () => ImplementationPage(implementationProps(undefined, "1"));
  const guidePage = load("app/membros/trilha/primeiro-deploy/page.tsx").default;
  const pending = () => ImplementationPage(implementationProps("nota-fiscal"));
  const pages = [[directory, education], [learningPage, learning], [trackPage, implementation], [pending, implementation], [guidePage, guide]];
  for (const [page, path] of pages) await assert.rejects(page(), { message: "LOGIN " + path });
  signedIn = true;
  for (const [page, path] of pages) {
    const view = await page();
    if (path === learning) assert.equal(view.props.current, "aprendizagem");
    if (path === implementation || path === guide) assert.equal(view.props.current, "implementacao");
    const html = renderToStaticMarkup(view);
    assert.match(html, /data-locked-preview="trilha"/);
    if (path === learning) assert.doesNotMatch(html, /implementação|deploy/i);
    if (path === implementation || path === guide) assert.doesNotMatch(html, /aprendizagem/i);
    assert.ok(html.includes(`/comunidade?next=${encodeURIComponent(path)}#plano-anual`));
    assert.doesNotMatch(html, /PRIVATE_|<iframe|<form|Atividade concluída|srcDoc=|Capítulo [123]|Conteúdo pendente|Nota fiscal de serviço|Caixa de PRD|Defina a primeira entrega no PRD|Infraestrutura web|Como deployar|Coloque seu projeto no ar/i);
  }
  assert.equal(reads, 0);
  assert.equal(renders, 0);
  paid = true;
  for (const page of [directory, learningPage]) assert.doesNotMatch(renderToStaticMarkup(await page()), /PRIVATE_|data-locked-preview/);
  assert.equal(reads, 0);
  const view = async (id, chapter) => renderToStaticMarkup(await ImplementationPage(implementationProps(id, chapter)));
  const index = await view();
  assert.equal(index.match(/Em breve/g)?.length, 2);
  assert.doesNotMatch(index, /Continuar de onde parou|modulo=equipe/);
  assert.ok(index.includes('href="' + implementation + '?capitulo=2"'));
  assert.doesNotMatch(index, /capitulo=[13]|Prévia administrativa|Atividade concluída|Módulo|PRIVATE_/);
  for (const [id, chapter] of [[undefined, "1"], [undefined, "3"], ["nota-fiscal"], ["nota-fiscal", "2"]]) {
    const html = await view(id, chapter);
    assert.match(html, /Este capítulo está em preparação/);
    assert.ok(html.includes('href="' + implementation + '?capitulo=2"'));
    assert.doesNotMatch(html, /PRIVATE_|<iframe|<form|Acessar aula|primeiro-deploy|nota-fiscal|Copiar prompt/);
  }
  await assert.rejects(guidePage(), { message: "REDIRECT " + implementation + "?capitulo=1" });
  const team = await view(undefined, "2");
  for (const moduleId of ["equipe-1", "equipe-2", "equipe-3"]) {
    assert.doesNotMatch(team, /caderno=|simulacao|Out of Office/);
    const html = await view(moduleId);
    assert.match(html, /Módulos do curso/);
    assert.match(html, /Progresso do setup/);
    assert.doesNotMatch(html, /PRIVATE_|data-locked-preview|prévia administrativa/i);
  }
  paid = false;
  assert.match(renderToStaticMarkup(await guidePage()), /data-locked-preview="trilha"/);
  assert.equal(reads, 0);
  assert.equal(renders, 0);
  for (const id of ["admin", "admin2"]) {
    current = { ...member, role: "admin", id };
    assert.match(renderToStaticMarkup(await trackPage()), /PRIVATE_ACTIVITY/);
    assert.match(renderToStaticMarkup(await pending()), /Nota fiscal de serviço/);
    assert.match(renderToStaticMarkup(await guidePage()), /PRIVATE_GUIDE/);
  }
  assert.equal(renders, 2);
});

test("free accounts see separate track cards on the home and the forum on its own page", async () => {
  let forumReads = 0;
  const load = opportunityLoader({ ...uiMocks,
    "@/lib/members/dal": { requireSignedInMember: async () => member },
    "@/lib/members/forum": { listCategories: async () => { forumReads++; return [{ id: 1, slug: "boas-vindas", name: "Boas-vindas", topics: 0, replies: 0 }]; } },
    "@/lib/billing/store": { radarAccess: async () => ({ active: false }) },
    "@/lib/billing/community-store": { communityAccess: async () => ({ active: false }) },
  });
  const html = renderToStaticMarkup(await load("app/membros/page.tsx").default());
  assert.equal(forumReads, 0);
  assert.match(html, /<h3>Caixa de Ferramentas<\/h3><p>[^<]*assinatura anual[^<]*<\/p><a [^>]*href="\/membros\/ferramentas">Conhecer a Caixa<\/a>/);
  assert.doesNotMatch(html, /Abrir ferramentas|Escolha uma ferramenta/);
  for (const path of ["/membros/beneficios", "/membros/oportunidades", "/membros/assinatura"]) assert.ok(html.includes(`href="${path}"`), path);
  const cards = [...html.matchAll(/<li data-ap-icon="(implementacao|trilha)"[^>]*>(.*?)<\/li>/g)];
  assert.deepEqual(cards.map(card => card[1]), ["implementacao", "trilha"]);
  assert.match(cards[0][2], /<h3>Trilha de Implementação<\/h3>.*href="\/membros\/trilha\/implementacao"/);
  assert.match(cards[1][2], /<h3>Trilha de Aprendizagem<\/h3>.*href="\/membros\/trilha\/aprendizagem"/);
  assert.doesNotMatch(html, /Ver capítulo|Iniciar Projeto com IA|Atividade concluída|#atividade-/);
  assert.doesNotMatch(html, /<h3>Educação<\/h3>|Ver trilhas/);
  assert.match(html, /<h3>Radar<\/h3><p>Encontre eventos e oportunidades de acordo com seus interesses\.<\/p>/);
  assert.doesNotMatch(html, /Conversas da comunidade|\/membros\/forum\/boas-vindas|Verificar minha conta|data-locked-preview="forum"/);
  const forum = renderToStaticMarkup(await load("app/membros/forum/page.tsx").default());
  assert.equal(forumReads, 1);
  assert.match(forum, /Conversas da comunidade/);
  assert.match(forum, /href="\/membros\/forum\/boas-vindas"/);
});

test("free and legacy members never load paid catalogues; paid catalogues still use the signed-in guard", async () => {
  let paid = false, sessionChecks = 0, catalogueReads = 0;
  const load = opportunityLoader({
    "@/lib/members/dal": {
      requireSignedInMember: async () => member,
      requireMember: async () => { sessionChecks++; throw Error("SESSION_REQUIRED"); },
    },
    "@/lib/members/db": { getSql: () => { catalogueReads++; throw Error("PRIVATE_READ"); } },
    "@/lib/billing/community-store": { communityAccess: async () => ({ active: paid, paidUntil: null }) },
  });
  const toolbox = load("lib/toolbox/store.ts"), deliverables = load("lib/deliverables/store.ts");
  assert.deepEqual((await toolbox.memberToolbox()).tools, []);
  assert.deepEqual((await deliverables.memberBenefits()).benefits, []);
  assert.equal(sessionChecks, 0);
  assert.equal(catalogueReads, 0);
  paid = true;
  for (const read of [() => toolbox.memberToolbox(), () => deliverables.memberBenefits()]) await assert.rejects(read(), /SESSION_REQUIRED/);
  assert.equal(sessionChecks, 2);
  assert.equal(catalogueReads, 0);
});

test("administrator content is visible without inventing a paid subscription in the home", async () => {
  const admin = { ...member, role: "admin" };
  const load = opportunityLoader({ ...uiMocks,
    "@/lib/members/dal": { requireSignedInMember: async () => admin, requireMember: async () => { throw Error("SESSION_REQUIRED"); } },
    "@/lib/members/db": { getSql: () => Object.assign(async (query) => {
      assert.doesNotMatch(query.join(""), /member_learning/);
      return [{ ferramentas: true }];
    }, { array: values => values }) },
    "@/lib/billing/community-store": { communityAccess: async () => ({ active: false }) },
    "@/lib/billing/store": { radarAccess: async () => ({ active: true }) },
    "@/lib/opportunities/personal-calendar": {
      personalCalendarEnabled: () => true,
      savedOpportunities: async () => [{ removedAt: null }],
    },
    "@/lib/members/forum": { listCategories: async () => [] },
  });
  const deliverables = load("lib/deliverables/store.ts");
  await assert.rejects(deliverables.memberBenefits(), /SESSION_REQUIRED/);
  const home = load("app/membros/page.tsx").default;
  const html = renderToStaticMarkup(await home());
  assert.doesNotMatch(html, /Exclusivo da assinatura|Assinatura anual ativa|Prévia administrativa/);
  assert.match(html, /href="\/membros\/ferramentas">Abrir ferramentas/);
  assert.doesNotMatch(html, /Conhecer a Caixa/);
  assert.match(html, /<h2 id="member-agenda-title">Minha agenda<\/h2>.*1 oportunidade salva.*href="\/membros\/meu-calendario".*<h2 id="member-next-title">Seu próximo passo<\/h2>/);
  assert.doesNotMatch(html, /Um primeiro resultado com IA|name="activityId"/);
});

test("calendar and collection previews preserve the destination and respect existing Radar rights", async () => {
  let state = { kind: "redirect", href: "/membros/radar/acesso" };
  const gates = opportunityLoader({ ...uiMocks,
    "@/lib/members/dal": { requireSignedInMember: async () => member },
    "@/lib/opportunities/personal-calendar": { calendarSaveAccess: async () => state },
  })("components/members/member-page-access.tsx");
  for (const kind of ["calendario", "colecoes"]) {
    const html = renderToStaticMarkup(await gates.calendarPagePreview(kind, `/membros/${kind}`));
    assert.match(html, /Conhecer a assinatura anual/);
    assert.ok(html.includes(encodeURIComponent(`/membros/${kind}`)));
  }
  state = { kind: "redirect", href: "/membros/radar/acesso" };
  assert.match(renderToStaticMarkup(await gates.calendarPagePreview("calendario", "/membros/meu-calendario")), /Conhecer a assinatura anual/);
  state = { kind: "ready", member };
  assert.equal(await gates.calendarPagePreview("calendario", "/membros/meu-calendario"), null);
  state = { kind: "disabled" };
  assert.match(renderToStaticMarkup(await gates.calendarPagePreview("calendario", "/membros/meu-calendario")), /em preparação/);
});

test("all authenticated accounts enter the member area without requiring an annual subscription", () => {
  const load = opportunityLoader({ ...uiMocks,
    "next/navigation": { usePathname: () => "/", useRouter: () => ({ refresh() {} }) },
    "@/app/membros/actions": { signOut: async () => {} },
  });
  const { AccountProvider, CommunityEntryLink, MemberBrandLink } = load("components/members/account-menu.tsx");
  const render = (account, child) => renderToStaticMarkup(React.createElement(AccountProvider, { account }, child));
  assert.match(render(null, React.createElement(CommunityEntryLink)), /href="\/membros\/entrar"[\s\S]*Entrar/);
  const login = "/membros/entrar?next=%2Fmembros%2Feventos";
  assert.ok(render(null, React.createElement(CommunityEntryLink, { href: login })).includes(login));
  assert.match(render(member, React.createElement(CommunityEntryLink, { href: login })), /href="\/membros"[\s\S]*Minha comunidade/);
  assert.match(render(member, React.createElement(MemberBrandLink, null, "Apogee")), /href="\/membros"/);
  assert.match(render(null, React.createElement(MemberBrandLink, null, "Apogee")), /href="\/"/);
});

test("the account menu exposes logout and never offers administration to ordinary members", () => {
  const load = opportunityLoader({ ...uiMocks,
    "next/navigation": { usePathname: () => "/", useRouter: () => ({ refresh() {} }) },
    "@/app/membros/actions": { signOut: async () => {} },
  });
  const { AccountProvider, AccountMenu } = load("components/members/account-menu.tsx");
  const render = account => renderToStaticMarkup(React.createElement(AccountProvider, { account }, React.createElement(AccountMenu, { fallback: React.createElement("a", { href: "/membros" }, "Membros") })));
  assert.equal(render(null), '<a href="/membros">Membros</a>');
  const html = render(member);
  assert.match(html, /Minha conta/); assert.match(html, /Sair da conta/);
  assert.match(html, /href="\/membros\/ferramentas"[^>]*>.*Caixa de Ferramentas<\/a>/);
  assert.ok(html.includes(`href="/membros/perfil/${member.username}"`));
  assert.match(html, /Voltar ao site/);
  assert.doesNotMatch(html, /href="\/admin"|email|synthetic-member/);
  assert.match(render({ ...member, role: "admin" }), /href="\/admin"/);
});

test("Private workbooks preserve the earlier written program independently of access to video", async () => {
  let allowed = false, reads = 0, offline = true;
  const recording = { id: "one", ready: true, module: 2, track: true, position: 1, title: "Exemplo autorizado",
    video: { id: "movie" }, captions: { id: "caption" }, materials: [{ id: "attachment", name: "guia.txt" }] };
  const load = opportunityLoader({ ...uiMocks,
    "@/lib/deliverables/first-deploy-activity": { firstDeployActivity: async () => ({ member, access: { allowed } }) },
    "@/components/members/member-workspace": { MemberWorkspace: ({ children }) => children },
    "@/lib/courses/library": { library: async () => {
      reads++;
      if (offline) throw Error("private library error");
      return { lessons: [recording, { ...recording, id: "two", title: "PRIVATE_DRAFT", ready: false },
        { ...recording, id: "three", title: "PRIVATE_BUYER", track: undefined }] };
    } },
  });
  const page = load("app/membros/trilha/implementacao/page.tsx").default;
  const view = async index => renderToStaticMarkup(await page(workbookProps("equipe-" + index)));
  for (const i of [1,2,3]) assert.doesNotMatch(await view(i), /Grok Bot|grok\.com\/bot\/download|Copiar prompt|PRIVATE_/);
  assert.equal(reads, 0);
  allowed = true;
  const first = await view(1);
  for (const label of ["Auto Review", "195×", "OpenClaw", "Gemini", "Software 3.0"]) assert.ok(first.includes(label));
  assert.doesNotMatch(first.split("O que é um agente?")[0], /congresso|passe geral|ingresso|saturn-v/i);
  assert.match(first, /<details><summary data-ap-disclosure="">Outro exemplo · inscrição em um congresso<\/summary>/);
  assert.doesNotMatch(first, /saturn-v|Congresso Espacial/);
  const intro = first.match(/<header[^>]*data-reading="0"[^>]*>(.*?)<\/header>/)?.[1];
  assert.match(intro, /Aprenda a delegar com o Grok Bot/);
  assert.ok(first.includes('href="https://grok.com/bot/download" target="_blank" rel="noopener noreferrer"'));
  assert.equal(first.match(/Baixar Grok Bot/g).length, 1);
  assert.match(first, /id="simulacao"/);
  assert.match(first, /Preparar rascunho/);
  assert.match(first, /Abrir Big Boss/);
  assert.equal(first.match(/aria-pressed="/g).length, 6);
  assert.equal(first.match(/<dt>/g).length, 13);
  assert.equal(first.match(/<small>[^<]+Leitura principal/g).length, 2);
  assert.equal(first.match(/<li><a href="https:/g).length, 18);
  const second = await view(2);
  const codes = [...second.matchAll(/<strong>([BIA]\d+)<\/strong>/g)].map(m => m[1]);
  assert.deepEqual(codes, [["B",17],["I",15],["A",8]].flatMap(([letter,n]) => Array.from({length:n},(_,i)=>letter+(i+1))));
  assert.equal(second.match(/9PEVcRB-D54\?t=/g).length, 39);
  assert.equal(second.match(/<dt>/g).length, 5);
  assert.match(second, /Praticar aqui/);
  assert.equal(second.match(/type="checkbox"/g).length, 3);
  const third = await view(3);
  assert.doesNotMatch(second + third, /Baixar Grok Bot|grok\.com\/bot\/download/);
  for (const html of [first, second, third]) {
    assert.match(html, /Materiais da compra/);
    assert.match(html, /caderno=equipe-/);
    assert.doesNotMatch(html, /<iframe|allow-same-origin|srcDoc=/);
  }
  assert.equal(third.match(/<section id="area-/g).length, 6);
  assert.match(third, /aria-label="Buscar agentes"/);
  assert.match(third, /aria-label="Filtrar por área"/);
  assert.equal(third.match(/Copiar prompt/g).length, 27);
  assert.equal(third.match(/minha aprovação específica/g).length, 27);
  assert.doesNotMatch(first + second + third, /<video|private library error|Conteúdo pendente|cursor\.com|em breve/i);
  offline = false;
  assert.doesNotMatch(await view(1), /<video|Exemplo autorizado/);
  const video = await view(2);
  for (const id of ["movie", "attachment", "caption"]) assert.ok(video.includes("/" + id + "?trilha=1"));
  assert.match(video, /Exemplo autorizado/);
  assert.match(video, /Concluir módulo/);
  assert.doesNotMatch(video, /PRIVATE_/);
});

function progressValues(html) {
  return [...html.matchAll(/<progress\b[^>]*>/g)].map(([tag]) => {
    assert.match(tag, /max="100"/);
    return [tag.match(/aria-label="([^"]+)"/)[1], Number(tag.match(/value="(\d+)"/)[1])];
  });
}

test("module reading reserves 100% for explicit completion and weighs each module equally", () => {
  const { modulePercentage, coursePercentage, initialModule } = opportunityLoader()("lib/deliverables/team-progress.ts");
  const records = [1, 2, 3].map(initialModule);
  assert.equal(modulePercentage(), 0);
  assert.equal(coursePercentage([]), 0);
  records[0].reached = 95;
  assert.equal(modulePercentage(records[0]), 95);
  assert.equal(coursePercentage(records), 32);
  records[0].completed = true;
  assert.equal(modulePercentage(records[0]), 100);
  assert.equal(coursePercentage(records), 33);
  records[1].completed = true;
  assert.equal(coursePercentage(records), 67);
  records[2].completed = true;
  assert.equal(coursePercentage(records), 100);
  records[0].completed = false;
  assert.equal(coursePercentage(records), 98);
});

test("Equipe IA resumes only the signed-in member's course and respects direct links", async () => {
  let allowed = true, reads = 0;
  const load = opportunityLoader({ ...uiMocks,
    "@/lib/deliverables/first-deploy-activity": { firstDeployActivity: async () => ({ member, access: { allowed } }) },
    "@/components/members/member-workspace": { MemberWorkspace: ({ children }) => children },
    "@/lib/deliverables/team-progress-store": { readPresentationProgress: async id => {
      assert.equal(id, member.id);
      reads++;
      return { position: 370, completed: false };
    }, readSetupProgress: async id => {
      assert.equal(id, member.id);
      reads++;
      return [{ module: 2, setup: { step: 1, checks: [true, false, false] } }];
    }, readTeamProgress: async id => {
      assert.equal(id, member.id);
      reads++;
      return [
        { module: 2, position: 410, reached: 50, completed: false, exercises: { review: "02", "review:practice": "B3" } },
        { module: 1, position: 0, reached: 90, completed: true, exercises: {} },
      ];
    } },
  });
  const page = load("app/membros/trilha/implementacao/page.tsx").default;
  const view = async id => renderToStaticMarkup(await page(implementationProps(id)));
  const viewChapter = async number => renderToStaticMarkup(await page(implementationProps(undefined, number)));
  const index = await view();
  assert.doesNotMatch(index, /Continuar no módulo|B3|equipe-1|equipe-2|equipe-3|<ol/);
  assert.match(index, /Módulo 2 de 3 · 1 de 9 passos concluídos/);
  assert.ok(index.includes('href="' + implementation + '?capitulo=2"'));
  const study = await viewChapter("2");
  assert.match(study, /<h3>Configure um agente/);
  assert.match(study, /1 de 9 passos concluídos/);
  const show = async modo => renderToStaticMarkup(await page({ searchParams: Promise.resolve({ capitulo: "2", modo }) }));
  const reading = await show("leitura");
  assert.equal(reading.match(/<h3>/g).length, 9);
  assert.match(reading, /Instale o Grok Bot.*Abra o Big Boss.*Configure um agente.*Salve e repita o teste/s);
  assert.match(reading, /Copiar instruções/);
  assert.match(reading, /https:\/\/x\.ai\/bot\/3PfrUkn-FSAQHLWGd2S5X/);
  const slides = await show("slides");
  assert.equal(slides.match(/<option /g).length, 9);
  assert.match(slides, /Leitura contínua/);
  assert.match(slides, /Tela cheia/);
  for (const html of [study, reading, slides, await view("equipe-1"), await view("equipe-3"),
    renderToStaticMarkup(await page(implementationProps(undefined, undefined, "equipe-3")))]) {
    assert.doesNotMatch(html, /<iframe|Out of Office|check-in|viagem|casos de uso|simulacao|agentes em números|40 práticas|27 agentes|B3|caderno=/i);
  }
  const event = await show("evento");
  assert.ok(event.includes('src="/api/membros/trilha/equipe/apresentacao?exibir=1&amp;modo=leitura"'));
  assert.match(event, /Apresentar slides/);
  const material = async id => renderToStaticMarkup(await page(workbookProps(id)));
  const resumed = await material("equipe");
  assert.match(resumed, /Configure seu/);
  assert.match(resumed, /50% do curso/);
  assert.match(resumed, /2 de 3/);
  assert.match(resumed, /value="B3" selected/);
  assert.deepEqual(progressValues(resumed), [["Progresso do módulo 2", 50]]);
  const third = await material("equipe-3");
  assert.match(third, /Qual tarefa você/);
  assert.match(third, /0% do módulo/);
  assert.match(third, /50% do curso/);
  assert.deepEqual(progressValues(third), [["Progresso do módulo 3", 0]]);
  const first = await material("equipe-1");
  assert.match(first, /Desfazer conclusão/);
  assert.deepEqual(progressValues(first), [["Progresso do módulo 1", 100]]);
  for (const html of [await viewChapter("1"), await viewChapter("3"), await view("nota-fiscal")]) {
    assert.deepEqual(progressValues(html), []);
  }
  assert.equal(reads, 9);
  allowed = false;
  for (const html of [await view(), await viewChapter("2"), await view("equipe")]) {
    assert.doesNotMatch(html, /Continuar de onde parou|modulo=equipe|Continuar no módulo|Configure seu|<progress|% do curso|B3/);
  }
  assert.equal(reads, 9);
});

test("an unavailable progress store does not turn an existing course into a new one", async () => {
  const load = opportunityLoader({ ...uiMocks,
    "@/lib/deliverables/first-deploy-activity": { firstDeployActivity: async () => ({ member, access: { allowed: true } }) },
    "@/components/members/member-workspace": { MemberWorkspace: ({ children }) => children },
    "@/lib/deliverables/team-progress-store": { readSetupProgress: async () => { throw Error("private DB error"); }, readTeamProgress: async () => { throw Error("private DB error"); }, readPresentationProgress: async () => { throw Error("private DB error"); } },
  });
  const page = load("app/membros/trilha/implementacao/page.tsx").default;
  for (const chapter of [undefined, "2"]) {
    const body = renderToStaticMarkup(await page(implementationProps(undefined, chapter)));
    if (chapter) assert.match(body, /Sem sincronização/);
    assert.doesNotMatch(body, /<progress|0% do curso|Começar curso|Continuar de onde parou|private DB error/);
    if (chapter) assert.match(body, /Instale o Grok Bot/);
  }
});

test("a compra de Equipe IA abre só o capítulo 2 e usa os arquivos do comprador", async t => {
  const old = process.env.STRIPE_GROK_PAYMENT_LINK_ID;
  t.after(() => {
    if (old === undefined) delete process.env.STRIPE_GROK_PAYMENT_LINK_ID;
    else process.env.STRIPE_GROK_PAYMENT_LINK_ID = old;
  });
  process.env.STRIPE_GROK_PAYMENT_LINK_ID = "plink_local";
  let state = "granted";
  const recording = { id: "one", ready: true, module: 2, position: 1, title: "Exemplo do curso",
    video: { id: "movie" }, captions: { id: "caption" }, materials: [{ id: "attachment", name: "guia.txt" }] };
  const load = opportunityLoader({
    ...uiMocks,
    "next/navigation": { redirect: href => { throw Error("REDIRECT " + href); } },
    "@/lib/members/dal": { requireSignedInMember: async (next, options) => {
      assert.equal(options.allowRadarSetup, true);
      return member;
    } },
    "@/lib/billing/course-store": { COURSE_PATH: "/membros/cursos/equipe", courseAccess: async () => state },
    "@/lib/billing/community-store": { communityAccess: async () => ({ active: false }) },
    "@/lib/deliverables/first-deploy-activity": { firstDeployActivity: async () => ({ member, access: { allowed: false } }) },
    "@/components/members/member-workspace": { MemberWorkspace: ({ children }) => children },
    "@/lib/courses/library": { library: async () => ({ lessons: [recording,
      { ...recording, id: "two", title: "PRIVATE_DRAFT", ready: false }] }) },
  });
  const page = load("app/membros/trilha/implementacao/page.tsx").default;
  const view = async (...args) => renderToStaticMarkup(await page(implementationProps(...args)));
  await assert.rejects(view(), { message: "REDIRECT " + implementation + "?capitulo=2" });
  await assert.rejects(load("app/membros/trilha/page.tsx").default(), { message: "REDIRECT " + implementation + "?capitulo=2" });
  const chapter = await view(undefined, "2");
  assert.match(chapter, /Instale o Grok Bot/);
  assert.doesNotMatch(chapter, /capitulo=[13]|Todos os capítulos|Prévia administrativa/);
  for (const id of ["equipe", "equipe-1", "equipe-2", "equipe-3"]) {
    const html = await view(id);
    if (id === "equipe-2") assert.match(html, /Abrir Big Boss/);
    assert.doesNotMatch(html, /PRIVATE_DRAFT|trilha=1/);
    assert.match(html, /Módulos do curso/);
    assert.match(html, /Progresso do setup/);
    assert.doesNotMatch(html, /Exemplo do curso|viagem|caderno=/);
    const material = renderToStaticMarkup(await page(workbookProps(id)));
    assert.doesNotMatch(material, /PRIVATE_DRAFT|trilha=1/);
    if (id === "equipe-1") assert.match(material, /id="simulacao"/);
    if (id === "equipe-2") assert.equal((material.match(/<strong>[BIA]\d+<\/strong>/g) ?? []).length, 40);
    if (id === "equipe-3") assert.equal((material.match(/Copiar prompt/g) ?? []).length, 27);
    if (id === "equipe-2") assert.match(material, /Exemplo do curso/);
    else assert.doesNotMatch(material, /Exemplo do curso/);
  }
  for (const args of [[undefined, "1"], [undefined, "3"], ["nota-fiscal"], ["equipe-4"], [["equipe-1", "equipe-2"]]]) {
    assert.match(await view(...args), /data-locked-preview="trilha"/);
  }
  for (state of ["verify", "missing", "inactive"]) {
    assert.doesNotMatch(await view("equipe-2"), /Abrir Big Boss|Exemplo do curso|Praticar aqui|<iframe/);
    assert.doesNotMatch(renderToStaticMarkup(await page(workbookProps("equipe-2"))), /Abrir Big Boss|Exemplo do curso|Praticar aqui/);
    assert.match(await view(undefined, "2"), /data-locked-preview="trilha"/);
  }
});

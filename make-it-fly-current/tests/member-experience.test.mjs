import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const Link = ({ children, prefetch, ...props }) => { void prefetch; return React.createElement("a", props, children); };
const member = { id: "synthetic-member", name: "Pessoa Revisora", username: "revisora", role: "member", image: null };
const uiMocks = { "next/link": { __esModule: true, default: Link }, "@/components/members/member-bar": { MemberBar: () => null } };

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

test("the learning page requires a session and shows the guide only for its published activity", async () => {
  let signedIn = false;
  let activity;
  const LearningPage = opportunityLoader({ ...uiMocks,
    "@/lib/deliverables/first-deploy-activity": { firstDeployActivity: async path => {
      assert.equal(path, "/membros/trilha");
      if (!signedIn) throw Error("SIGN_IN_REQUIRED");
      return { member, access: { allowed: true }, activity };
    } },
    "@/components/members/member-workspace": { MemberWorkspace: ({ current, children }) => {
      assert.equal(current, "trilha");
      return children;
    } },
  })("app/membros/trilha/page.tsx").default;
  await assert.rejects(LearningPage(), /SIGN_IN_REQUIRED/);
  signedIn = true;
  const html = renderToStaticMarkup(await LearningPage());
  assert.match(html, /Nenhuma atividade disponível/);
  assert.doesNotMatch(html, /Em breve|Um primeiro resultado com IA|name="activityId"|Conhecer a assinatura anual/);
  activity = { id: "ab4bc7a8-e19f-45bf-9848-bdf3b909cf09", name: "3. Confira e decida o próximo passo", completed: true };
  const published = renderToStaticMarkup(await LearningPage());
  const tracks = [...published.matchAll(/<section[^>]+aria-labelledby="(aprendizagem|implementacao)">/g)];
  assert.deepEqual(tracks.map(match => match[1]), ["aprendizagem", "implementacao"]);
  const learning = published.slice(tracks[0].index, tracks[1].index);
  const implementation = published.slice(tracks[1].index);
  assert.match(learning, /Trilha de Aprendizagem/);
  assert.match(learning, /Ainda não há aulas publicadas/);
  assert.doesNotMatch(learning, /primeiro-deploy|Infraestrutura web|PRD/);
  assert.match(implementation, /Trilha de Implementação/);
  const chapters = [...implementation.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/g)].map(match => match[1]);
  assert.equal(chapters.length, 3);
  const [project, team, invoice] = chapters;
  assert.match(project, /<h3>Capítulo 1 · Iniciar Projeto com IA<\/h3>/);
  assert.match(team, /<h3>Capítulo 2 · Crie sua equipe de funcionários<\/h3>/);
  assert.deepEqual([...team.matchAll(/<li>(.*?)<\/li>/g)].map(match => match[1]), ["Módulo 1", "Módulo 2", "Módulo 3"]);
  assert.match(invoice, /<h3>Capítulo 3 · Gerar NF com IA<\/h3><p>Módulo único/);
  assert.doesNotMatch(team + invoice, /href=|<button/);
  assert.doesNotMatch(published, /Confira e decida o próximo passo/);
  assert.deepEqual([...project.matchAll(/<h4>(Módulo .*?)<\/h4>/g)].map(match => match[1]), [
    "Módulo 1 · Caixa de PRD",
    "Módulo 2 · Infraestrutura web",
    "Módulo 3 · Como deployar seu projeto",
  ]);
  assert.match(project, /href="\/membros\/trilha\/primeiro-deploy#infraestrutura"/);
  assert.match(project, /href="\/membros\/trilha\/primeiro-deploy#valide-entrega"/);
  activity = { ...activity, name: "Outro título editorial", completed: false };
  const revised = renderToStaticMarkup(await LearningPage());
  assert.match(revised, /Outro título editorial/);
  assert.doesNotMatch(revised, /Atividade concluída/);
  assert.ok(published.includes(`id="atividade-${activity.id}"`));
  assert.match(published, /href="\/membros\/trilha\/primeiro-deploy"/);
  assert.match(published, /Atividade concluída/);
  assert.doesNotMatch(published, /Em breve|Conhecer a assinatura anual/);
});

test("the track and direct guide URL check annual rights before fetching activity or rendering material", async () => {
  let signedIn = false, paid = false, reads = 0, renders = 0;
  let current = member;
  const guide = "/membros/trilha/primeiro-deploy";
  const load = opportunityLoader({ ...uiMocks,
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
  const trackPage = load("app/membros/trilha/page.tsx").default;
  const guidePage = load("app/membros/trilha/primeiro-deploy/page.tsx").default;
  await assert.rejects(trackPage(), { message: "LOGIN /membros/trilha" });
  await assert.rejects(guidePage(), { message: "LOGIN " + guide });
  signedIn = true;
  for (const [page, path] of [[trackPage, "/membros/trilha"], [guidePage, guide]]) {
    const html = renderToStaticMarkup(await page());
    assert.match(html, /data-locked-preview="trilha"/);
    assert.ok(html.includes(`/comunidade?next=${encodeURIComponent(path)}#plano-anual`));
    assert.doesNotMatch(html, /PRIVATE_|<iframe|<form|Atividade concluída|srcDoc=|Capítulo 1|Caixa de PRD|Infraestrutura web|Como deployar/i);
  }
  assert.equal(reads, 0);
  assert.equal(renders, 0);
  paid = true;
  assert.match(renderToStaticMarkup(await trackPage()), /PRIVATE_ACTIVITY/);
  assert.match(renderToStaticMarkup(await guidePage()), /PRIVATE_GUIDE/);
  assert.equal(renders, 1);
  paid = false;
  assert.match(renderToStaticMarkup(await guidePage()), /data-locked-preview="trilha"/);
  assert.equal(reads, 2);
  assert.equal(renders, 1);
  for (const id of ["admin", "admin2"]) {
    current = { ...member, role: "admin", id };
    assert.match(renderToStaticMarkup(await trackPage()), /PRIVATE_ACTIVITY/);
    assert.match(renderToStaticMarkup(await guidePage()), /PRIVATE_GUIDE/);
  }
  assert.equal(renders, 3);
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
  assert.doesNotMatch(html, /href="\/membros\/ferramentas"/);
  for (const path of ["/membros/beneficios", "/membros/oportunidades", "/membros/assinatura"]) assert.ok(html.includes(`href="${path}"`), path);
  const cards = [...html.matchAll(/<li data-ap-icon="(implementacao|trilha)"[^>]*>(.*?)<\/li>/g)];
  assert.deepEqual(cards.map(card => card[1]), ["implementacao", "trilha"]);
  assert.match(cards[0][2], /<h3>Trilha de Implementação<\/h3>.*href="\/membros\/trilha#implementacao"/);
  assert.match(cards[1][2], /<h3>Trilha de Aprendizagem<\/h3>.*href="\/membros\/trilha#aprendizagem"/);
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
  assert.match(html, /href="\/membros\/ferramentas"/);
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
  assert.ok(html.includes(`href="/membros/perfil/${member.username}"`));
  assert.match(html, /Voltar ao site/);
  assert.doesNotMatch(html, /href="\/admin"|email|synthetic-member/);
  assert.match(render({ ...member, role: "admin" }), /href="\/admin"/);
});

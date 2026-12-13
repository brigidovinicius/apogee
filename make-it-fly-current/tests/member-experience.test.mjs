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
  for (const kind of ["ferramentas", "beneficios", "forum", "calendario", "colecoes", "perfil"]) {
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
      return { member, activity };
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
  assert.match(html, /href="\/membros"[^>]*>Voltar à minha comunidade<\/a>/);
  assert.doesNotMatch(html, /Ver módulos práticos|href="\/membros\/trilha\/primeiro-deploy/);
  assert.doesNotMatch(html, /Em breve|Um primeiro resultado com IA|name="activityId"|Conhecer a assinatura anual/);
  activity = { id: "ab4bc7a8-e19f-45bf-9848-bdf3b909cf09", name: "3. Confira e decida o próximo passo", completed: true };
  const published = renderToStaticMarkup(await LearningPage());
  const index = published.match(/<nav[^>]*aria-label="Trilhas"[^>]*>(.*?)<\/nav>/)[1];
  assert.deepEqual([...index.matchAll(/href="([^"]+)"/g)].map(match => match[1]), ["#aprendizagem", "#implementacao"]);
  const tracks = [...published.matchAll(/<section[^>]+aria-labelledby="(aprendizagem|implementacao)">/g)];
  assert.deepEqual(tracks.map(match => match[1]), ["aprendizagem", "implementacao"]);
  const learning = published.slice(tracks[0].index, tracks[1].index);
  const implementation = published.slice(tracks[1].index);
  assert.match(learning, /Trilha de Aprendizagem/);
  assert.match(learning, /Aulas sobre os fundamentos da IA em preparação/);
  assert.match(learning, /href="#implementacao"[^>]*>Ver módulos práticos/);
  assert.doesNotMatch(learning, /primeiro-deploy|Infraestrutura web|PRD/);
  assert.match(implementation, /Trilha de Implementação/);
  const chapters = [...implementation.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/g)].map(match => match[1]);
  assert.equal(chapters.length, 3);
  const [project, team, invoice] = chapters;
  assert.match(project, /Capítulo 1.*Do primeiro prompt ao primeiro deploy<\/h3>/);
  assert.match(team, /Capítulo 2.*Monte sua equipe<\/h3>.*3 módulos em preparação/);
  assert.match(invoice, /Capítulo 3.*Gere notas fiscais com IA<\/h3>.*1 módulo em preparação/);
  assert.doesNotMatch(team + invoice, /href=|<button/);
  assert.doesNotMatch(published, /Confira e decida o próximo passo/);
  const modules = [...project.matchAll(/<li>(.*?)<\/li>/g)].map(match => match[1]);
  assert.deepEqual(modules.map(row => row.match(/<h4>(.*?)<\/h4>/)[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()), [
    "Módulo 1 Defina a primeira entrega do seu projeto",
    "Módulo 2 Prepare o ambiente de desenvolvimento",
    "Módulo 3 Coloque seu projeto no ar",
  ]);
  assert.deepEqual(modules.map(row => [...row.matchAll(/href="([^"]+)"/g)].map(match => match[1])), [
    ["/membros/trilha/primeiro-deploy"],
    ["/membros/trilha/primeiro-deploy#infraestrutura"],
    ["/membros/trilha/primeiro-deploy#valide-entrega"],
  ]);
  assert.match(project, /Revisar o guia/);
  activity = { ...activity, name: "Outro título editorial", completed: false };
  const revised = renderToStaticMarkup(await LearningPage());
  assert.match(revised, /Outro título editorial/);
  assert.match(revised, /data-ap-button="primary"[^>]*>Criar meu PRD/);
  assert.doesNotMatch(revised, /Atividade concluída/);
  assert.ok(published.includes(`id="atividade-${activity.id}"`));
  assert.match(published, /href="\/membros\/trilha\/primeiro-deploy"/);
  assert.match(published, /Atividade concluída/);
  assert.doesNotMatch(published, /Em breve|Conhecer a assinatura anual/);
});

test("free accounts see separate track cards on the home and the forum on its own page", async () => {
  let forumReads = 0, radarActive = false, calendarEnabled = true;
  const load = opportunityLoader({ ...uiMocks,
    "@/lib/members/dal": { requireSignedInMember: async () => member },
    "@/lib/members/forum": { listCategories: async () => { forumReads++; return [{ id: 1, slug: "boas-vindas", name: "Boas-vindas", topics: 0, replies: 0 }]; } },
    "@/lib/billing/store": { radarAccess: async () => ({ active: radarActive }) },
    "@/lib/opportunities/personal-calendar": { personalCalendarEnabled: () => calendarEnabled, savedOpportunities: async () => [] },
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
  assert.doesNotMatch(html, /<h3>Educação<\/h3>|Ver trilhas/);
  assert.match(html, /<h3>Radar<\/h3><p>Encontre eventos e oportunidades de acordo com seus interesses\.<\/p>/);
  assert.doesNotMatch(html, /Conversas da comunidade|\/membros\/forum\/boas-vindas|Verificar minha conta|data-locked-preview="forum"/);
  const calendarHref = 'href="/membros/meu-calendario"';
  assert.ok(!html.includes(calendarHref));
  radarActive = true;
  const entitled = renderToStaticMarkup(await load("app/membros/page.tsx").default());
  const shortcut = entitled.indexOf(calendarHref);
  assert.ok(shortcut >= 0 && shortcut < entitled.indexOf("<h1>Minha comunidade</h1>"));
  calendarEnabled = false;
  const disabledHome = renderToStaticMarkup(await load("app/membros/page.tsx").default());
  assert.ok(!disabledHome.includes(calendarHref));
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
    "@/lib/members/db": { getSql: () => async (query) => {
      assert.doesNotMatch(query.join(""), /member_learning/);
      return [{ ferramentas: true }];
    } },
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

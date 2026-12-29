import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const path = "/membros/notificacoes";
const member = { id: "current", username: "membro", name: "Pessoa de teste", role: "member", radarPromptSession: "current-session" };
const { profileTags } = opportunityLoader()("lib/opportunities/radar-preferences.ts");
const { languageLabels } = opportunityLoader()("lib/opportunities/language-labels.ts");
const details = {
  tags: profileTags({ profiles: ["builder", "builder"], interests: ["ia", "unknown", "ia"] }),
  languages: languageLabels({ en: "B2", unknown: "C1", es: "invalid" }),
};
const ui = {
  "next/link": { __esModule: true, default: ({ prefetch, ...props }) => {
    if (/^\/membros\/(notificacoes|beneficios|ferramentas|oportunidades)/.test(props.href)) {
      assert.equal(prefetch, false);
    }
    return createElement("a", props);
  } },
  "./actions": { changeNotification: async () => ({ ok: true }) },
  "@/components/members/member-workspace": { MemberWorkspace: ({ children }) => children },
};

function page(memberInbox, signedIn = true) {
  return opportunityLoader({
    ...ui,
    "@/lib/members/dal": { requireSignedInMember: async href => {
      assert.equal(href, path);
      if (!signedIn) throw Error("sign-in");
      return member;
    } },
    "@/lib/recommendations/inbox": { memberInbox },
  })("app/membros/notificacoes/page.tsx").default;
}

test("notification centre authenticates before loading and exposes no account data to signed-out visitors", async () => {
  let read = false;
  await assert.rejects(page(async () => { read = true; }, false)(), /sign-in/);
  assert.equal(read, false);
  const { AccountProvider, AccountMenu } = opportunityLoader({
    ...ui, "next/navigation": { useRouter: () => ({}), usePathname: () => "/membros" },
    "@/app/membros/actions": { signOut() {} },
  })("components/members/account-menu.tsx");
  const header = account => renderToStaticMarkup(createElement(AccountProvider, { account }, createElement(AccountMenu)));
  assert.doesNotMatch(header(null), /notificacoes/);
  assert.match(header(member), /href="\/membros\/notificacoes"/);
});

test("notification centre distinguishes missing profile, empty results and service failure", async () => {
  const render = async data => renderToStaticMarkup(await page(async id => {
    assert.equal(id, member.id);
    if (!data) throw Error("private information");
    return data;
  })());
  const profile = await render({ items: [], hasProfile: false });
  assert.match(profile, /Escolher interesses/);
  assert.match(profile, /href="\/membros\/notificacoes\/preferencias"/);
  const empty = await render({ ...details, items: [], hasProfile: true });
  assert.match(empty, /Nenhuma notificação por enquanto/);
  assert.match(empty, /Meu perfil e interesses/);
  assert.match(empty, /Inglês · B2/);
  assert.match(empty, /Editar perfil, interesses e idiomas/);
  assert.equal(empty.match(/Inteligência artificial/g)?.length, 1);
  assert.equal(empty.match(/Builder/g)?.length, 1);
  assert.doesNotMatch(empty, /unknown|invalid|Espanhol|C1/);
  const failure = await render(null);
  assert.match(failure, /Tentar novamente/);
  assert.doesNotMatch(failure, /private information|Nenhuma notificação/);
});

test("inbox previews use Brasília time, distinguish date-only deadlines and keep actions separate from navigation", async () => {
  const common = { createdAt: Date.parse("2026-12-16T01:01:00Z"), score: 21, reason: "Você acompanha dados." };
  const items = [
    { ...common, id: "a", title: "Estudo", href: "/membros/oportunidades/a", source: "radar", urgent: true,
      deadline: Date.parse("2026-12-17T02:59:59Z"), hasDeadlineTime: false, checkRequirements: true },
    { ...common, id: "b", title: "App", href: "/membros/ferramentas#ferramenta-b", source: "tool", read: true },
    { ...common, id: "c", title: "Oferta", href: "/membros/beneficios/c", source: "benefit" },
  ];
  const html = renderToStaticMarkup(await page(async () => ({ ...details, items, hasProfile: true, partial: true }))());
  assert.match(html, /temporariamente indisponíveis/);
  assert.match(html, /Não lidas \(2\)/);
  assert.match(html, /Marcar todas como lidas/);
  assert.match(html, /name="sessionKey" value="current-session"/);
  assert.equal(html.match(/value="read"/g).length, 2);
  assert.equal(html.match(/value="dismiss"/g).length, 3);
  assert.match(html, /Confira os requisitos na ficha/);
  assert.match(html, /22:01/);
  assert.match(html, /Prazo próximo/);
  assert.doesNotMatch(html, /23:59/);
  for (const item of items) assert.ok(html.includes(`href="${item.href}"`));
});

test("a mark-all form from a previous session cannot mark another member's inbox as read", async () => {
  const writes = [];
  const { changeNotification } = opportunityLoader({
    "@/lib/members/dal": { requireSignedInMember: async () => member },
    "@/lib/recommendations/inbox": { updateNotification: async (...args) => { writes.push(args); return true; } },
    "next/cache": { revalidatePath() {} },
  })("app/membros/notificacoes/actions.ts");
  const form = new FormData();
  form.set("intent", "all");
  assert.deepEqual(await changeNotification(null, form), { ok: false });
  form.set("sessionKey", "old-session");
  assert.deepEqual(await changeNotification(null, form), { ok: false });
  assert.deepEqual(writes, []);
  form.set("sessionKey", member.radarPromptSession);
  assert.deepEqual(await changeNotification(null, form), { ok: true });
  assert.deepEqual(writes, [[member.id, "all", ""]]);
});

test("a finished album search links straight to the saved view even without recommendations", async () => {
  const render = opportunityLoader({
    ...ui,
    "@/lib/members/dal": { requireSignedInMember: async () => member },
    "@/lib/recommendations/inbox": { memberInbox: async () => ({ ...details, items: [], hasProfile: true }) },
    "@/lib/eventos/busca": { officeSearch: async id => {
      assert.equal(id, member.id);
      return { state: "ready", unread: true, found: 3, added: 1 };
    } },
  })("app/membros/notificacoes/page.tsx").default;
  const html = renderToStaticMarkup(await render());
  assert.match(html, /Fotos do Out of Office/);
  assert.match(html, /Encontramos 3 fotos/);
  assert.match(html, /href="\/membros\/eventos\/out-of-office#minhas-fotos"/);
  assert.doesNotMatch(html, /Nenhuma notificação/);
});

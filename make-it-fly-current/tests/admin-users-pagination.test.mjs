import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PgDialect } from "drizzle-orm/pg-core";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const dialect = new PgDialect();
const account = {
  id: "fixture",
  name: "Pessoa de teste",
  username: "teste",
  email: "teste@example.test",
  emailVerified: true,
  role: "member",
  createdAt: new Date("2026-12-08T15:00:00Z"),
};

function fixture(total) {
  const queries = [];
  const db = { select(fields) {
    const query = {};
    queries.push(query);
    const chain = {
      from() { return chain; },
      where(value) { query.where = dialect.sqlToQuery(value); return chain; },
      orderBy(...value) { query.order = value.map(item => dialect.sqlToQuery(item).sql); return chain; },
      limit(value) { query.limit = value; return chain; },
      offset(value) { query.offset = value; return chain; },
      then(resolve, reject) { return Promise.resolve("value" in fields ? [{ value: total }] : [account]).then(resolve, reject); },
    };
    return chain;
  } };
  const transaction = [];
  const authorized = [];
  const load = opportunityLoader({
    "@/lib/admin/access": { requireAdmin: async (path) => { authorized.push(path); } },
    "@/lib/members/db": { getDb: () => ({ transaction(run, options) {
      transaction.push(options);
      return run(db);
    } }) },
    "next/link": { __esModule: true, default: props => createElement("a", { href: props.href }, props.children) },
    "next/navigation": { usePathname: () => "/admin/usuarios" },
  });
  return { load, queries, transaction, authorized };
}

test("admin user pages keep count, filters and rows in the same snapshot with stable ordering", async () => {
  const state = fixture(103);
  const { listAdminUsers } = state.load("lib/admin/data.ts");
  const result = await listAdminUsers("  ciência & inovação  ", "member", "99");
  assert.equal(result.page, 3);
  assert.equal(result.pageCount, 3);
  assert.equal(result.search, "ciência & inovação");
  assert.deepEqual(state.authorized, ["/admin/usuarios"]);
  assert.equal(state.transaction[0].isolationLevel, "repeatable read");
  assert.equal(state.transaction[0].accessMode, "read only");
  assert.deepEqual(state.queries[0].where, state.queries[1].where);
  assert.deepEqual(state.queries[1].order, ['"user"."created_at" desc', '"user"."id" desc']);
  assert.equal(state.queries[1].limit, 50);
  assert.equal(state.queries[1].offset, 100);
});

test("admin user pagination preserves search and role and brings navigation back to the result heading", async () => {
  const state = fixture(103);
  const page = state.load("app/admin/usuarios/page.tsx").default;
  const html = renderToStaticMarkup(await page({
    searchParams: Promise.resolve({ busca: "ciência & inovação", papel: "member", pagina: "2" }),
  }));
  assert.match(html, /Página 2 de 3/);
  assert.match(html, /href="\/admin\/usuarios\/perfis\/fixture"/);
  assert.match(html, /papel=member#users-result-title">Anterior/);
  assert.match(html, /papel=member&amp;pagina=3#users-result-title">Próxima/);
  assert.match(html, /busca=ci%C3%AAncia\+%26\+inova%C3%A7%C3%A3o/);
  assert.doesNotMatch(html, /Mostrando as 50 contas mais recentes/);
});

test("Escape closes the compact admin menu and focuses its summary", () => {
  const state = fixture(0);
  const { AdminMobileMenu } = state.load("components/admin/admin-nav.tsx");
  const details = AdminMobileMenu();
  let focused = false;
  let prevented = false;
  const menu = { open: true, querySelector: () => ({ focus: () => { focused = true; } }) };

  details.props.onKeyDown({ key: "Enter", currentTarget: menu, preventDefault: () => { prevented = true; } });
  assert.equal(menu.open, true);
  assert.equal(prevented, false);

  details.props.onKeyDown({ key: "Escape", currentTarget: menu, preventDefault: () => { prevented = true; } });
  assert.equal(menu.open, false);
  assert.equal(prevented, true);
  assert.equal(focused, true);
});

import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const load = opportunityLoader({
  "next/link": ({ children, ...props }) => h("a", props, children),
});
const { ActionButton, ActionLink, ActionSummary, FilterChip, IconButton } = load("components/ui/actions.tsx");

test("the native button defaults to a safe action and locks while pending", () => {
  const render = props => renderToStaticMarkup(h(ActionButton, { variant: "primary", ...props }, "Salvar alterações"));
  const ready = render({});
  assert.match(ready, /type="button"/);
  assert.match(ready, /data-ap-button="primary"/);
  assert.doesNotMatch(ready, /disabled|aria-busy/);
  const saving = render({ type: "submit", busy: true, pendingLabel: "Salvando…" });
  for (const attr of ['type="submit"', 'disabled=""', 'aria-busy="true"', "Salvando…"]) assert.ok(saving.includes(attr));
  assert.doesNotMatch(saving, /Salvar alterações/);
  assert.match(render({ disabled: true, busy: false }), /disabled=""/);
});

test("links, single icons, native disclosures and filters preserve their semantics", () => {
  const html = renderToStaticMarkup(h("section", null,
    h(ActionLink, { href: "/membros", variant: "secondary", size: "large" }, "Voltar"),
    h(IconButton, { "aria-label": "Fechar" }, h("svg", { "aria-hidden": true })),
    h("details", null, h(ActionSummary, null, "Ajuda")),
    h(FilterChip, { selected: false }, "Eventos")));
  assert.match(html, /<a href="\/membros" data-ap-button="secondary" data-ap-size="large">Voltar<\/a>/);
  assert.match(html, /<button[^>]*aria-label="Fechar"[^>]*data-ap-icon-only=""[^>]*data-ap-button="secondary"/);
  assert.match(html, /<summary data-ap-disclosure="">Ajuda<\/summary>/);
  assert.match(html, /data-ap-chip="" aria-pressed="false"/);
});

test("the gallery shows both themes without a live payment form or external navigation", () => {
  const html = renderToStaticMarkup(h(load("components/ui/action-catalogue.tsx").ActionCatalogue));
  for (const label of ["Fundo azul", "Fundo bege", "Texto longo"]) assert.ok(html.includes(label));
  for (const role of ["primary", "secondary", "checkout", "destructive"])
    assert.ok(html.includes('data-ap-button="' + role + '"'));
  assert.doesNotMatch(html, /<form\b|href="(?!#)/);
});

test("the component preview stays unavailable outside explicit development", async () => {
  const original = process.env.NODE_ENV;
  const flag = process.env.APOGEE_LOCAL_PREVIEW;
  try {
    const page = opportunityLoader({ "next/navigation": { notFound: () => null } })("app/previa/[screen]/page.tsx").default;
    for (const [env, enabled] of [["production", "1"], ["development", "0"], ["development", "1"]]) {
      process.env.NODE_ENV = env;
      process.env.APOGEE_LOCAL_PREVIEW = enabled;
      const result = await page({ params: Promise.resolve({ screen: "botoes" }) });
      assert.equal(Boolean(result), env === "development" && enabled === "1");
    }
  } finally {
    if (original == null) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = original;
    if (flag == null) delete process.env.APOGEE_LOCAL_PREVIEW;
    else process.env.APOGEE_LOCAL_PREVIEW = flag;
  }
});

test("the no-script fallback separates a checkout from a free detail action", () => {
  const { AutomaticDetailOpening } = opportunityLoader({
    "@/components/analytics/behavior-client": {},
  })("components/opportunities/automatic-detail-opening.tsx");
  const render = checkout => renderToStaticMarkup(h(AutomaticDetailOpening, { action: "/test", checkout }));
  const pay = render(true);
  const detail = render(false);
  assert.match(pay, /<noscript><button[^>]*data-ap-button="checkout"[^>]*>Continuar para pagamento<\/button>/);
  assert.match(pay, /type="submit"/);
  for (const html of [pay, detail]) assert.match(html, /data-ap-notice="" role="status"><\/p>/);
  assert.match(detail, /<noscript><button[^>]*data-ap-button="primary"[^>]*>Ver detalhes<\/button>/);
  assert.doesNotMatch(detail, /data-ap-button="checkout"/);
});

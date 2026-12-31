import assert from "node:assert/strict";
import test from "node:test";
import { inspectMarkup, inspectProject, inspectStyles } from "../scripts/action-contract.mjs";

test("web and Radar expose only classified actions", () => {
  const issues = inspectProject();
  assert.equal(issues.length, 0, issues.join("\n"));
});

test("new popups use the shared material and dialog controls", () => {
  for (const source of [
    "<dialog />", '<div role="alertdialog" />', '<aside popover="auto" />',
    'window.confirm("Excluir?")', 'window.alert("Erro")', 'window.prompt("Nome")',
  ]) assert.ok(inspectMarkup("app/test.tsx", source).length, source);
  for (const source of [
    '<GlassDialog heading="Detalhes" />', '<aside popover="auto" data-ap-popup="menu" />',
  ]) assert.deepEqual(inspectMarkup("app/test.tsx", source), []);
});

test("the action contract rejects bypasses", () => {
  for (const markup of [
    '<button type="button">Salvar</button>',
    '<ActionButton variant="primary" size="tiny">Abrir</ActionButton>',
    '<button type="button" data-ap-button="primary" className="backdrop-blur-md">Abrir</button>',
    '<section data-ap-size="small"><button type="button" data-ap-button="primary">Ir</button></section>',
    '<button data-ap-button="primary">Avançar</button>',
    '<button type="button" data-ap-button={ok ? "primary" : "ghost"}>Salvar</button>',
    '<button type="button" data-ap-control="avatar">Salvar</button>',
    '<button type="button" data-ap-chip="">Todos</button>',
    '<button type="button" data-ap-button="secondary"><X /></button>',
    '<IconButton aria-label=""><X /></IconButton>',
    '<ActionButton variant="primary" className="hover:bg-red-600">Ir</ActionButton>',
    '<ActionLink variant="secondary" style={{color:"red"}} href="/">Ir</ActionLink>',
    '<span data-ap-button="primary">Abrir</span>',
    '<summary>Informações</summary>', '<div role="button">Enviar</div>',
    '<Link className={styles.cta} href="/">Ir</Link>',
    'import { Button } from "@/components/ui/button";',
  ]) assert.ok(inspectMarkup("app/test.tsx", markup).length, markup);
  for (const css of ["button { background: pink }", ".newPage { --ap-glass-chip: red }", "[data-ap-chip] { backdrop-filter: blur(2px) }", ".page { --ap-primary-fill: pink }", "[data-ap-button] { padding: 0 }", ".page button { background: none !important }"])
    assert.ok(inspectStyles("app/test.module.css", css).length, css);
  assert.deepEqual(inspectStyles("app/test.module.css", ".row [data-ap-button] { width: 100% }"), []);
  assert.deepEqual(inspectMarkup("app/test.tsx", '<button type="button" data-ap-chip="" aria-pressed={chosen}>Todos</button>'), []);
});

test("a new route may arrange actions but may not restyle them", () => {
  const file = "app/nova/page.tsx";
  const classes = new Map();
  const page = 'import ui from "./page.module.css"; export default () => <ActionButton className={ui.confirm} variant="primary">Confirmar</ActionButton>';
  assert.deepEqual(inspectMarkup(file, page, classes), []);
  for (const css of [".confirm:hover { color: red }", ".bar button { padding: 0 }", ".confirm { min-height: 22px }"]) {
    assert.ok(inspectStyles("app/nova/page.module.css", css, classes).length, css);
  }
  assert.deepEqual(inspectStyles("app/nova/page.module.css", ".confirm { width: 100% }", classes), []);
});

test("payment actions on new pages require the green checkout variant", () => {
  for (const markup of [
    '<button type="button" data-ap-button="primary">Comprar agora</button>',
    '<button type="submit" data-ap-button="primary">{paid ? "Ir para pagamento" : "Ver detalhes"}</button>',
    '<ActionLink variant="secondary" href="/checkout">{actionLabels.subscribe}</ActionLink>',
    '<a href="/curso" data-ap-button="primary">Adquirir treinamento Grok Bot</a>',
    '<Link href="/form"><span>Assinar plano anual</span></Link>',
    '<a href="https://checkout.stripe.com/c/pay/example">Continuar</a>',
    '<ActionButton variant="primary" aria-label="Finalizar compra"><Cart /></ActionButton>',
    'import { ActionButton as Submit } from "@/components/ui/actions"; <Submit variant="primary">Pagar agora</Submit>',
  ]) assert.match(inspectMarkup("app/nova/page.tsx", markup).join("\n"), /checkout/, markup);
  for (const markup of [
    '<ActionButton variant="checkout">Comprar agora</ActionButton>',
    '<ActionButton variant="secondary">Assinar newsletter</ActionButton>',
    '<Link href="/ajuda">Como comprar o curso</Link>',
    '<button type="button" data-ap-button="primary">Ver planos</button>',
  ]) assert.deepEqual(inspectMarkup("app/nova/page.tsx", markup), [], markup);
});

test("aliases and empty icon names cannot bypass new-page checks", () => {
  for (const markup of [
    'import { ActionLink as Buy } from "@/components/ui/actions"; <Buy variant="ghost" href="/">Ir</Buy>',
    'import * as UI from "@/components/ui/actions"; <UI.ActionButton variant="primary" size="tiny">Ir</UI.ActionButton>',
    '<IconButton aria-label={""}><X /></IconButton>',
    '<IconButton aria-label={"   "}><X /></IconButton>',
    '<IconButton aria-label={undefined}><X /></IconButton>',
    '<ActionButton variant="secondary">{" "}</ActionButton>',
    '<ActionButton variant="secondary" children={null} />',
    '<button type="button" data-ap-button="secondary" aria-labelledby=""><X /></button>',
    '<button type="button" data-ap-button="primary" className="size-6">Ir</button>',
  ]) assert.ok(inspectMarkup("app/nova/page.tsx", markup).length, markup);
});

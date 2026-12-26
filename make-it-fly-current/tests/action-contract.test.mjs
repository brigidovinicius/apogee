import assert from "node:assert/strict";
import test from "node:test";
import { inspectMarkup, inspectProject, inspectStyles } from "../scripts/action-contract.mjs";

test("web and Radar expose only classified actions", () => {
  const issues = inspectProject();
  assert.equal(issues.length, 0, issues.join("\n"));
});

test("the action contract rejects bypasses", () => {
  for (const markup of [
    '<button type="button">Salvar</button>',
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
  for (const css of ["button { background: pink }", ".page { --ap-primary-fill: pink }", "[data-ap-button] { padding: 0 }", ".page button { background: none !important }"])
    assert.ok(inspectStyles("app/test.module.css", css).length, css);
  assert.deepEqual(inspectStyles("app/test.module.css", ".row [data-ap-button] { width: 100% }"), []);
  assert.deepEqual(inspectMarkup("app/test.tsx", '<button type="button" data-ap-chip="" aria-pressed={chosen}>Todos</button>'), []);
});

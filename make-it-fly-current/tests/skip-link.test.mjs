import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

function setupSkipLink(href, target) {
  const { SkipLink } = opportunityLoader()("components/site/skip-link.tsx");
  const [link, script] = SkipLink().props.children;
  const navigation = [];
  let follow;
  runInNewContext(script.props.dangerouslySetInnerHTML.__html, {
    URL,
    window: { location: { href }, history: { pushState: (...args) => navigation.push(args) } },
    document: {
      querySelector: () => null,
      getElementById: id => id === link.props.id ? {
        addEventListener(type, callback) {
          assert.equal(type, "click");
          follow = callback;
        },
      } : id === "experiencia" ? target : null,
    },
  });
  assert.equal(link.type, "a");
  assert.equal(link.props.href, "#experiencia");
  return { follow, navigation };
}

test("skip link moves focus and preserves the current route and filters before hydration", () => {
  const actions = [];
  const target = {
    setAttribute(name, value) { actions.push([name, value]); },
    scrollIntoView({ behavior }) { actions.push(["scroll", behavior]); },
    focus({ preventScroll }) { actions.push(["focus", preventScroll]); },
  };
  const { follow, navigation } = setupSkipLink("http://localhost/oportunidades?pagina=2#mural-title", target);
  follow({ button: 0, preventDefault: () => actions.push(["prevent"]) });
  assert.deepEqual(navigation, [[null, "", "http://localhost/oportunidades?pagina=2#experiencia"]]);
  assert.deepEqual(actions, [["prevent"], ["tabindex", "-1"], ["scroll", "instant"], ["focus", true]]);
});

test("modified activation and a pending destination keep native browser behavior", () => {
  const preventDefault = () => assert.fail("native navigation must remain available");
  const modified = setupSkipLink("http://localhost/galeria", {});
  modified.follow({ button: 0, ctrlKey: true, preventDefault });
  const streaming = setupSkipLink("http://localhost/galeria", null);
  streaming.follow({ button: 0, preventDefault });
  assert.deepEqual(modified.navigation, []);
  assert.deepEqual(streaming.navigation, []);
});

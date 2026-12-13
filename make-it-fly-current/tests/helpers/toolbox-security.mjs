import assert from "node:assert/strict";
import { securityFingerprint } from "../../lib/toolbox/repository-security.mjs";

// These receipts and network responses exist only inside isolated tests.
export function reviewFixture(t, cards) {
  const saved = process.env.APOGEE_TOOLBOX_SECURITY_REVIEWS;
  delete process.env.APOGEE_TOOLBOX_SECURITY_REVIEWS;
  t.after(() => {
    if (saved === undefined) delete process.env.APOGEE_TOOLBOX_SECURITY_REVIEWS;
    else process.env.APOGEE_TOOLBOX_SECURITY_REVIEWS = saved;
  });
  const receipts = {};
  const endpoints = new Map();
  const state = { commit: "d".repeat(40), calls: 0 };
  for (const card of cards) {
    const full_name = new URL(card.url).pathname.slice(1);
    const node_id = "TEST_" + endpoints.size;
    endpoints.set("https://api.github.com/repos/" + full_name, { full_name, node_id, archived:false, disabled:false, private:false, fork:false });
    receipts[securityFingerprint(card)] = {
      decision:"approved", release:null, unresolved:0, checkedAt:new Date().toISOString(), commit:state.commit, nodeId:node_id,
      evidenceSha256:"f".repeat(64),
      checks:{ origin:true, dependencies:true, installation:true, artifacts:true, permissions:true, isolation:true },
    };
  }
  t.mock.method(globalThis, "fetch", async (url, options) => {
    state.calls++;
    assert.equal(options.redirect, "error");
    assert.equal(options.cache, "no-store");
    assert.equal(options.credentials, "omit");
    if (state.offline) throw Error("offline");
    if (url === "https://api.osv.dev/v1/querybatch") {
      const { queries } = JSON.parse(options.body);
      assert.ok(queries.every(q => Object.keys(q).length === 1 && [state.commit, state.tagCommit].includes(q.commit)));
      return Response.json({ results:state.results ?? queries.map(() => ({})) });
    }
    if (endpoints.has(url)) return Response.json({ ...endpoints.get(url), ...state.changes });
    if (url.endsWith("/releases?per_page=1")) return Response.json(state.release ? [state.release] : []);
    if (url.endsWith("/releases/latest")) return Response.json(state.release);
    if (url.endsWith("/commits?sha=refs%2Ftags%2Fv1.0&per_page=1")) return Response.json([{ sha:state.tagCommit }]);
    const path = url.split("/commits?per_page=1")[0];
    assert.ok(endpoints.has(path));
    return Response.json([{ sha:state.commit }]);
  });
  return {
    state, receipts,
    enable: () => { process.env.APOGEE_TOOLBOX_SECURITY_REVIEWS = JSON.stringify(receipts); },
    disable: () => { delete process.env.APOGEE_TOOLBOX_SECURITY_REVIEWS; },
  };
}

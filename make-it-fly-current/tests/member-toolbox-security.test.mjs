import test from "node:test";
import assert from "node:assert/strict";
import { prepareRepositoryReviews, securityFingerprint, releaseFingerprint } from "../lib/toolbox/repository-security.mjs";
import { reviewFixture } from "./helpers/toolbox-security.mjs";

const card = {url:"https://github.com/example-test/demo", name:"Demonstração", description:"Exemplo.", conditions:"No navegador. Verifique a fonte."};
const reason = async () => (await prepareRepositoryReviews([card]))(card);

test("missing or incomplete private evidence never starts a remote request", async t => {
  const f = reviewFixture(t,[card]);
  const key = securityFingerprint(card);
  const receipt = f.receipts[key];
  assert.equal(await reason(), "security_review_missing");
  process.env.APOGEE_TOOLBOX_SECURITY_REVIEWS = "{";
  assert.equal(await reason(), "security_review_missing");
  for (const change of [
    {decision:"pending"}, {release:undefined}, {release:{}}, {unresolved:1}, {unresolved:null}, {evidenceSha256:null}, {commit:"main"}, {nodeId:""},
    {checkedAt:new Date(Date.now()-86_401_000).toISOString()}, {checkedAt:new Date(Date.now()+1e6).toISOString()},
    ...Object.keys(receipt.checks).map(k => ({checks:{...receipt.checks,[k]:false}})),
  ]) {
    f.receipts[key] = {...receipt,...change};
    f.enable();
    assert.match(await reason(), /^security_/);
  }
  assert.equal(f.state.calls, 0);
});

test("receipts bind content, repository identity, state and exact HEAD", async t => {
  const f = reviewFixture(t,[card]);
  f.enable();
  const check = await prepareRepositoryReviews([card]);
  assert.equal(check(card), null);
  assert.equal(f.state.calls, 4);
  for (const field of ["url","name","description","conditions"]) {
    assert.ok(check({...card,[field]:card[field]+"x"}));
  }
  for (const url of [card.url+"/releases/latest", "https://raw.githubusercontent.com/example-test/demo/main/file", "https://www.github.com/example-test/demo"]) {
    assert.equal(check({...card,url}),"github_root_required");
  }
  assert.equal(check({...card,url:"https://example.org"}),null);
  for (const changes of [{node_id:"new"},{full_name:"new/demo"},{disabled:true},{archived:true},{private:true},{fork:true}]) {
    f.state.changes = changes;
    assert.equal(await reason(),"github_identity_changed");
  }
  f.state.changes = {};
  f.state.commit = "b".repeat(40);
  assert.equal(await reason(),"github_commit_changed");
  f.state.offline = true;
  assert.equal(await reason(),"github_unavailable");
});

test("new OSV alerts and incomplete responses block an approved card", async t => {
  const f = reviewFixture(t,[card]);
  f.enable();
  f.state.results = [{vulns:[{id:"MAL-synthetic"}]}];
  assert.equal(await reason(),"osv_commit_alert");
  f.state.results = [{next_page_token:"more"}];
  assert.equal(await reason(),"osv_commit_alert");
  for (const results of [[], [null], [{error:"offline"}], [{vulns:{}}]]) {
    f.state.results = results;
    assert.equal(await reason(),"osv_unavailable");
  }
});

test("new releases, changed assets, moved tags and alerts on a release alone prevent publication", async t => {
  const f = reviewFixture(t,[card]);
  f.enable();
  const release = {
    node_id:"REL_TEST", tag_name:"v1.0", updated_at:"2026-12-01T00:00:00Z",
    assets:[{node_id:"ASSET_TEST", name:"demo.zip", size:120, updated_at:"2026-12-01T00:00:00Z"}],
  };
  f.state.release = release;
  assert.equal(await reason(),"github_release_changed");
  const tagCommit = "e".repeat(40);
  f.receipts[securityFingerprint(card)].release = {tag:"v1.0", commit:tagCommit, metadataSha256:releaseFingerprint(release)};
  f.enable();
  f.state.tagCommit = tagCommit;
  assert.equal(await reason(),null);
  f.state.results = [{},{vulns:[{id:"CVE-synthetic"}]}];
  assert.equal(await reason(),"osv_commit_alert");
  f.state.tagCommit = "c".repeat(40);
  assert.equal(await reason(),"github_release_changed");
  f.state.tagCommit = tagCommit;
  release.assets[0].node_id = "ASSET_REPLACED";
  assert.equal(await reason(),"github_release_changed");
});

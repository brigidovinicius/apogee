import test from 'node:test';
import assert from 'node:assert/strict';
import {supplyStatus,PRIMARY_LEAD_YIELD} from '../src/supply.mjs';
import {explainerSupply,explainerCatalog} from '../src/explainers.mjs';

test('the 2026-11-30 state raises an exhausted-supply alert for a 10/day target',()=>{
  // Curated catalog consumed, no eligible news dossier, ~40 fresh primary leads.
  const s=supplyStatus({explainer:{untried:0,recoverable:0},news:{eligible:0,pending:0,fresh_primary:40},renewable:{eligible:0},target:10});
  assert.equal(s.level,'empty');assert.deepEqual(s.alert,{code:'supply_exhausted',approvable:0,needed:10,deficit:10});
  assert.equal(s.leads,40);assert.equal(s.expected_from_leads,Math.floor(40*PRIMARY_LEAD_YIELD));
});
test('stock counts only approvable work; leads never hide a deficit',()=>{
  const low=supplyStatus({explainer:{untried:3,recoverable:1},news:{eligible:2,pending:1,fresh_primary:500},renewable:{eligible:1},target:10});
  assert.equal(low.approvable,8);assert.equal(low.level,'low');assert.equal(low.alert.code,'supply_below_daily_target');assert.equal(low.alert.deficit,2);
  const ok=supplyStatus({explainer:{untried:6,recoverable:0},news:{eligible:4,pending:0},target:10});
  assert.equal(ok.level,'ok');assert.equal(ok.alert,null);
  assert.equal(supplyStatus({explainer:{untried:12},target:10,horizonDays:2}).level,'low');
  assert.equal(supplyStatus({explainer:{},target:0}).alert,null,'a disabled target never alerts');
  assert.equal(supplyStatus({explainer:{untried:-5,recoverable:'x'},news:{eligible:null},target:10}).approvable,0);
});
test('the alert composes with the curated-catalog report from explainerSupply',()=>{
  const plans=explainerCatalog.slice(0,2);
  const explainer=explainerSupply(plans,plans.map((p,i)=>({explainer_key:p.key,post_id:100+i,first_attempt_day:'2026-11-29',has_dossier:true})));
  assert.equal(explainer.exhausted,true);
  assert.equal(supplyStatus({explainer,news:{eligible:1},target:10}).alert.deficit,9);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {supplyStatus,desksToReplenish,canUseApprovedTopic} from '../src/supply.mjs';

const tech=count=>({category:'tecnologia',subcategory:'software-ferramentas',count});
const ai=count=>({category:'tecnologia',subcategory:'ia',count});
const business=count=>({category:'negocios',subcategory:'empreendedorismo-startups',count});

test('empty approved reserve reports all three editorial shortages',()=>{
  const stock=supplyStatus([]);
  assert.equal(stock.level,'empty');
  assert.equal(stock.alert.code,'supply_exhausted');
  assert.equal(stock.alert.deficit,20);
  assert.deepEqual(stock.alert.by_editoria.map(({key,minimum,deficit})=>[key,minimum,deficit]),
    [['tecnologia',8,8],['ia',6,6],['negocios',6,6]]);
});

test('a surplus in one desk cannot hide a shortage in another',()=>{
  const stock=supplyStatus([tech(12),ai(4),business(6)]);
  assert.equal(stock.approvable,22);
  assert.equal(stock.level,'low');
  assert.equal(stock.alert.deficit,0);
  assert.deepEqual(stock.alert.by_editoria.map(({key,deficit})=>[key,deficit]),[['ia',2]]);
});

test('the alert clears at 20 with all desk floors met and returns as stock is consumed',()=>{
  const rows=[tech(4),{...tech(4),subcategory:'hardware-robotica'},ai(6),business(6),
    {category:'ciencia',subcategory:null,count:50}];
  const stock=supplyStatus(rows);
  assert.equal(stock.approvable,20);
  assert.equal(stock.needed,20);
  assert.equal(stock.level,'ok');
  assert.equal(stock.alert,null);
  const remaining=supplyStatus(rows.map(row=>row===rows[2]?ai(5):row));
  assert.equal(remaining.approvable,19);
  assert.equal(remaining.alert.code,'supply_below_reserve');
  assert.equal(remaining.alert.deficit,1);
});

test('replenishment starts with each desk at its floor or nearing expiry',()=>{
  const at=new Date('2026-12-01T17:00:00Z');
  const stock=supplyStatus([tech(8),{...tech(1),expires_at:'2026-12-02T05:00:00Z'},ai(6),business(7)],at);
  assert.equal(stock.level,'ok');
  assert.deepEqual(desksToReplenish(stock),['tecnologia','ia']);
  assert.equal(canUseApprovedTopic(stock,tech(0)),true);
  assert.equal(canUseApprovedTopic(stock,ai(0)),false);
  assert.equal(canUseApprovedTopic(supplyStatus([tech(40),ai(5),business(7)]),tech(0)),false);
});

test('a daily morning window replenishes topics expiring before tomorrow without changing the live floor',()=>{
  const at=new Date('2026-12-07T12:00:00Z');
  const rows=[tech(9),ai(7),business(6),{...business(1),expires_at:'2026-12-08T08:30:00Z'}];
  assert.deepEqual(desksToReplenish(supplyStatus(rows,at)),[]);
  const daily=supplyStatus(rows,at,24*60*60*1000);
  assert.deepEqual(desksToReplenish(daily),['negocios']);
  assert.equal(daily.approvable,23);
  assert.equal(daily.level,'ok');
});

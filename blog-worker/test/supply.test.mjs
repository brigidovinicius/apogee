import test from 'node:test';
import assert from 'node:assert/strict';
import {supplyStatus} from '../src/supply.mjs';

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

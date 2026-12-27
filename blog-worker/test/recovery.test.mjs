import {test} from 'node:test';
import assert from 'node:assert/strict';
import {room,capacity} from '../src/recovery.mjs';
const tech={category:'tecnologia'},ai={...tech,subcategory:'ia'},biz={category:'negocios'};
test('No additional capacity without a dated database policy',async()=>{
  assert.equal(await capacity(async()=>[]),10);
  for(const cap of [0,10,15.5,16,null])assert.equal(room(cap,[],tech),false);
  assert.equal(room(15,[],{category:'unknown'}),false);
});
test('Recovery respects desks and the last partial day',()=>{
 const used=[{...tech,day:6,week:6},{...ai,day:4,week:4},{...biz,day:4,week:4}];
 assert.equal(room(15,used,ai),true);
 assert.equal(room(14,used,ai),false);
 assert.equal(room(15,used,tech),false);
 assert.equal(room(15,used,biz),false);
 used[1].day++;
 assert.equal(room(15,used,ai),false);
 assert.equal(room(15,[{...tech,day:0,week:42}],tech),false);
});

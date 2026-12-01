import {test} from 'node:test';
import assert from 'node:assert/strict';
import {issue2204,broadlinkPattern,smartIR,shapePattern,rawPattern,candidatesForResearch} from './research.js';
test('independent issue 2204 encoder matches published on capture',()=>{
 const {data,pattern}=issue2204(1,false,24,0,0);
 const normalized=data.map(b=>parseInt(b.toString(2).padStart(8,'0').split('').reverse().join(''),2));
 assert.equal(Buffer.from(normalized).toString('hex'),'574c500000242307380000000079');
 assert.equal(pattern.length,227);
 assert.deepEqual(pattern.slice(0,10),[3370,1365,580,1003,580,1003,580,1003,580,250]);
 assert.equal(pattern.at(-1),600);
});
test('all SmartIR packets decode with positive alternating pulse timings',()=>{
 for(const item of smartIR) for(const key of ['on','off']) {
   const p=broadlinkPattern(item[key]);
   assert.ok(p.length>20);
   assert.equal(p.length%2,1);
   assert.ok(p.every(x=>Number.isInteger(x)&&x>0));
 }
 assert.equal(candidatesForResearch().length,13);
});
test('repeat gap and scale preserve mark/space phase',()=>{
 assert.deepEqual(shapePattern([100,200,300,400],2,20000,110),[110,220,330,20000,110,220,330]);
 assert.deepEqual(rawPattern('[100, 200, 300]'),[100,200,300]);
 assert.throws(()=>rawPattern('100,-1,200'));
 assert.throws(()=>shapePattern([2000000]));
});

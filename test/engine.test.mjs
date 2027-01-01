import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { aggregate, scan, sessionAt, htfContext, grade, PAIRS, HOUR, MIN, DAY } from '../js/engine.js'; import { simulate } from '../js/sim.js';
const bar=(i,o,h,l,c)=>({t:i*HOUR,o,h,l,c});
test('bias flips only when a candle closes beyond a confirmed swing', () => {
  const b=[bar(0,10,11,9,10),bar(1,10,15,10,12),bar(2,12,13,10,11),bar(3,11,16,11,14),bar(4,14,17,13,16)], c=htfContext(b);
  assert.deepEqual(c.map(x=>x.bias),[0,0,0,0,1]);
});
test('kill zones follow New York daylight saving', () => {
  const u=(m,h)=>Date.UTC(2026,m,15,h); // 1am NY is 06:00 UTC in January and 05:00 UTC in July
  assert.equal(sessionAt(u(0,6),'global')?.id,'london'); assert.equal(sessionAt(u(0,5),'global'),null); assert.equal(sessionAt(u(6,5),'global')?.id,'london');
  assert.equal(sessionAt(Date.UTC(2026,0,15,7,30),'india')?.id,'india'); // 1 PM IST
});
test('stop wins when one candle touches both stop and target', () => {
  const b=[bar(0,100,101,99,100),bar(1,100,120,80,100)], r=simulate(b,{i:0,dir:1,stop:90,target:110,mid:105},{cost:0,maxHold:9}); assert.equal(r.gross,-1);
});
test('a gap through the stop loses more than 1R', () => {
  const b=[bar(0,100,101,99,100),bar(1,100,101,99,100),bar(2,80,82,79,81)], r=simulate(b,{i:0,dir:1,stop:90,target:110},{cost:0,maxHold:9}); assert.equal(r.gross,-2);
});
test('cost check rejects stops too tight for the fee', () => { const s={entry:100,stop:99.9,checks:{bias:true}}; assert.deepEqual(grade(s,6e-4).missing,['cost']); });
const f=new URL('../research/data/BTCUSDT.json',import.meta.url), skip=!fs.existsSync(f)&&'run research/fetch.mjs first';
const src=skip?[]:JSON.parse(fs.readFileSync(f)).slice(-60000).map(([t,o,h,l,c])=>({t,o,h,l,c}));
const key=s=>[s.t,s.dir,s.entry,s.stop,s.target,JSON.stringify(s.checks)].join();
for (const pk in PAIRS) test('no look-ahead: '+pk+' signals are identical when the future is removed',{skip},()=>{
  const P=PAIRS[pk],o={ltfMs:P.ltf,htfMs:P.htf,market:'global'},L=aggregate(src,P.ltf),H=aggregate(src,P.htf),all=scan(L,H,o); let n=0;
  for (const s of all.filter((_,i)=>i%Math.ceil(all.length/400)===0)) { const cl=L.slice(0,s.i+1), got=scan(cl,H.filter(h=>h.t+P.htf<=s.t),o,undefined,s.i); assert.ok(got.some(g=>key(g)===key(s))); n++; }
  assert.ok(n>100);
});
test('live window (1000 candles) gives the same signals as full history',{skip},()=>{
  const P=PAIRS['15m'],o={ltfMs:P.ltf,htfMs:P.htf,market:'global'},L=aggregate(src,P.ltf),H=aggregate(src,P.htf); const full=scan(L,H,o).filter(s=>s.i>=L.length-300).map(key), live=scan(L.slice(-1000),H.slice(-500),o).filter(s=>s.i>=700).map(key);
  assert.ok(full.length>5); assert.deepEqual(live,full);
});

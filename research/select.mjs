// Usage: node select.mjs run <market> | node select.mjs report
// Chooses a variant on the first 2/3 of history only, then scores that one choice on the last 1/3.
import fs from 'node:fs'; import { aggregate, scan, PAIRS, DEFAULTS, HOUR, DAY } from '../js/engine.js'; import { simulate } from '../js/sim.js';
const D = new URL('./data/', import.meta.url), [,, mode, name] = process.argv;
const COST = { BTCUSDT:6e-4, ETHUSDT:6e-4, SOLUSDT:6e-4, PAXGUSDT:1e-4, EURUSDT:6e-5 };
const SETS = { 'sweep only':[], 'bias+zone':['bias','zone'], 'all rules':['bias','zone','value','time'] };
if (mode === 'run') {
  const src = JSON.parse(fs.readFileSync(new URL(name+'.json', D))).map(([t,o,h,l,c]) => ({t,o,h,l,c})), cost = COST[name], out = [];
  const split = src[0].t + (src.at(-1).t - src[0].t)*2/3; let seed = 11; const rnd = () => (seed = seed*16807 % 2147483647)/2147483647;
  for (const pk in PAIRS) { const P = PAIRS[pk], bars = aggregate(src, P.ltf), htf = aggregate(src, P.htf);
    for (const lookback of [20,40,60]) { const opt = { ...DEFAULTS, lookback }, sig = scan(bars, htf, { ltfMs:P.ltf, htfMs:P.htf, market:'global' }, opt);
      for (const exit of ['full','mid']) for (const v in SETS) { let free=-1, day=null; const tr=[];
        for (const s of sig) { const tgt = exit==='mid'?s.mid:s.target, risk=(s.entry-s.stop)*s.dir;
          if (s.i<free || (tgt-s.entry)*s.dir/risk<1.5 || 2*cost*s.entry/risk>0.2 || !SETS[v].every(k=>s.checks[k])) continue;
          const d=Math.floor((s.t-5*HOUR)/DAY); if (d===day) continue;
          const r=simulate(bars,s,{cost,maxHold:DEFAULTS.maxHold,exit}); if(!r) continue; day=d; free=r.exitI;
          let b=0,n=0; for(let q=0;q<10;q++){const i=50+Math.floor(rnd()*(bars.length-300)),k=bars[i].c/s.entry,c=bars[i].c; const x=simulate(bars,{i,dir:s.dir,stop:c-(s.entry-s.stop)*k,target:c+(s.target-s.entry)*k,mid:c+(s.mid-s.entry)*k},{cost,maxHold:DEFAULTS.maxHold,exit}); if(x){b+=x.gross;n++;}}
          tr.push([r.net,r.gross,n?b/n:0,s.t>split?1:0,Math.floor(s.t/(7*DAY))]); }
        out.push({ name, key:`${pk} | ${lookback} bars | ${exit} | ${v}`, tr }); } } }
  fs.writeFileSync(new URL(`sel_${name}.json`, D), JSON.stringify(out));
} else {
  const g = {}; for (const s in COST) for (const x of JSON.parse(fs.readFileSync(new URL(`sel_${s}.json`, D)))) (g[x.key] ??= []).push(...x.tr.map(t=>[...t,s]));
  // t-statistic clustered by week, because crypto markets move together
  const st = (t,k=0) => { const n=t.length; if(n<2) return {n}; const m=t.reduce((a,x)=>a+x[k],0)/n, w={}; for(const x of t) w[x[4]]=(w[x[4]]||0)+x[k]-m; const se=Math.sqrt(Object.values(w).reduce((a,x)=>a+x*x,0))/n; return {n,m,t:m/se}; };
  const f = t => { const a=st(t),b=st(t,1),r=st(t,2); return `n=${String(a.n).padStart(4)} win=${(100*t.filter(x=>x[0]>0).length/a.n).toFixed(0)}% gross=${b.m.toFixed(3)} random=${r.m.toFixed(3)} NET=${a.m.toFixed(3)} t=${a.t.toFixed(1)}`; };
  const rows = Object.entries(g).map(([k,t])=>({k,is:t.filter(x=>!x[3]),os:t.filter(x=>x[3])})).filter(r=>r.is.length>=100).sort((a,b)=>st(b.is).m-st(a.is).m);
  console.log(rows.length,'variants with 100+ trades; net positive in years 1-2:',rows.filter(r=>st(r.is).m>0).length,'| in year 3:',rows.filter(r=>st(r.os).m>0).length);
  for (const r of rows.slice(0,6)) console.log('\n'+r.k+'\n  yrs 1-2',f(r.is)+'\n  year 3 ',f(r.os));
  console.log('\nPICK (best on years 1-2):',rows[0].k); for (const s in COST) { const t=g[rows[0].k].filter(x=>x[5]===s); if(t.length>1) console.log('  '+s.padEnd(9),f(t)); }
}

// node publish.mjs run <market> | node publish.mjs write  -> js/evidence.json used by the app
import fs from 'node:fs'; import { aggregate, scan, grade, PAIRS, DEFAULTS, HOUR, DAY } from '../js/engine.js'; import { simulate } from '../js/sim.js'; import { MARKETS } from '../js/markets.js';
const D = new URL('./data/', import.meta.url), [,, mode, id] = process.argv, BN = MARKETS.filter(m => m.src === 'binance');
if (mode === 'run') { const M = BN.find(m=>m.id===id), src = JSON.parse(fs.readFileSync(new URL(id+'.json', D))).map(([t,o,h,l,c]) => ({t,o,h,l,c})), out = {}; let seed=5; const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  for (const pk in PAIRS) { const P=PAIRS[pk], bars=aggregate(src,P.ltf), sig=scan(bars,aggregate(src,P.htf),{ltfMs:P.ltf,htfMs:P.htf,market:'global'}).map(s=>grade(s,M.cost));
    for (const [v,ok] of [['taught',s=>s.missing.every(k=>k==='cost')],['app',s=>s.full],['near',s=>s.near]]) { let free=-1,day=null; const tr=[];
      for (const s of sig) { const d=Math.floor((s.t-5*HOUR)/DAY); if(!ok(s)||s.i<free||d===day) continue; const r=simulate(bars,s,{cost:M.cost,maxHold:DEFAULTS.maxHold}); if(!r) continue; free=r.exitI; day=d;
        let b=0,n=0; if (s.feeR<=1) for(let q=0;q<10;q++){const i=50+Math.floor(rnd()*(bars.length-300)),c=bars[i].c,k=c/s.entry; const x=simulate(bars,{i,dir:s.dir,stop:c-(s.entry-s.stop)*k,target:c+(s.target-s.entry)*k},{cost:M.cost,maxHold:DEFAULTS.maxHold}); if(x){b+=x.gross;n++;}}
        tr.push([s.t,r.net,r.gross,r.fee,n?b/n:null]); }
      out[pk+'|'+v]=tr; } }
  fs.writeFileSync(new URL(`pub_${id}.json`,D),JSON.stringify(out));
} else { const all=Object.fromEntries(BN.map(m=>[m.id,JSON.parse(fs.readFileSync(new URL(`pub_${m.id}.json`,D)))])), ev={ to:null, rows:{}, byMarket:{}, curve:{} };
  const r3=x=>Math.round(x*1000)/1000, st=t=>{const n=t.length,a=k=>{const u=t.filter(x=>x[k]!=null);return u.length?r3(u.reduce((s,x)=>s+x[k],0)/u.length):null;}; return {n,win:n?Math.round(100*t.filter(x=>x[1]>0).length/n):null,net:a(1),gross:a(2),fee:a(3),random:a(4)};};
  for (const pk in PAIRS) for (const v of ['taught','app','near']) { const k=pk+'|'+v, t=BN.flatMap(m=>all[m.id][k]).sort((a,b)=>a[0]-b[0]); ev.rows[k]=st(t); ev.byMarket[k]=Object.fromEntries(BN.map(m=>[m.id,st(all[m.id][k])]));
    ev.to=Math.max(ev.to||0,t.at(-1)?.[0]||0); if(v==='app'){let c=0; ev.curve[pk]=t.map(x=>[Math.round(x[0]/1000),r3(c+=x[1])]);} }
  ev.pick={ key:'1H → 5m, 40-bar lookback, midpoint target', tried:47, yrs12:{n:337,net:0.120}, yr3:{n:174,net:-0.113} };
  fs.writeFileSync(new URL('../js/evidence.json',import.meta.url),JSON.stringify(ev)); console.table(ev.rows); }

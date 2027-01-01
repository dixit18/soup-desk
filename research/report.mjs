import fs from 'node:fs'; const D = new URL('./data/', import.meta.url);
const all = fs.readdirSync(D).filter(f => f.startsWith('bt_')).flatMap(f => JSON.parse(fs.readFileSync(new URL(f, D))));
const st = t => { const n = t.length, m = k => t.reduce((a,x) => a + x[k], 0)/n, mu = m('n'), sd = Math.sqrt(t.reduce((a,x)=>a+(x.n-mu)**2,0)/(n-1)); const g=m('g'), sg=Math.sqrt(t.reduce((a,x)=>a+(x.g-g)**2,0)/(n-1));
  return n < 2 ? `n=${n}` : `n=${String(n).padStart(5)} win=${(100*t.filter(x=>x.n>0).length/n).toFixed(0)}% gross=${g.toFixed(3)} (t=${(g/sg*Math.sqrt(n)).toFixed(1)}) random=${m('base').toFixed(3)} fee=${m('fee').toFixed(2)} NET=${mu.toFixed(3)} (t=${(mu/sd*Math.sqrt(n)).toFixed(1)})`; };
const crypto = x => !x.name.startsWith('Y_');
for (const pk of ['5m','15m','1h']) for (const exit of ['full','mid']) { console.log(`\n== ${pk} exit=${exit}, 5 Binance markets, 3y`);
  for (const v of ['raw','bias','bias+zone','bias+zone+value','ALL','time only']) { const t = all.filter(x=>crypto(x)&&x.pk===pk&&x.exit===exit&&x.v===v).flatMap(x=>x.tr); console.log(v.padEnd(16), st(t)); if (v==='ALL') { console.log('   first 2/3    ', st(t.filter(x=>!x.oos))); console.log('   last 1/3     ', st(t.filter(x=>x.oos))); } } }
console.log('\n== ALL rules, per market, exit=full'); for (const x of all.filter(x=>x.v==='ALL'&&x.exit==='full')) console.log((x.name+' '+x.pk).padEnd(18), st(x.tr));

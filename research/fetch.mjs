import fs from 'node:fs';
const Y = 3, now = Date.now(), M5 = 3e5, out = new URL('./data/', import.meta.url), jobs = [];
for (const s of ['BTCUSDT','ETHUSDT','SOLUSDT','PAXGUSDT','EURUSDT']) {
  const parts = []; let n = 0;
  for (let t = Math.floor((now - Y*365*864e5)/M5)*M5; t < now; t += 1000*M5) { const k = n++; jobs.push({ s, k, t, parts }); }
}
const all = {}; let fail = 0;
async function worker() { for (let j; (j = jobs.shift());) { all[j.s] = j.parts;
  for (let a = 0; ; a++) { try {
    const r = await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${j.s}&interval=5m&limit=1000&startTime=${j.t}&endTime=${j.t+1000*M5-1}`);
    if (!r.ok) throw new Error(r.status); j.parts[j.k] = (await r.json()).filter(b => b[6] < now).map(b => [b[0], +b[1], +b[2], +b[3], +b[4]]); break;
  } catch (e) { if (a > 4) { fail++; console.log('FAIL', j.s, j.t, e.message); break; } await new Promise(r => setTimeout(r, 1500*(a+1))); } } } }
await Promise.all([...Array(12)].map(worker));
for (const s in all) { const b = all[s].flat(); let gaps = 0; for (let i=1;i<b.length;i++) if (b[i][0]-b[i-1][0] !== M5) gaps++; fs.writeFileSync(new URL(s+'.json', out), JSON.stringify(b)); console.log(s, b.length, 'bars', gaps, 'gaps', new Date(b[0][0]).toISOString().slice(0,10)); }
const yh = { NIFTY:'^NSEI', BANKNIFTY:'^NSEBANK', EURUSD:'EURUSD=X', GOLD:'GC=F' };
await Promise.all(Object.entries(yh).flatMap(([n,s]) => [['5m','60d'],['1h','730d']].map(async ([i,rg]) => {
  const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?interval=${i}&range=${rg}`, { headers: { 'User-Agent':'Mozilla/5.0' } });
  if (!r.ok) return console.log(n, i, 'HTTP', r.status);
  const d = (await r.json()).chart.result[0], q = d.indicators.quote[0];
  const b = d.timestamp.map((t,k) => [t*1000,q.open[k],q.high[k],q.low[k],q.close[k]]).filter(x => x.every(v => v != null));
  fs.writeFileSync(new URL(`Y_${n}_${i}.json`, out), JSON.stringify(b)); console.log(n, i, b.length, new Date(b[0][0]).toISOString().slice(0,16), new Date(b.at(-1)[0]).toISOString().slice(0,16));
})));
console.log('failed requests', fail);

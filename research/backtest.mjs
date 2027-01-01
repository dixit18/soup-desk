import fs from 'node:fs'; import { aggregate, scan, PAIRS, DEFAULTS, HOUR, DAY } from '../js/engine.js'; import { simulate } from '../js/sim.js';
const [,, name, pk] = process.argv, P = PAIRS[pk], ind = /NIFTY/.test(name), D = new URL('./data/', import.meta.url);
const COST = { BTCUSDT:6e-4, ETHUSDT:6e-4, SOLUSDT:6e-4, PAXGUSDT:1e-4, EURUSDT:6e-5, Y_NIFTY:1e-4, Y_BANKNIFTY:1e-4, Y_EURUSD:6e-5, Y_GOLD:1e-4 };
const load = f => JSON.parse(fs.readFileSync(new URL(f, D))).map(([t,o,h,l,c]) => ({t,o,h,l,c}));
const off = ind ? 45*6e4 : 0, Yh = name.startsWith('Y_');
const src = load(Yh ? `${name}_${pk === '1h' ? '1h' : '5m'}.json` : name + '.json');
const bars = aggregate(src, P.ltf, pk === '1h' || pk === '15m' ? off : 0), htf = aggregate(src, P.htf, P.htf === DAY ? 0 : off);
const sig = scan(bars, htf, { ltfMs: P.ltf, htfMs: P.htf, market: ind ? 'india' : 'global' });
const split = bars[0].t + (bars.at(-1).t - bars[0].t) * 2/3;
const V = { raw:[], bias:['bias'], 'bias+zone':['bias','zone'], 'bias+zone+value':['bias','zone','value'], ALL:['bias','zone','value','time'], 'time only':['time'] };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const out = [];
for (const exit of ['full','mid']) for (const v in V) {
  let free = -1, day = null; const tr = [];
  for (const s of sig) {
    if (!s.checks.rr || !V[v].every(k => s.checks[k]) || s.i < free) continue;
    const d = Math.floor((s.t - 5*HOUR) / DAY); if (d === day) continue;           // one trade a day, as taught
    const r = simulate(bars, s, { cost: COST[name], maxHold: DEFAULTS.maxHold, exit }); if (!r) continue;
    day = d; free = r.exitI;
    // baseline: same direction and same % stop/target distances, entered at a random time
    let b = 0, n = 0; for (let q = 0; q < 10; q++) { const i = 50 + Math.floor(rnd() * (bars.length - 300)), k = bars[i].c / s.entry;
      const x = simulate(bars, { i, dir: s.dir, stop: bars[i].c - (s.entry-s.stop)*k, target: bars[i].c + (s.target-s.entry)*k, mid: bars[i].c + (s.mid-s.entry)*k }, { cost: COST[name], maxHold: DEFAULTS.maxHold, exit }); if (x) { b += x.gross; n++; } }
    tr.push({ g: r.gross, n: r.net, oos: s.t > split, base: n ? b/n : 0, fee: r.fee, t: s.t });
  }
  out.push({ name, pk, exit, v, tr });
}
fs.writeFileSync(new URL(`bt_${name}_${pk}.json`, D), JSON.stringify(out));

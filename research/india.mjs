// Variants of "own mid-size winners and fall less". Chosen on 2002-15 only; the pick alone is then scored on 2016-26.
import fs from 'node:fs'; import { load, run, line, stats, SPLIT, D } from './slowlab.mjs'; import { RULES, top, rets, std, mean, eligible, marketRets } from '../js/slow.js';
const d = load('in'); const up = (px, u, i) => { let v = 1, sum = 0; const r = marketRets(px, eligible(px, u, i), i, 200), path = r.map(x => v *= 1 + x); sum = mean(path); return v > sum; };
const V = { 'winners': (p, u, i, n) => top(RULES.momentum(p, u, i), n), 'winners per unit of risk': (p, u, i, n) => top(RULES.momentum(p, u, i).map(([s, x]) => [s, (x - 1) / std(rets(p[s], i, 252))]), n), 'quiet climb': (p, u, i, n) => top(RULES.quiet(p, u, i), n) };
for (const k of Object.keys(V)) V[k + ' + cash in downtrend'] = (p, u, i, n) => up(p, u, i) ? V[k](p, u, i, n) : [];
const only = process.argv[2]; const res = Object.entries(V).map(([k, f]) => { const t = run(d, 'in', f); return { k, t, a: t.filter(m => m.day < SPLIT) }; });
for (const r of res) { const s = stats(r.a); r.score = s.cagr / -s.dd; console.log(line(r.k.slice(0, 26), r.a), 'return/drawdown', r.score.toFixed(2)); }
const best = res.slice().sort((a, b) => b.score - a.score)[0], ex = best.t.filter(m => m.day >= SPLIT); console.log('\nPICKED ON OLDER YEARS:', best.k); console.log(line('EXAM 2016-26', ex)); for (const r of res) if (r.k === 'winners') console.log(line('  plain winners, same years', r.t.filter(m => m.day >= SPLIT)));

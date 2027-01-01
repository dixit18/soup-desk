import test from 'node:test'; import assert from 'node:assert/strict'; import { clean, monthEnds } from '../js/slow.js'; import { SLOW } from '../js/strategies.js';
let s = 3; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, px = {}; for (let k = 0; k < 60; k++) { let p = 100; px['S' + k] = Array.from({ length: 700 }, () => p *= 1 + (rnd() - .49) * .04); }
const u = Object.keys(px);
for (const id in SLOW) test('no look-ahead: ' + id, () => { let any = 0; for (const i of [400, 500, 600]) { const cut = Object.fromEntries(u.map(k => [k, px[k].slice(0, i + 1)])), a = SLOW[id].pick(px, u, i, 20); any += a.length; assert.deepEqual(a, SLOW[id].pick(cut, u, i, 20)); } assert.ok(any > 0); });
test('bad split data is repaired', () => { const c = clean([100, 101, 50.5, 51]); assert.ok(Math.abs(c[3] / c[2] - 51 / 50.5) < 1e-9 && c[2] / c[1] === 1); });
test('month ends never include the unfinished month', () => { const d = [0, 15, 30, 31, 40]; assert.deepEqual(monthEnds(d), [2]); });

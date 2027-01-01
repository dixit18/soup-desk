// Slow strategies: rank stocks once a month from daily closes. Shared by the backtest and the daily signal job.
// px: { symbol: closes[] } aligned to days[]. Every function looks only at index i and earlier.
// Unadjusted splits land close to a simple ratio. Other large falls are treated as real and kept.
const badJump = x => x > 1.6 || x < .15 || [1 / 2, 1 / 3, 1 / 4, 1 / 5].some(q => Math.abs(x / q - 1) < .03);
export const clean = a => { const o = a.slice(); let k = 1; for (let i = 1, p = a[0]; i < a.length; i++) { const c = a[i]; if (c == null) continue; if (p != null && badJump(c / p)) k *= p / c; o[i] = c * k; p = c; } return o; }; // bad splits in old data
export const mean = a => a.reduce((s, x) => s + x, 0) / a.length, std = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); };
const full = (a, i, n) => { if (i - n < 0) return false; let miss = 0; for (let k = i - n; k <= i; k++) if (a[k] == null) miss++; return a[i] != null && a[i - n] != null && miss <= n * .05; };
export const rets = (a, i, n) => { const r = []; let p = null; for (let k = i - n; k <= i; k++) { const c = a[k]; r.push(c != null && p != null ? c / p - 1 : 0); if (c != null) p = c; } return r.slice(1); };
export function marketRets(px, syms, i, n) { const m = Array(n).fill(0); let c = 0; for (const s of syms) { const r = rets(px[s], i, n); for (let k = 0; k < n; k++) m[k] += r[k]; c++; } return m.map(x => x / c); }
export const eligible = (px, syms, i, n = 252) => syms.filter(s => full(px[s], i, n));
export const RULES = {
  // On the ten worst market days of the last six months, how much less did it fall than its usual sensitivity implies?
  refused(px, syms, i) { const e = eligible(px, syms, i), m = marketRets(px, e, i, 252), mm = mean(m), vm = mean(m.map(x => (x - mm) ** 2)), bad = m.map((x, k) => [x, k]).slice(126).sort((a, b) => a[0] - b[0]).slice(0, 10);
    return e.map(s => { const r = rets(px[s], i, 252), mr = mean(r), beta = mean(r.map((x, k) => (x - mr) * (m[k] - mm))) / vm; return [s, mean(bad.map(([x, k]) => r[k] - beta * x))]; }); },
  momentum(px, syms, i) { return eligible(px, syms, i).filter(s => px[s][i - 21]).map(s => [s, px[s][i - 21] / px[s][i - 252]]); },
  calm(px, syms, i) { return eligible(px, syms, i).map(s => [s, -std(rets(px[s], i, 252))]); },
  // Net gain over a year divided by all the daily movement it took to get there
  quiet(px, syms, i) { return eligible(px, syms, i).filter(s => px[s][i - 21]).map(s => { const r = rets(px[s], i - 21, 231); return [s, Math.log(px[s][i - 21] / px[s][i - 252]) / r.reduce((a, x) => a + Math.abs(x), 0)]; }); },
  // Long climb (4 years), now well below its one-year high
  sale(px, syms, i) { return eligible(px, syms, i, 1008).map(s => { const a = px[s], hi = Math.max(...a.slice(i - 252, i + 1).filter(x => x != null)); return [s, Math.min(1 - a[i] / hi, .4) >= .15 ? a[i - 252] / a[i - 1008] : -1]; }).filter(x => x[1] > 0); },
};
export const top = (scores, n) => scores.filter(x => isFinite(x[1])).sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]);
export const monthEnds = days => days.map((d, i) => i).filter(i => i + 1 < days.length && new Date(days[i] * 864e5).getUTCMonth() !== new Date(days[i + 1] * 864e5).getUTCMonth());

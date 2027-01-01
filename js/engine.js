// Turtle Soup engine. Pure functions, closed candles only. Shared by the live app and the backtest.
// Bar: {t: openTimeMs, o, h, l, c}
export const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
export const PAIRS = {
  '5m':  { ltf: 5 * MIN,  htf: HOUR,     label: '1H → 5m' },
  '15m': { ltf: 15 * MIN, htf: 4 * HOUR, label: '4H → 15m' },
  '1h':  { ltf: HOUR,     htf: DAY,      label: '1D → 1H' },
};
export const DEFAULTS = { lookback: 20, minAge: 4, maxPoke: 3, htfRange: 20, minRR: 1.5, buffer: 0.1, maxHold: 96 };

// Candles are bucketed from `offset` so Indian hourly bars can start at 09:15 IST.
export function aggregate(bars, ms, offset = 0) {
  const out = []; let cur = null;
  for (const b of bars) {
    const t = Math.floor((b.t - offset) / ms) * ms + offset;
    if (!cur || cur.t !== t) out.push(cur = { t, o: b.o, h: b.h, l: b.l, c: b.c });
    else { if (b.h > cur.h) cur.h = b.h; if (b.l < cur.l) cur.l = b.l; cur.c = b.c; }
  }
  return out;
}

const fmtCache = new Map(), hourCache = new Map();
export function localMinutes(t, tz) {
  const slot = Math.floor(t / (15 * MIN)), key = tz + slot;
  let m = hourCache.get(key);
  if (m === undefined) {
    let f = fmtCache.get(tz);
    if (!f) fmtCache.set(tz, f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }));
    const [h, mm] = f.format(slot * 15 * MIN).split(':').map(Number);
    hourCache.set(key, m = h * 60 + mm);
  }
  return m + Math.floor((t % (15 * MIN)) / MIN);
}
const NY = 'America/New_York', IST = 'Asia/Kolkata';
export const SESSIONS = {
  global: [
    { id: 'london', name: 'London', tz: NY, from: 60, to: 300 },
    { id: 'newyork', name: 'New York', tz: NY, from: 300, to: 600 },
  ],
  india: [{ id: 'india', name: 'India 1–2 PM', tz: IST, from: 770, to: 850 }],
};
export function sessionAt(t, market) {
  return SESSIONS[market].find(s => { const m = localMinutes(t, s.tz); return m >= s.from && m < s.to; }) || null;
}

// Higher-timeframe context, as known at the close of each HTF bar.
export function htfContext(b, opt = DEFAULTS) {
  const ctx = []; let bias = 0, sh = null, sl = null, zones = [], biasFrom = null;
  for (let i = 0; i < b.length; i++) {
    const x = b[i];
    if (i >= 2) {
      const m = b[i - 1], p = b[i - 2];
      if (m.h > p.h && m.h >= x.h) { sh = { p: m.h, t: m.t, used: false }; zones.push({ dir: -1, kind: 'Old high', lo: m.h, hi: Infinity, t: m.t }); }
      if (m.l < p.l && m.l <= x.l) { sl = { p: m.l, t: m.t, used: false }; zones.push({ dir: 1, kind: 'Old low', lo: -Infinity, hi: m.l, t: m.t }); }
      if (x.l > p.h) {
        zones.push({ dir: 1, kind: 'Fair value gap', lo: p.h, hi: x.l, t: m.t });
        for (let k = i - 1; k >= Math.max(0, i - 4); k--) if (b[k].c < b[k].o) { zones.push({ dir: 1, kind: 'Order block', lo: b[k].l, hi: b[k].h, t: b[k].t }); break; }
      }
      if (x.h < p.l) {
        zones.push({ dir: -1, kind: 'Fair value gap', lo: x.h, hi: p.l, t: m.t });
        for (let k = i - 1; k >= Math.max(0, i - 4); k--) if (b[k].c > b[k].o) { zones.push({ dir: -1, kind: 'Order block', lo: b[k].l, hi: b[k].h, t: b[k].t }); break; }
      }
    }
    if (sh && !sh.used && x.c > sh.p) { bias = 1; biasFrom = { p: sh.p, t: x.t }; sh.used = true; }
    if (sl && !sl.used && x.c < sl.p) { bias = -1; biasFrom = { p: sl.p, t: x.t }; sl.used = true; }
    // A zone dies once price closes through it.
    zones = zones.filter(z => z.dir === 1 ? x.c >= (z.lo === -Infinity ? z.hi : z.lo) : x.c <= (z.hi === Infinity ? z.lo : z.hi)).slice(-16);
    let hi = -Infinity, lo = Infinity;
    for (let k = Math.max(0, i - opt.htfRange + 1); k <= i; k++) { if (b[k].h > hi) hi = b[k].h; if (b[k].l < lo) lo = b[k].l; }
    ctx.push({ bias, biasFrom, zones: zones.slice(), hi, lo, mid: (hi + lo) / 2 }); // copy: later candles must not edit this snapshot
  }
  return ctx;
}

function atrSeries(b, n = 14) {
  const a = new Array(b.length); let s = 0;
  for (let i = 0; i < b.length; i++) {
    const tr = i ? Math.max(b[i].h, b[i - 1].c) - Math.min(b[i].l, b[i - 1].c) : b[i].h - b[i].l;
    s = i < n ? (s * i + tr) / (i + 1) : (s * (n - 1) + tr) / n; a[i] = s;
  }
  return a;
}

// Finds every false break that closes back inside, and records which rules it passed.
// `bars` and `htf` must contain closed candles only.
export function scan(bars, htf, { ltfMs, htfMs, market }, opt = DEFAULTS, from = 0) {
  const ctx = htfContext(htf, opt), atr = atrSeries(bars), out = [];
  let h = -1;
  for (let i = opt.lookback + opt.maxPoke + 1; i < bars.length; i++) {
    const closeT = bars[i].t + ltfMs;
    while (h + 1 < htf.length && htf[h + 1].t + htfMs <= closeT) h++;
    if (h < opt.htfRange || i < from) continue;
    const c = ctx[h];
    for (const dir of [1, -1]) {
      const s = sweepAt(bars, i, dir, opt); if (!s) continue;
      const entry = bars[i].c, stop = s.extreme - dir * opt.buffer * atr[i], risk = (entry - stop) * dir;
      const target = s.far, mid = (s.level + s.far) / 2, rr = (target - entry) * dir / risk;
      if (!(risk > 0) || rr <= 0) continue;
      const zone = [...c.zones].reverse().find(z => z.dir === dir && z.t < bars[s.start].t && s.extreme <= z.hi && s.extremeIn >= z.lo) || null;
      const session = sessionAt(bars[i].t, market);
      out.push({
        i, t: closeT, dir, entry, stop, target, mid, rr, level: s.level, levelT: bars[s.levelI].t, extreme: s.extreme,
        zone: zone && { kind: zone.kind, lo: zone.lo, hi: zone.hi, t: zone.t }, session: session && session.id, eq: c.mid,
        checks: { bias: c.bias === dir, zone: !!zone, value: dir === 1 ? s.extreme < c.mid : s.extreme > c.mid, time: !!session, rr: rr >= opt.minRR },
      });
    }
  }
  return out;
}

function sweepAt(b, i, dir, opt) {
  const ext = x => dir === 1 ? x.l : x.h, opp = x => dir === 1 ? x.h : x.l;
  const below = (a, v) => dir === 1 ? a < v : a > v;
  for (let k = 0; k <= opt.maxPoke; k++) {
    const start = i - k; let level = null, levelI = -1, far = null;
    for (let j = start - opt.lookback; j < start; j++) {
      if (level === null || below(ext(b[j]), level)) { level = ext(b[j]); levelI = j; }
      if (far === null || below(far, opp(b[j]))) far = opp(b[j]);
    }
    if (start - levelI < opt.minAge) continue;
    if (!below(ext(b[start]), level) || below(b[i].c, level) || b[i].c === level) continue;
    let ok = true, extreme = ext(b[i]);
    for (let j = start; j < i; j++) { if (!below(b[j].c, level)) ok = false; if (below(ext(b[j]), extreme)) extreme = ext(b[j]); }
    if (!ok) continue;
    // extremeIn is the side of the sweep nearest price, used for zone overlap
    return { start, level, levelI, far, extreme, extremeIn: dir === 1 ? level : extreme };
  }
  return null;
}

// Round-trip trading cost as a share of price, per side. Assumptions, editable in one place.
export const MAX_FEE_R = 0.25;
export function grade(s, cost) {
  const feeR = 2 * cost * s.entry / Math.abs(s.entry - s.stop);
  const checks = { ...s.checks, cost: feeR <= MAX_FEE_R };
  const missing = Object.keys(checks).filter(k => !checks[k]);
  return { ...s, feeR, checks, missing, full: missing.length === 0, near: missing.length === 1 };
}

// Dummy trades. Stored only in this browser.
import { MARKETS } from './markets.js'; import { PAIRS, MIN, DEFAULTS } from './engine.js';
const KEY = 'soup-desk-v1', def = { trades: [], settings: { account: 10000, risk: 0.5, tf: '15m', near: false, auto: false, sound: true, api: '' } };
let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
export const db = { trades: saved.trades || [], baskets: saved.baskets || [], lab: saved.lab || { tries: 0, exams: 0 }, settings: { ...def.settings, ...saved.settings } };
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} };
const same = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
export const open = () => db.trades.filter(t => !t.closeT), closed = () => db.trades.filter(t => t.closeT);
export const todayR = now => closed().filter(t => same(t.closeT, now)).reduce((a, t) => a + t.r, 0);
export function why(s, price, now) { // reason a trade can't be taken, or null
  if (db.trades.some(t => t.key === s.key)) return 'Already taken';
  if (open().some(t => t.sym === s.sym)) return 'You already have an open trade in this market';
  if (todayR(now) <= -2) return 'Down 2R today. The desk is closed until tomorrow';
  if ((price - s.stop) * s.dir <= 0) return 'Price has already passed the stop';
  if ((s.target - price) * s.dir / ((price - s.stop) * s.dir) < 1) return 'Too late. Less than 1R is left to the target';
  return null;
}
export function take(s, price, now) { const m = MARKETS.find(x => x.id === s.sym), money = db.settings.account * db.settings.risk / 100, risk = Math.abs(price - s.stop);
  const t = { key: s.key, sym: s.sym, pk: s.pk, dir: s.dir, entry: price, stop: s.stop, target: s.target, openT: now, money, qty: money / risk, feeR: 2 * m.cost * price / risk, full: s.full, missing: s.missing };
  db.trades.unshift(t); save(); return t; }
function finish(t, px, at, how) { t.closeT = at; t.exit = px; t.how = how; t.r = (px - t.entry) * t.dir / Math.abs(t.entry - t.stop) - t.feeR; save(); return t; }
export const closeNow = (t, px, now) => finish(t, px, now, 'Closed by you');
export function tick(t, px, now) { if (t.closeT) return null;
  if ((px - t.stop) * t.dir <= 0) return finish(t, px, now, 'Stop'); if ((px - t.target) * t.dir >= 0) return finish(t, t.target, now, 'Target');
  return now - t.openT > DEFAULTS.maxHold * PAIRS[t.pk].ltf ? finish(t, px, now, 'Time limit') : null; }
export const firstBar = t => Math.ceil(t.openT / (5 * MIN)) * 5 * MIN;
export function replay(t, bars) { const end = t.openT + DEFAULTS.maxHold * PAIRS[t.pk].ltf;
  for (const b of bars) { if (t.closeT) return; const lo = t.dir === 1 ? b.l : b.h, hi = t.dir === 1 ? b.h : b.l, at = b.t + 5 * MIN;
    if ((lo - t.stop) * t.dir <= 0) finish(t, t.dir === 1 ? Math.min(b.o, t.stop) : Math.max(b.o, t.stop), at, 'Stop'); else if ((hi - t.target) * t.dir >= 0) finish(t, t.target, at, 'Target'); else if (at >= end) finish(t, b.c, at, 'Time limit'); } }

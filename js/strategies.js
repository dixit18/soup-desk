import { RULES, top, rets, mean, marketRets, eligible } from './slow.js';
const rising = (px, u, i) => { let v = 1; const p = marketRets(px, eligible(px, u, i), i, 200).map(x => v *= 1 + x); return v > mean(p); };
// Slow strategies. pick() returns the stocks to hold for the next month; an empty list means hold cash.
export const SLOW = {
  'refused-us': { mk: 'us', n: 20, pick: (p, u, i, n) => top(RULES.refused(p, u, i), n) },
  'refused-in': { mk: 'in', n: 20, pick: (p, u, i, n) => top(RULES.refused(p, u, i), n) },
  'funds-in': { mk: 'in', n: 20, pick: (p, u, i, n) => rising(p, u, i) ? top(RULES.quiet(p, u, i), n) : [] },
  'winners-in': { mk: 'in', n: 20, pick: (p, u, i, n) => top(RULES.momentum(p, u, i), n) },
};

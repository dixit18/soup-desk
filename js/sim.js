// Trade simulator shared by the backtest and the paper-trading desk.
// Worst case first: if a candle touches both stop and target, it counts as a loss.
export function simulate(bars, s, { cost, maxHold, exit = 'full' }) {
  const e = s.i + 1; if (e >= bars.length) return null;
  const entry = bars[e].o, risk = (entry - s.stop) * s.dir, tgt = exit === 'mid' ? s.mid : s.target;
  if (!(risk > 0) || (tgt - entry) * s.dir <= 0) return null;
  const fee = 2 * cost * entry / risk;
  for (let j = e; j < bars.length; j++) {
    const b = bars[j], open = j === e ? entry : b.o;
    const hitStop = s.dir === 1 ? b.l <= s.stop : b.h >= s.stop, hitT = s.dir === 1 ? b.h >= tgt : b.l <= tgt;
    let px = null;
    if (hitStop) px = s.dir === 1 ? Math.min(open, s.stop) : Math.max(open, s.stop);
    else if (hitT) px = tgt;
    else if (j - e >= maxHold) px = b.c;
    if (px !== null) { const gross = (px - entry) * s.dir / risk; return { gross, net: gross - fee, fee, exitI: j, win: gross - fee > 0 }; }
  }
  return null;
}

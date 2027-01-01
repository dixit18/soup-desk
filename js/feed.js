import { MARKETS } from './markets.js'; import { aggregate, MIN, HOUR, DAY } from './engine.js';
const REST = 'https://data-api.binance.vision/api/v3', WS = 'wss://data-stream.binance.vision/stream?streams=';
export const TF = { '5m': 5 * MIN, '15m': 15 * MIN, '1h': HOUR, '4h': 4 * HOUR, '1d': DAY };
const bar = k => ({ t: +k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4] });
export class Feed {
  constructor({ onBars, onTick, onStatus, onError }) { Object.assign(this, { onBars, onTick, onStatus, onError }); this.data = {}; this.skew = 0; this.timers = []; this.dirty = new Map(); this.retry = 0; }
  now() { return Date.now() + this.skew; }
  async json(u) { const r = await fetch(u, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }
  async start(apiBase) {
    this.on = true; this.api = apiBase;
    const jobs = MARKETS.map(m => m.src === 'binance' ? this.loadBinance(m) : apiBase != null ? this.loadYahoo(m) : null).filter(Boolean);
    this.json(REST + '/time').then(d => this.skew = d.serverTime - Date.now()).catch(() => {});
    const res = await Promise.allSettled(jobs);
    if (!this.on) return;
    if (res.every(r => r.status === 'rejected')) throw new Error('No market data could be loaded');
    this.connect(); if (apiBase != null) this.timers.push(setInterval(() => MARKETS.filter(m => m.src === 'yahoo').forEach(m => this.loadYahoo(m).catch(() => {})), 60e3));
    this.timers.push(setInterval(() => { if (Date.now() - (this.last || 0) > 45e3) this.ws?.close(); }, 15e3));
  }
  stop() { this.on = false; this.timers.forEach(clearInterval); this.timers = []; clearTimeout(this.re); this.ws?.close(); this.onStatus('off'); }
  async loadBinance(m, limit) {
    try {
      const sets = await Promise.all(Object.keys(TF).map(async tf => [tf, (await this.json(`${REST}/klines?symbol=${m.id}&interval=${tf}&limit=${limit || (tf === '1d' ? 400 : tf === '4h' ? 500 : 1000)}`)).map(bar)]));
      const d = this.data[m.id] ??= {};
      for (const [tf, all] of sets) { const closed = all.filter(b => b.t + TF[tf] <= this.now()), prev = limit && d[tf]?.closed;
        d[tf] = { closed: prev ? merge(prev, closed) : closed, live: all.find(b => b.t + TF[tf] > this.now()) || null }; }
      d.price = sets[0][1].at(-1).c; d.at = this.now(); this.onBars(m.id, !limit);
    } catch (e) { this.onError(m.id, e.message); throw e; }
  }
  async loadYahoo(m) {
    try {
      const get = async (i, r) => this.json(`${this.api}/api/yahoo?symbol=${encodeURIComponent(m.id)}&interval=${i}&range=${r}`);
      const [b5, b1h, b1d] = await Promise.all([get('5m', '1mo'), get('1h', '6mo'), get('1d', '2y')]), off = 45 * MIN, first = !this.data[m.id];
      const mk = (b, tf) => ({ closed: b.filter(x => x.t + TF[tf] <= this.now()), live: b.find(x => x.t + TF[tf] > this.now()) || null });
      this.data[m.id] = { '5m': mk(b5, '5m'), '15m': mk(aggregate(b5, TF['15m']), '15m'), '1h': mk(b1h, '1h'), '4h': mk(aggregate(b1h, TF['4h'], off), '4h'), '1d': mk(b1d, '1d'), price: b5.at(-1).c, at: b5.at(-1).t };
      this.onBars(m.id, first); this.onTick(m.id);
    } catch (e) { this.onError(m.id, e.message); throw e; }
  }
  connect() {
    if (!this.on) return; const ids = MARKETS.filter(m => m.src === 'binance').map(m => m.id);
    const ws = this.ws = new WebSocket(WS + ids.flatMap(s => Object.keys(TF).map(tf => `${s.toLowerCase()}@kline_${tf}`)).join('/'));
    this.onStatus('connecting');
    ws.onopen = () => { this.last = Date.now(); this.onStatus('live'); if (this.again) ids.forEach(s => this.loadBinance({ id: s }, 300).catch(() => {})); this.again = true; this.retry = 0; };
    ws.onmessage = e => { this.last = Date.now(); const k = JSON.parse(e.data).data?.k, d = k && this.data[k.s]; if (!d?.[k.i]) return;
      const b = { t: k.t, o: +k.o, h: +k.h, l: +k.l, c: +k.c }, s = d[k.i]; d.price = b.c; d.at = this.now();
      if (k.x) { s.closed = merge(s.closed, [b]); s.live = null; clearTimeout(this.dirty.get(k.s)); this.dirty.set(k.s, setTimeout(() => this.onBars(k.s, false), 1500)); } // wait for all timeframes that close together
      else if (b.t > (s.closed.at(-1)?.t ?? 0)) s.live = b;
      if (k.i === '5m') this.onTick(k.s, b); };
    ws.onclose = () => { if (!this.on || ws !== this.ws) return; this.onStatus('reconnecting'); this.re = setTimeout(() => this.connect(), Math.min(30e3, 1000 * 2 ** this.retry++)); };
  }
  // 5-minute candles since a time, used to settle dummy trades after the page was closed
  async since(id, t) { if (MARKETS.find(m => m.id === id).src !== 'binance') return (this.data[id]?.['5m'].closed || []).filter(b => b.t >= t);
    const out = []; for (let n = 0; n < 20; n++) { const r = await this.json(`${REST}/klines?symbol=${id}&interval=5m&limit=1000&startTime=${t}`); out.push(...r.map(bar)); if (r.length < 1000) break; t = +r.at(-1)[0] + 1; }
    return out.filter(b => b.t + TF['5m'] <= this.now()); }
}
function merge(a, b) { if (!b.length) return a; const t0 = b[0].t; return [...a.filter(x => x.t < t0), ...b].slice(-1000); }

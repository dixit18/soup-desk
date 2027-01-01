const L = window.LightweightCharts;
class Boxes { // shaded price zones drawn behind the candles
  constructor() { this.items = []; } attached({ chart, series, requestUpdate }) { Object.assign(this, { chart, series, requestUpdate }); }
  paneViews() { const me = this; return [{ zOrder: () => 'bottom', renderer: () => ({ draw: t => t.useBitmapCoordinateSpace(({ context: c, bitmapSize: z, horizontalPixelRatio: hx, verticalPixelRatio: vx }) => {
    for (const b of me.items) { const y1 = me.series.priceToCoordinate(b.hi), y2 = me.series.priceToCoordinate(b.lo); if (y1 == null || y2 == null) continue;
      const x = b.from ? me.chart.timeScale().timeToCoordinate(b.from) ?? 0 : 0; c.fillStyle = b.color; c.fillRect(Math.max(0, x) * hx, y1 * vx, z.width, Math.max(1, (y2 - y1) * vx)); } }) }) }]; }
  set(items) { this.items = items; this.requestUpdate?.(); }
}
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export const local = t => Math.floor((t - new Date(t).getTimezoneOffset() * 60e3) / 1000);
export class Chart {
  constructor(el) {
    this.chart = L.createChart(el, { autoSize: true, layout: { background: { color: 'transparent' }, fontFamily: 'Archivo, sans-serif', fontSize: 12 }, crosshair: { mode: 0 }, timeScale: { timeVisible: true, rightOffset: 8, minBarSpacing: 2 } });
    this.s = this.chart.addSeries(L.CandlestickSeries, {}); this.boxes = new Boxes(); this.s.attachPrimitive(this.boxes); this.marks = L.createSeriesMarkers(this.s, []); this.lines = []; this.theme();
  }
  theme() { const up = css('--buy'), dn = css('--sell'), ln = css('--line');
    this.chart.applyOptions({ layout: { textColor: css('--muted') }, grid: { vertLines: { visible: false }, horzLines: { color: ln } }, rightPriceScale: { borderColor: ln }, timeScale: { borderColor: ln } });
    this.s.applyOptions({ upColor: up, downColor: dn, wickUpColor: up, wickDownColor: dn, borderVisible: false }); }
  load(bars, dp) { this.s.applyOptions({ priceFormat: { type: 'price', precision: dp, minMove: 10 ** -dp } }); this.s.setData(bars.map(b => ({ time: local(b.t), open: b.o, high: b.h, low: b.l, close: b.c }))); }
  focus(n, t) { const r = n - 1, i = t ?? r; this.chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, i - 75), to: Math.min(r + 8, i + 45) }); this.s.priceScale().applyOptions({ autoScale: true }); }
  tick(b) { try { this.s.update({ time: local(b.t), open: b.o, high: b.h, low: b.l, close: b.c }); } catch {} }
  annotate({ lines = [], zones = [], marks = [] }) {
    this.lines.forEach(l => this.s.removePriceLine(l));
    this.lines = lines.map(l => this.s.createPriceLine({ price: l.p, title: l.title, color: css(l.color), lineWidth: l.w || 1, lineStyle: l.style ?? 2, axisLabelVisible: true }));
    this.boxes.set(zones.map(z => ({ ...z, color: css(z.color) }))); this.marks.setMarkers(marks.map(m => ({ ...m, color: css(m.color) })));
  }
}

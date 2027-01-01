// Optional server (Railway or local). Serves the app and relays Yahoo candles for Nifty and Bank Nifty.
import http from 'node:http'; import fs from 'node:fs/promises'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.dirname(fileURLToPath(import.meta.url)), PORT = process.env.PORT || 4173, cache = new Map();
const OK = { symbol: ['^NSEI', '^NSEBANK'], interval: ['5m', '1h', '1d'], range: ['1mo', '6mo', '2y'] };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' }, PUBLIC = /^\/(index\.html|css\/[\w.-]+|js\/[\w.-]+|vendor\/[\w.-]+|data\/signals\.json)$/;
http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x'), send = (c, b, t = 'application/json') => { r.writeHead(c, { 'content-type': t, 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff' }); r.end(b); };
  try {
    if (q.method !== 'GET') return send(405, '{}');
    if (u.pathname === '/api/yahoo') {
      const p = Object.fromEntries(u.searchParams); if (!Object.keys(OK).every(k => OK[k].includes(p[k]))) return send(400, '{"error":"unsupported request"}');
      const key = p.symbol + p.interval + p.range, hit = cache.get(key); if (hit && Date.now() - hit.at < 30e3) return send(200, hit.body);
      const y = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(p.symbol)}?interval=${p.interval}&range=${p.range}`, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(10e3) });
      if (!y.ok) return send(502, `{"error":"source returned ${y.status}"}`);
      const d = (await y.json()).chart.result[0], k = d.indicators.quote[0], body = JSON.stringify(d.timestamp.map((t, i) => ({ t: t * 1000, o: k.open[i], h: k.high[i], l: k.low[i], c: k.close[i] })).filter(b => b.o != null && b.h != null && b.l != null && b.c != null));
      cache.set(key, { at: Date.now(), body }); return send(200, body);
    }
    const f = u.pathname === '/' ? '/index.html' : u.pathname; if (!PUBLIC.test(f)) return send(404, 'Not found', 'text/plain');
    send(200, await fs.readFile(path.join(ROOT, f)), TYPES[path.extname(f)] || 'application/octet-stream');
  } catch (e) { send(e.code === 'ENOENT' ? 404 : 502, '{"error":"unavailable"}'); }
}).listen(PORT, () => console.log('Soup Desk on http://localhost:' + PORT));

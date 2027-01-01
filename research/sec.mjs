// Downloads every original 13F-HR filing for ten US investors. Run it yourself:
//   set SEC_CONTACT to an email the SEC can reach you on, then: node research/sec.mjs
// The address is sent only to sec.gov and is never written to disk. Safe to stop and restart.
import fs from 'node:fs';
const contact = process.env.SEC_CONTACT; if (!contact) { console.error('Set SEC_CONTACT first.'); process.exit(1); }
const D = new URL('./data/sec/', import.meta.url); fs.mkdirSync(D, { recursive: true });
const WHO = { Buffett: ['1067983'], Klarman: ['1061768'], Tepper: ['1006438', '1656456'], Soros: ['1029160'], Druckenmiller: ['1536411'], Ackman: ['1336528'], Loeb: ['1040273'], Einhorn: ['1079114'], Mandel: ['1061165'], Coleman: ['1167483'] };
let next = 0; const slot = async () => { const t = Math.max(Date.now(), next); next = t + 170; await new Promise(r => setTimeout(r, t - Date.now())); }; // under 6 requests a second; the SEC allows 10
async function get(u) { for (let a = 0; ; a++) { await slot(); const r = await fetch(u, { headers: { 'User-Agent': 'IndependentResearch ' + contact } }); if (r.ok) return r; if (r.status === 403) { console.error('The SEC refused the request (403). Stopping.'); process.exit(1); } if (a > 3) throw new Error(u.split('/').pop() + ' ' + r.status); await new Promise(s => setTimeout(s, 3000 * (a + 1))); } }
const list = [];
for (const [who, ids] of Object.entries(WHO)) for (const c of ids) {
  const d = await (await get(`https://data.sec.gov/submissions/CIK${c.padStart(10, '0')}.json`)).json(), sets = [d.filings.recent];
  for (const f of d.filings.files) sets.push(await (await get('https://data.sec.gov/submissions/' + f.name)).json());
  const mine = sets.flatMap(s => s.form.map((f, i) => f === '13F-HR' ? { who, c, acc: s.accessionNumber[i], filed: s.filingDate[i], period: s.reportDate[i] } : null).filter(Boolean));
  list.push(...mine); console.log(who.padEnd(14), d.name.padEnd(36), mine.length, 'filings', mine.at(-1)?.filed, 'to', mine[0]?.filed);
}
export function parse(txt) {
  const rows = [], x = txt.matchAll(/<(?:\w+:)?infoTable>([\s\S]*?)<\/(?:\w+:)?infoTable>/g), tag = (s, t) => s.match(new RegExp(`<(?:\\w+:)?${t}>([^<]*)<`))?.[1].trim();
  for (const [, s] of x) if (!tag(s, 'putCall') && tag(s, 'sshPrnamtType') !== 'PRN') rows.push([tag(s, 'cusip')?.toUpperCase().padStart(9, '0'), tag(s, 'nameOfIssuer'), +tag(s, 'value'), +tag(s, 'sshPrnamt')]);
  if (!rows.length) for (const line of txt.split('\n')) { // pre-2013 filings are free-form text tables
    const m = line.match(/^(.*?)\s([0-9A-Z]{3}[0-9A-Z]{3}[ -]?[0-9A-Z]{2}[ -]?[0-9])\s+\$?\s*([\d,]+)\s+\$?\s*([\d,]+)/); if (!m || /\b(put|call|prn)\b/i.test(line) || !/\d{3}/.test(m[2])) continue;
    rows.push([m[2].replace(/[ -]/g, ''), m[1].trim().slice(0, 40), +m[3].replace(/,/g, ''), +m[4].replace(/,/g, '')]); }
  const by = new Map(); for (const [c, n, v, q] of rows) { if (!c || !(v > 0) || !(q > 0)) continue; const o = by.get(c) || [c, n, 0, 0]; o[2] += v; o[3] += q; by.set(c, o); } return [...by.values()];
}
let done = 0, empty = 0; const todo = list.slice();
await Promise.all([...Array(6)].map(async () => { for (let f; (f = todo.pop());) { const out = new URL(`${f.who}_${f.acc}.json`, D); if (!fs.existsSync(out)) try { const rows = parse(await (await get(`https://www.sec.gov/Archives/edgar/data/${f.c}/${f.acc}.txt`)).text()); if (!rows.length) empty++; fs.writeFileSync(out, JSON.stringify({ ...f, rows })); } catch (e) { console.log('skipped', e.message); } if (++done % 100 === 0) console.log(done, 'of', list.length); } }));
console.log('Finished.', done, 'filings,', empty, 'with no readable table.');

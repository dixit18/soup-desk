# Soup Desk

Compare trading strategies, see how each one tested, and try them with dummy money. Runs in the browser, with no API key.

**No strategy here has a proven edge.** Use it to practise, not to trade real funds. Not financial advice.

## Run

- **GitHub Pages:** serves the app as is. Bitcoin, Ethereum, Solana, gold (PAXG) and the euro work straight away.
- **Local or Railway:** `npm start`, then open http://localhost:4173. This also adds Nifty 50 and Bank Nifty, through a small relay to Yahoo Finance that may be delayed.
- To use Nifty on the Pages version, deploy this repo to Railway and paste its address into Settings.

Alerts work only while the page is open. Dummy trades are stored in your browser, and are settled from past candles when you come back.

## Code

| File | Job |
|---|---|
| `js/engine.js` | The strategy. Used by both the live app and the backtest |
| `js/sim.js` | Trade outcomes, assuming the stop is hit first when a candle touches both |
| `js/feed.js` | Live candles and reconnection |
| `js/journal.js` | Dummy trades |
| `js/slow.js`, `js/strategies.js` | Monthly stock strategies |
| `js/views.js` | Compare, Stock picks and Learn pages |
| `research/` | Data download and backtests |
| `.github/workflows/daily.yml` | Updates `data/signals.json` after each US close |

## Repeat the tests

```
node research/fetch.mjs
for m in BTCUSDT ETHUSDT SOLUSDT PAXGUSDT EURUSDT; do node research/publish.mjs run $m; node research/select.mjs run $m; done
node research/publish.mjs write
node research/select.mjs report
npm test

node research/stocks.mjs                      # 25 years of daily stock prices
for s in refused-us refused-in funds-in winners-in; do node research/slowpub.mjs run $s; done
node research/slowpub.mjs write
SEC_CONTACT=you@example.com node research/sec.mjs   # US investors' filings
node research/figi.mjs && node research/inv-prices.mjs
node research/inv-lab.mjs old                 # older years only
node research/inv-lab.mjs publish             # then slowpub.mjs write
node research/funds.mjs                       # the Indian fund study
node research/realworld.mjs                   # real funds, no hindsight
for s in BTCUSDT ETHUSDT SOLUSDT PAXGUSDT EURUSDT; do node research/unseen.mjs $s; done; node research/unseen.mjs   # Turtle Soup, 2020 to 2023
node research/acceptance.mjs                  # downloads hourly prices, first rough test of the gold plan
node research/friend.mjs                      # the gold plan exactly as written, seen and unseen years
```

Stock tests use companies listed today, so they flatter every result. Compare each strategy with its own stock list, never with zero.

`npm test` includes a check that signals stay the same when all later candles are removed. It needs the downloaded data and is skipped without it.

Strategy rules come from the [Turtle Soup playlist](https://www.youtube.com/playlist?list=PLE4KrWAdS6Yi3XeArEKho_VpGIrB_pN9b). Charts by [TradingView Lightweight Charts](https://github.com/tradingview/lightweight-charts) (Apache 2.0). Animation by [GSAP](https://gsap.com).

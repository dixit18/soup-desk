# Soup Desk

Live Turtle Soup (false-break) signals with a dummy-trading journal. Runs in the browser, with no API key.

**Tested result: this strategy lost money after costs.** Use it to practise, not to trade real funds. Not financial advice.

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
| `research/` | Data download and backtests |

## Repeat the tests

```
node research/fetch.mjs
for m in BTCUSDT ETHUSDT SOLUSDT PAXGUSDT EURUSDT; do node research/publish.mjs run $m; node research/select.mjs run $m; done
node research/publish.mjs write
node research/select.mjs report
npm test
```

`npm test` includes a check that signals stay the same when all later candles are removed. It needs the downloaded data and is skipped without it.

Strategy rules come from the [Turtle Soup playlist](https://www.youtube.com/playlist?list=PLE4KrWAdS6Yi3XeArEKho_VpGIrB_pN9b). Charts by [TradingView Lightweight Charts](https://github.com/tradingview/lightweight-charts) (Apache 2.0). Animation by [GSAP](https://gsap.com).

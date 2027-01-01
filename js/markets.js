// cost = assumed fee + slippage per side, as a fraction of price
export const MARKETS = [
  { id: 'BTCUSDT',  name: 'Bitcoin',    code: 'BTC/USDT',  src: 'binance', market: 'global', cost: 6e-4, dp: 1 },
  { id: 'ETHUSDT',  name: 'Ethereum',   code: 'ETH/USDT',  src: 'binance', market: 'global', cost: 6e-4, dp: 2 },
  { id: 'SOLUSDT',  name: 'Solana',     code: 'SOL/USDT',  src: 'binance', market: 'global', cost: 6e-4, dp: 2 },
  { id: 'PAXGUSDT', name: 'Gold',       code: 'PAXG/USDT', src: 'binance', market: 'global', cost: 1e-4, dp: 2, note: 'PAXG, a token backed by gold' },
  { id: 'EURUSDT',  name: 'Euro',       code: 'EUR/USDT',  src: 'binance', market: 'global', cost: 6e-5, dp: 4, note: 'Euro against USDT, close to EUR/USD' },
  { id: '^NSEI',    name: 'Nifty 50',   code: 'NSE index', src: 'yahoo',   market: 'india',  cost: 1e-4, dp: 1 },
  { id: '^NSEBANK', name: 'Bank Nifty', code: 'NSE index', src: 'yahoo',   market: 'india',  cost: 1e-4, dp: 1 },
];

/**
 * Read the Hyperliquid BTC L4 order book at noon UTC yesterday and rank wallets near mid.
 * Every resting order in an L4 snapshot carries the wallet address that placed it.
 *
 *   npm install @0xarchive/sdk
 *   export OXARCHIVE_API_KEY=0xa_your_api_key   # free key: https://www.0xarchive.io/signup
 *   npx tsx l4-order-book.ts
 *
 * Fuller project that tracks wallet concentration every 6 hours for 29 days:
 * https://github.com/0xArchiveIO/examples/tree/main/hyperliquid-l4-order-book
 */

import { OxArchive, type L4OrderBookSnapshot } from '@0xarchive/sdk';

const SYMBOL = 'BTC';
const BAND_BPS = 10;

// Noon UTC yesterday: a past instant, so it also works on a Free key.
const DAY_MS = 86_400_000;
const at = Math.floor(Date.now() / DAY_MS) * DAY_MS - DAY_MS / 2;

async function main() {
  const client = new OxArchive({ apiKey: process.env.OXARCHIVE_API_KEY! });

  const book: L4OrderBookSnapshot = await client.hyperliquid.l4Orderbook.get(SYMBOL, { timestamp: at });
  console.log(`${SYMBOL} L4 book at ${book.timestamp}: ${book.bids.length.toLocaleString('en-US')} bids, ${book.asks.length.toLocaleString('en-US')} asks`);
  if (book.bids.length === 0 || book.asks.length === 0) {
    console.log('No two-sided midpoint at this instant');
    return;
  }

  const bestBid = book.bids.reduce((best, o) => Math.max(best, o.price), -Infinity);
  const bestAsk = book.asks.reduce((best, o) => Math.min(best, o.price), Infinity);
  const mid = (bestBid + bestAsk) / 2;
  const lo = mid * (1 - BAND_BPS / 10_000);
  const hi = mid * (1 + BAND_BPS / 10_000);

  const sizeByWallet = new Map<string, number>();
  for (const order of [...book.bids, ...book.asks]) {
    if (order.price < lo || order.price > hi) continue;
    sizeByWallet.set(order.userAddress, (sizeByWallet.get(order.userAddress) ?? 0) + order.size);
  }
  const total = [...sizeByWallet.values()].reduce((a, b) => a + b, 0);
  const top = [...sizeByWallet.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

  const n = (v: number, digits = 4) => v.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits });
  console.log(`Mid ${n(mid, 2)}; ${n(total)} ${SYMBOL} resting within ${BAND_BPS} bps from ${sizeByWallet.size.toLocaleString('en-US')} wallets`);
  top.forEach(([wallet, size], i) => {
    console.log(`  ${i + 1}. ${wallet.slice(0, 6)}...${wallet.slice(-4)}  ${n(size)} ${SYMBOL}  ${((size / total) * 100).toFixed(1)}%`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

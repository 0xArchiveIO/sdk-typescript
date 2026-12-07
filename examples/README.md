# TypeScript examples

Short scripts for the [0xArchive TypeScript SDK](https://www.npmjs.com/package/@0xarchive/sdk), one Hyperliquid job each. Each one is a single file you can copy, and each links to a fuller project in [0xArchiveIO/examples](https://github.com/0xArchiveIO/examples) with charts and committed output.

- [`candles-to-csv.ts`](candles-to-csv.ts): Hourly BTC candles for the last 7 full UTC days, written to a CSV file. Fuller project: [Hyperliquid OHLCV candles to CSV](https://github.com/0xArchiveIO/examples/tree/main/hyperliquid-candles-to-csv).
- [`funding-history.ts`](funding-history.ts): Hourly BTC funding for the last 7 full UTC days: the average, the annualized rate, the highest and lowest hour, and how many hours were positive. Fuller project: [Hyperliquid funding rate history and open interest](https://github.com/0xArchiveIO/examples/tree/main/hyperliquid-funding-rate-history).
- [`l4-order-book.ts`](l4-order-book.ts): The BTC L4 order book at noon UTC yesterday, where every resting order carries its wallet address: the five wallets resting the most size within 10 bps of mid. Fuller project: [Hyperliquid L4 order book data with wallet addresses](https://github.com/0xArchiveIO/examples/tree/main/hyperliquid-l4-order-book).
- [`liquidations.ts`](liquidations.ts): Every BTC liquidation fill from yesterday (UTC): the count, the notional of longs and of shorts liquidated, and the largest fill. Fuller project: [Historical Hyperliquid liquidation data and cascade detection](https://github.com/0xArchiveIO/examples/tree/main/hyperliquid-liquidation-data).

## Run one

Copy a script into a folder, then:

```bash
npm install @0xarchive/sdk
export OXARCHIVE_API_KEY=0xa_your_api_key   # free key: https://www.0xarchive.io/signup
npx tsx candles-to-csv.ts
```

Each script reads whole UTC days that end before today, or a past instant, so it runs on a Free key. Free keys read the most recent 30 days, measured to the second, and after an account's first 30 days they cannot read today (UTC). On Free, set `DAYS` in the candles and funding scripts to 29 at most; Build and above read the full retained archive.

Change `SYMBOL` at the top of a script to read another Hyperliquid perp.

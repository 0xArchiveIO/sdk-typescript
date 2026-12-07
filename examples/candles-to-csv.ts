/**
 * Write Hyperliquid BTC hourly candles for the last 7 full UTC days to a CSV file.
 *
 *   npm install @0xarchive/sdk
 *   export OXARCHIVE_API_KEY=0xa_your_api_key   # free key: https://www.0xarchive.io/signup
 *   npx tsx candles-to-csv.ts
 *
 * Fuller project with a chart and a comparison against Hyperliquid's own API:
 * https://github.com/0xArchiveIO/examples/tree/main/hyperliquid-candles-to-csv
 */

import { writeFileSync } from 'node:fs';
import { OxArchive, type Candle } from '@0xarchive/sdk';

const SYMBOL = 'BTC';
const DAYS = 7;

// Whole UTC days that end before today, so the window also works on a Free key.
const DAY_MS = 86_400_000;
const today = Math.floor(Date.now() / DAY_MS) * DAY_MS;
const start = today - DAYS * DAY_MS;
const end = today - 1; // range ends are inclusive
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);

async function main() {
  const client = new OxArchive({ apiKey: process.env.OXARCHIVE_API_KEY! });

  const candles: Candle[] = [];
  let cursor: string | undefined;
  for (;;) {
    const page = await client.hyperliquid.candles.history(SYMBOL, {
      start, end, interval: '1h', limit: 10_000, cursor,
    });
    candles.push(...page.data);
    if (!page.hasMore) break;
    cursor = page.nextCursor;
  }

  const header = 'timestamp,open,high,low,close,volume,quote_volume,trade_count';
  const rows = candles.map((c) =>
    [c.timestamp, c.open, c.high, c.low, c.close, c.volume, c.quoteVolume ?? '', c.tradeCount ?? ''].join(','),
  );
  const path = `hyperliquid_${SYMBOL}_1h.csv`;
  writeFileSync(path, [header, ...rows].join('\n') + '\n');

  console.log(`Wrote ${candles.length} of ${DAYS * 24} hourly ${SYMBOL} candles to ${path}`);
  console.log(`Window: ${day(start)} 00:00 to ${day(end)} 23:59:59 UTC`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

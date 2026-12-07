/**
 * Every Hyperliquid BTC liquidation fill from yesterday (UTC), split into longs and shorts.
 *
 *   npm install @0xarchive/sdk
 *   export OXARCHIVE_API_KEY=0xa_your_api_key   # free key: https://www.0xarchive.io/signup
 *   npx tsx liquidations.ts
 *
 * Fuller project that finds liquidation cascades across four markets over 29 days:
 * https://github.com/0xArchiveIO/examples/tree/main/hyperliquid-liquidation-data
 */

import { OxArchive, type Liquidation } from '@0xarchive/sdk';

const SYMBOL = 'BTC';

// Yesterday as one whole UTC day, so the window also works on a Free key.
const DAY_MS = 86_400_000;
const today = Math.floor(Date.now() / DAY_MS) * DAY_MS;
const start = today - DAY_MS;
const end = today - 1; // range ends are inclusive
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);

async function main() {
  const client = new OxArchive({ apiKey: process.env.OXARCHIVE_API_KEY! });

  const fills: Liquidation[] = [];
  let cursor: string | undefined;
  for (;;) {
    const page = await client.hyperliquid.liquidations.history(SYMBOL, { start, end, limit: 1000, cursor });
    fills.push(...page.data);
    if (!page.hasMore) break;
    cursor = page.nextCursor;
  }

  // side 'A' is a sell-side fill (a long was liquidated); 'B' is a buy-side fill (a short).
  const usd = (f: Liquidation) => Number(f.price) * Number(f.size);
  const notional = { A: 0, B: 0 };
  for (const f of fills) notional[f.side] += usd(f);
  const largest = fills.reduce<Liquidation | undefined>((best, f) => (!best || usd(f) > usd(best) ? f : best), undefined);

  const dollars = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`;
  console.log(`${SYMBOL} liquidation fills on ${day(start)} UTC: ${fills.length.toLocaleString('en-US')}`);
  console.log(`Longs liquidated:  ${dollars(notional.A)}`);
  console.log(`Shorts liquidated: ${dollars(notional.B)}`);
  if (largest) {
    const side = largest.side === 'A' ? 'long' : 'short';
    console.log(`Largest fill: ${dollars(usd(largest))} (${side}) at ${largest.timestamp.slice(11, 19)} UTC`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

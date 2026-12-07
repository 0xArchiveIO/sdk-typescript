/**
 * Hourly Hyperliquid BTC funding for the last 7 full UTC days: average, range and sign.
 *
 *   npm install @0xarchive/sdk
 *   export OXARCHIVE_API_KEY=0xa_your_api_key   # free key: https://www.0xarchive.io/signup
 *   npx tsx funding-history.ts
 *
 * Fuller project that ranks 25 markets and charts funding against open interest:
 * https://github.com/0xArchiveIO/examples/tree/main/hyperliquid-funding-rate-history
 */

import { OxArchive, type FundingRate } from '@0xarchive/sdk';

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

  const rates: FundingRate[] = [];
  let cursor: string | undefined;
  for (;;) {
    const page = await client.hyperliquid.funding.history(SYMBOL, {
      start, end, interval: '1h', limit: 1000, cursor,
    });
    rates.push(...page.data);
    if (!page.hasMore) break;
    cursor = page.nextCursor;
  }

  if (rates.length === 0) {
    console.log(`${SYMBOL} funding: 0 hourly rows, ${day(start)} to ${day(end)} UTC`);
    return;
  }

  const values = rates.map((r) => Number(r.fundingRate));
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const pct = (v: number) => `${(v * 100).toFixed(5)}%`;
  const hour = (r: FundingRate) => r.timestamp.slice(0, 16).replace('T', ' ');
  const sorted = [...rates].sort((a, b) => Number(a.fundingRate) - Number(b.fundingRate));
  const low = sorted[0];
  const high = sorted[sorted.length - 1];

  console.log(`${SYMBOL} funding, ${values.length} hourly rows, ${day(start)} to ${day(end)} UTC`);
  console.log(`Average: ${pct(mean)} per hour, ${mean >= 0 ? '+' : ''}${(mean * 24 * 365 * 100).toFixed(2)}% annualized (x 24 x 365)`);
  console.log(`Positive in ${values.filter((v) => v > 0).length} of ${values.length} hours`);
  console.log(`Highest: ${pct(Number(high.fundingRate))} at ${hour(high)} UTC`);
  console.log(`Lowest:  ${pct(Number(low.fundingRate))} at ${hour(low)} UTC`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

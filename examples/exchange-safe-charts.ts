/**
 * BTC candles and funding for yesterday (UTC). Run with OXARCHIVE_API_KEY set:
 *   npm install @0xarchive/sdk
 *   npx tsx exchange-safe-charts.ts
 * Open exchange-safe-charts.html locally. Only Node handles the key.
 */
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { OxArchive, OxArchiveError, type Candle, type FundingRate } from '@0xarchive/sdk';

const venues = { hyperliquid: 'Hyperliquid', lighter: 'Lighter' } as const;
const metrics = ['candles', 'funding'] as const;
const symbol = 'BTC';
const interval = '1h';
const day = 86_400_000;
type Venue = keyof typeof venues;
type Metric = typeof metrics[number];
type Series =
  | { state: 'ready'; rows: (Candle | FundingRate)[] }
  | { state: 'empty' }
  | { state: 'failed'; error: OxArchiveError }
  | { state: 'invalid' };

function key(venue: Venue, metric: Metric, start: number) {
  return [venue, symbol, metric, interval, start, start + day - 1].join(':');
}

export async function loadDay(client: OxArchive, start: number) {
  const series = new Map<string, Series>();
  // One day at 1h fits on one page. Never chart an incomplete or mislabeled page.
  const params = { start, end: start + day - 1, interval, limit: 100 } as const;
  for (const venue of Object.keys(venues) as Venue[]) {
    for (const metric of metrics) {
      const id = key(venue, metric, start);
      try {
        const { data, meta, hasMore } = await client[venue][metric].history(symbol, params);
        if (hasMore || (meta?.venue && meta.venue !== venue) || (meta?.symbol && meta.symbol !== symbol)) {
          series.set(id, { state: 'invalid' });
        } else {
          series.set(id, data.length ? { state: 'ready', rows: data } : { state: 'empty' });
        }
      } catch (error) {
        if (!(error instanceof OxArchiveError)) throw error;
        series.set(id, { state: 'failed', error });
      }
    }
  }
  return series;
}

function plot(result: Series, start: number) {
  if (result.state === 'failed') return `Request failed (${result.error.status})`;
  if (result.state === 'empty') return 'No rows';
  if (result.state === 'invalid') return 'Unexpected response';

  // Plot at the UTC timestamp, not the array index: absent hours leave gaps.
  const points = result.rows.map(row => {
    const hour = (Date.parse(row.timestamp) - start) / 3_600_000;
    if ('fundingRate' in row) {
      const rate = row.fundingRate.trim() ? Number(row.fundingRate) * 10000 : NaN;
      return { hour, open: 0, high: Math.max(rate, 0), low: Math.min(rate, 0), close: rate, funding: true };
    }
    return { hour, open: row.open, high: row.high, low: row.low, close: row.close, funding: false };
  });
  if (points.some(p => p.hour < 0 || p.hour >= 24 ||
    ![p.hour, p.open, p.high, p.low, p.close].every(Number.isFinite))) return 'Unexpected response';

  const min = Math.min(...points.map(p => p.low));
  const max = Math.max(...points.map(p => p.high));
  const y = (v: number) => max === min ? 94 : 168 - 148 * (v - min) / (max - min);
  const ticks = max === min ? [min] : [min, (min + max) / 2, max];
  const grid = ticks.map(v => `<path d="M12 ${y(v)}H492" stroke="#d7dee6"/>
    <text x="502" y="${y(v) + 5}">${v.toFixed(points[0].funding ? 4 : 1)}</text>`);
  const hours = [0, 6, 12, 18, 23].map(h => `<text x="${22 + h * 20}" y="198" text-anchor="middle">${h}h</text>`);
  const marks = points.map(p => {
    const x = 22 + p.hour * 20;
    const color = p.close >= p.open ? '#00796b' : '#bd4053';
    const label = p.funding ? `${p.close.toFixed(4)} bps` : `Close ${p.close}`;
    return `<g stroke="${color}"><title>${p.hour}h UTC: ${label}</title>
      <path d="M${x} ${y(p.high)}V${y(p.low)}" stroke-width="2"/>
      <path d="M${x} ${y(p.open)}V${y(p.close)}" stroke-width="11"/>
      <path d="M${x - 5.5} ${y(p.close)}h11" stroke-width="2"/></g>`;
  });
  return `<svg viewBox="0 0 584 208" role="img" aria-label="${points.length} hourly ${points[0].funding ? 'funding rates in basis points' : 'BTC candles in USD'}">${[...grid, ...hours, ...marks].join('')}</svg>`;
}

export function render(series: Map<string, Series>, start: number) {
  const panels = (Object.keys(venues) as Venue[]).map(venue => {
    const charts = metrics.map(metric => {
      const result = series.get(key(venue, metric, start));
      const title = metric === 'candles' ? 'Hourly candles · USD' : 'Hourly funding · bps';
      return `<h3>${title}</h3><div>${result ? plot(result, start) : 'Not loaded'}</div>`;
    });
    return `<section><h2>${venues[venue]}</h2>${charts.join('')}</section>`;
  });
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
    <title>BTC by venue</title><style>
    body{font:17px system-ui;color:#172636;margin:3% auto;padding:0 3%;max-width:1350px}
    main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,490px),1fr));gap:4%}
    section{border-top:2px solid #172636}h3, p{font-size:17px;color:#45596b}div{min-height:120px}
    svg{width:100%;font:14px monospace;fill:#405469}h1{margin:0}p{margin:10px 0 30px}
    </style><h1>BTC perpetuals · ${new Date(start).toISOString().slice(0, 10)} UTC</h1>
    <p>0xArchive · Each chart has its own scale. Teal shows an up or flat candle or nonnegative funding. Red shows a down candle or negative funding.</p>
    <main>${panels.join('')}</main></html>`;
}

async function main() {
  const apiKey = process.env.OXARCHIVE_API_KEY;
  if (!apiKey) throw new Error('Set OXARCHIVE_API_KEY before running the example.');
  const options = { apiKey, baseUrl: process.env.OXARCHIVE_API_BASE_URL, integration: 'exchange-safe-charts', validate: true };
  const start = Math.floor(Date.now() / day) * day - day;
  const series = await loadDay(new OxArchive(options), start);
  for (const [id, result] of series) {
    console.log(id, result.state === 'ready' ? `${result.rows.length} rows` : result.state);
    if (result.state === 'failed' || result.state === 'invalid') process.exitCode = 1;
  }
  writeFileSync('exchange-safe-charts.html', render(series, start));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}

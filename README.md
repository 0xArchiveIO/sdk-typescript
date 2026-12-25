<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/0xArchiveIO/sdk-typescript/HEAD/assets/readme/hero-dark.svg">
  <img alt="@0xarchive/sdk, the 0xArchive TypeScript SDK: Hyperliquid and Lighter, live in your app. Live BTC trades from Hyperliquid and Lighter arriving over time." src="https://raw.githubusercontent.com/0xArchiveIO/sdk-typescript/HEAD/assets/readme/hero-light.svg" width="800">
</picture>

<a href="https://www.npmjs.com/package/@0xarchive/sdk"><img alt="npm: @0xarchive/sdk" src="https://img.shields.io/npm/v/%400xarchive%2Fsdk?style=flat-square&label=npm&labelColor=3a3a37&color=21C55E"></a> <img alt="types: included" src="https://img.shields.io/badge/types-included-21C55E?style=flat-square&labelColor=3a3a37"> <img alt="node: 18+" src="https://img.shields.io/badge/node-18+-21C55E?style=flat-square&labelColor=3a3a37"> <img alt="license: MIT" src="https://img.shields.io/badge/license-MIT-21C55E?style=flat-square&labelColor=3a3a37"> <img alt="data: Hyperliquid · Lighter" src="https://img.shields.io/badge/data-Hyperliquid_·_Lighter-21C55E?style=flat-square&labelColor=3a3a37">

[Install](#installation) · [Quick start](#quick-start) · [Reference](#rest-api-reference) · [WebSocket](#websocket-client) · [Webhooks](#webhooks) · [Docs](https://docs.0xarchive.io/sdks)

</div>

Put Hyperliquid and Lighter market data in a Node service, dashboard or agent backend: typed REST calls, live WebSocket streams, historical replay and signed webhooks from one package.

0xArchive is granular market data infrastructure for two venues: Hyperliquid and Lighter. Hyperliquid includes core perps (`/v1/hyperliquid`), HIP-3 builder perps (`/v1/hyperliquid/hip3`), HIP-4 outcome markets (`/v1/hyperliquid/hip4`), and Hyperliquid Spot (`/v1/hyperliquid/spot`). Lighter has two deployments: mainnet (`/v1/lighter`) and Robinhood Chain (`/v1/rh-lighter`). In this SDK these map to `client.hyperliquid`, `client.hyperliquid.hip3`, `client.hyperliquid.hip4`, `client.spot`, `client.lighter`, and `client.rhLighter`. [Account positions](#account-positions) are available on `client.hyperliquid`, `client.hyperliquid.hip3`, `client.lighter`, and `client.rhLighter`. [Sports odds](#sports-odds), main game lines matched across venues, are on `client.sports`. [SEC EDGAR filings](#sec-edgar-filings), with the text of their documents, each company's financial facts as known at any past time and what its HIP-3 perps did after each filing, are on `client.sec` and `client.hyperliquid.hip3.filings`.

## Highlights

- **Live and replay on one socket.** Hyperliquid books, trades and L4 diffs, and Lighter books, trades, funding and open interest, stream live; replay plays history back through the same handlers.
- **Webhooks with verification.** Create rules, dry-run them before they go live, and check every delivery's signature in Node, browsers or edge runtimes.
- **Books at every depth.** L2 snapshots, full-depth L2, L4 books with the wallet behind each order, and client-side reconstruction.
- **Typed, optionally validated.** Types ship with the package; turn on Zod validation with `validate: true`.

## Installation

```bash
npm install @0xarchive/sdk
# or
yarn add @0xarchive/sdk
# or
pnpm add @0xarchive/sdk
```

## Quick Start

```typescript
import { OxArchive } from '@0xarchive/sdk';

const client = new OxArchive({ apiKey: '0xa_your_api_key' });

// First successful call: Hyperliquid BTC order book
const hlOrderbook = await client.hyperliquid.orderbook.get('BTC');
console.log(`Hyperliquid BTC mid price: ${hlOrderbook.midPrice}`);

// Lighter uses its own venue client
const lighterOrderbook = await client.lighter.orderbook.get('BTC');
console.log(`Lighter BTC mid price: ${lighterOrderbook.midPrice}`);

// Lighter on Robinhood Chain is the second Lighter deployment (USDG-quoted)
const rhOrderbook = await client.rhLighter.orderbook.get('BTC');
const rhSpotTrades = await client.rhLighter.trades.recent('AAPL-USDG');

// Account positions: a wallet's live positions, with snapshot context in meta
const { data: wallet, meta } = await client.hyperliquid.positions.get('0x1234...');
console.log(`${wallet.positions.length} positions as of ${meta.asOf}`);

// Hyperliquid HIP-3 builder perps stay under client.hyperliquid.hip3
const hip3Instruments = await client.hyperliquid.hip3.instruments.list();
const hip3Orderbook = await client.hyperliquid.hip3.orderbook.get('xyz:SP500');
const hip3Trades = await client.hyperliquid.hip3.trades.recent('xyz:SP500');
const hip3Funding = await client.hyperliquid.hip3.funding.current('xyz:XYZ100');
const hip3Oi = await client.hyperliquid.hip3.openInterest.current('xyz:XYZ100');

// Hyperliquid Spot lives at client.spot. Symbols are dashed canonical (HYPE-USDC).
const spotPairs = await client.spot.pairs.list();
const spotOrderbook = await client.spot.orderbook.get('HYPE-USDC');
const spotTrades = await client.spot.trades.recent('HYPE-USDC');
const spotCandles = await client.spot.candles.history('HYPE-USDC', {
  start: Date.now() - 7 * 86400000, // the last 7 days
  end: Date.now(),
  interval: '1h',
});

// Get historical order book snapshots
const history = await client.hyperliquid.orderbook.history('ETH', {
  start: Date.now() - 86400000, // 24 hours ago
  end: Date.now(),
  limit: 100
});
```

These calls read today's data, apart from the instrument and pair lists. From November 23, 2026, after an account's first 30 days, Free data runs through yesterday (UTC), so on such an account they throw `PlanRequiredError` and are not charged: today's data needs Build. To stay on Free, pass a `timestamp` or `end` before today's 00:00 UTC. See [Free Plan](#free-plan).

## Choose Your Next Path

| Need | Link |
| --- | --- |
| First authenticated route | [Quick Start](https://docs.0xarchive.io/quickstart) |
| SDK install and route docs | [SDK docs](https://docs.0xarchive.io/sdks) |
| Claude Code, ChatGPT Codex, and coding-agent workflows | [AI Clients](https://docs.0xarchive.io/ai-clients) |
| Runnable scripts: charts by venue, candles to CSV, funding history, the L4 order book, liquidations | [examples/](https://github.com/0xArchiveIO/sdk-typescript/tree/master/examples) |
| Example notebooks | [Examples](https://github.com/0xArchiveIO/examples) |
| File-based historical pulls | [Data Catalog](https://www.0xarchive.io/data) |
| Route contract and machine context | [OpenAPI](https://www.0xarchive.io/openapi.json), [llms.txt](https://www.0xarchive.io/llms.txt) |

## Data Coverage

Dates are the first served instant of each dataset, as `client.capabilities()` reports it (UTC). Starts can be later for individual markets.

| Venue | Coverage | Notes |
| --- | --- | --- |
| Hyperliquid | Order book from 2023-04-15; every core trade from 2025-03-22 10:48, plus some earlier trades back to 2023-04-15 03:31 (capped per wallet); funding, open interest, and prices from 2023-05-20 02:50; trade-built candles from 2025-03-22 12:00 (earlier `1d` and `4h` via REST); liquidations from 2025-12-22; order events and L4 diffs via REST from 2026-03-10 22:00; L4 order book from 2026-03-11 01:03; full-depth L2 via REST from 2026-04-01 and WebSocket replay from 2026-03-11 | Core perpetual markets. |
| Hyperliquid HIP-3 | Trades from 2025-10-13 12:24; oracle prices from 2025-10-13 12:12; candles and liquidations from 2025-12-22; order book from 2026-02-16 16:57; funding and OI from 2026-02-16 17:03; order events and L4 diffs via REST from 2026-03-10 22:00; L4 order book from 2026-03-11 01:03; full-depth L2 via REST from 2026-04-01 and WebSocket replay from 2026-03-11 | Builder perps; funding and OI update at roughly 10 seconds. Candle history accepts up to 10,000 rows per request. |
| Hyperliquid HIP-4 | L4 and order history from 2026-05-02 07:47; trades and candles from 2026-05-02 08:00; order book, open interest, and prices from 2026-05-02 16:51 | Outcome markets. OI updates at about 10 seconds. No funding or liquidations. |
| Hyperliquid Spot | Candles from 2025-03-22 10:50; trades from 2025-03-22 10:50:22; TWAP from 2026-05-05 13:05; order book from 2026-05-05 19:56; L4 from 2026-05-05 22:57 (PURR-USDC from 2026-03-11 01:03); order events and L4 diffs via REST from 2026-03-10 22:00 | Pairs use dashed symbols (`HYPE-USDC`, `PURR-USDC`); `client.spot.pairs.list()` returns the current set. Candle intervals are 1m/5m/15m/30m/1h/4h/1d/1w with max `limit` 1000 and numeric-string cursors passed through unchanged. No funding, OI, or liquidations. |
| Lighter (mainnet) | Trades from 2025-01-17 08:43; candles from 2025-08-01; funding, OI, and prices from 2025-08-25 15:28; order book from 2026-01-29 02:13; L3 order book from 2026-03-05 03:33; liquidations from 2026-06-10 | Perpetuals. Fills carry maker/taker context where served; L3 is capped at 250 orders per side and funding/OI update at approximately 10s. |
| Lighter (Robinhood Chain) | Trades and liquidations from 2026-06-26 20:10:26 (launch); candles from 2026-06-26 20:10; order book, open interest, and funding from 2026-08-22 18:43 | The second Lighter deployment, quoted in USDG: perpetuals such as `BTC` and spot markets such as `AAPL-USDG`; `client.rhLighter.instruments.list()` returns the current set. No L3 order book. Funding and OI are perpetuals only. |

**Account positions** coverage: Hyperliquid core position changes from 2025-05-25 and HIP-3 from 2025-10-13, hourly snapshots from 2026-06-07, and a live snapshot about every 5 minutes. Wallet funding payments from 2025-09-27 10:00 on Hyperliquid core and 2025-10-13 13:00 on HIP-3. Lighter mainnet from 2025-01-17 and Lighter on Robinhood Chain from 2026-06-26, with hourly snapshots over the whole history and a live snapshot about every 2 minutes.

**Build-and-above datasets** (Build, Pro, Scale and Enterprise plans): trade intent hourly intervals from 2025-05-25 15:00 on Hyperliquid and 2025-10-13 12:00 on HIP-3; USDC flows from 2025-09-27 09:33; breadth above the n-day moving average from 2025-03-27 (Hyperliquid, n = 5) and 2025-12-27 (HIP-3, n = 5); positioning for the current window only; the momentum factor (Hyperliquid core) from 2025-05-24 01:00. See [Build-and-above datasets](#build-and-above-datasets).

**Sports odds** coverage begins per venue: `client.sports.venues.list()` returns each venue's first served instant (`availableFrom`). See [Sports Odds](#sports-odds).

**SEC EDGAR** coverage (Build, Pro, Scale and Enterprise plans): filings from 1980-01-02 05:00, the earliest acceptance time in SEC's archive; financial facts reported in filings from 2009-04-15 (the values cover earlier periods too); filings of companies with a HIP-3 market, with each perp's reaction, from 2026-02-16 16:57, the first HIP-3 order book. Filing text is being loaded from SEC's daily feed archive (1995-09-15 onward); coverage grows daily until complete. Its current first date is `availableFrom` on the `sec_documents` row of `client.capabilities()`, and moves back as loading continues. The archive has no files for 1996-04-01 to 1996-09-30, and new filings' text is usually readable within a minute of acceptance. See [SEC EDGAR Filings](#sec-edgar-filings).

For the first served instant of every venue and datatype, and which WebSocket channels stream live and replay, call [`client.capabilities()`](#capabilities).

## Free Plan

Free includes 50,000 credits a month and the most recent rolling 30 days of history, with at most 30 days per request or replay, on every route and WebSocket channel except the [Build-and-above datasets](#build-and-above-datasets) and the live `mempool` channel.

From November 23, 2026, after an account's first 30 days (counted from sign-up), Free data runs through yesterday (UTC): today's data and live streams need Build, and replays of past days stay on Free. In its first 30 days an account keeps today's data. Build and above are unaffected.

- **REST.** A request whose window reaches into today is refused before it is metered, so it is not charged. That is an `end` (or `timestamp` on a point-in-time route such as `orderbook.get()`) at or after today's 00:00 UTC, a range sent without `end`, which ends now, and every `current()`, `recent()` and summary call, which always read now. The refusal is HTTP 403 `forbidden`, thrown as `PlanRequiredError`; `body.reason` is `'today_needs_build'` and `body.dataEndsOn` the last day Free serves (`YYYY-MM-DD`, UTC). The latest instant Free serves is 23:59:59.999 UTC on that day. Instrument and pair lists, HIP-4 outcomes and questions, and freshness are never refused. See [Error Handling](#error-handling).
- **WebSocket.** A live subscribe is answered with an error whose `errorCode` is `forbidden`, and so is a replay whose `end` is at or after today's 00:00 UTC. Replays of past days are served as before.

## Configuration

```typescript
const client = new OxArchive({
  apiKey: '0xa_your_api_key',       // Required
  baseUrl: 'https://api.0xarchive.io',  // Optional
  timeout: 30000,                   // Optional, request timeout in ms (default: 30000)
  validate: false,                  // Optional, enable Zod schema validation
});
```

### API version

The SDK is built against the dated API contract `2026-10-01`. Every REST request sends the header `0xArchive-Version: 2026-10-01`, and `OxArchiveWs` connects with `version=2026-10-01`. You do not set either; they are exported as `API_VERSION` and `API_VERSION_HEADER` for reference. Under this version:

- Every successful response is `{ success, data, meta }`, including data quality and `/v1/symbols`. The SDK returns `data` (and `meta` on paged methods).
- Failed requests carry a stable `error_code`, surfaced as `OxArchiveError.errorCode`. See [Error Handling](#error-handling).
- Paged routes set `meta.hasMore` beside `meta.nextCursor`. See [Pagination](#pagination).
- Record times are RFC 3339 UTC strings; integer milliseconds appear only in fields ending `Ms`. See [Timestamp Formats](#timestamp-formats).
- Lighter and Robinhood Chain WebSocket replay rows use the same shapes as live messages.

### Method names

Resources use four verbs: `get` for a point-in-time read, `current` for the latest value, `history` for a paged series, and `list` for a catalog. Where a resource used another name first, the older name stays and the verb is added beside it:

| Series | Name | Same call |
| --- | --- | --- |
| Trades | `trades.history(symbol, params)` | `trades.list(symbol, params)` |
| Spot TWAP by pair | `spot.twap.history(symbol, params)` | `spot.twap.bySymbol(symbol, params)` |

### Pagination

Paged methods return `{ data, nextCursor, hasMore, meta }`. Keep paging while `hasMore` is true: pass `nextCursor` back unchanged as `cursor`, with the same `start`, `end` and filters. `hasMore` is false on the last page, which can be empty when the previous page was exactly full. Cursors are opaque strings; do not parse or build them.

```typescript
const window = { start: Date.now() - 3_600_000, end: Date.now(), limit: 1000 };
let page = await client.hyperliquid.trades.history('BTC', window);
const trades = [...page.data];
while (page.hasMore) {
  page = await client.hyperliquid.trades.history('BTC', { ...window, cursor: page.nextCursor });
  trades.push(...page.data);
}
console.log(page.meta?.symbol, page.meta?.venue); // 'BTC', 'hyperliquid'
```

On per-symbol routes, the `meta` a paged method returns also carries the canonical public symbol and its venue as `meta.symbol` and `meta.venue` (`hyperliquid`, `hip3`, `hip4`, `spot`, `lighter` or `rh-lighter`). Point-in-time methods such as `orderbook.get()` return the record itself. The cursor-following iterators on account positions (`iterateHistory()`, `iterateChanges()` and the others) stop when `hasMore` is false.

### Capabilities

`client.capabilities()` returns what each venue serves, one row per venue and datatype (`GET /v1/capabilities`, public, no credits): the REST routes, the WebSocket channels and whether they stream live and replay, the first served instant, cadence, page limit and accepted intervals.

```typescript
const rows = await client.capabilities();
const hip3Trades = rows.find((r) => r.venue === 'hip3' && r.datatype === 'trades');
console.log(hip3Trades?.availableFrom, hip3Trades?.pageLimit, hip3Trades?.restRoutes);

// Channels that replay, and those replayed in bulk (L4 and full depth)
const replayable = rows.filter((r) => r.replay).flatMap((r) => r.wsChannels);
```

The sports odds rows (`sports_events` and `sports_odds`) belong to no single venue, so their `venue` is `all`.

The WebSocket client checks channels against `WS_CHANNEL_CAPABILITIES`, a table that mirrors this endpoint, so a live subscription or replay the API does not offer is refused before it is sent.

## Request identification

Node.js REST requests send a `User-Agent` with the SDK version, runtime, OS and architecture. Browsers receive no extra headers.
When a coding agent is detected, the header includes its name, not the marker value.
Set `DO_NOT_TRACK=1` or `OXARCHIVE_NO_AGENT_DETECT=1` to omit the agent.

Use `new OxArchive({ apiKey, integration: 'langchain' })` or `OXARCHIVE_INTEGRATION` to label an integration.
The option takes precedence. Tags keep up to 40 lowercase ASCII letters, digits, dots,
hyphens or underscores. Use a public name, not a secret. Set `userAgent: 'my-client/1'` to replace the entire header.

## REST API Reference

Core resources (orderbook, trades, instruments, funding, openInterest, candles, freshness, summary, priceHistory) are exposed on the venue and family clients where the route is supported. Hyperliquid core, HIP-3, HIP-4, Spot, and the two Lighter deployments have different resource subsets; see each section for details. `client.rhLighter` has the same resources as `client.lighter` except the L3 order book and the L1 account lookup; see [Lighter on Robinhood Chain](#lighter-on-robinhood-chain).

### Order Book

```typescript
// Get current order book (Hyperliquid)
const orderbook = await client.hyperliquid.orderbook.get('BTC');

// Get current order book (Lighter)
const lighterOb = await client.lighter.orderbook.get('BTC');

// Get order book at specific timestamp with custom depth
const historical = await client.hyperliquid.orderbook.get('BTC', {
  timestamp: Date.now() - 3600000, // one hour ago
  depth: 20  // Number of levels per side
});

// Get historical snapshots (start is required)
const history = await client.hyperliquid.orderbook.history('BTC', {
  start: Date.now() - 86400000,
  end: Date.now(),
  limit: 1000
});

// History with the best 5 levels per side (every venue)
const top5 = await client.hyperliquid.hip3.orderbook.history('xyz:SP500', {
  start: Date.now() - 3600000,
  end: Date.now(),
  depth: 5
});
```

#### Orderbook Depth

The `depth` parameter controls how many price levels are returned per side, on current and historical snapshots on every venue (Hyperliquid core, HIP-3, HIP-4, Spot and Lighter) and on full-depth L2 history. Depth limits are route-specific.

**Note:** Hyperliquid native L2 source data contains ~20 levels. Dedicated L2 routes derived from L4 can return all available levels where supported. Lighter L3 is individual order-level data capped at 250 orders per side, not an unlimited full-depth book. Depth limits apply to L2 snapshot endpoints only; L4 and L2 diff endpoints return full data.

#### Lighter Orderbook Granularity

Lighter orderbook history supports a `granularity` parameter for different data resolutions.

| Granularity | Interval | Credit Multiplier |
|-------------|----------|-------------------|
| `checkpoint` | ~60s | 1x |
| `30s` | 30s | 2x |
| `10s` | 10s | 3x |
| `1s` | 1s | 10x |
| `tick` | tick-level | 20x |

```typescript
// Get Lighter orderbook history with 10s resolution
const history = await client.lighter.orderbook.history('BTC', {
  start: Date.now() - 86400000,
  end: Date.now(),
  granularity: '10s'
});

// Get 1-second resolution
const history = await client.lighter.orderbook.history('BTC', {
  start: Date.now() - 86400000,
  end: Date.now(),
  granularity: '1s'
});

// Tick-level data - returns checkpoint + raw deltas
const history = await client.lighter.orderbook.history('BTC', {
  start: Date.now() - 86400000,
  end: Date.now(),
  granularity: 'tick'
});
```

**Note:** The `granularity` parameter is ignored for Hyperliquid orderbook history.

#### Orderbook Reconstruction

For tick-level data, the SDK provides client-side orderbook reconstruction. This efficiently reconstructs full orderbook state from a checkpoint and incremental deltas.

```typescript
import { OrderBookReconstructor } from '@0xarchive/sdk';

// Option 1: Get fully reconstructed snapshots (simplest)
const snapshots = await client.lighter.orderbook.historyReconstructed('BTC', {
  start: Date.now() - 3600000,
  end: Date.now()
});

for (const ob of snapshots) {
  console.log(`${ob.timestamp}: bid=${ob.bids[0]?.px} ask=${ob.asks[0]?.px}`);
}

// Option 2: Get raw tick data for custom reconstruction
const tickData = await client.lighter.orderbook.historyTick('BTC', {
  start: Date.now() - 3600000,
  end: Date.now()
});

console.log(`Checkpoint: ${tickData.checkpoint.bids.length} bids`);
console.log(`Deltas: ${tickData.deltas.length} updates`);

// Option 3: Auto-paginating iterator (recommended for large time ranges)
// Automatically handles pagination, fetching up to 1,000 deltas per request
for await (const snapshot of client.lighter.orderbook.iterateTickHistory('BTC', {
  start: Date.now() - 60000, // one minute of data
  end: Date.now()
})) {
  console.log(snapshot.timestamp, 'Mid:', snapshot.midPrice);
  if (someCondition(snapshot)) break; // Early exit supported
}

// Option 4: Manual iteration (single page, for custom logic)
const reconstructor = client.lighter.orderbook.createReconstructor();
for (const snapshot of reconstructor.iterate(tickData.checkpoint, tickData.deltas)) {
  // Process each snapshot without loading all into memory
  if (someCondition(snapshot)) break; // Early exit if needed
}

// Option 5: Get only final state (most efficient)
const final = reconstructor.reconstructFinal(tickData.checkpoint, tickData.deltas);
```

**Methods:**
| Method | Description |
|--------|-------------|
| `historyTick(coin, params)` | Get raw checkpoint + deltas (single page, max 1,000 deltas) |
| `historyReconstructed(coin, params, options)` | Get fully reconstructed snapshots (single page) |
| `iterateTickHistory(coin, params, depth?)` | Auto-paginating async iterator for large time ranges |
| `createReconstructor()` | Create a reconstructor instance for manual control |

**Note:** The API returns a maximum of 1,000 deltas per request. For time ranges with more deltas, use `iterateTickHistory()` which handles pagination automatically.

**ReconstructOptions:**
| Option | Default | Description |
|--------|---------|-------------|
| `depth` | all | Maximum price levels in output |
| `emitAll` | `true` | If `false`, only return final state |

### Trades

The trades API uses cursor-based pagination for efficient retrieval of large datasets. `trades.history()` and `trades.list()` are the same call.

```typescript
// Get trade history with cursor-based pagination
const window = { start: Date.now() - 86400000, end: Date.now(), limit: 1000 };
let result = await client.hyperliquid.trades.history('BTC', window);

// Paginate through all results
const allTrades = [...result.data];
while (result.hasMore) {
  result = await client.hyperliquid.trades.history('BTC', { ...window, cursor: result.nextCursor });
  allTrades.push(...result.data);
}

// Only taker buys ('buy') or taker sells ('sell'), on every venue
const buys = await client.hyperliquid.trades.history('BTC', { ...window, side: 'buy' });

// Get recent trades (venues with real-time data)
const recent = await client.lighter.trades.recent('BTC', 100);
const recentSells = await client.hyperliquid.hip3.trades.recent('xyz:SP500', { limit: 100, side: 'sell' });
```

`side` filters on the server, so a full page still holds `limit` matching trades and the cursor pages the filtered tape; send the same `side` on every page. `'buy'` keeps trades whose taker bought (`side: 'B'`), `'sell'` those whose taker sold (`side: 'A'`).

**Note:** The `recent()` method is available for Lighter (`client.lighter.trades.recent()`, `client.rhLighter.trades.recent()`), HIP-3 (`client.hyperliquid.hip3.trades.recent()`), HIP-4 (`client.hyperliquid.hip4.trades.recent()` / `getTradesRecent()`), and Spot (`client.spot.trades.recent()`). Hyperliquid core has no recent-trades route: read its latest trades with `history()` over a recent window, or stream them live on the `trades` WebSocket channel. Calling `client.hyperliquid.trades.recent()` throws an `OxArchiveError` with `errorCode` `route_not_found`.

Lighter trades are fill-grain: describe the returned records as **per fill · maker + taker** where that context is served. Do not describe them as every order, a complete order history, or an unlimited trade archive.

On both Lighter deployments, `trades.history()` serves reconciled trades only. The window is clamped to the finalization boundary, about a day behind, which it returns as `meta.finalizedThrough`; when the requested `end` was past it, `meta.clampedTo` and `meta.requestedEnd` show the clamp. `trades.recent()` serves the preliminary tier for the latest trades.

```typescript
const page = await client.rhLighter.trades.history('BTC', { start: Date.now() - 2 * 86400000, end: Date.now() });
console.log(`final through ${page.meta?.finalizedThrough}`);
if (page.meta?.clampedTo) {
  console.log(`clamped from ${page.meta.requestedEnd} to ${page.meta.clampedTo}`);
}
```

### Instruments

```typescript
// List all trading instruments (Hyperliquid)
const instruments = await client.hyperliquid.instruments.list();

// Get specific instrument details
const btc = await client.hyperliquid.instruments.get('BTC');
console.log(`BTC size decimals: ${btc.szDecimals}`);
```

#### Lighter Instruments

Lighter instruments have a different schema with additional fields for fees, market IDs, and minimum order amounts:

```typescript
// List Lighter instruments (returns LighterInstrument, not Instrument)
const lighterInstruments = await client.lighter.instruments.list();

// Get specific Lighter instrument
const eth = await client.lighter.instruments.get('ETH');
console.log(`ETH taker fee: ${eth.takerFee}`);
console.log(`ETH maker fee: ${eth.makerFee}`);
console.log(`ETH market ID: ${eth.marketId}`);
console.log(`ETH min base amount: ${eth.minBaseAmount}`);
```

**Key differences:**
| Field | Hyperliquid (`Instrument`) | Lighter (`LighterInstrument`) |
|-------|---------------------------|------------------------------|
| Symbol | `name` | `symbol` |
| Size decimals | `szDecimals` | `sizeDecimals` |
| Fee info | Not available | `takerFee`, `makerFee`, `liquidationFee` |
| Market ID | Not available | `marketId` |
| Min amounts | Not available | `minBaseAmount`, `minQuoteAmount` |

#### HIP-3 Instruments

HIP-3 instruments are derived from live market data and include mark price, open interest, and mid price:

```typescript
// List all HIP-3 instruments
const hip3Instruments = await client.hyperliquid.hip3.instruments.list();
for (const inst of hip3Instruments) {
  console.log(`${inst.coin} (${inst.namespace}:${inst.ticker}): mark=${inst.markPrice}, OI=${inst.openInterest}`);
}

// Get specific HIP-3 instrument (case-sensitive)
const sp500 = await client.hyperliquid.hip3.instruments.get('xyz:SP500');
console.log(`Mark price: ${sp500.markPrice}`);
```

**HIP-3 coins:** builders list and delist markets over time, so this README does not pin a list. Call `client.hyperliquid.hip3.instruments.list()` for the current set. Coin names are case-sensitive and carry the builder prefix (`xyz:XYZ100`, `xyz:SP500`).

#### HIP-3 Market Breadth

HIP-3 breadth reports the percentage of eligible instruments trading above
their current UTC-session VWAP. History begins on **2026-08-28** and is
aggregate-only; there is no synthetic pre-launch history. Instruments with no
session volume or a stale last completed candle are excluded, so coverage can
change overnight and on weekends. Percentages should not be averaged across
snapshots; `interval` uses the last snapshot in each bucket.

```typescript
const breadthNow = await client.hyperliquid.hip3.breadth.current();
const coreBreadthNow = await client.hyperliquid.breadth.current(); // core perps, same shape
const breadthHistory = await client.hyperliquid.hip3.breadth.history({
  start: Date.now() - 86400000, // the last 24 hours
  end: Date.now(),
  interval: '5m',
});

// valuePct is null when no instruments are eligible, not 0.
console.log(breadthNow.valuePct, breadthHistory.nextCursor);
```

#### HIP-3 Oracle

`client.hyperliquid.hip3.oracle` reads a builder market's oracle state. `externalPrice()` returns the latest deployer-pushed external reference price with the mark price; either can be `null` when not available. `discoveryBounds()` returns the instantaneous discovery bounds: the reference price (the external price when available, otherwise the mark price, named in `referenceSource`), the market's max leverage, the fraction applied on each side, and the resulting lower and upper bounds. The full ratcheted range can be wider when deployer-specific reset configuration applies. Both carry the source `blockNumber`, `timestamp` (RFC 3339 UTC) and `timestampMs` (Unix milliseconds).

```typescript
const px = await client.hyperliquid.hip3.oracle.externalPrice('xyz:SP500');
console.log(px.externalPrice, px.markPrice, px.blockNumber);

const bounds = await client.hyperliquid.hip3.oracle.discoveryBounds('xyz:SP500');
console.log(`${bounds.lowerBound} to ${bounds.upperBound} around ${bounds.referencePrice} (${bounds.referenceSource})`);
```

#### HIP-4 Outcome Markets

HIP-4 is Hyperliquid's binary outcome-market namespace. Each outcome has 2 sides, and each side is its own coin: `#` followed by 10 times the outcome id plus the side, so outcome 8226 trades as `#82260` (Yes, side 0) and `#82261` (No, side 1). Markets are fully collateralized so there are no funding rates or liquidations. Candle history is served from **2026-05-02 08:00 UTC** and outcome-side open interest from **2026-05-02 16:51 UTC**; OI updates at about 10 seconds. `mark_price`, `midPrice`, and candle OHLC values are implied probabilities in `[0, 1]`, not USD prices.

Outcomes settle and new ones are listed every day, so look up a current coin before reading market data; a settled outcome no longer has a live book.

**Path encoding:** the backend accepts both the bare numeric form (`'82260'`) and the on-chain `#`-prefixed form (`'#82260'`). The bare numeric form is the documented primary path. The SDK URL-encodes the `#` form on the wire (`#` becomes `%23`) so it survives `fetch` parsing; both forms remain accepted.

```typescript
// Per-side instruments (one row per side coin, settled ones included)
const sides = await client.hyperliquid.hip4.instruments.list();

// An open daily BTC price outcome, Yes side
const yes = sides.find((s) => !s.isSettled && s.side === 0 && s.slug?.startsWith('btc-above-'));
if (!yes) throw new Error('no open BTC outcome right now');
console.log(`${yes.symbol} (outcome ${yes.outcomeId}): ${yes.displayTitle}`);
const coin = yes.symbol.replace('#', ''); // bare numeric form, e.g. '82260'

// Per-outcome aggregates (one row per outcome), cursor paged
const outcomes = await client.hyperliquid.hip4.listOutcomes({ isSettled: false, limit: 50 });
for (const o of outcomes.data) {
  console.log(`outcome ${o.outcomeId}: ${o.displayTitle}, sides ${o.sideSpecs?.map((s) => s.coin).join(' / ')}`);
}

// Detail (includes aggregatedOi)
const detail = await client.hyperliquid.hip4.getOutcome(yes.outcomeId);
console.log(detail.aggregatedOi?.outcomeDisplayOpenInterestContracts);

// Slug-based lookup (per-outcome OR per-side slug)
const bySlug = await client.hyperliquid.hip4.getOutcomeBySlug(yes.slug!);

// Slug filter on listOutcomes
const filtered = await client.hyperliquid.hip4.listOutcomes({ slug: yes.slug });

// Questions: a question groups binary outcomes under one ballot, with one
// named outcome per choice plus a fallback outcome that resolves Yes when no
// named choice does. Page with nextCursor.
const questions = await client.hyperliquid.hip4.questions.list({ limit: 100 });
const question = await client.hyperliquid.hip4.questions.get(questions.data[0].questionId);
console.log(question.namedOutcomeIds, question.fallbackOutcomeId, question.settledNamedOutcomes);

// Orderbook. Bare numeric form is recommended.
const ob = await client.hyperliquid.hip4.getOrderbook(coin);
// ob.midPrice is a probability in [0, 1]: the implied probability of Yes.

// Trades, OI, and prices
const trades = await client.hyperliquid.hip4.getTradesRecent(coin, 50);
const oiNow = await client.hyperliquid.hip4.getOpenInterestCurrent(coin);
const prices = await client.hyperliquid.hip4.getPrices(coin, {
  start: Date.now() - 3600000,
  end: Date.now(),
});

// Candle history (OHLC values are probabilities)
const candles = await client.hyperliquid.hip4.candles.history(coin, {
  start: Date.now() - 3600000,
  end: Date.now(),
  interval: '1m',
});

// Convenience
const summary = await client.hyperliquid.hip4.getSummary(coin);
const fresh = await client.hyperliquid.hip4.getFreshness(coin);

// L4
const l4 = await client.hyperliquid.hip4.getL4Orderbook(coin);
const orders = await client.hyperliquid.hip4.getOrderHistory(coin, {
  start: Date.now() - 3600000,
  end: Date.now(),
});
```

> **No HIP-4 funding or liquidations.** HIP-4 candles and outcome-side open interest are available through the routes documented above; the SDK intentionally does not expose a HIP-4 funding resource.

#### Hyperliquid Spot

Spot pairs live at `/v1/hyperliquid/spot` and `client.spot`. Symbols are dashed canonical (`HYPE-USDC`, `PURR-USDC`); the server resolves the dashed form to Hyperliquid's wire formats (`PURR/USDC`, `@107`) internally.

Spot has no funding, open interest, or liquidations. Candle history is served
through `GET /v1/hyperliquid/spot/candles/{symbol}` and
`client.spot.candles.history()`, with coverage from **2025-03-22 10:50 UTC**.
The candle route accepts `1m`, `5m`, `15m`, `30m`, `1h`, `4h`, `1d`, and `1w`,
with a maximum `limit` of 1000 and numeric-string pagination cursors that
callers should pass through unchanged.

```typescript
// Pairs (one row per dashed symbol)
const pairs = await client.spot.pairs.list();
const hype = await client.spot.pairs.get('HYPE-USDC');
console.log(`${hype.symbol}: mark=${hype.markPrice}, mid=${hype.midPrice}`);

// Orderbook (history from 2026-05-05 19:56 UTC)
const ob = await client.spot.orderbook.get('HYPE-USDC');
console.log(`${ob.coin} mid: ${ob.midPrice}`);

// Orderbook history
const obHistory = await client.spot.orderbook.history('HYPE-USDC', {
  start: Date.now() - 3600000,
  end: Date.now(),
  limit: 100,
});

// Trade history (from 2025-03-22 10:50:22 UTC)
const trades = await client.spot.trades.list('HYPE-USDC', {
  start: Date.now() - 86400000,
  end: Date.now(),
  limit: 1000,
});

// Recent trades (real-time)
const recent = await client.spot.trades.recent('HYPE-USDC', 100);

// Candle history (served from 2025-03-22 10:50 UTC)
const candles = await client.spot.candles.history('HYPE-USDC', {
  start: Date.now() - 7 * 86400000,
  end: Date.now(),
  interval: '1h',
  limit: 1000,
});

// L4 reconstruction (from 2026-05-05 22:57 UTC; PURR-USDC from 2026-03-11 01:03 UTC)
const l4 = await client.spot.l4Orderbook.get('HYPE-USDC');
const diffs = await client.spot.l4Orderbook.diffs('HYPE-USDC', {
  start: Date.now() - 3600000,
  end: Date.now(),
});

// Order lifecycle events
const orders = await client.spot.orders.history('HYPE-USDC', {
  start: Date.now() - 86400000,
  end: Date.now(),
});

// TWAP statuses by symbol or by user wallet
const bySymbol = await client.spot.twap.bySymbol('HYPE-USDC', {
  start: Date.now() - 86400000,
  end: Date.now(),
});
const byUser = await client.spot.twap.byUser('0xabc...', {
  start: Date.now() - 86400000,
  end: Date.now(),
});

// Per-symbol freshness across all spot data types
const fresh = await client.spot.freshness('HYPE-USDC');
console.log(`Orderbook last updated: ${fresh.orderbook.lastUpdated}`);
```

> **Coverage.** Spot candle history is served from 2025-03-22 10:50 UTC through `GET /v1/hyperliquid/spot/candles/{symbol}`. The route supports 1m, 5m, 15m, 30m, 1h, 4h, 1d, and 1w intervals, up to 1000 rows per request; numeric-string cursors should be passed back unchanged. Spot trades are served from 2025-03-22 10:50:22 UTC, the earliest spot fills Hyperliquid has published; the archive has no earlier spot trades. Hyperliquid does not publish historical spot order books, so Spot book and TWAP history starts when capture began: TWAP from 2026-05-05 13:05 UTC, order book from 2026-05-05 19:56 UTC, and L4 order book from 2026-05-05 22:57 UTC (PURR-USDC from 2026-03-11 01:03 UTC). Order events and L4 diffs are served over REST from 2026-03-10 22:00 UTC. Spot TWAP statuses are served over REST only (`client.spot.twap`).

### Funding Rates

For Lighter, `funding_rate` and the SDK's `fundingRate` are fractional and
non-annualized. Consumers that compensated for the former percent units must
update their conversion.

```typescript
// Get current funding rate
const current = await client.hyperliquid.funding.current('BTC');

// Get funding rate history (start is required)
const history = await client.hyperliquid.funding.history('ETH', {
  start: Date.now() - 86400000 * 7,
  end: Date.now()
});

// Get funding rate history with aggregation interval
const hourly = await client.hyperliquid.funding.history('BTC', {
  start: Date.now() - 86400000 * 7,
  end: Date.now(),
  interval: '1h'
});
```

#### Funding History Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `start` | `number \| string` | Yes | Start timestamp (Unix ms or ISO string) |
| `end` | `number \| string` | Yes | End timestamp (Unix ms or ISO string) |
| `cursor` | `number \| string` | No | Cursor from previous response for pagination |
| `limit` | `number` | No | Max results (default: 100, max: 1000) |
| `interval` | `OiFundingInterval` | No | Aggregation interval: `'1m'`, `'5m'`, `'15m'`, `'30m'`, `'1h'`, `'4h'`, `'1d'`. When omitted, the route's native/default cadence is returned. |

Funding cadence is family-specific: Hyperliquid core is approximately 1 minute,
HIP-3 is approximately 10 seconds, and Lighter is approximately 10 seconds.
HIP-4 does not expose a funding route.

### Open Interest

```typescript
// Get current open interest
const current = await client.hyperliquid.openInterest.current('BTC');

// Get open interest history (start is required)
const history = await client.hyperliquid.openInterest.history('ETH', {
  start: Date.now() - 86400000,
  end: Date.now(),
  limit: 100
});

// Get open interest history with aggregation interval
const hourly = await client.hyperliquid.openInterest.history('BTC', {
  start: Date.now() - 86400000,
  end: Date.now(),
  interval: '1h'
});
```

#### Open Interest History Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `start` | `number \| string` | Yes | Start timestamp (Unix ms or ISO string) |
| `end` | `number \| string` | Yes | End timestamp (Unix ms or ISO string) |
| `cursor` | `number \| string` | No | Cursor from previous response for pagination |
| `limit` | `number` | No | Max results (default: 100, max: 1000) |
| `interval` | `OiFundingInterval` | No | Aggregation interval: `'1m'`, `'5m'`, `'15m'`, `'30m'`, `'1h'`, `'4h'`, `'1d'`. When omitted, the route's native/default cadence is returned. |

Open-interest cadence is family-specific. HIP-4 outcome-side OI is served from
2026-05-02 at ~10s, and Lighter OI updates at approximately
10 seconds. Do not infer a universal one-minute cadence from this shared type.

### Liquidations

Get historical liquidation events. Data is available from 2025-12-22 for Hyperliquid and HIP-3.

```typescript
// Get liquidation history for a coin (Hyperliquid)
const liqWindow = { start: Date.now() - 86400000, end: Date.now(), limit: 1000 };
let liquidations = await client.hyperliquid.liquidations.history('BTC', liqWindow);

// Paginate through all results
const allLiquidations = [...liquidations.data];
while (liquidations.hasMore) {
  liquidations = await client.hyperliquid.liquidations.history('BTC', { ...liqWindow, cursor: liquidations.nextCursor });
  allLiquidations.push(...liquidations.data);
}

// Get liquidations for a specific user
const userLiquidations = await client.hyperliquid.liquidations.byUser('0x1234...', {
  start: Date.now() - 86400000 * 7,
  end: Date.now(),
  coin: 'BTC'  // optional filter
});

// HIP-3 liquidations (case-sensitive coins)
const hip3Liquidations = await client.hyperliquid.hip3.liquidations.history('xyz:SP500', {
  start: Date.now() - 86400000,
  end: Date.now(),
  limit: 100
});
```

### Liquidation Volume

Get pre-aggregated liquidation volume in time-bucketed intervals. Returns total, long, and short USD volumes per bucket -- 100-1000x less data than individual liquidation records.

```typescript
// Get hourly liquidation volume for the last week (Hyperliquid)
const volume = await client.hyperliquid.liquidations.volume('BTC', {
  start: Date.now() - 86400000 * 7,
  end: Date.now(),
  interval: '1h'  // 1m, 5m, 15m, 30m, 1h, 4h, 1d
});

for (const bucket of volume.data) {
  console.log(`${bucket.timestamp}: total=$${bucket.totalUsd}, long=$${bucket.longUsd}, short=$${bucket.shortUsd}`);
}

// HIP-3 liquidation volume (case-sensitive coins)
const hip3Volume = await client.hyperliquid.hip3.liquidations.volume('xyz:SP500', {
  start: Date.now() - 86400000 * 7,
  end: Date.now(),
  interval: '1h'
});
```

### Lighter Liquidations

Both Lighter deployments expose liquidation trades and liquidation volume: `client.lighter.liquidations` (mainnet) and `client.rhLighter.liquidations` (Robinhood Chain). Rows are `LighterLiquidation` records rather than the Hyperliquid `Liquidation` shape: each names both accounts of the trade (`askAccount`, `bidAccount`, as Lighter account indices), the notional (`usdAmount`, in the deployment's quote asset), and each side's position before the trade. `timestamp` is an RFC 3339 UTC string and `timestampMs` the same instant in Unix milliseconds. Volume buckets (`LighterLiquidationVolume`) carry `totalUsd` and `count`, because Lighter does not report a reliable long/short direction on liquidations.

```typescript
// Liquidation trades, cursor-paginated
const liquidations = await client.rhLighter.liquidations.history('BTC', {
  start: Date.now() - 86400000,
  end: Date.now(),
  limit: 1000
});
for (const liq of liquidations.data) {
  console.log(`${liq.symbol} ${liq.size}@${liq.price} ask=${liq.askAccount} bid=${liq.bidAccount}`);
}

// Hourly liquidation volume
const lighterVolume = await client.lighter.liquidations.volume('ETH', {
  start: Date.now() - 86400000 * 7,
  end: Date.now(),
  interval: '1h'
});
```

Robinhood Chain liquidations start at the venue launch, 2026-06-26 20:10:26 UTC, the same floor as its trades. Rows from before live capture were backfilled from the venue's finalized export and have `source: 'bucket'` and an empty `rawJson`; rows captured live have `source: 'ws'` and keep the venue payload in `rawJson`.

### Orders

Access order history, order flow aggregations, and TP/SL (take-profit/stop-loss) orders. Available for Hyperliquid, HIP-3 and HIP-4; Hyperliquid Spot has order history only, without filters. Trigger levels (`orders.triggerLevels()`) are Hyperliquid and HIP-3 only.

```typescript
// Get order history for a coin
const orderWindow = {
  start: Date.now() - 86400000,
  end: Date.now(),
  limit: 1000,
  user: '0x1234...',    // optional: filter by user address
  status: 'filled',     // optional: filter by status
  order_type: 'limit',  // optional: filter by order type
};
let orders = await client.hyperliquid.orders.history('BTC', orderWindow);

// Paginate through all results, with the same filters on every page
const allOrders = [...orders.data];
while (orders.hasMore) {
  orders = await client.hyperliquid.orders.history('BTC', { ...orderWindow, cursor: orders.nextCursor });
  allOrders.push(...orders.data);
}

// Only trigger events (status 'triggered'); false leaves them out
const triggered = await client.hyperliquid.orders.history('BTC', {
  start: Date.now() - 3600000,
  end: Date.now(),
  triggered: true,
});

// Get order flow (aggregated order activity over time), one page of time buckets
const flowWindow = { start: Date.now() - 86400000, end: Date.now(), interval: '1m' };  // interval: 1m (default), 5m, 15m, 1h
let flow = await client.hyperliquid.orders.flow('BTC', flowWindow);
const flowBuckets = [...flow.data];
// A page holds up to `limit` buckets (default 1000, max 10000); follow the
// cursor with the same start, end, and interval while hasMore is true
while (flow.hasMore) {
  flow = await client.hyperliquid.orders.flow('BTC', { ...flowWindow, cursor: flow.nextCursor });
  flowBuckets.push(...flow.data);
}

// Get TP/SL orders
const tpsl = await client.hyperliquid.orders.tpsl('BTC', {
  start: Date.now() - 86400000,
  end: Date.now(),
  user: '0x1234...',  // optional: filter by user
  triggered: true,    // optional: filter by triggered status
});

// HIP-3 orders (case-sensitive coins)
const hip3Orders = await client.hyperliquid.hip3.orders.history('xyz:SP500', {
  start: Date.now() - 86400000,
  end: Date.now(),
  limit: 1000
});

const hip3Flow = await client.hyperliquid.hip3.orders.flow('xyz:SP500', {
  start: Date.now() - 86400000,
  end: Date.now(),
  interval: '1h'
});

const hip3Tpsl = await client.hyperliquid.hip3.orders.tpsl('xyz:SP500', {
  start: Date.now() - 86400000,
  end: Date.now()
});
```

### L4 Order Book

Access L4 orderbook snapshots, diffs, and history. L4 data includes user attribution (who placed each order). Available for Hyperliquid core, HIP-3, HIP-4 and Spot, from the first L4 checkpoint (see `client.capabilities()`).

Each resting order in a snapshot (`L4OrderBookSnapshot`) carries the time it took its place in the queue as `timestamp` (RFC 3339 UTC) and `timestampMs` (Unix milliseconds); both are null when the queue time is unknown.

```typescript
// Get current L4 orderbook snapshot
const l4Ob = await client.hyperliquid.l4Orderbook.get('BTC');
console.log(l4Ob.bids[0]?.userAddress, l4Ob.bids[0]?.timestamp, l4Ob.bids[0]?.timestampMs);

// Get L4 orderbook at a specific timestamp with custom depth
const l4Historical = await client.hyperliquid.l4Orderbook.get('BTC', {
  timestamp: Date.now() - 3600000, // one hour ago
  depth: 20
});

// Get L4 orderbook diffs (incremental updates)
const diffWindow = { start: Date.now() - 3600000, end: Date.now(), limit: 1000 };
let diffs = await client.hyperliquid.l4Orderbook.diffs('BTC', diffWindow);

// Paginate through diffs
const allDiffs = [...diffs.data];
while (diffs.hasMore) {
  diffs = await client.hyperliquid.l4Orderbook.diffs('BTC', { ...diffWindow, cursor: diffs.nextCursor });
  allDiffs.push(...diffs.data);
}

// Get L4 orderbook history (full snapshots over time)
const l4History = await client.hyperliquid.l4Orderbook.history('BTC', {
  start: Date.now() - 86400000,
  end: Date.now(),
  limit: 1000
});

// HIP-3 L4 orderbook (case-sensitive coins)
const hip3L4 = await client.hyperliquid.hip3.l4Orderbook.get('xyz:SP500');

const hip3L4Diffs = await client.hyperliquid.hip3.l4Orderbook.diffs('xyz:SP500', {
  start: Date.now() - 3600000,
  end: Date.now(),
  limit: 1000
});

const hip3L4History = await client.hyperliquid.hip3.l4Orderbook.history('xyz:SP500', {
  start: Date.now() - 86400000,
  end: Date.now(),
  limit: 1000
});
```

### L3 Order Book (Lighter only)

Access L3 orderbook snapshots and history from Lighter. L3 data contains individual resting orders and is capped at **250 orders per side**. It is not an unlimited all-orders book.

```typescript
// Get current L3 orderbook
const l3Ob = await client.lighter.l3Orderbook.get('BTC');

// Get L3 orderbook at a specific timestamp with custom depth
const l3Historical = await client.lighter.l3Orderbook.get('BTC', {
  timestamp: Date.now() - 3600000, // one hour ago
  depth: 250
});

// One account's resting orders
const mine = await client.lighter.l3Orderbook.get('BTC', { account: 281474976710654 });

// Get L3 orderbook history (checkpoint snapshots; `account` filters here too)
const l3Window = { start: Date.now() - 86400000, end: Date.now(), limit: 1000 };
let l3History = await client.lighter.l3Orderbook.history('BTC', l3Window);

// Paginate through L3 history
const allL3 = [...l3History.data];
while (l3History.hasMore) {
  l3History = await client.lighter.l3Orderbook.history('BTC', { ...l3Window, cursor: l3History.nextCursor });
  allL3.push(...l3History.data);
}
```

### L2 Order Book (Full-Depth)

Access full-depth L2 derived from L4 on Hyperliquid core and HIP-3. REST history starts on 2026-04-01; WebSocket replay starts on 2026-03-11.

```typescript
// L2 full-depth orderbook
const l2 = await client.hyperliquid.l2Orderbook.get('BTC');

// L2 orderbook at a specific timestamp with depth
const l2Historical = await client.hyperliquid.l2Orderbook.get('BTC', {
  timestamp: Date.now() - 3600000, // one hour ago
  depth: 50
});

// L2 orderbook history (up to 100 snapshots per page); depth keeps the best N levels per side
const l2History = await client.hyperliquid.l2Orderbook.history('BTC', {
  start: Date.now() - 86400000,
  end: Date.now(),
  limit: 100,
  depth: 50
});

// L2 tick-level diffs
const l2Diffs = await client.hyperliquid.l2Orderbook.diffs('BTC', {
  start: Date.now() - 3600000,
  end: Date.now(),
  limit: 1000
});

// HIP-3 L2 orderbook
const hip3L2 = await client.hyperliquid.hip3.l2Orderbook.get('xyz:SP500');
```

### Freshness

Check when each data type was last updated for a specific coin. Useful for verifying data recency before pulling it. Available across venue APIs.

```typescript
// Hyperliquid
const freshness = await client.hyperliquid.freshness('BTC');
console.log(`Orderbook last updated: ${freshness.orderbook.lastUpdated}, lag: ${freshness.orderbook.lagMs}ms`);
console.log(`Trades last updated: ${freshness.trades.lastUpdated}, lag: ${freshness.trades.lagMs}ms`);
console.log(`Funding last updated: ${freshness.funding?.lastUpdated}`);
console.log(`OI last updated: ${freshness.openInterest.lastUpdated}`);

// Lighter
const lighterFreshness = await client.lighter.freshness('BTC');

// HIP-3 (case-sensitive coins)
const hip3Freshness = await client.hyperliquid.hip3.freshness('xyz:SP500');

// HIP-4 has no funding or liquidations, so those buckets are absent
const hip4Freshness = await client.hyperliquid.hip4.getFreshness('0');

// Hyperliquid Spot reports its own buckets (SpotFreshness): order book, trades,
// L4 checkpoints and diffs, order lifecycle and TWAP
const spotFreshness = await client.spot.freshness('HYPE-USDC');
console.log(spotFreshness.l4Diffs?.lagMs, spotFreshness.twap?.lastUpdated);
```

### Summary

Get a combined market snapshot in a single call -- mark/oracle price, funding rate, open interest, 24h volume, and 24h liquidation volumes.

```typescript
// Hyperliquid (includes volume + liquidation data)
const summary = await client.hyperliquid.summary('BTC');
console.log(`Mark price: ${summary.markPrice}`);
console.log(`Oracle price: ${summary.oraclePrice}`);
console.log(`Funding rate: ${summary.fundingRate}`);
console.log(`Open interest: ${summary.openInterest}`);
console.log(`24h volume: ${summary.volume24h}`);
console.log(`24h liquidation volume: $${summary.liquidationVolume24h}`);
console.log(`  Long: $${summary.longLiquidationVolume24h}`);
console.log(`  Short: $${summary.shortLiquidationVolume24h}`);
console.log(`Data time: ${summary.timestamp}`); // null when the time of the data is unknown

// Lighter (price, funding, OI; no volume or liquidation data)
const lighterSummary = await client.lighter.summary('BTC');

// HIP-3 (includes mid_price; coins are case-sensitive)
const hip3Summary = await client.hyperliquid.hip3.summary('xyz:SP500');
console.log(`Mid price: ${hip3Summary.midPrice}`);
```

### Price History

Get mark, oracle, and mid price history over time. Supports aggregation intervals. Data projected from open interest records.

```typescript
// Hyperliquid: available from 2023-05-20 02:50 UTC
const prices = await client.hyperliquid.priceHistory('BTC', {
  start: Date.now() - 86400000,
  end: Date.now(),
  interval: '1h'  // 1m, 5m, 15m, 30m, 1h, 4h, 1d
});

for (const snapshot of prices.data) {
  console.log(`${snapshot.timestamp}: mark=${snapshot.markPrice}, oracle=${snapshot.oraclePrice}, mid=${snapshot.midPrice}`);
}

// Lighter
const lighterPrices = await client.lighter.priceHistory('BTC', {
  start: Date.now() - 86400000,
  end: Date.now(),
  interval: '1h'
});

// HIP-3 (case-sensitive coins)
const hip3Prices = await client.hyperliquid.hip3.priceHistory('xyz:SP500', {
  start: Date.now() - 86400000,
  end: Date.now(),
  interval: '1d'
});

// Paginate for larger ranges, with the same window on every page
const priceWindow = { start: Date.now() - 86400000 * 30, end: Date.now(), interval: '4h' as const, limit: 1000 };
let result = await client.hyperliquid.priceHistory('BTC', priceWindow);
while (result.hasMore) {
  result = await client.hyperliquid.priceHistory('BTC', { ...priceWindow, cursor: result.nextCursor });
}
```

### Candles (OHLCV)

Get historical OHLCV candle data aggregated from trades.

```typescript
// Get candle history (start is required)
const candles = await client.hyperliquid.candles.history('BTC', {
  start: Date.now() - 86400000,
  end: Date.now(),
  interval: '1h',  // 1m, 5m, 15m, 30m, 1h, 4h, 1d, 1w
  limit: 100
});

// Iterate through candles
for (const candle of candles.data) {
  console.log(`${candle.timestamp}: O=${candle.open} H=${candle.high} L=${candle.low} C=${candle.close} V=${candle.volume}`);
}

// Cursor-based pagination for large datasets, with the same window on every page
const candleWindow = { start: Date.now() - 86400000, end: Date.now(), interval: '1m' as const, limit: 1000 };
let result = await client.hyperliquid.candles.history('BTC', candleWindow);
const allCandles = [...result.data];
while (result.hasMore) {
  result = await client.hyperliquid.candles.history('BTC', { ...candleWindow, cursor: result.nextCursor });
  allCandles.push(...result.data);
}

// Lighter candles
const lighterCandles = await client.lighter.candles.history('BTC', {
  start: Date.now() - 86400000,
  end: Date.now(),
  interval: '15m'
});

// Hyperliquid Spot candles (served from 2025-03-22 10:50 UTC)
const spotCandles = await client.spot.candles.history('HYPE-USDC', {
  start: new Date(Date.now() - 7 * 86400000).toISOString(),
  end: new Date().toISOString(),
  interval: '1h',
  limit: 1000,
});
```

#### Available Intervals

| Interval | Description |
|----------|-------------|
| `1m` | 1 minute |
| `5m` | 5 minutes |
| `15m` | 15 minutes |
| `30m` | 30 minutes |
| `1h` | 1 hour (default) |
| `4h` | 4 hours |
| `1d` | 1 day |
| `1w` | 1 week |

`nextCursor` values are returned as numeric strings. Treat each as an opaque
client value and pass it back unchanged as `cursor` when requesting the next
page. Core Hyperliquid, HIP-3, and Lighter candle routes accept up to 10,000
rows per request; HIP-4 and Spot routes accept up to 1,000. Hyperliquid core
trade-built candles at every interval and WebSocket replay start at
**2025-03-22 12:00 UTC**. REST also serves Hyperliquid's earlier `1d` bars
from each coin's first traded day (BTC: 2023-02-26) and earlier `4h` bars
(BTC: 2024-08-29). Hyperliquid Spot candle history starts at
**2025-03-22 10:50 UTC**.

### Cumulative Volume Delta (CVD)

`client.hyperliquid.cvd` and `client.hyperliquid.hip3.cvd` return taker buy and sell notional per time bucket (`buyVolume`, `sellVolume`), their difference (`delta`), and a running total (`cumulativeDelta`). Intervals are `1m`, `5m`, `15m`, `30m`, `1h` (the default), `4h`, `1d` and `1w`. Buckets are labelled by their open time in UTC (`timestamp`, an RFC 3339 string, and `timestampMs`, Unix milliseconds) and are omitted when they hold no trades; `4h`, `1d` and `1w` buckets open on UTC epoch boundaries, so weekly buckets open on Thursdays.

A page holds up to `limit` buckets (default 500, max 10,000). While `hasMore` is true, pass `nextCursor` back unchanged as `cursor` with the same `start`, `end` and `interval`, and stop when `hasMore` is false. Below `1h` a page can hold fewer than `limit` buckets and still have more to follow, so stop on `hasMore`, not on a short page. Without `start` or `cursor`, the response is the newest `limit` buckets of the 24 hours before `end` (or before now), with no cursor.

`cumulativeDelta` restarts on every page, so rebuild it from `delta` when joining pages. A response that is one page of several says so in `meta.notice`.

```typescript
const window = { start: Date.now() - 86400000, end: Date.now(), interval: '5m' as const };
const buckets = [];
let page = await client.hyperliquid.cvd.history('BTC', window);
buckets.push(...page.data);
while (page.hasMore) {
  page = await client.hyperliquid.cvd.history('BTC', { ...window, cursor: page.nextCursor });
  buckets.push(...page.data);
}

// One running total across every page
let running = 0;
const cvd = buckets.map((b) => ({ timestamp: b.timestamp, cvd: (running += b.delta) }));

// Latest hourly buckets for a HIP-3 market (symbols keep their prefix and case)
const hip3Cvd = await client.hyperliquid.hip3.cvd.history('xyz:SP500');
```

### Lighter on Robinhood Chain

Lighter has two deployments: mainnet (`client.lighter`, `/v1/lighter`) and Robinhood Chain (`client.rhLighter`, `/v1/rh-lighter`). The Robinhood Chain client has the same resources and methods as the mainnet client except the L3 order book, which is not captured on this deployment, and the L1 account lookup: `instruments`, `orderbook` (including `granularity` history), `trades`, `candles`, `openInterest`, `funding`, `liquidations`, `positions`, `freshness()`, `summary()`, and `priceHistory()`.

Markets are quoted in USDG: perpetuals have uppercase symbols (`BTC`) and spot markets dashed symbols (`AAPL-USDG`). `client.rhLighter.instruments.list()` returns the current set, with `marketType` on each. Symbols are case-insensitive; the SDK sends them uppercase. Funding and open interest are perpetuals only.

| Data | Served from |
| --- | --- |
| Trades, liquidations | 2026-06-26 20:10:26 UTC (venue launch) |
| Candles | 2026-06-26 20:10 UTC |
| Order book, open interest, funding | 2026-08-22 18:43 UTC |
| L3 order book | Not available |

Trades follow the same two tiers as mainnet: `trades.history()` (also `trades.list()`) returns reconciled trades up to `meta.finalizedThrough`, about a day behind, and `trades.recent()` serves the preliminary tier.

```typescript
const instruments = await client.rhLighter.instruments.list();
const perps = instruments.filter((i) => i.marketType === 'perp');

const book = await client.rhLighter.orderbook.get('BTC');
const oi = await client.rhLighter.openInterest.current('BTC');
const funding = await client.rhLighter.funding.history('BTC', {
  start: Date.now() - 7 * 86400000,
  end: Date.now(),
  interval: '1h'
});

// Reconciled trades; the window is clamped to meta.finalizedThrough
const spotTrades = await client.rhLighter.trades.list('AAPL-USDG', {
  start: Date.now() - 7 * 86400000,
  end: Date.now(),
  limit: 1000
});
const candles = await client.rhLighter.candles.history('BTC', {
  start: Date.now() - 86400000,
  end: Date.now(),
  interval: '1h'
});
const freshness = await client.rhLighter.freshness('BTC');
```

Live and replayed Robinhood Chain data over WebSocket uses the `rh_lighter_*` channels; see [Lighter on Robinhood Chain Channels](#lighter-on-robinhood-chain-channels).

### Account Positions

Positions, account summaries, and the position change log for Hyperliquid core (`client.hyperliquid.positions`), HIP-3 (`client.hyperliquid.hip3.positions`), Lighter mainnet (`client.lighter.positions`), and Lighter on Robinhood Chain (`client.rhLighter.positions`).

| | Hyperliquid core | HIP-3 | Lighter mainnet | Lighter on Robinhood Chain |
| --- | --- | --- | --- | --- |
| Key | `0x` wallet address | `0x` wallet address (optional `dex`) | account index | account index |
| Change log from | 2025-05-25 | 2025-10-13 | 2025-01-17 | 2026-06-26 |
| Hourly snapshots from | 2026-06-07 | 2026-06-07 | 2025-01-17 | 2026-06-26 |
| Live snapshot | about every 5 minutes | about every 5 minutes | about every 2 minutes | about every 2 minutes |

| Method | Route | Returns |
| --- | --- | --- |
| `get(key, { timestamp?, symbol?, dex?, cursor?, limit? })` | `/wallets/{address}/positions` or `/accounts/{account_index}/positions` | `WalletPositions`: `positions`, `account`, and `accountSeen` when empty |
| `history(key, { start, end, symbol?, dex?, cursor?, limit? })` | `.../positions/history` | hourly `Position` rows over `[start, end)` |
| `changes(key, { start, end, symbol?, dex?, cursor?, limit? })` | `.../positions/changes` | `PositionChange` legs over `[start, end)` |
| `account(key)`, or `account(address, { dex? })` on HIP-3 | `.../account` | `AccountSummary[]` at the latest live snapshot: the clearinghouse summary on Hyperliquid and HIP-3, position aggregates on Lighter |
| `accountHistory(key, { start, end, dex?, cursor?, limit? })` | `.../account/history` | hourly `AccountSummary` rows (on Lighter one per hour, at most 744 per page) |
| `market(symbol, { hour?, side?, minValue?, includeSystem?, cursor?, limit? })` | `/positions/{symbol}` | every open position in one market, largest value first; `meta.totals` on the first page |
| `marketSummary(symbol, { start?, end?, cursor?, limit? })` | `/positions/{symbol}/summary` | `MarketPositionsSummary`: now, or an hourly series |
| `all({ hour, cursor?, limit? })` | `/positions` | every open position across markets at one hour |
| `fundingPayments(address, { start?, end?, symbol?, dex?, cursor?, limit? })` | `/wallets/{address}/funding` | `FundingPayment` rows: the funding a wallet paid or received over `[start, end)`, at most 31 days per request (Hyperliquid core and HIP-3 only) |
| `iterateFundingPayments(address, { start, end, symbol?, dex?, limit? })` | the same, every window and page | `FundingPayment` rows over a range of any length, in windows of at most 31 days |
| `client.lighter.accounts.byL1(l1Address, { cursor?, limit? })` | `/v1/lighter/accounts?l1_address=` | account indices owned by an L1 address (mainnet only) |

`dex` applies to HIP-3 only and `includeSystem` to the two Lighter deployments only; the SDK refuses either one on any other client before sending, as the API would. Every method returns `{ data, nextCursor, meta }`, and cursor-following iterators walk every page: `iterateHistory()`, `iterateChanges()`, `iterateAccountHistory()`, `iterateMarket()`, `iterateMarketSummary()`, `iterateAll()`, `iterateFundingPayments()`, and `client.lighter.accounts.iterateByL1()`.

A summary series cursor is bound to the window it was issued for, and an omitted `end` means now, so `iterateMarketSummary()` takes both `start` and `end` and sends the same window on every page. To page `marketSummary()` by hand, pass the same explicit `start` and `end` with each `cursor`; the SDK refuses a `cursor` without an `end`.

Wallet funding payments (`fundingPayments()`, Hyperliquid core and HIP-3) return one row per position per hourly settlement, ordered by timestamp then symbol, with `positionSize`, `fundingRate`, `fundingAmount` and `direction` (`received`, `paid` or `none`). `fundingAmount` is the wallet's cash flow in the market's collateral, which is not USDC on every HIP-3 market: positive when received, negative when paid. `start` defaults to 24 hours before `end` and `end` to now, and one request covers at most 31 days; a longer window is refused with a 400 `invalid_parameter`. The cursor works like the summary series cursor: pass the same explicit `start` and `end` with each `cursor` (the SDK refuses a `cursor` without an `end`), or use `iterateFundingPayments()`, which takes `start` and `end`, splits the range into windows of at most 31 days, and follows every page of each. Funding payments start 2025-09-27 10:00 UTC on Hyperliquid core and 2025-10-13 13:00 UTC on HIP-3; a window that ends before then returns no rows, with `meta.coverageFrom` and `meta.notice`. Billed at 1 credit per 1,000 rows, with a minimum of 1 credit per request.

```typescript
// Live positions of a wallet (or the state at any instant with `timestamp`)
const { data, meta } = await client.hyperliquid.positions.get('0x1234...');
for (const p of data.positions) {
  console.log(`${p.symbol} ${p.side} ${p.size} entry ${p.entryPrice} uPnL ${p.unrealizedPnl}`);
}
console.log(`as of ${meta.asOf} (${meta.source}, quality ${meta.quality}, stale ${meta.stale})`);
if (data.positions.length === 0) console.log(`no positions: ${data.accountSeen}`);

// State as of an instant between snapshots is reconstructed from the change log
const asOf = await client.hyperliquid.positions.get('0x1234...', { timestamp: Date.now() - 90 * 60000 });

// Every change of one HIP-3 position over a week
for await (const leg of client.hyperliquid.hip3.positions.iterateChanges('0x1234...', {
  start: Date.now() - 7 * 86400000,
  end: Date.now(),
  symbol: 'xyz:TSLA',
})) {
  console.log(leg.timestamp, leg.eventType, leg.startPosition, '->', leg.endPosition);
}

// Funding a wallet paid or received on BTC over the last day, then on every HIP-3 xyz market over 90 days
const funding = await client.hyperliquid.positions.fundingPayments('0x1234...', {
  start: Date.now() - 86400000,
  end: Date.now(),
  symbol: 'BTC',
});
for (const f of funding.data) console.log(f.timestamp, f.positionSize, f.fundingRate, f.fundingAmount, f.direction);
for await (const f of client.hyperliquid.hip3.positions.iterateFundingPayments('0x1234...', {
  start: Date.now() - 90 * 86400000,
  end: Date.now(),
  dex: 'xyz',
})) {
  console.log(f.timestamp, f.symbol, f.fundingAmount);
}

// Lighter accounts by index; resolve a mainnet L1 address first
const owned = await client.lighter.accounts.byL1('0x1234...');
const lighterPositions = await client.lighter.positions.get(owned.data.accounts[0].accountIndex);

// Lighter account summary (position aggregates): now, and one row per hour
const summary = await client.rhLighter.positions.account(4521);
const hourly = await client.lighter.positions.accountHistory(4521, { start: Date.now() - 86400000, end: Date.now() });

// Largest BTC longs on Robinhood Chain at one hour, with totals for the whole market
const lastFullHour = Math.floor(Date.now() / 3600000) * 3600000 - 3600000;
const longs = await client.rhLighter.positions.market('BTC', {
  hour: lastFullHour,
  side: 'long',
  minValue: 10000,
});
console.log(longs.meta.totals?.longCount, longs.meta.totals?.longTop10ValueShare);
```

How to read a response:

- Numbers are decimal strings (a flat position is `"0"`); timestamps are RFC 3339 UTC strings. Request times accept Unix milliseconds, ISO 8601 strings, or `Date` objects; the SDK sends Unix milliseconds, and a time without a time zone is UTC. `hour` must be an exact UTC hour.
- Without `timestamp`, `get()` serves the latest live snapshot. An exact hour with a committed snapshot serves that hour (`meta.source` is `snapshot`); any other instant is rebuilt from the change log (`meta.source` is `reconstructed`) with exact size, entry, and `openedAt`, marks at that instant, and null snapshot-only fields such as leverage, margin, and funding.
- `meta.asOf` is the instant the data describes, `meta.snapshotTs` the snapshot it was read from, and `meta.quality` the snapshot's completeness. Each row also carries its own `quality`: `complete`, `partial` (for example no mark, so value and PnL are null), or `degraded`; Lighter rows can also read `preliminary`, `unreconciled`, or `incomplete`.
- `meta.stale` is true, with a `meta.notice`, when the latest live snapshot is more than 12 minutes old.
- `meta.builtThrough` is how far the change log is built; reads past it are clamped (`meta.clampedTo`, `meta.requestedEnd`). `meta.finalizedThrough` is how far the data is final, with the same meaning as on Lighter trades; rows after it can still change.
- An empty wallet read sets `data.accountSeen`: `flat`, `never_seen` (no activity in the covered history, with `meta.notice` and `meta.coverageFrom`), or `outside_coverage`.
- Hyperliquid cross-margin liquidation prices are not published (`liquidationPriceStatus: 'not_published_cross'`). Lighter rows carry `accountIndex`, `accountKind`, `initialMarginFraction`, `allocatedMargin`, `marginMode`, `markSource`, and `finalized`; on Lighter, `data.account` holds position aggregates only.
- Market listings leave out Lighter settlement, insurance, and other system accounts unless `includeSystem: true`. Positions cover perpetual markets only.

Limits and billing: wallet and account routes return up to 5,000 rows per page (default 500), market listings up to 2,000 (default 100), the bulk route up to 2,000 (default 1,000), and summary series up to 168 hours per page. Positions rows are billed like trades, 1,000 rows per credit; the account summary routes are billed the per-request minimum. A market cursor pins its snapshot: a 409 with `error.errorCode === 'snapshot_advanced'` means that snapshot was replaced, so restart without a cursor.

### Wallet performance

Use `client.hyperliquid.wallets` or `client.hyperliquid.hip3.wallets` for `pnl`, `performance` and `fills`. Hyperliquid core also has `transfers` and `transfersSummary`. Use `iterateFills` or `iterateTransfers` to follow cursors within one window.

For Lighter, use `client.lighter.accounts` or `client.rhLighter.accounts` with an account index. Both have `pnl` and `performance`. L1 address lookup remains mainnet only.

Set `OXARCHIVE_API_KEY` before running this example.

```typescript
import { OxArchive } from '@0xarchive/sdk';

const client = new OxArchive({ apiKey: process.env.OXARCHIVE_API_KEY ?? '' });
const address = '0x010461c14e146ac35fe42271bdc1134ee31c703a';
const page = await client.hyperliquid.wallets.pnl(address, { interval: '1d' });
for (const bucket of page.data) console.log(bucket.timestamp, bucket.netPnlUsd);
```

Included with Build, Pro, Scale and Enterprise. `feesUsd` already includes `builderFeesUsd`. Do not add the two.

### Wallet Classification

`client.hyperliquid.wallets.classify()` and `client.hyperliquid.hip3.wallets.classify()` return precomputed daily behavioral metrics for active wallets: order and fill counts, cancel, fill and maker ratios, order sizes, volume, fees, realized PnL, liquidation count, TWAP, client order id, builder and priority-gas usage, and more. Each response covers one daily snapshot (`date`, yesterday by default) with the total number of matching wallets (`total`); page with `offset` (up to 100,000) and `limit` (1 to 1,000, default 100).

Parameters use the API's names: `min_orders` (default 100), `min_volume_usd`, `sort` (default `total_orders`), `order` (`asc` or `desc`), `uses_twap`, `uses_priority_gas`, `min_cancel_rate`, `max_cancel_rate` (0 to 1), and `date` (`YYYY-MM-DD`).

```typescript
const page = await client.hyperliquid.wallets.classify({
  sort: 'total_volume_usd',
  min_orders: 1000,
  max_cancel_rate: 0.5,
  limit: 100,
});
console.log(`${page.total} wallets on ${page.date}`);
for (const wallet of page.wallets) {
  console.log(wallet.address, wallet.metrics.totalVolumeUsd, wallet.metrics.makerRatio);
}

// HIP-3 wallets that use TWAP orders
const hip3Twap = await client.hyperliquid.hip3.wallets.classify({ uses_twap: true });
```

### Build-and-above datasets

Five datasets are included with the Build, Pro, Scale and Enterprise plans: trade intent, USDC flows, breadth above the n-day moving average, positioning, and the momentum factor. [SEC EDGAR filings, their text and financial facts](#sec-edgar-filings) are on the same plans. A Free key gets HTTP 403 with `errorCode` `forbidden`, thrown as `PlanRequiredError` (see [Error Handling](#error-handling)). `client.capabilities()` lists their rows with `plans`.

| Dataset | Hyperliquid core | HIP-3 | Coverage (UTC) |
| --- | --- | --- | --- |
| Trade intent | `client.hyperliquid.tradeIntent` | `client.hyperliquid.hip3.tradeIntent` | Hourly intervals from 2025-05-25 15:00 (core) and 2025-10-13 12:00 (HIP-3); minute intervals from 2026-07-14 00:00; second intervals for the last 3 days |
| USDC flows | `client.hyperliquid.usdcFlows` | none | From 2025-09-27 09:33 |
| Breadth above the n-day moving average | `client.hyperliquid.breadthMa` | `client.hyperliquid.hip3.breadthMa` | Core: n = 5 from 2025-03-27, 20 from 2025-04-11, 50 from 2025-05-11, 200 from 2025-10-08. HIP-3: n = 5 from 2025-12-27, 20 from 2026-01-11, 50 from 2026-02-10, 200 from 2026-07-10 |
| Positioning | `client.hyperliquid.positioning` | `client.hyperliquid.hip3.positioning` | The current window only; no history |
| Momentum factor | `client.hyperliquid.factors.momentum` | none | Scores and returns from 2025-05-24 01:00 |

The paged methods return `{ data, nextCursor, hasMore, meta }`. Their `iterate()` helpers (`iterateVolume()` for USDC flow totals, `iterateReturns()` for the momentum factor's returns) follow `nextCursor` until it is absent and never stop on a short or empty page. They need `start`; when `end` is left out, they fix it to the current time before the first request and send the same `end` on every page. When paging by hand, set `start` and `end` yourself: the default window is the 24 hours before each request's own now (the 30 days before it for the momentum factor's returns).

#### Trade intent

Each bucket splits one market's USD volume by why it traded: new longs and shorts (`openLong`, `openShort`), profit taken (`tpLong`, `tpShort`), stopped out (`stopLong`, `stopShort`: closes at a loss, liquidations and auto-deleveraging) and flips through zero (`flipLs`, `flipSl`). Both sides of every trade count; market makers' legs are in `mmUsd` only. The `winners*` and `losers*` fields are the market's trailing-72-hour winners and losers as aggregates: their flow, net and gross position and how many there are. No wallet is named.

Intervals are `1s`, `5s`, `15s`, `1m`, `5m`, `15m`, `1h` (the default), `4h` and `1d`; `limit` is 1 to 2,000 (default 500). A page holds the buckets whose open is in `[start, end]`. Second buckets carry no `close`, `priceSource` or cohort net, gross and counts, and a second without a record had no trades, up to `meta.builtThrough`. A market idle for more than 7 days has no buckets there: a gap, not zero. `isFinal` marks a bucket that will not change; `preliminary` buckets belong to the hour still open and are replaced as final data lands (`preliminaryFrom` says where inside the bucket). `quality` is `ok`, `partial` or `quarantined` (cohort figures null). A 503 `upstream_unavailable` for a read that took too long is retryable: lower `limit` or narrow the window.

```typescript
const page = await client.hyperliquid.tradeIntent.history('BTC', {
  start: '2026-11-02T00:00:00Z',
  end: '2026-11-02T06:00:00Z',
  interval: '1h',
});
for (const b of page.data) {
  console.log(b.timestamp, b.openLong, b.openShort, b.stopLong, b.mmUsd, b.winnersFlow);
}

for await (const b of client.hyperliquid.hip3.tradeIntent.iterate('xyz:XYZ100', {
  start: '2026-11-01', end: '2026-11-02', interval: '15m',
})) {
  console.log(b.timestamp, b.isFinal);
}
```

#### USDC flows

USDC entering and leaving HyperCore. `deposit` and `withdraw` are the Arbitrum bridge; `evm_in` and `evm_out` are USDC to and from HyperEVM (which also carries CCTP). Each event names the HyperCore account (`user`) and has an `id` (`block:index`): join pages and dedupe on it, because one bridge batch can carry up to 10 withdrawals under one hash and time. Events are oldest first in execution order. Events in the last 3 hours can still be added after you read them, so re-read that span and dedupe on `id`. With a high `minUsd` a page can be empty and still carry a cursor (a page reads at most 31 days).

`volume()` returns totals per bucket (`1m`, `5m`, `15m`, `30m`, `1h` by default, `4h`, `1d`), zeros included, never past the bucket still filling. It counts every flow, so it takes no `minUsd` or `kind`. `netUsd` is deposits plus HyperEVM inflows less withdrawals and HyperEVM outflows.

```typescript
for await (const e of client.hyperliquid.usdcFlows.iterate({
  start: '2026-11-02', end: '2026-11-03', kind: 'withdraw', minUsd: 1_000_000,
})) {
  console.log(e.id, e.timestamp, e.amountUsd, e.user);
}

const hourly = await client.hyperliquid.usdcFlows.volume({
  start: '2026-11-02', end: '2026-11-03', interval: '1h', limit: 25,
});
```

#### Breadth above the n-day moving average

The share of the venue's perps whose price is above the mean of their daily closes over the n UTC days before the reading's day, with the quartiles of price / average - 1 (`distance`). `n` is required: 5, 20, 50 or 200, and each length starts on its own date (table above). A bucket carries its last reading, as of its end (`calculatedAt`); the bucket still forming, and `current()`, are as of about 4 minutes before now, on the minute. Do not average `valuePct` across buckets. Every perp the venue ever listed is a candidate from its first 1m bar: a delisted perp stays one and is counted in `excludedStalePrice` from 24 hours after its last trade, and a perp younger than n days counts in `excludedShortHistory`. So `coverageRatio` depends on `n`, is not a data-quality ratio, and is not comparable with above-VWAP breadth. `valuePct` and `distance` are null when nothing is eligible. Intervals are `1m` (the default) to `1d`; `limit` is 1 to 1,000.

```typescript
const now = await client.hyperliquid.breadthMa.current({ n: 200 });
console.log(now.valuePct, now.counts.eligible, now.distance.median);

const daily = await client.hyperliquid.hip3.breadthMa.history({
  n: 50, start: '2026-10-01', end: '2026-11-01', interval: '1d',
});
```

#### Positioning

Every listed perp over the current trailing window (`window`: `1h`, `4h` or `24h`, required): its open interest at the start and end (`oiStart`, `oiEnd`), marks, taker buy and sell notional, liquidations, and its typical move over windows of that length (`typicalPrice`, `typicalOi`, `typicalFlow`). The window is `[close - window, close)`, where the close is the newest 5-minute boundary about 4 minutes behind now (`meta.asOf`). Open interest and marks are null when that 5-minute bucket has no reading, never 0; the typical moves are null under 288 counted windows. There is no history, paging or symbol filter: one record per listed perp, sorted by symbol.

```typescript
const { data, meta } = await client.hyperliquid.positioning.current({ window: '4h' });
console.log(meta?.asOf);
const btc = data.find((r) => r.symbol === 'BTC');
```

#### Momentum factor

Every Hyperliquid core perp's momentum score at an hour, and the returns of the long-short momentum factor built from those scores (method `momentum/1`). `lookback` is required on every call: `'7d'` or `'14d'`. A perp's `score` is its close-to-close return over the lookback (`ret`) divided by the standard deviation of its last 30 days of hourly returns (`vol`).

A reading (`get()` and `current()`) is as of the close of the hour at or before `at` (default now; a later time gets the newest reading) and lists every perp eligible then, strongest first: 60 days of history and dollar volume in the 30 days before the universe pick in force. `pctRank` is the score's percentile rank among them (ties averaged), `quintile` the fifth it falls in (5 at or above 0.8, 1 at or below 0.2), and `inTop25` and `inTop50` say whether the perp is in each universe at that hour. A reading is never paged.

The factor's universe is the top 25 (`'top25'`, the default) or top 50 (`'top50'`) perps by 30-day dollar volume, re-picked every 30 days, with delisted perps included while they traded. Every 168 hours (Saturdays 00:00 UTC, earning from 01:00) it goes long the top fifth of the universe on the score and short the bottom fifth, each leg weighted by inverse volatility and summing to 1. A bucket's `ret` is `longRet` minus `shortRet`, the sum of the factor's hourly returns over the `hours` it holds (simple, not compounded), gross of fees and funding. `longs` and `shorts` are the legs' sizes in force at the bucket's last hour; with `holdings: true`, `holdings` lists that rebalance's weights (positive long, negative short). Intervals are `'1d'` (the default) and `'1h'`, on UTC boundaries; `limit` is 1 to 1,000 (default 100).

Scores and returns start 2025-05-24 01:00 UTC; a request that ends before then is empty, with `meta.coverageFrom` and `meta.notice`. `isFinal` is true once every candle a record is made from is final (and, for a bucket, once the bucket has closed). A 503 `upstream_unavailable` ("still being prepared") on the first request after a server restart is retryable.

```typescript
const { data } = await client.hyperliquid.factors.momentum.current({ lookback: '7d' });
for (const s of data.slice(0, 5)) {
  console.log(s.symbol, s.ret, s.vol, s.score, s.pctRank, s.quintile, s.inTop25);
}

const past = await client.hyperliquid.factors.momentum.get({ lookback: '14d', at: '2026-11-01T12:00:00Z' });

const page = await client.hyperliquid.factors.momentum.returns({
  lookback: '7d', universe: 'top25', start: '2026-10-01', end: '2026-11-01', interval: '1d', holdings: true,
});
for (const b of page.data) {
  console.log(b.timestamp, b.ret, b.longRet, b.shortRet, b.longs, b.shorts, b.holdings?.length);
}

for await (const b of client.hyperliquid.factors.momentum.iterateReturns({
  lookback: '14d', universe: 'top50', start: '2025-06-01', end: '2026-11-01',
})) {
  console.log(b.timestamp, b.ret, b.isFinal);
}
```

### Data Quality Monitoring

Monitor data coverage, incidents, latency, and SLA compliance across venue APIs.

```typescript
// Get overall system health status
const status = await client.dataQuality.status();
console.log(`System status: ${status.status}`);
for (const [exchange, info] of Object.entries(status.exchanges)) {
  console.log(`  ${exchange}: ${info.status}`);
}

// Get data coverage summary for venue APIs
const coverage = await client.dataQuality.coverage();
for (const exchange of coverage.exchanges) {
  console.log(`${exchange.exchange}:`);
  for (const [dtype, info] of Object.entries(exchange.dataTypes)) {
    console.log(`  ${dtype}: ${info.totalRecords.toLocaleString()} records, ${info.completeness}% complete`);
  }
}

// Get symbol-specific coverage with gap detection
const btc = await client.dataQuality.symbolCoverage('hyperliquid', 'BTC');
const oi = btc.dataTypes.openInterest;
console.log(`BTC OI completeness: ${oi.completeness}%`);
console.log(`Historical coverage: ${oi.historicalCoverage}%`);  // Hour-level granularity
console.log(`Gaps found: ${oi.gaps.length}`);
for (const gap of oi.gaps.slice(0, 5)) {
  console.log(`  ${gap.durationMinutes} min gap: ${gap.start} -> ${gap.end}`);
}

// Symbols are sent exactly as the venue names them (case-sensitive, URL-encoded)
const sp500 = await client.dataQuality.symbolCoverage('hip3', 'xyz:SP500');
const hip4Side = await client.dataQuality.symbolCoverage('hip4', '#0');

// Check empirical data cadence (when available)
const ob = btc.dataTypes.orderbook;
if (ob.cadence) {
  console.log(`Orderbook cadence: ~${ob.cadence.medianIntervalSeconds}s median, p95=${ob.cadence.p95IntervalSeconds}s`);
}

// Time-bounded gap detection (last 7 days)
const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
const btc7d = await client.dataQuality.symbolCoverage('hyperliquid', 'BTC', {
  from: weekAgo,
  to: Date.now(),
});

// List incidents with filtering
const result = await client.dataQuality.listIncidents({ status: 'open' });
for (const incident of result.incidents) {
  console.log(`[${incident.severity}] ${incident.title}`);
}

// Get latency metrics
const latency = await client.dataQuality.latency();
for (const [exchange, metrics] of Object.entries(latency.exchanges)) {
  console.log(`${exchange}: OB lag ${metrics.dataFreshness.orderbookLagMs}ms`);
}

// Get SLA compliance metrics for a specific month
const sla = await client.dataQuality.sla({ year: 2026, month: 1 });
console.log(`Period: ${sla.period}`);
console.log(`Uptime: ${sla.actual.uptime}% (${sla.actual.uptimeStatus})`);
console.log(`API P99: ${sla.actual.apiLatencyP99Ms}ms (${sla.actual.latencyStatus})`);

// Account positions freshness, one row per venue
for (const venue of await client.dataQuality.positionsFreshness()) {
  console.log(venue.venue, venue.product, venue.liveAgeSeconds, venue.stale, venue.finalizedThrough);
}
```

#### Data Quality Endpoints

| Method | Description |
|--------|-------------|
| `status()` | Overall system health and per-exchange status |
| `coverage()` | Data coverage summary for venue APIs |
| `exchangeCoverage(exchange)` | Coverage details for a specific exchange |
| `symbolCoverage(exchange, symbol, options?)` | Coverage with gap detection, cadence, and historical coverage |
| `listIncidents(params)` | List incidents with filtering and pagination |
| `getIncident(incidentId)` | Get specific incident details |
| `latency()` | Current latency metrics (WebSocket, REST, data freshness) |
| `sla(params)` | SLA compliance metrics for a specific month |
| `positionsFreshness()` | Account positions freshness per venue: latest live and hourly snapshots, staleness, `builtThrough`, `finalizedThrough` |

Venue scopes for `exchangeCoverage()`, `symbolCoverage()`, and the `exchange` filter of `listIncidents()`: `hyperliquid`, `hip3`, `hip4`, `spot` (Hyperliquid Spot), `lighter` (Lighter mainnet), and `rh-lighter` (Lighter on Robinhood Chain).

**Note:** Data Quality endpoints (`coverage()`, `exchangeCoverage()`, `symbolCoverage()`) perform complex aggregation queries and may take 30-60 seconds on first request (results are cached server-side for 5 minutes). If you encounter timeout errors, create a client with a longer timeout:

```typescript
const client = new OxArchive({
  apiKey: '0xa_your_api_key',
  timeout: 60000  // 60 seconds for data quality endpoints
});
```

### Symbol Universe

`client.symbols.list()` returns every public symbol across the venue families (`exchange` is `hyperliquid`, `hip3`, `hip4`, `spot`, `lighter` or `rh-lighter`), with its coverage start and end, the data types it has, the earliest coverage per data type (`coverageByType`), and an estimated size per day per data type (`sizePerDay`). HIP-4 entries also carry the slug, outcome pair, display title and settlement state. `coverageByType` and `sizePerDay` are keyed by data type exactly as the API names them (for example `l4_orderbook`).

The full list is large, since every HIP-4 outcome side is an entry. Pass `exchange` to have the API return only the venues you need: one venue, or a list sent as one comma-separated parameter. Leave it out for every venue. An unknown venue is refused with HTTP 400 `invalid_parameter`, thrown as an `OxArchiveError` whose `validValues` lists the accepted names. Cache the result rather than calling it per request.

```typescript
const hl = await client.symbols.list({ exchange: 'hyperliquid' });
const btc = hl.find((s) => s.symbol === 'BTC');
console.log(btc?.coverageFrom, btc?.dataTypes, btc?.coverageByType?.['trades']);

// Several venues in one request
const lighter = await client.symbols.list({ exchange: ['lighter', 'rh-lighter'] });

// Every venue
const symbols = await client.symbols.list();
const liveHip4 = symbols.filter((s) => s.exchange === 'hip4' && s.isSettled === false);
```

### Sports Odds

`client.sports` serves main game lines (moneyline, spread and total) across the leagues in `client.sports.leagues.list()`, from HIP-4, Kalshi, Polymarket and Polymarket US (`client.sports.venues.list()` lists the venues served), matched to one canonical event per game. Each price is the venue's own number (`priceNative` in `priceFormat`) with its implied probability (`prob`), decimal and American odds, the best bid where the venue quotes one (`bidProb`), and the fee-inclusive price with its basis (`feeAdjusted`), computed when you read from the fee schedule in force at the price's time. `time` is the venue's (or the chain's) time of a price, null when the venue sends none; `observedAt` is when it was received. HIP-4 prices also carry the block (`bn`, `blockTime`).

HIP-4 and Polymarket prices are recorded on every venue update; Kalshi and Polymarket US are polled, about every minute near game time and otherwise every 10 minutes, so their history holds the prices seen at each poll.

Prices come from each venue's public market data. 0xArchive is not affiliated with or endorsed by Kalshi, Polymarket, Polymarket US or Hyperliquid; their names and marks belong to their owners. Odds are recorded market data, not betting or investment advice.

| Method | Route | Returns |
| --- | --- | --- |
| `sports.leagues.list()` | `GET /v1/sports/leagues` | Leagues at least one venue lists, with those venues |
| `sports.venues.list()` | `GET /v1/sports/venues` | Venues: kind, price format, clock, fee schedule and first served instant (`availableFrom`) |
| `sports.coverage.get({ venues?, start?, end? })` | `GET /v1/sports/coverage` | Each venue's first served instant and its coverage gaps in a window (default the last 30 days) |
| `sports.events.list({ league?, status?, venue?, start?, end?, cursor?, limit? })` | `GET /v1/sports/events` | One page of events by scheduled start, each with the venue listings matched to it |
| `sports.events.iterate({ league?, status?, venue?, start?, end?, limit? })` | `GET /v1/sports/events` | Every event of the window, following the cursor |
| `sports.events.get(eventId)` | `GET /v1/sports/events/{event_id}` | One event, its venue listings, and the current main line of every market on every venue |
| `sports.odds.current(eventId, { market?, venues?, lines?, outcomes? })` | `GET /v1/sports/odds/{event_id}` | Each venue's prices now |
| `sports.odds.get(eventId, { timestamp?, market?, venues?, lines?, outcomes? })` | `GET /v1/sports/odds/{event_id}` | Each venue's prices at an instant |
| `sports.odds.history(eventId, { market?, venues?, outcomes?, start?, end?, cursor?, limit? })` | `GET /v1/sports/odds/{event_id}/history` | One page of every recorded price change over a window |
| `sports.odds.iterateHistory(eventId, { market?, venues?, outcomes?, start?, end?, limit? })` | `GET /v1/sports/odds/{event_id}/history` | Every recorded price change of the window, following the cursor |

`market` is `moneyline` (the 2-way or 3-way game winner), `spread` or `total`. `venue` on `events.list()` takes one venue slug. `venues` is one venue slug from `sports.venues.list()` or a list of them, sent as one comma-separated value; leave it out for every venue. By default each market's main line is returned: on a contract ladder, the rung whose home (spread) or over (total) probability is nearest 0.5. `lines: 'all'` returns every line, each with `main` set. Spread lines are keyed by the home team's handicap. `outcomes: 'all'` adds the outcomes that are not on a canonical line (the NO side of a moneyline, of a 3-way market, or at a line that can push): in `otherOutcomes` on the odds methods and as rows on history.

A venue that was not collecting at the instant has `collected: false` and no prices, and `meta.notice` says why. A history window that overlaps a coverage gap names it in `meta.notice`, and a window that ends before coverage is empty, with `meta.coverageFrom`. Each venue's coverage begins at its `availableFrom` in `sports.venues.list()`.

Events default to scheduled starts from 24 hours ago to 8 days after `start`, and history to the 24 hours before now. To page, pass `nextCursor` as `cursor` with the same filters; `start` and `end` can be left out, because the cursor carries the window, and a different window sent with a cursor is refused with `invalid_cursor`. `events.iterate()` and `odds.iterateHistory()` fix the window before the first request and follow `nextCursor` through short and empty pages.

Every plan, Free included, can call every sports route; Free is limited by its monthly credits and 30 days of history. The catalogs (`leagues.list()`, `venues.list()`, `coverage.get()`, `events.list()`), one event (`events.get()`) and the odds at an instant (`odds.current()`, `odds.get()`) cost 1 credit per call, every venue included. Odds history costs 1 credit per 1,000 rows, at least 1 per call.

An event id that does not exist is HTTP 404 `not_found`; for an event merged into another, the error's `body.mergedInto` names the event to use. A venue that is not served is HTTP 400 `invalid_parameter`, thrown as an `OxArchiveError` whose `validValues` lists the venues served.

```typescript
const venues = await client.sports.venues.list();
console.log(venues.map((v) => `${v.venue} from ${v.availableFrom}`));

const { data: games } = await client.sports.events.list({ league: 'nfl', status: 'scheduled' });
const game = games[0];

const { data: odds, meta } = await client.sports.odds.current(game.eventId, { market: 'moneyline' });
for (const venue of odds.venues) {
  if (!venue.collected) continue; // meta.notice says why
  for (const line of venue.markets) {
    for (const o of line.outcomes) {
      console.log(venue.venue, line.marketType, o.side, o.prob, o.american, o.feeAdjusted?.prob);
    }
  }
}
console.log(meta.asOf, meta.notice);

// Every recorded price change over the last 6 hours, every page
const end = Date.now();
for await (const row of client.sports.odds.iterateHistory(game.eventId, { start: end - 6 * 3_600_000, end })) {
  console.log(row.observedAt ?? row.time, row.venue, row.marketType, row.side, row.line, row.prob, row.kind);
}
```

### SEC EDGAR Filings

`client.sec` serves SEC EDGAR data: SEC EDGAR filings from 1980, each with its acceptance time to the second; the text of filings' documents; each company's reported XBRL financial values as known at any past time; and companies by CIK, ticker or name with their Hyperliquid markets. `client.hyperliquid.hip3.filings` serves the filings of companies with a HIP-3 market, each with what every one of the company's perps did after it. Source: SEC EDGAR. 0xArchive is not affiliated with the SEC, and the SEC does not endorse it. For information only; not investment advice.

| Method | Route | Returns |
| --- | --- | --- |
| `sec.filings.list({ cik?, ticker?, market?, form?, items?, start?, end?, cursor?, limit? })` | `GET /v1/sec/filings` | One page of filings, newest first by acceptance time, one item per filing with all its filers |
| `sec.filings.iterate({ cik?, ticker?, market?, form?, items?, start?, end?, limit? })` | `GET /v1/sec/filings` | Every filing of the window, following the cursor until `hasMore` is false |
| `sec.filings.get(accession)` | `GET /v1/sec/filings/{accession}` | One filing with all its filers |
| `sec.filings.documents(accession)` | `GET /v1/sec/filings/{accession}/documents` | Every document of the filing by sequence, with whether its text is held and SEC's copy |
| `sec.filings.document(accession, seq, { format?, limit?, cursor? })` | `GET /v1/sec/filings/{accession}/documents/{seq}` | One page of a document's text, or of the document as filed |
| `sec.filings.documentText(accession, seq, { format?, limit? })` | `GET /v1/sec/filings/{accession}/documents/{seq}` | A document's whole text as one string, following the cursor |
| `sec.facts.history({ cik? or ticker?, concept, unit?, start?, end?, asOf? })` | `GET /v1/sec/facts` | One reported value per period of one XBRL concept, as known at `asOf` |
| `sec.companies.list({ q?, limit? })` | `GET /v1/sec/companies` | Companies by CIK, ticker or part of the name, with their tickers, exchanges and Hyperliquid markets |
| `hyperliquid.hip3.filings.list({ symbol?, form?, items?, start?, end?, cursor?, limit? })` | `GET /v1/hyperliquid/hip3/filings` | One page of filings of companies with a HIP-3 market, each market with its reaction |
| `hyperliquid.hip3.filings.iterate({ symbol?, form?, items?, start?, end?, limit? })` | `GET /v1/hyperliquid/hip3/filings` | Every such filing of the window, following the cursor until `hasMore` is false |

**Filings.** Pass one company as `cik`, `ticker` (resolved to its CIK through SEC's ticker list) or `market` (a Hyperliquid market such as `xyz:NVDA`, resolved through a curated company map, so `xyz:CL`, crude oil, is not Colgate). A market that is not a company (commodities, indexes, currencies, crypto, ETFs) is HTTP 404 `not_found`; `sec.companies.list()` lists the markets that are. `form` takes form types as SEC writes them (`'8-K'`, `['10-Q', '10-K']`) and `items` Form 8-K item codes (`'2.02'` for results); each takes up to 20 values, as a list or one comma-separated string. `acceptedAt` is when EDGAR accepted the filing (UTC, to the second). Most filings accepted before 2002-04-29 carry SEC's placeholder acceptance time, midnight Eastern. `observedAt` is when 0xArchive first held the filing; null for filings loaded from SEC's archive, where that time was not recorded. Filings the live poll catches, usually within a minute of acceptance, and filings the nightly refresh adds carry the time they were first held. Each filing carries its 8-K items with SEC's titles, all its filers, and links to the primary document (`url`) and the index page (`indexUrl`) on sec.gov. Filings first seen live carry null `primaryDocument`, `sizeBytes` and XBRL flags until SEC's nightly archive fills them.

**Windows and pages.** `start` and `end` bound the acceptance time; `end` defaults to now. With `cik`, `ticker` or `market` and no `start`, the company's filings come newest first and page back through its whole history: each page reads at most the plan's per-request range (1,460 days on paid plans) back from the cursor or `end`, never before 1980-01-02, and `nextCursor` continues to the archive's start. A page can hold fewer filings than `limit`, or none, while `hasMore` is true: page until `hasMore` is false, never stop on a short or empty page. `end` alone with a company pages back from `end`. Without a company the window defaults to the 30 days before `end`. An explicit `start` more than 1,460 days before `end` answers HTTP 400 `historical_range_exceeded`, and its message says how to page. Pages hold up to 200 filings (default 50). While `nextCursor` is set, pass it back as `cursor` with the same filters and window; `iterate()` fixes `end` before the first request, follows `nextCursor` through short and empty pages, and stops only when `hasMore` is false.

**Filing text.** `sec.filings.documents()` lists every document of a filing by sequence (1 is the filing itself; then its exhibits and attachments) with its type, file name and description, whether its text is held (`textAvailable`), its length in characters (`textLength`, and `originalLength` as filed) and SEC's own copy (`url`). Text is held for HTML, XML and plain-text documents; images, PDFs, spreadsheets and archives (`attachment`), raw XBRL (`xbrl`, whose values are in `sec.facts`), asset-level data and scripts (`data`) and empty documents (`empty`) are listed with `textOmitted` saying why. A filing whose text is not held yet is an empty list with `meta.notice`, and before the text starts `meta.coverageFrom` says where. Filing text is being loaded from SEC's daily feed archive (1995-09-15 onward); coverage grows daily until complete. The current first date is `availableFrom` on the `sec_documents` row of `client.capabilities()`, and new filings are usually readable within a minute of acceptance. `sec.filings.document()` reads a document with its markup taken out (`format: 'text'`, the default: HTML as lines with table cells separated by tabs, XML such as ownership forms as `path: value` lines) or as filed (`format: 'original'`), up to `limit` characters a call (1,000 to 1,000,000, default 1,000,000); pass `nextCursor` back as `cursor` with the same `format` and `limit` for the rest, or let `documentText()` read every page. A document whose text is not held is HTTP 404 `not_found`, and the message names SEC's copy.

**Financial facts, point in time.** `sec.facts.history()` takes `cik` or `ticker`, a `concept` (`'NetIncomeLoss'`, or with its taxonomy, `'us-gaap:Revenues'`) and optionally `unit` (`'USD'`, `'USD/shares'`, `'shares'`). It returns one value per period (taxonomy, unit, period start and end), ordered by period end; `start` and `end` bound the period end. With `asOf`, only values from filings accepted by then count, the latest per period: a later filing can restate or revise a value, and before it you get the first-reported value, after it the new one, so a backtest sees what was known. `firstValue`, `firstAccession` and `reports` show whether a period was reported again with a different value, and `meta.asOf` echoes the time used. More than 20,000 reports in one call is HTTP 400 `invalid_parameter`: pass `unit`, or narrow `start` and `end`.

**HIP-3 reactions.** Reactions are recorded order book data, for information only and not investment advice. `hyperliquid.hip3.filings.list()` lists each filing's HIP-3 markets (only `symbol` when given). Each market's `reaction` is the order book's mid at acceptance (`at`) and at `5m`, `1h`, `24h` and `nextOpen` (the next regular US equity open, 09:30 ET), each with `movePct`, the move from the mid at acceptance in percent. A mid is the latest book at or before its point, no older than 15 minutes, else null (never 0); points that have not passed are null. `status` is `measuring` until every point has passed, then `final`, and `reaction` is null until the filing has been measured. Without `symbol` the window defaults to the 30 days before `end`; with it and no `start`, from the first HIP-3 order book (2026-02-16 16:57 UTC), paged the same way: page until `hasMore` is false, never stop on a short or empty page. A `start` before that sets `meta.coverageFrom` and `meta.notice`; earlier filings of these companies are on `sec.filings.list()`.

**Plans and credits.** Build, Pro, Scale and Enterprise plans. A Free key gets HTTP 403 `forbidden`, thrown as `PlanRequiredError` with `requiredPlans`. Each call costs 1 credit. A malformed parameter is HTTP 400 `invalid_parameter` naming it in `param`; a filing that is not held, or a ticker no SEC company has, is HTTP 404 `not_found`. New filings can also arrive as `sec.filing` webhooks once `client.webhooks.eventTypes()` lists that event type (see [Webhooks](#webhooks)).

```typescript
// NVIDIA's results 8-Ks, newest first
const { data: filings } = await client.sec.filings.list({ ticker: 'NVDA', form: '8-K', items: '2.02', limit: 5 });
for (const f of filings) {
  console.log(f.acceptedAt, f.form, f.items.map((i) => i.code).join(','), f.url);
}

// What xyz:NVDA did after each of them
for await (const f of client.hyperliquid.hip3.filings.iterate({ symbol: 'xyz:NVDA', items: '2.02', start: '2026-02-16T16:57:00Z' })) {
  const r = f.markets[0]?.reaction;
  console.log(f.acceptedAt, r?.status, r?.at.mid, r?.['5m'].movePct, r?.['1h'].movePct, r?.nextOpen.movePct);
}

// NVIDIA's net income for the quarter ended 2016-05-01 was first reported as $196M (10-Q accepted 2016-05-25);
// its Q3 10-Q (accepted 2016-11-22 21:29:33 UTC) reported the same quarter as $208M (a retrospective accounting change)
const q1 = { ticker: 'NVDA', concept: 'NetIncomeLoss', unit: 'USD', start: '2016-05-01', end: '2016-05-01' };
const before = await client.sec.facts.history({ ...q1, asOf: '2016-11-22T21:00:00Z' });
const after = await client.sec.facts.history({ ...q1, asOf: '2016-11-23T00:00:00Z' });
console.log(before.data[0]?.value, after.data[0]?.value, after.data[0]?.firstValue); // 196000000 208000000 196000000

// A company and its Hyperliquid markets
const [nvidia] = await client.sec.companies.list({ q: 'NVDA' });
console.log(nvidia?.cik, nvidia?.markets.map((m) => m.symbol));

// The documents of NVIDIA's 2026-11-17 results 8-K, and the press release's text
const { data: docs } = await client.sec.filings.documents('0001045810-26-000088');
for (const d of docs) console.log(d.seq, d.type, d.filename, d.textAvailable ? d.textLength : d.textOmitted);
const release = docs.find((d) => d.type === 'EX-99.1');
if (release) {
  const text = await client.sec.filings.documentText(release.accession, release.seq);
  console.log(text.split('\n')[0]); // NVIDIA Announces Financial Results for Third Quarter Fiscal 2027
}
```

### Web3 Authentication

Get API keys programmatically using an Ethereum wallet. No browser or email required.

Free includes every market, route, schema, and served depth, with history limited to the most recent rolling 30 days and a maximum 30-day span per request or replay. From November 23, 2026, after an account's first 30 days, Free data runs through yesterday (UTC); today's data and live streams need Build (see [Free Plan](#free-plan)). Build and above keep the full retained archive. Plans gate capacity and Free's history window, not route families, schemas, or served depth. The exceptions are the live `mempool` channel, included with the Pro, Scale and Enterprise plans, and the [Build-and-above datasets](#build-and-above-datasets). See [Pricing](https://www.0xarchive.io/pricing) for plan capacity.

#### Free Tier (SIWE)

```typescript
import { createWalletClient, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { mainnet } from 'viem/chains';

const account = privateKeyToAccount('0xYOUR_PRIVATE_KEY');
const walletClient = createWalletClient({ account, chain: mainnet, transport: http() });

// 1. Get SIWE challenge
const challenge = await client.web3.challenge(account.address);

// 2. Sign with personal_sign (EIP-191)
const signature = await walletClient.signMessage({ message: challenge.message });

// 3. Submit → receive API key
const result = await client.web3.signup(challenge.message, signature);
console.log(result.apiKey); // "0xa_..."
```

#### Paid Tier (x402 USDC on Base)

```typescript
import { createWalletClient, http, encodePacked } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { base } from 'viem/chains';
import crypto from 'crypto';

const account = privateKeyToAccount('0xYOUR_PRIVATE_KEY');
const walletClient = createWalletClient({ account, chain: base, transport: http() });

const USDC_ADDRESS = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';

// 1. Get pricing
const quote = await client.web3.subscribeQuote('build');
// quote.amount = "49000000" ($49 USDC), quote.payTo = "0x..."

// 2. Build & sign EIP-3009 transferWithAuthorization
const nonce = `0x${crypto.randomBytes(32).toString('hex')}` as `0x${string}`;
const validAfter = 0n;
const validBefore = BigInt(Math.floor(Date.now() / 1000) + 3600);

const signature = await walletClient.signTypedData({
  domain: {
    name: 'USD Coin',
    version: '2',
    chainId: 8453,
    verifyingContract: USDC_ADDRESS,
  },
  types: {
    TransferWithAuthorization: [
      { name: 'from', type: 'address' },
      { name: 'to', type: 'address' },
      { name: 'value', type: 'uint256' },
      { name: 'validAfter', type: 'uint256' },
      { name: 'validBefore', type: 'uint256' },
      { name: 'nonce', type: 'bytes32' },
    ],
  },
  primaryType: 'TransferWithAuthorization',
  message: {
    from: account.address,
    to: quote.payTo as `0x${string}`,
    value: BigInt(quote.amount),
    validAfter,
    validBefore,
    nonce,
  },
});

// 3. Build x402 payment envelope and base64-encode
const paymentPayload = btoa(JSON.stringify({
  x402Version: 2,
  payload: {
    signature,
    authorization: {
      from: account.address,
      to: quote.payTo,
      value: quote.amount,
      validAfter: '0',
      validBefore: validBefore.toString(),
      nonce,
    },
  },
}));

// 4. Submit payment → receive API key + subscription
const sub = await client.web3.subscribe('build', paymentPayload);
console.log(sub.apiKey, sub.tier, sub.expiresAt);
```

#### Key Management

```typescript
// List and revoke keys (requires a fresh SIWE signature)
const keys = await client.web3.listKeys(challenge.message, signature);
await client.web3.revokeKey(challenge.message, signature, keys.keys[0].id);
```

### Legacy API (Deprecated)

The following legacy methods are deprecated and will be removed in v2.0. They default to Hyperliquid data:

```typescript
// Deprecated - use client.hyperliquid.orderbook.get() instead
const orderbook = await client.orderbook.get('BTC');

// Deprecated - use client.hyperliquid.trades.list() instead
const trades = await client.trades.list('BTC', { start, end });
```

## Webhooks

Events pushed to your server instead of polled: liquidations, fills on wallets you watch, oracle moves, settlements, export jobs finishing, and the rest of the catalog. Deliveries are signed, retried, and logged.

Three objects make a working integration:

- an **endpoint**, a URL of yours plus the signing secret its deliveries are signed with,
- a **subscription**, one rule saying which occurrences of one event type go to that endpoint,
- a **watched wallet**, which puts an address in scope for address-scoped events such as `account.fill`.

```typescript
const client = new OxArchive({ apiKey: '0xa_your_api_key' });

// 1. Where deliveries go. The secret is returned exactly once: store it now.
const endpoint = await client.webhooks.createEndpoint({
  url: 'https://example.com/webhooks/0xarchive',
  description: 'trading desk',
});
console.log(endpoint.secret); // whsec_..., put it in your secret manager

// 2. What to send. Every key in `filters` is validated against the event
//    type's catalog entry, so a typo is an error here, not silence later.
await client.webhooks.createSubscription({
  endpointId: endpoint.id,
  eventType: 'market.liquidation',
  filters: {
    venue: 'hyperliquid',
    conditions: [{ metric: 'notional_usd', op: '>=', value: 250_000 }],
  },
});

// 3. Prove the receiver works: a real signed delivery.
await client.webhooks.testEndpoint(endpoint.id);
```

### Try a rule before you create it

`estimate` answers "how often would this have fired?" over 1 to 30 days (default 7), with a per-day series, the median and busiest day, the distribution of the primary metric, and a ladder of the daily rate at other thresholds. `dryRun` returns the occurrences a rule would have delivered over the last 60 seconds to 24 hours (default 1 hour), newest first. Both validate the configuration exactly as `createSubscription` does, so an error here is the error you would have hit later.

```typescript
const estimate = await client.webhooks.estimate({
  eventType: 'market.liquidation',
  config: { venue: 'hyperliquid', min_notional_usd: 250_000 },
  lookbackDays: 7,
});
console.log(`${estimate.perDayP50} a day, busiest day ${estimate.perDayMax}`);
for (const rung of estimate.ladder) {
  console.log(`>= ${rung.value}: ${rung.perDay} a day`);
}

const preview = await client.webhooks.dryRun({
  eventType: 'market.liquidation',
  config: { venue: 'hyperliquid', min_notional_usd: 250_000 },
  lookbackS: 86_400,
});
console.log(`${preview.matched} matched in the last 24 hours`);
console.log(preview.occurrences[0]?.data);
```

The estimate covers `account.fill`, `account.transfer`, `account.liquidated`, `market.liquidation`, `market.pga_payment`, `hip4.settlement`, `market.liquidation_burst`, `market.oi_delta`, `oracle.jump` and `market.funding_flip`; the dry run covers `account.fill`, `account.transfer` and `market.liquidation`. An address-scoped type needs at least one watched wallet. The two share a budget of 6 calls a minute per account.

### Configuration is wire-shaped

Everywhere else in this SDK, response keys arrive camelCased. A subscription's `filters` is the exception, in both directions: the API stores it, normalises it, and hands it back, so the SDK sends and returns it exactly as written. Use `min_notional_usd`, `params.max_age_s`, and `conditions[].metric`, not camelCase spellings of them. The same applies to a delivery's `payload`, which is the exact JSON that was signed, to an occurrence's `data`, and to the catalog's `params`, `metrics` and `operators`, whose keys are the names conditions are written against.

`client.webhooks.eventTypes()` is the authority on what a rule may say: which filters an event type accepts, which parameters it declares with their defaults and bounds, which metrics conditions can test, and which operators apply to each metric type. Operator symbols are accepted and stored canonically, so a condition sent as `>=` reads back as `greater_than_or_equal`.

### Plans and pauses

| Plan | Endpoints | Subscriptions | Watched wallets | Deliveries per day |
| --- | --- | --- | --- | --- |
| Free | Not available | Not available | Not available | Not available |
| Build | 1 | 8 | 2 | 5,000 |
| Pro | 4 | 40 | 15 | 50,000 |
| Scale | 12 | 200 | 50 | 500,000 |
| Enterprise | Custom | Custom | Custom | Custom |

Free has no webhook delivery: no endpoints, subscriptions or watched wallets. `estimate` and `dryRun` answer on every plan, so a rule can be designed and sized against real history first. `client.webhooks.limits()` returns the same allowances with what is in use, today's delivery budget, and how many subscriptions are paused.

When an account passes its deliveries per day, or its plan stops including webhook delivery, the subscription that matched is paused and says so: `status` is `auto_paused`, `pauseReason` is `deliveries_per_day_cap` or `plan_no_webhooks`, and `pauseMessage` explains it in plain words. Nothing is buffered while a rule is paused; `suppressedCount`, `suppressedFirstAt` and `suppressedLastAt` describe what was missed, and the same window can be re-read from the REST routes. A daily-cap pause does not lift itself:

```typescript
const paused = (await client.webhooks.listSubscriptions()).filter((s) => s.status === 'auto_paused');
for (const s of paused) console.log(s.eventType, s.pauseReason, s.pauseMessage);

// Resume every paused rule at once (the cap is counted per account), or one rule
const { resumedCount, gap } = await client.webhooks.resumeAllSubscriptions();
console.log(`${resumedCount} resumed; re-read ${gap?.replayWindow.start} to ${gap?.replayWindow.end}`);
const one = await client.webhooks.resumeSubscription(paused[0].id);
```

Resuming never changes your own `enabled` switch.

### Verifying a delivery

Every delivery carries these headers. Look them up case-insensitively, as with all HTTP headers:

| Header | Value |
| --- | --- |
| `0xa-signature` | `t=<unix seconds>,v1=<hex digest>`, with a second `v1` during a secret rotation |
| `0xa-event-id` | Event id, stable across every retry and repeat delivery |
| `0xa-event-type` | The event type, for example `webhook.test` |

`v1` is `HMAC-SHA256(secret, "<t>." + raw body)`, hex encoded. The key is the whole `whsec_...` string exactly as you received it: do not strip the prefix and do not decode it.

**Verify the raw body.** Re-serialising a parsed body changes key order, spacing and number formatting, so `JSON.stringify(req.body)` produces different bytes and every signature fails. Capture the body before any parser touches it. The SDK helpers take the body as a string, `Buffer`, `Uint8Array` or `ArrayBuffer`, and refuse a parsed object.

```typescript
import express from 'express';
import { constructWebhookEvent, WebhookSignatureError } from '@0xarchive/sdk';

const app = express();

app.post(
  '/webhooks/0xarchive',
  express.raw({ type: 'application/json' }), // raw Buffer, not express.json()
  async (req, res) => {
    let event;
    try {
      event = await constructWebhookEvent({
        payload: req.body,
        headers: req.headers,
        secret: process.env.OXARCHIVE_WEBHOOK_SECRET!,
      });
    } catch (err) {
      if (err instanceof WebhookSignatureError) {
        console.warn(`rejected delivery: ${err.reason}`);
        return res.sendStatus(401);
      }
      throw err;
    }

    res.sendStatus(202);        // acknowledge within 10 seconds
    void handle(event);         // then do the work out of band
  }
);
```

Fetch-style handlers (Next.js route handlers, edge runtimes) read the body as text:

```typescript
import { verifyWebhookSignature } from '@0xarchive/sdk';

export async function POST(request: Request): Promise<Response> {
  const raw = await request.text();   // before any JSON parsing
  const ok = await verifyWebhookSignature({
    payload: raw,
    headers: request.headers,
    secret: [process.env.WEBHOOK_SECRET!, process.env.WEBHOOK_SECRET_PREVIOUS!].filter(Boolean),
  });
  if (!ok) return new Response('bad signature', { status: 401 });

  const event = JSON.parse(raw);
  queue(event);
  return new Response(null, { status: 202 });
}
```

Both helpers compare in constant time, accept a delivery when any `v1` in the header matches any secret you pass, and enforce a 300 second replay window in both directions by default (`toleranceSeconds` changes it). `constructWebhookEvent` and `assertWebhookSignature` throw `WebhookSignatureError` naming the check that failed; `verifyWebhookSignature` returns a boolean. They use WebCrypto, which Node 20 and later, browsers and edge runtimes provide; on Node 18, pass `subtle: require('node:crypto').webcrypto.subtle`.

On the receiving side:

1. **Deduplicate on the event id.** Delivery is at least once, and retries and repeat deliveries reuse the id. `event.id` is the signed copy of the `0xa-event-id` header; prefer it, since the header itself is not covered by the signature.
2. **Answer 2xx quickly.** Respond within 10 seconds and do the work afterwards. A non-2xx response, a timeout or a connection error is retried after 5 seconds, 30 seconds, 2 minutes, 10 minutes and 1 hour, then hourly, for up to 24 hours. An endpoint with 10 or more consecutive failures sustained for 6 hours or more is switched off (`auto_disabled`); `client.webhooks.enableEndpoint(id)` brings it back once the receiver is healthy.
3. **Reject what does not verify.** Answer with a 4xx and do not process the event.

These vectors check a receiver in any language. The secrets are placeholders, and the body is 186 bytes with no trailing newline, so the signed string is 197 bytes.

```
t      = 1758240000
body   = {"id": "11111111-1111-4111-8111-111111111111", "data": {"message": "Test event from 0xArchive."}, "type": "webhook.test", "observed_at": "2026-09-19T00:00:00+00:00", "schema_version": 1}

secret = whsec_0000000000000000000000000000000000000000000000000000000000000000
  0xa-signature: t=1758240000,v1=027f40e95c9aa4e8097c22493f6f019ad25407ddf35b13103f95e5501d49ec0b

during a rotation, with the previous secret
prev   = whsec_1111111111111111111111111111111111111111111111111111111111111111
  0xa-signature: t=1758240000,v1=027f40e95c9aa4e8097c22493f6f019ad25407ddf35b13103f95e5501d49ec0b,v1=f8e6ae6781adad70ed0f94773fa2745147b718136e83fc22cafa09ded928095c
```

A verifier holding only the previous secret must accept the second header and reject the first. A verifier that reads only the first `v1` fails that case, which is the bug to catch before a rotation does.

### Rotating a secret

`rotateSecret` returns a new secret once and keeps the previous one verifying for 24 hours. Every delivery in that window carries two `v1` signatures, one per secret, so a receiver holding either keeps working.

```typescript
const { secret } = await client.webhooks.rotateSecret(endpoint.id);
// Accept both until every instance has the new one, then drop the old one.
const ok = await verifyWebhookSignature({
  payload: rawBody,
  headers,
  secret: [secret, previousSecret],
});
```

### Deliveries and repeat deliveries

`listDeliveries` returns an endpoint's delivery log, newest first, each record with its state, attempt count, last status code, error and latency, and the payload as sent. `redeliver` queues a past delivery again with the same event id, which is the safe way to replay an event into a receiver that has fixed a bug.

```typescript
const deliveries = await client.webhooks.listDeliveries(endpoint.id, { limit: 20 });
const failed = deliveries.filter((d) => d.state === 'failed' || d.state === 'exhausted');
for (const delivery of failed) {
  console.log(`${delivery.eventType}: ${delivery.lastStatusCode} ${delivery.lastError}`);
  await client.webhooks.redeliver(delivery.id);
}
```

### Watched wallets

Address-scoped events report only on wallets on your watched list. Add them first, then subscribe.

```typescript
await client.webhooks.addAddress({
  address: '0x1111111111111111111111111111111111111111',
  label: 'desk',
});

const { addresses, limit } = await client.webhooks.listAddresses();
console.log(`watching ${addresses.length} of ${limit}`);

await client.webhooks.createSubscription({
  endpointId: endpoint.id,
  eventType: 'account.fill',
  filters: { min_notional_usd: 25_000 },
});
```

### Method reference

| Method | Route |
| --- | --- |
| `webhooks.eventTypes()` | `GET /v1/webhooks/event-types` |
| `webhooks.limits()` | `GET /v1/webhooks/limits` |
| `webhooks.listEndpoints()` | `GET /v1/webhooks/endpoints` |
| `webhooks.createEndpoint(params)` | `POST /v1/webhooks/endpoints` |
| `webhooks.deleteEndpoint(id)` | `DELETE /v1/webhooks/endpoints/{id}` |
| `webhooks.enableEndpoint(id)` | `POST /v1/webhooks/endpoints/{id}/enable` |
| `webhooks.rotateSecret(id)` | `POST /v1/webhooks/endpoints/{id}/rotate` |
| `webhooks.testEndpoint(id)` | `POST /v1/webhooks/endpoints/{id}/test` |
| `webhooks.listDeliveries(id, params?)` | `GET /v1/webhooks/endpoints/{id}/deliveries` |
| `webhooks.redeliver(deliveryId)` | `POST /v1/webhooks/deliveries/{id}/redeliver` |
| `webhooks.listSubscriptions()` | `GET /v1/webhooks/subscriptions` |
| `webhooks.createSubscription(params)` | `POST /v1/webhooks/subscriptions` |
| `webhooks.updateSubscription(id, params)` | `PATCH /v1/webhooks/subscriptions/{id}` |
| `webhooks.deleteSubscription(id)` | `DELETE /v1/webhooks/subscriptions/{id}` |
| `webhooks.resumeSubscription(id)` | `POST /v1/webhooks/subscriptions/{id}/resume` |
| `webhooks.resumeAllSubscriptions()` | `POST /v1/webhooks/subscriptions/resume` |
| `webhooks.dryRun(params)` | `POST /v1/webhooks/subscriptions/dry-run` |
| `webhooks.estimate(params)` | `POST /v1/webhooks/subscriptions/estimate` |
| `webhooks.listAddresses()` | `GET /v1/webhooks/addresses` |
| `webhooks.addAddress(params)` | `POST /v1/webhooks/addresses` |
| `webhooks.deleteAddress(id)` | `DELETE /v1/webhooks/addresses/{id}` |

See the [webhooks guide](https://docs.0xarchive.io/webhooks) for the event catalog and payloads.

## WebSocket Client

The WebSocket client supports live subscriptions for supported Hyperliquid and Lighter channels (on both Lighter deployments), and historical replay. It connects with `version=2026-10-01` (see [API version](#api-version)). Which channels stream live and which replay is `WS_CHANNEL_CAPABILITIES`, a table that mirrors [`client.capabilities()`](#capabilities); a subscription or replay the API does not offer is refused before it is sent. For file-based historical exports, use the [Data Catalog](https://www.0xarchive.io/data).

Wait for `connect()` before sending: `await ws.connect()`. A replay or replay control called while the client is still connecting (or reconnecting) is queued and sent once the socket opens; one called while it is disconnected throws. Subscriptions are kept by the client and sent again after every reconnect.

In Node.js the client connects with the [`ws`](https://www.npmjs.com/package/ws) package, which is installed with the SDK, on every Node.js version: Node.js 18 and 20 have no built-in WebSocket, and the built-in one in some Node.js 24 releases closes the connection on a compressed message larger than about 4 MB, which a BTC L4 snapshot is. In browsers the client uses the built-in `WebSocket`. A `WebSocket` you assign to `globalThis` yourself is used as is.

> Bulk streaming over WebSocket has been discontinued. `ws.stream()`, `ws.multiStream()`, and `ws.streamStop()` remain for compatibility but are deprecated: the server answers them with an error message and sends no data. For large downloads, use the S3 Parquet bulk export from the [Data Catalog](https://www.0xarchive.io/data).

> Lighter `lighter_orderbook`, `lighter_trades`, `lighter_open_interest`, and `lighter_funding` support live subscriptions and replay. `lighter_candles` and `lighter_l3_orderbook` are replay-only. See [Live Lighter Channels](#live-lighter-channels).

> Lighter on Robinhood Chain uses `rh_lighter_orderbook`, `rh_lighter_trades`, `rh_lighter_open_interest`, and `rh_lighter_funding` (live and replay) and `rh_lighter_candles` (replay only). See [Lighter on Robinhood Chain Channels](#lighter-on-robinhood-chain-channels).

> `mempool` streams pending Hyperliquid transactions, live only, on `wss://stream.0xarchive.io/ws` (`STREAM_WS_URL`) only, with the Pro, Scale and Enterprise plans. See [Pending Transactions (mempool)](#pending-transactions-mempool).

> From November 23, 2026, after an account's first 30 days, Free data runs through yesterday (UTC). On such an account a live subscribe, and a replay whose `end` is at or after today's 00:00 UTC, is answered with an error whose `errorCode` is `forbidden`. Replays of past days stay on Free. See [Free Plan](#free-plan).

```typescript
import { OxArchiveWs } from '@0xarchive/sdk';

const ws = new OxArchiveWs({ apiKey: '0xa_your_api_key' });
```

### Real-time Streaming

Subscribe to live market data from Hyperliquid. Live Lighter data uses the same client; see [Live Lighter Channels](#live-lighter-channels).

```typescript
await ws.connect({
  onOpen: () => console.log('Connected'),
  onClose: (code, reason) => console.log(`Disconnected: ${code}`),
  onError: (error) => console.error('Error:', error),
});

// Subscribe to channels
ws.subscribeOrderbook('BTC');
ws.subscribeTrades('ETH');
ws.subscribeTicker('SOL');
ws.subscribeAllTickers();

// Handle real-time data with typed callbacks
ws.onOrderbook((coin, data) => {
  console.log(`${coin} mid price: ${data.midPrice}`);
});

ws.onTrades((coin, trades) => {
  console.log(`${coin} new trades: ${trades.length}`);
});

// Unsubscribe when done
ws.unsubscribeOrderbook('BTC');

// Disconnect
ws.disconnect();
```

### Historical Replay

Replay historical data with original timing preserved. Perfect for backtesting.

> **Important:** Replay data is delivered via `onHistoricalData()`, NOT `onTrades()` or `onOrderbook()`.
> The real-time callbacks only receive live market data from subscriptions.

```typescript
const ws = new OxArchiveWs({ apiKey: '0xa_your_api_key' });

// Handle replay data - this is where historical records arrive
ws.onHistoricalData((coin, timestamp, data) => {
  console.log(`${new Date(timestamp).toISOString()}: ${data.midPrice}`);
});

// Replay lifecycle events
ws.onReplayStart((channel, coin, start, end, speed) => {
  console.log(`Starting replay: ${channel}/${coin} at ${speed}x`);
});

ws.onReplayComplete((channel, coin, recordsSent) => {
  console.log(`Replay complete: ${recordsSent} records`);
});

// Connect first, then start the replay
await ws.connect();

// Start replay at 10x speed
ws.replay('orderbook', 'BTC', {
  start: Date.now() - 86400000,  // 24 hours ago
  end: Date.now(),               // End of bounded replay window
  speed: 10                       // Optional, defaults to 1x
});

// Lighter replay with granularity. Replay rows use the live Lighter shapes
// (LighterLiveOrderbook, one-leg LighterLiveTrade arrays, LighterLiveStats).
ws.replay('lighter_orderbook', 'BTC', {
  start: Date.now() - 86400000,
  end: Date.now(),
  speed: 10,
  granularity: '10s'  // Options: 'checkpoint', '30s', '10s', '1s', 'tick'
});

// Handle tick-level data (granularity='tick')
ws.onHistoricalTickData((coin, checkpoint, deltas) => {
  console.log(`Checkpoint: ${checkpoint.bids.length} bids`);
  console.log(`Deltas: ${deltas.length} updates`);
  // Apply deltas to checkpoint to reconstruct orderbook at any point
});

// Control playback
ws.replayPause();
ws.replayResume();
ws.replaySeek(Date.now() - 3600000);  // Jump to a timestamp inside the replay window
ws.replayStop();
```

#### Bulk replay: L4 and full depth

Every L4 channel replays, on Hyperliquid core, HIP-3, HIP-4 and Spot (`l4_diffs`, `l4_orders`, `hip3_l4_diffs`, `hip3_l4_orders`, `hip4_l4_diffs`, `hip4_l4_orders`, `spot_l4_diffs`, `spot_l4_orders`), and so do the full-depth L2 channels (`orderbook_full`, `hip3_orderbook_full`). These replays are bulk: single-channel, bounded by an explicit `end`, and not paced (`speed` is ignored). The first message is an `l4_snapshot` anchored at the nearest checkpoint at or before `start`; `l4_batch` messages follow in block order until `end`. L4 batches hold up to 5,000 events in `(block_number, seq)` order; full-depth batches hold the level changes of 100 ms of event time. Read them with `onMessage`. History starts at each product's first L4 checkpoint (`client.capabilities()` lists it as `availableFrom`).

```typescript
ws.on('onMessage', (message) => {
  if (message.type === 'l4_snapshot') console.log(`anchor at block ${message.last_block_number}`);
  if (message.type === 'l4_batch') console.log(`${message.data.length} events`);
  if (message.type === 'replay_completed') console.log('done');
});

await ws.connect();
const t0 = Date.now() - 2 * 3_600_000; // two hours ago
ws.replay('hip3_l4_diffs', 'xyz:SP500', { start: t0, end: t0 + 3_600_000 });
// Also: ws.replay('spot_l4_orders', 'HYPE-USDC', ...), ws.replay('orderbook_full', 'BTC', ...)
```

`ticker`, `all_tickers`, `spot_orderbook`, `spot_trades` and `mempool` stream live only, and `hip4_orderbook`, `hip4_open_interest`, `lighter_l3_orderbook` and the candle channels replay only; the SDK refuses the mode a channel does not offer before sending. `spot_twap` neither streams nor replays: Spot TWAP statuses are served over REST only (`client.spot.twap`).

### WebSocket errors

Server errors arrive as `{"type":"error"}` messages with the same stable codes as REST (see [Error Handling](#error-handling)). The SDK copies the wire's `error_code` to `errorCode`, and `onServerError()` receives every error message:

```typescript
ws.onServerError((error) => {
  switch (error.errorCode) {
    case 'slow_consumer':
      // The connection fell behind and messages were dropped: resync
      ws.unsubscribe('l4_diffs', 'BTC');
      ws.subscribe('l4_diffs', 'BTC');
      break;
    case 'rate_limited':
      // Subscribe operations are limited per connection; slow down
      break;
    default:
      console.error(`${error.errorCode}: ${error.message}`);
  }
});
```

`unsupported_for_venue` means the channel does not offer that mode (live, replay or seek), and `endpoint_unsupported` that the endpoint you connected to does not serve the channel; the message names the endpoint that does. `forbidden` means the plan does not include the channel (`mempool`) or, from November 23, 2026, on a Free account past its first 30 days, a live subscribe or a replay that reaches into today (see [Free Plan](#free-plan)).

### Gap Detection

During historical replay, the server automatically detects gaps in the data and notifies the client. This helps identify periods where data may be missing.

```typescript
// Handle gap notifications during replay
ws.onGap((channel, coin, gapStart, gapEnd, durationMinutes) => {
  console.log(`Gap detected in ${channel}/${coin}:`);
  console.log(`  From: ${new Date(gapStart).toISOString()}`);
  console.log(`  To: ${new Date(gapEnd).toISOString()}`);
  console.log(`  Duration: ${durationMinutes} minutes`);
});

// Start replay - gaps will be reported via onGap callback
ws.replay('orderbook', 'BTC', {
  start: Date.now() - 86400000,
  end: Date.now(),
  speed: 10
});
```

Gap thresholds vary by channel:
- **orderbook**, **candles**, **liquidations**: 2 minutes
- **trades**: 60 minutes (trades can naturally have longer gaps during low activity periods)

### WebSocket Configuration

```typescript
const ws = new OxArchiveWs({
  apiKey: '0xa_your_api_key',          // Required
  wsUrl: 'wss://api.0xarchive.io/ws', // Optional; STREAM_WS_URL for mempool
  autoReconnect: true,                // Auto-reconnect on disconnect (default: true)
  reconnectDelay: 1000,               // Initial reconnect delay in ms (default: 1000)
  maxReconnectAttempts: 10,           // Max reconnect attempts (default: 10)
  pingInterval: 30000,                // Keep-alive ping interval in ms (default: 30000)
});
```

### Available Channels

#### Hyperliquid Channels

| Channel | Description | Requires Coin | Live Subscription | Historical Replay |
|---------|-------------|---------------|-------------------|-------------------|
| `orderbook` | L2 order book updates | Yes | Yes | Yes |
| `trades` | Trade/fill updates | Yes | Yes | Yes |
| `candles` | OHLCV candle data | Yes | No | Yes |
| `liquidations` | Liquidation events (2025-12-22+) | Yes | Yes | Yes |
| `open_interest` | Open interest snapshots | Yes | Yes | Yes |
| `funding` | Funding rate snapshots | Yes | Yes | Yes |
| `ticker` | Price and 24h volume | Yes | Yes | No |
| `all_tickers` | All market tickers | No | Yes | No |
| `l4_diffs` | L4 orderbook diffs with user attribution | Yes | Yes | Yes (bulk) |
| `l4_orders` | Order lifecycle events with user attribution | Yes | Yes | Yes (bulk) |
| `orderbook_full` | Full-depth L2 order book (every price level) | Yes | Yes | Yes (bulk) |
| `mempool` | Pending transactions on every Hyperliquid product, on `wss://stream.0xarchive.io/ws` with the Pro, Scale and Enterprise plans | Optional | Yes | No |

Each `liquidations` data message is a fill row with `is_liquidation: true`; the wire shape matches `trades` exactly. Use `onLiquidations` to receive a parsed `Trade[]`.

L4 channels on every product support bounded replay as an `l4_snapshot`
followed by ordered `l4_batch` events. The batches are ordered by
`(block_number, seq)`; pass an explicit `end` for the bounded request and the
replay `speed` option is ignored. See [Bulk replay: L4 and full depth](#bulk-replay-l4-and-full-depth).

`orderbook_full` (and `hip3_orderbook_full` for HIP-3) streams the whole
aggregated book rather than the top levels. A subscription starts with an
`l4_snapshot` message holding every bid and ask level (`{ px, sz, n }`) plus
level counts, total sizes, mid, spread and `last_block_number` (its
`timestamp` is that block's time in Unix milliseconds, or `null` while the
time of the block is not known yet), then sends `l4_batch` messages of level
changes (`{ side, px, sz, n, bn }`, where `sz: 0`
removes the level). Read them with `onMessage`; the types are
`WsL2FullDepthSnapshot` and `WsL2FullDepthBatch`. A replay of these channels
sends the same two message types, rebuilt from the L4 stream: one batch per
100 ms of event time. Over REST, full-depth history is
`l2Orderbook.history()` and `l2Orderbook.diffs()`.

```typescript
ws.on('onMessage', (message) => {
  if (message.type === 'l4_snapshot' && message.channel === 'orderbook_full') {
    console.log(`${message.data.bid_count} bid levels, ${message.data.ask_count} ask levels`);
  } else if (message.type === 'l4_batch' && message.channel === 'orderbook_full') {
    for (const change of message.data) console.log(change.side, change.px, change.sz);
  }
});
ws.subscribe('orderbook_full', 'BTC');
```

#### HIP-3 Builder Perps Channels

| Channel | Description | Requires Coin | Live Subscription | Historical Replay |
|---------|-------------|---------------|-------------------|-------------------|
| `hip3_orderbook` | HIP-3 L2 order book snapshots | Yes | Yes | Yes |
| `hip3_trades` | HIP-3 trade/fill updates | Yes | Yes | Yes |
| `hip3_candles` | HIP-3 OHLCV candle data | Yes | No | Yes |
| `hip3_open_interest` | HIP-3 open interest snapshots | Yes | Yes | Yes |
| `hip3_funding` | HIP-3 funding rate snapshots | Yes | Yes | Yes |
| `hip3_liquidations` | HIP-3 liquidation events (2025-12-22+) | Yes | Yes | Yes |
| `hip3_l4_diffs` | HIP-3 L4 orderbook diffs | Yes | Yes | Yes (bulk) |
| `hip3_l4_orders` | HIP-3 order lifecycle events | Yes | Yes | Yes (bulk) |
| `hip3_orderbook_full` | HIP-3 full-depth L2 order book (every price level) | Yes | Yes | Yes (bulk) |

> **Note:** HIP-3 coins are case-sensitive (e.g., `xyz:SP500`, `xyz:XYZ100`). Do not uppercase them.

#### HIP-4 Outcome-Market Channels

| Channel | Description | Requires Coin | Live Subscription | Historical Replay |
|---------|-------------|---------------|-------------------|-------------------|
| `hip4_orderbook` | HIP-4 L2 order book snapshots | Yes | No | Yes |
| `hip4_trades` | HIP-4 trade/fill updates | Yes | Yes | Yes |
| `hip4_open_interest` | HIP-4 open interest (per side) | Yes | No | Yes |
| `hip4_l4_diffs` | HIP-4 L4 orderbook diffs | Yes | Yes | Yes (bulk) |
| `hip4_l4_orders` | HIP-4 order lifecycle events | Yes | Yes | Yes (bulk) |

`hip4_orderbook` and `hip4_open_interest` replay history but do not stream live yet, so the SDK refuses a live subscription to them; read the current book and open interest over REST (`client.hyperliquid.hip4.getOrderbook()`, `getOpenInterestCurrent()`). HIP-4 has no funding or liquidation channel, and candle history is REST only. Replay starts at each dataset's first served instant: L4 from 2026-05-02 07:47 UTC, trades from 2026-05-02 08:00 UTC, order book and open interest from 2026-05-02 16:51 UTC. HIP-4 `mark_price`, `midPrice`, and candle OHLC values are implied probabilities in `[0, 1]`, not USD prices.

HIP-4 coins can be passed in either the bare numeric form (`'82260'`) or the `#`-prefixed form (`'#82260'`); see [HIP-4 Outcome Markets](#hip-4-outcome-markets) to look up a current coin. Pass whichever form is convenient.

```typescript
ws.onTrades((coin, trades) => {
  console.log(`${coin}: ${trades.length} HIP-4 fills`);
});
await ws.connect();
ws.subscribeHip4('hip4_trades', coin); // a current side coin, e.g. '82260'

// Settlement signal, terminal for the coin
ws.onOutcomeSettled((coin, outcomeId, side, value, at) => {
  console.log(`${coin} (outcome ${outcomeId} side ${side}) settled: ${value} at ${at}`);
});
```

#### Hyperliquid Spot Channels

| Channel | Description | Requires Coin | Live Subscription | Historical Replay |
|---------|-------------|---------------|-------------------|-------------------|
| `spot_orderbook` | Spot L2 order book snapshots | Yes | Yes | No |
| `spot_trades` | Spot trade/fill updates | Yes | Yes | No |
| `spot_l4_diffs` | Spot L4 orderbook diffs | Yes | Yes | Yes (bulk) |
| `spot_l4_orders` | Spot order lifecycle events | Yes | Yes | Yes (bulk) |
| `spot_twap` | Spot TWAP statuses: REST only (`client.spot.twap`) | Yes | No | No |

Spot symbols are dashed canonical (`HYPE-USDC`, `PURR-USDC`). The server resolves the dashed form to wire format internally. Spot has no funding, open interest, or liquidations; candle history is REST-only through `client.spot.candles` and has no `spot_candles` WebSocket channel.

```typescript
ws.onOrderbook((coin, ob) => {
  console.log(`${coin} mid: ${ob.midPrice}`);
});
ws.onTrades((coin, trades) => {
  console.log(`${coin} got ${trades.length} trades`);
});

await ws.connect();
ws.subscribeSpot('orderbook', 'HYPE-USDC');
ws.subscribeSpot('trades', 'HYPE-USDC');

// L4 channels
ws.subscribeSpot('l4_diffs', 'HYPE-USDC');
ws.subscribeSpot('l4_orders', 'HYPE-USDC');

// TWAP statuses are REST only
const twaps = await client.spot.twap.history('HYPE-USDC', { start: Date.now() - 86400000, end: Date.now() });
```

#### Live Liquidations

```typescript
import { OxArchiveWs } from '@0xarchive/sdk';

const ws = new OxArchiveWs({ apiKey: 'ox_...' });
ws.onLiquidations((channel, coin, fills) => {
  for (const f of fills) {
    console.log(`${channel} ${coin}: ${f.side} ${f.size}@${f.price} liq`);
  }
});
await ws.connect();

ws.subscribeLiquidations('BTC');
ws.subscribeHip3Liquidations('xyz:TSLA');
```

#### Pending Transactions (mempool)

`mempool` streams signed Hyperliquid transactions (orders, cancels, modifies, TWAPs, leverage changes, transfers and every other action type) as our Hyperliquid node receives them from its peers, before they are included in a block. It covers every Hyperliquid product: perps, HIP-3, HIP-4 and spot.

- Live only: there is no replay, no history and no REST route. Pending transactions are not stored.
- Pending is not executed: a transaction seen here can still be rejected, expire or never land.
- The same signed action can occasionally arrive twice; deduplicate on `signature` if needed.
- Served on `wss://stream.0xarchive.io/ws` (`STREAM_WS_URL`) only, with the same API key and protocol as the default endpoint. A client on the default endpoint refuses the subscription before sending.
- Included with the Pro, Scale and Enterprise plans; on other plans the server answers `forbidden`. Each data message counts like any other WebSocket message.

```typescript
import { OxArchiveWs, STREAM_WS_URL } from '@0xarchive/sdk';

const ws = new OxArchiveWs({ apiKey: '0xa_your_api_key', wsUrl: STREAM_WS_URL });

ws.onMempool((symbol, items) => {
  for (const item of items) {
    console.log(item.received_at, item.action.type, item.symbols, item.nonce);
  }
});
ws.onServerError((error) => console.error(error.errorCode, error.message));

await ws.connect();

ws.subscribeMempool('BTC');      // actions that reference BTC
ws.subscribeMempool('xyz:TSLA'); // HIP-3; spot is HYPE-USDC, HIP-4 is #<coin>
// ws.subscribeMempool();        // every pending transaction our Hyperliquid node receives
```

`mempool` is the one channel whose symbol is optional. Leave it out for every pending transaction our Hyperliquid node receives: the unfiltered stream is several megabytes per second before compression, and unfiltered subscriptions share a server-wide capacity limit, which does not apply to symbol subscriptions. When that capacity is reached the server answers `rate_limited`; subscribe with a symbol, or try again later. A symbol subscription receives every action whose asset ids include that market, whole, so an order batch touching BTC and ETH reaches both BTC and ETH subscribers. An unknown symbol gets `invalid_symbol`. In Node.js the client connects with the `ws` package, which negotiates compression (permessage-deflate), as browsers do.

Each message holds the transactions of one batch our node received from a peer, as `MempoolItem` rows (`WsMempoolData` is the whole message):

| Field | Meaning |
|-------|---------|
| `received_at`, `received_at_ms` | When our node received the transaction: RFC 3339 UTC with nanosecond precision, and Unix milliseconds. Not a block time. |
| `symbols` | The markets the action's asset ids reference, in canonical spelling and first-seen order, without repeats. Empty for actions with no market, such as transfers. |
| `action` | The action exactly as signed, in Hyperliquid's exchange-action format: asset ids (`a`, `asset`), not symbols, and prices and sizes as strings. `action.type` names it (`order`, `cancel`, `modify`, `twapOrder`, `updateLeverage`, `usdSend` and others); Hyperliquid adds types over time. |
| `nonce` | The action's nonce |
| `vault_address` | The vault or subaccount the action acts for, or null |
| `expires_after_ms` | The action's `expiresAfter` (Unix milliseconds), or null |
| `signature` | `{ r, s, v }`. The signer can be recovered from it and `action`; the signer's address is not included. |

#### Lighter Channels

| Channel | Description | Requires Coin | Live Subscription | Historical Replay | Current Data Path |
|---------|-------------|---------------|-------------------|-------------------|-------------------|
| `lighter_orderbook` | Lighter L2 order book (top 20 levels per side when live) | Yes | Yes | Yes | Live subscription or Lighter REST |
| `lighter_trades` | Lighter trade/fill updates | Yes | Yes | Yes | Live subscription or Lighter REST |
| `lighter_candles` | Lighter OHLCV candle data | Yes | No | Yes | Lighter REST |
| `lighter_open_interest` | Lighter open interest and market context | Yes | Yes | Yes | Live subscription or Lighter REST |
| `lighter_funding` | Lighter funding rate and market context | Yes | Yes | Yes | Live subscription or Lighter REST |
| `lighter_l3_orderbook` | Lighter L3 order-level orderbook | Yes | No | Yes | Lighter REST |

Historical Lighter data is available through REST, WebSocket replay, or exports. Replayed rows use the live payload shapes described below: a book is a `LighterLiveOrderbook`, a trade is an array holding one `LighterLiveTrade` leg (with `fee` and `closed_pnl` filled from the reconciled record where Lighter reports them), and open interest and funding are a `LighterLiveStats`. A tick-granularity replay's checkpoint reaches `onHistoricalTickData()` as an `OrderBook`.

#### Live Lighter Channels

Live Lighter data uses the same subscribe, ack, and `data` envelope as Hyperliquid live data, and the live payloads use Hyperliquid-style shapes. It is available on every plan (from November 23, 2026, after an account's first 30 days, live streams need Build; see [Free Plan](#free-plan)) and is served on `wss://api.0xarchive.io/ws`, the client's default URL. `wss://stream.0xarchive.io/ws` serves only Hyperliquid node-sourced channels and answers a Lighter subscribe with an error that points to `wss://api.0xarchive.io/ws`.

Live Lighter messages are metered per message in the same way as Hyperliquid live data, and the usual plan limits on connections and subscriptions apply, as does the limit of 10 subscribe requests per second per connection. Symbols are the same as `client.lighter.instruments.list()`; they are case-insensitive when you subscribe and the server echoes them uppercase.

```typescript
import { OxArchiveWs } from '@0xarchive/sdk';

const ws = new OxArchiveWs({ apiKey: '0xa_your_api_key' });

// Full top-20 book, as published
ws.onLighterOrderbook((coin, book) => {
  const [bids, asks] = book.levels;
  console.log(`${coin} ${bids[0]?.px} / ${asks[0]?.px} at ${book.time}`);
});

// Trade legs, as published: two legs per trade, sharing tid
ws.onLighterTrades((coin, legs) => {
  const trades = new Set(legs.map((leg) => leg.tid)).size;
  console.log(`${coin}: ${trades} trades`);
});

// lighter_open_interest and lighter_funding carry the same message
ws.onLighterStats((channel, coin, stats) => {
  console.log(`${channel} ${coin}: OI ${stats.ctx.openInterest}, funding ${stats.ctx.funding}`);
});

// Server errors, including lag notices, arrive as { type: 'error' } messages
ws.on('onMessage', (message) => {
  if (message.type === 'error') console.warn(message.message);
});

await ws.connect();

ws.subscribeLighter('orderbook', 'BTC');                       // one book a second
ws.subscribeLighter('orderbook', 'ETH', { intervalMs: 250 });  // at most one book every 250 ms
ws.subscribeLighter('trades', 'BTC');
ws.subscribeLighter('open_interest', 'BTC');
ws.subscribeLighter('funding', 'BTC');

// Equivalent generic form; intervalMs is sent on the wire as interval_ms
ws.subscribe('lighter_orderbook', 'SOL', { intervalMs: 500 });

ws.unsubscribeLighter('trades', 'BTC');
```

While an `onLighterOrderbook` or `onLighterTrades` handler is registered, Lighter books or trades go only to that handler, so Lighter `BTC` is not mixed with Hyperliquid `BTC` in `onOrderbook` or `onTrades`. Without one, `onOrderbook` and `onTrades` receive live Lighter data converted to the SDK `OrderBook` and `Trade` types; each converted Lighter trade is one leg and carries its Lighter account index in `accountIndex`.

**`lighter_orderbook`** (`LighterLiveOrderbook`), shown truncated to two levels per side:

```json
{"coin":"BTC","time":1790294171459,"levels":[[{"px":"84368.7","sz":"0.00020","n":1},{"px":"84368.6","sz":"0.00020","n":1}],[{"px":"84368.8","sz":"0.05720","n":1},{"px":"84368.9","sz":"0.14223","n":1}]]}
```

- `levels[0]` holds bids, best (highest) first; `levels[1]` holds asks, best (lowest) first; up to 20 levels per side.
- Every message is a full book, not a diff. `time` is Lighter's book update time in milliseconds.
- `px` and `sz` are decimal strings exactly as Lighter publishes them. `n` is always 1 because Lighter does not publish per-level order counts.
- The newest book is sent at most once per interval: one second by default, or `intervalMs` from 100 to 5000 (inclusive). Each book sent is one metered message. `intervalMs` is accepted only on the book channels (`lighter_orderbook`, and `rh_lighter_orderbook` on Robinhood Chain), and the SDK throws before sending when it is used on another channel or is out of range.
- On subscribe, the current book is sent immediately when one is available. Illiquid markets can go minutes without a change.

**`lighter_trades`** (`LighterLiveTrade[]`)

```json
[{"coin":"BTC","side":"A","px":"84367.9","sz":"0.00003","time":1790294182211,"hash":"0000001dc8774b28000001a0d5d94943000000000000000000000000000000000000000000000000","tid":31944180930,"oid":562953419896990,"crossed":false,"dir":null,"fee":null,"fee_token":null,"closed_pnl":null,"start_position":"109.79011","users":["281474976623827"]},
 {"coin":"BTC","side":"B","px":"84367.9","sz":"0.00003","time":1790294182211,"hash":"0000001dc8774b28000001a0d5d94943000000000000000000000000000000000000000000000000","tid":31944180930,"oid":844421425107071,"crossed":true,"dir":null,"fee":null,"fee_token":null,"closed_pnl":null,"start_position":"0.03940","users":["713845"]}]
```

- Each trade arrives as two legs, one per side, with the same `tid`. Count trades by distinct `tid`, not by array length, and compute volume as the sum of `sz` over one leg per `tid`.
- `side` is `"A"` for the ask side and `"B"` for the bid side. `crossed: true` marks the taker leg. `users` holds that side's Lighter account index as a string, `oid` is that side's order id, and `start_position` is that account's signed position before the trade. `hash` is the Lighter transaction hash and `time` is in milliseconds.
- `fee`, `fee_token`, `closed_pnl`, and `dir` are always `null` in live messages because Lighter's live stream does not carry them.
- Live trades are delivered as they happen, typically batched within about 100 ms, and are preliminary. The finalized record, with fields the live stream does not carry such as fees, is served by `client.lighter.trades.history()` (`GET /v1/lighter/trades/{symbol}`), which returns only reconciled trades (see `meta.finalizedThrough`). `client.lighter.trades.recent()` serves the preliminary tier.

**`lighter_open_interest` and `lighter_funding`** (`LighterLiveStats`)

Both channels carry the same message:

```json
{"coin":"BTC","ctx":{"openInterest":"172706178.266310","funding":"0.000012","premium":"-0.000327","markPx":"84363.5","oraclePx":"84397.0","midPx":"84368.8","dayNtlVlm":"908611371.550746","dayBaseVlm":"10808.97087","prevDayPx":"84285.9","impactPxs":null}}
```

- `openInterest` is Lighter's reported open interest, the same value as `open_interest` from `GET /v1/lighter/openinterest/{symbol}/current`.
- `funding` is Lighter's current funding rate as a fraction, the same as the REST `funding_rate` (Lighter publishes percent, which is divided by 100). `premium` is also a fraction.
- `markPx` is the mark price, `oraclePx` is Lighter's index price, and `midPx` is the mid price. `dayNtlVlm` is 24h quote volume and `dayBaseVlm` is 24h base volume. `prevDayPx` is derived from the last trade price and Lighter's 24h percent change. `impactPxs` is always `null` because Lighter has no impact prices.
- Updates arrive as Lighter publishes them, about once per second per market. On subscribe, the latest values are sent immediately when available.

**Falling behind.** A client that falls behind `lighter_trades`, `lighter_open_interest`, or `lighter_funding` receives an error message with `errorCode` `slow_consumer`, such as `Dropped ~N live lighter_trades messages for BTC: your connection fell behind the Lighter stream, and those trades were not delivered.` If the lag persists, the server stops that subscription with `Stopped the lighter_trades stream for BTC: your connection is too slow to keep up. Re-subscribe to resume.` `lighter_orderbook` sends the newest book at each interval and never sends an older book after a newer one.

**Replay uses the same shapes.** All six Lighter channels support replay. `historical_data` rows for `lighter_orderbook`, `lighter_open_interest` and `lighter_funding` have the live shapes above, and a `lighter_trades` row is an array holding one leg; replayed legs carry `fee` and `closed_pnl` from the reconciled record where Lighter reports them.

#### Lighter on Robinhood Chain Channels

The Robinhood Chain deployment of Lighter has its own channels. Live payloads and replay rows have exactly the same shapes as the mainnet live payloads above (`LighterLiveOrderbook`, `LighterLiveTrade`, `LighterLiveStats`).

| Channel | Description | Live Subscription | Historical Replay |
|---------|-------------|-------------------|-------------------|
| `rh_lighter_orderbook` | L2 order book (top 20 levels per side when live); `intervalMs` 100 to 5000, default one book a second | Yes | Yes, from 2026-08-22 18:43 UTC |
| `rh_lighter_trades` | Trade legs, two per trade sharing `tid` | Yes | Yes, from 2026-06-26 20:10:26 UTC |
| `rh_lighter_open_interest` | Open interest and market context (perpetuals) | Yes | Yes, from 2026-08-22 18:43 UTC |
| `rh_lighter_funding` | Funding rate and market context (perpetuals) | Yes | Yes, from 2026-08-22 18:43 UTC |
| `rh_lighter_candles` | OHLCV candles | No | Yes, from 2026-06-26 20:10 UTC |

Live Robinhood Chain data is served on `wss://api.0xarchive.io/ws` (the client default), not on `wss://stream.0xarchive.io/ws`. Symbols match `client.rhLighter.instruments.list()`: perpetuals such as `BTC` and spot markets such as `AAPL-USDG`. They are case-insensitive, and the server echoes them uppercase.

```typescript
import { OxArchiveWs } from '@0xarchive/sdk';

const ws = new OxArchiveWs({ apiKey: '0xa_your_api_key' });

// Dedicated handlers keep Robinhood Chain data apart from mainnet Lighter and Hyperliquid
ws.onRhLighterOrderbook((coin, book) => console.log(coin, book.levels[0][0]?.px));
ws.onRhLighterTrades((coin, legs) => console.log(coin, new Set(legs.map((leg) => leg.tid)).size, 'trades'));
ws.onRhLighterStats((channel, coin, stats) => console.log(channel, coin, stats.ctx.openInterest));

await ws.connect();

ws.subscribeRhLighter('orderbook', 'BTC', { intervalMs: 500 });
ws.subscribeRhLighter('trades', 'AAPL-USDG');
ws.subscribeRhLighter('open_interest', 'BTC');
ws.subscribe('rh_lighter_funding', 'BTC'); // generic form

// Replay the last hour of trades
ws.replay('rh_lighter_trades', 'BTC', { start: Date.now() - 3600000, end: Date.now(), speed: 10 });
```

While an `onRhLighterOrderbook` or `onRhLighterTrades` handler is registered, Robinhood Chain books or trades go only to that handler. Without one, `onOrderbook` and `onTrades` receive them converted to `OrderBook` and `Trade`, exactly as for mainnet Lighter. `intervalMs` is accepted on `rh_lighter_orderbook` only, and the SDK throws before sending when it is used on another channel or is out of range. `rh_lighter_candles` is replay-only and throws on `subscribe()`. Live trades are preliminary; the reconciled record is `client.rhLighter.trades.history()`. A multi-channel replay cannot mix Robinhood Chain channels with mainnet Lighter channels.

#### Candle Replay

```typescript
// Replay candles at 10x speed
ws.replay('candles', 'BTC', {
  start: Date.now() - 86400000,
  end: Date.now(),
  speed: 10,
  interval: '15m'  // 1m, 5m, 15m, 30m, 1h, 4h, 1d, 1w
});

// Lighter candles (replay only; use REST for current data)
ws.replay('lighter_candles', 'BTC', {
  start: Date.now() - 86400000,
  end: Date.now(),
  speed: 10,
  interval: '5m'
});
```

#### HIP-3 Replay

```typescript
// Replay HIP-3 orderbook at 50x speed
ws.replay('hip3_orderbook', 'xyz:SP500', {
  start: Date.now() - 3600000,
  end: Date.now(),
  speed: 50,
});

// HIP-3 candles
ws.replay('hip3_candles', 'xyz:SP500', {
  start: Date.now() - 86400000,
  end: Date.now(),
  speed: 100,
  interval: '1h'
});
```

### Multi-Channel Replay

Replay multiple data channels simultaneously with synchronized timing. Data from all channels is interleaved chronologically. Before the timeline begins, `replay_snapshot` messages provide the initial state for each channel at the start timestamp.

```typescript
const ws = new OxArchiveWs({ apiKey: 'ox_...' });
await ws.connect();

// Handle initial snapshots (sent before timeline data)
ws.onReplaySnapshot((channel, coin, timestamp, data) => {
  console.log(`Initial ${channel} state at ${new Date(timestamp).toISOString()}`);
  if (channel === 'orderbook') {
    currentOrderbook = data;
  } else if (channel === 'funding') {
    currentFundingRate = data;
  } else if (channel === 'open_interest') {
    currentOI = data;
  }
});

// Handle interleaved historical data
ws.onHistoricalData((coin, timestamp, data) => {
  // The `channel` field on the raw message indicates which channel
  // this data point belongs to
  console.log(`${new Date(timestamp).toISOString()}: data received`);
});

ws.onReplayComplete((channel, coin, count) => {
  console.log(`Replay complete: ${count} records`);
});

// Start multi-channel replay
ws.multiReplay(['orderbook', 'trades', 'funding'], 'BTC', {
  start: Date.now() - 86400000,
  end: Date.now(),
  speed: 10
});

// Playback controls work the same as single-channel
ws.replayPause();
ws.replayResume();
ws.replaySeek(Date.now() - 3600000);
ws.replayStop();
```

**Channels available for multi-channel replay:** Timed replay channels from the same family can be combined in a single multi-channel replay (Hyperliquid, HIP-3, HIP-4, Lighter mainnet, or Lighter on Robinhood Chain). Bulk replay (every L4 channel and the full-depth channels) is single-channel, and the SDK refuses a bulk channel in `multiReplay()` before sending.

### WebSocket Connection States

```typescript
ws.getState(); // 'disconnected' | 'connecting' | 'connected' | 'reconnecting'
ws.isConnected(); // boolean
```

## Timestamp Formats

The SDK accepts timestamps as Unix milliseconds, ISO 8601 strings, or Date objects, and sends them as Unix milliseconds. A time without a time zone is UTC: `'2026-10-01'` is midnight UTC and `'2026-10-01T12:00:00'` is noon UTC on every machine, whatever its local time zone (`Date.parse` alone would read the second as local time). A `Z` or `+hh:mm` offset is honored.

```typescript
// Unix milliseconds (recommended)
client.hyperliquid.orderbook.history('BTC', {
  start: Date.now() - 86400000,
  end: Date.now()
});

// ISO 8601 strings (a time without an offset is UTC)
const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10); // 'YYYY-MM-DD'
client.hyperliquid.orderbook.history('BTC', {
  start: yesterday,              // midnight UTC
  end: `${yesterday}T12:00:00`   // noon UTC
});

// Date objects (converted automatically)
client.hyperliquid.orderbook.history('BTC', {
  start: new Date(Date.now() - 86400000),
  end: new Date()
});

// WebSocket replay also accepts both
ws.replay('orderbook', 'BTC', {
  start: Date.now() - 3600000,
  end: Date.now(),
  speed: 10
});
```

In responses, record times are RFC 3339 UTC strings with millisecond precision (`'2026-09-29T14:00:00.000Z'`). Where a record also carries the instant as a number, the field ends in `Ms` and holds Unix milliseconds: for example `timestamp` and `timestampMs` on CVD buckets, HIP-3 oracle reads, Lighter and Robinhood Chain liquidations and liquidation volume, and resting orders in an L4 snapshot, and `snapshotTs` and `snapshotTsMs` on liquidation levels and trigger-levels history.

```typescript
const page = await client.hyperliquid.cvd.history('BTC', { interval: '1h' });
const bucket = page.data[0];
console.log(bucket.timestamp, bucket.timestampMs); // '2026-09-29T13:00:00.000Z', 1790686800000
```

## Error Handling

Every failed request throws `OxArchiveError`. Branch on `errorCode`, the API's stable code, rather than on the message text.

| Field | Meaning |
| --- | --- |
| `errorCode` | Stable code from the API (`error_code`), typed as `ErrorCode` |
| `status` (also `code`) | HTTP status |
| `requestId` | Request id to quote to support |
| `param` | The parameter that was refused, when the API names one |
| `validValues` | Values that parameter accepts, when the API lists them |
| `body` | The whole error body, for anything else (for example `availableOn` on `unsupported_for_venue`) |

```typescript
import { OxArchive, OxArchiveError, ERROR_CODES, type ErrorCode } from '@0xarchive/sdk';

try {
  await client.hyperliquid.candles.history('BTC', { start, end, interval: '7m' as any });
} catch (error) {
  if (error instanceof OxArchiveError) {
    console.error(`${error.status} ${error.errorCode}: ${error.message} (request ${error.requestId})`);
    if (error.errorCode === 'invalid_interval') {
      console.error(`${error.param} accepts ${error.validValues?.join(', ')}`);
    }
  }
}
```

The codes (`ERROR_CODES`):

| Code | When |
| --- | --- |
| `invalid_parameter` | A parameter failed to parse or validate |
| `invalid_symbol` | The symbol is not listed on this venue |
| `invalid_interval` | The interval is not one this route accepts |
| `invalid_cursor` | The cursor is malformed, stale, or was issued for other filters |
| `invalid_time_range` | `start` is after `end`, or a time could not be parsed |
| `range_before_coverage` | The whole range ends before the dataset's first served instant |
| `historical_range_exceeded` | The requested span exceeds your plan's per-request limit |
| `historical_depth_exceeded` | The request reaches further back than your plan's history window |
| `unsupported_for_venue` | The datatype, or the WebSocket mode, is not offered on this venue; the message names where it is |
| `route_not_found` | No route matches the path |
| `not_found` | The route exists but the resource id does not |
| `unauthorized`, `forbidden` | The API key is missing or invalid, or not allowed this request. `forbidden` is also the plan refusal (`PlanRequiredError`), including, on Free, today's data |
| `insufficient_credits` | Monthly credits are spent |
| `rate_limited` | Too many requests, or too many subscribe operations |
| `conflict` | The request conflicts with current state (for example a replay already running) |
| `upstream_unavailable` | A dependency is unavailable; retry later |
| `internal_error` | An unexpected server error |
| `slow_consumer` | WebSocket only: the connection fell behind a stream and messages were dropped; re-subscribe, or restart the replay, to resync |
| `endpoint_unsupported` | WebSocket only: this endpoint does not serve the channel or operation; the message names the endpoint that does |
| `positions_unavailable`, `api_key_limit_reached`, `oauth_not_permitted` | Route-specific codes |

A plan refusal is thrown as `PlanRequiredError`, a subclass of `OxArchiveError`: HTTP 403, `errorCode` `forbidden`, with `datatype`, `requiredPlans` and `upgradeUrl`. Trade intent, USDC flows, breadth above the n-day moving average, positioning and the momentum factor are included with the Build, Pro, Scale and Enterprise plans.

```typescript
import { PlanRequiredError } from '@0xarchive/sdk';

try {
  await client.hyperliquid.usdcFlows.history();
} catch (error) {
  if (error instanceof PlanRequiredError) {
    console.error(`${error.datatype} needs ${error.requiredPlans.join(', ')}: ${error.upgradeUrl}`);
  }
}
```

From November 23, 2026, `PlanRequiredError` is also thrown when a Free account past its first 30 days asks for today's data (see [Free Plan](#free-plan)). The request is not charged. `datatype` is then undefined, `requiredPlans` is `['build', 'pro', 'scale', 'enterprise']`, and `body` carries `reason` and `dataEndsOn`:

```typescript
try {
  await client.hyperliquid.orderbook.get('BTC');
} catch (error) {
  if (error instanceof PlanRequiredError && error.body?.reason === 'today_needs_build') {
    console.error(`Free data ends on ${error.body.dataEndsOn} (UTC). Build: ${error.upgradeUrl}`);
  }
}
```

Some refusals also carry the following fields on `OxArchiveError`. Each is `undefined` when the API did not send it:

- `minimumPlan`: the lowest plan that removes a Free limit.
- `earliestStartMs`: the earliest start your history window allowed when the request was refused (Unix ms); retry with it within a few minutes and do not store it.
- `latestEndMs`: the latest time Free serves (Unix ms).
- `maxRangeMs`: the longest time range your plan allows in one request (ms); a route can have a lower limit.
- `retryQuery`: time parameters to use in place of yours; drop any cursor.
- `hint`: a suggestion sent with some `rate_limited` errors.
- `dataCatalogUrl`: where to get a bulk export, sent with `hint`.
- `reason`: why the request was refused. `missing_credentials` means it was sent without an API key; `signupUrl` and `docsUrl` then say where to get a free one and how to send it.

`errorCode` is typed as `ErrorCode | string`, because a route can also send its own code, such as `snapshot_advanced` from a positions cursor whose snapshot was replaced. Errors raised before a response arrives (a timeout, a network failure) have no `errorCode`.

WebSocket `{"type":"error"}` messages carry the same codes; see [WebSocket errors](#websocket-errors).

## TypeScript Support

Full TypeScript support with exported types:

```typescript
import type {
  OrderBook,
  PriceLevel,
  Trade,
  Candle,
  Instrument,
  LighterInstrument,
  Hip3Instrument,
  LighterGranularity,
  FundingRate,
  OpenInterest,
  Liquidation,
  LiquidationVolume,
  LighterLiquidation,
  LighterLiquidationVolume,
  CoinFreshness,
  CoinSummary,
  PriceSnapshot,
  CursorResponse,
  ApiMeta,
  // API contract
  ErrorCode,
  Venue,
  Capability,
  TradeSideFilter,
  L4OrderBookSnapshot,
  // Account positions
  Position,
  PositionChange,
  FundingPayment,
  MarketPosition,
  AccountSummary,
  MarketPositionsSummary,
  WalletPositions,
  PositionsResponse,
  LighterL1Accounts,
  // CVD, HIP-3 oracle, HIP-4 questions, wallet classification, symbols
  CvdBucket,
  Hip3OracleDiscoveryBounds,
  Hip3OracleExternalPrice,
  Hip4Question,
  WalletClassification,
  SymbolEntry,
  SymbolExchange,
  SymbolsListParams,
  // Trade intent, USDC flows, moving-average breadth, positioning
  TradeIntentBucket,
  UsdcFlowEvent,
  UsdcFlowVolumeBucket,
  BreadthMaReading,
  PositioningReading,
  // The momentum factor
  MomentumScore,
  MomentumReturn,
  MomentumHolding,
  // Sports odds
  SportsLeague,
  SportsVenue,
  SportsVenueCoverage,
  SportsEvent,
  SportsEventDetail,
  SportsOdds,
  SportsVenueOdds,
  SportsMarketLine,
  SportsOutcome,
  SportsOddsHistoryRow,
  SportsResponse,
  // Webhooks
  WebhookEvent,
  WebhookEndpoint,
  WebhookSubscription,
  WebhookSubscriptionConfig,
  WebhookCondition,
  WebhookDelivery,
  WebhookEventTypeDeclaration,
  WebhookLimits,
  WebhookEstimateResult,
  WebhookDryRunResult,
  WebhookWatchedAddress,
  WsOptions,
  WsChannel,
  WsConnectionState,
  WsReplaySnapshot,
  WsSubscribeOptions,
  WsL2FullDepthSnapshot,
  WsL2FullDepthBatch,
  WsBulkReplayChannel,
  WsChannelCapability,
  WsError,
  // Live Lighter WebSocket payloads (both deployments)
  LighterLiveOrderbook,
  LighterLiveTrade,
  LighterLiveStats,
  RhLighterLiveChannel,
  // Pending transactions (mempool)
  MempoolItem,
  WsMempoolData,
  // Orderbook reconstruction
  OrderbookDelta,
  TickData,
  ReconstructedOrderBook,
  ReconstructOptions,
  TickHistoryParams,
} from '@0xarchive/sdk';

// Import reconstructor class
import { OrderBookReconstructor } from '@0xarchive/sdk';

// Contract constants and the WebSocket channel table
import { API_VERSION, ERROR_CODES, VENUES, STREAM_WS_URL, WS_CHANNEL_CAPABILITIES } from '@0xarchive/sdk';
```

## Runtime Validation

Enable Zod schema validation for API responses:

```typescript
const client = new OxArchive({
  apiKey: '0xa_your_api_key',
  validate: true  // Enable runtime validation
});
```

When enabled, responses are validated against Zod schemas and throw `OxArchiveError` with status 422 if validation fails.

## Data Catalog

For large-scale data exports (historical order books, trades, and other datasets), use the [Data Catalog](https://www.0xarchive.io/data). It lets you choose markets, datasets, and date ranges, see a live quote, and export zstd-compressed Parquet.

## Links

- [API Docs](https://docs.0xarchive.io)
- [Python SDK](https://pypi.org/project/oxarchive/)
- [Rust SDK](https://crates.io/crates/oxarchive)
- [CLI](https://npmjs.com/package/@0xarchive/cli)
- [MCP Server](https://docs.0xarchive.io/mcp-server)
- [0xArchive agent skills](https://github.com/0xArchiveIO/0xarchive-quant)
- [Examples](https://github.com/0xArchiveIO/examples)

## Requirements

- Node.js 18 or later, or a modern browser with `fetch` and `WebSocket`.
- In Node.js the WebSocket client uses the `ws` package, which is installed with the SDK; in browsers, the built-in `WebSocket`.
- Webhook signature verification uses WebCrypto; on Node.js 18, pass `subtle` as described in [Verifying a delivery](#verifying-a-delivery).

## License

MIT

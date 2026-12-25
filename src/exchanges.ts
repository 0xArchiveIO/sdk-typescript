import { type HttpClient, cursorPage } from './http';
import type {
  ApiResponse,
  CursorResponse,
  CoinFreshness,
  Hip3WalletPerformanceParams,
  Hip4ListQuestionsParams,
  Hip4Question,
  SpotFreshness,
  CoinSummary,
  Hip4OpenInterest,
  PriceSnapshot,
  PriceHistoryParams,
} from './types';
import {
  OrderBookResource,
  TradesResource,
  InstrumentsResource,
  LighterInstrumentsResource,
  Hip3InstrumentsResource,
  Hip4InstrumentsResource,
  Hip4OutcomesResource,
  FundingResource,
  OpenInterestResource,
  Hip4OpenInterestResource,
  CandlesResource,
  LiquidationsResource,
  MarketLiquidationsResource,
  OrdersResource,
  OrderFlowResource,
  OrderHistoryResource,
  L4OrderBookResource,
  L2OrderBookResource,
  L3OrderBookResource,
  SpotPairsResource,
  SpotTwapResource,
  Hip3BreadthResource,
  LighterLiquidationsResource,
  HyperliquidPositionsResource,
  Hip3PositionsResource,
  LighterPositionsResource,
  LighterAccountsResource,
  LighterPerformanceResource,
  CvdResource,
  Hip3OracleResource,
  Hip4QuestionsResource,
  HyperliquidWalletsResource,
  WalletsResource,
  TradeIntentResource,
  UsdcFlowsResource,
  BreadthMaResource,
  PositioningResource,
  FactorsResource,
  Hip3FilingsResource,
} from './resources';
import {
  CoinFreshnessResponseSchema,
  CoinSummaryResponseSchema,
  PriceSnapshotArrayResponseSchema,
  SpotFreshnessResponseSchema,
} from './schemas';

/**
 * Hyperliquid exchange client
 *
 * Access Hyperliquid market data through the 0xarchive API.
 *
 * @example
 * ```typescript
 * const client = new OxArchive({ apiKey: '...' });
 * const orderbook = await client.hyperliquid.orderbook.get('BTC');
 * const trades = await client.hyperliquid.trades.history('ETH', { start, end });
 * ```
 */
export class HyperliquidClient {
  /**
   * Order book data (L2 snapshots from April 2023)
   */
  public readonly orderbook: OrderBookResource;

  /**
   * Trade/fill history
   */
  public readonly trades: TradesResource;

  /**
   * Trading instruments metadata
   */
  public readonly instruments: InstrumentsResource;

  /**
   * Funding rates
   */
  public readonly funding: FundingResource;

  /**
   * Open interest
   */
  public readonly openInterest: OpenInterestResource;

  /**
   * OHLCV candle data
   */
  public readonly candles: CandlesResource;

  /**
   * Liquidation events (2025-12-22+)
   */
  public readonly liquidations: LiquidationsResource;

  /**
   * Order history, flow, and TP/SL
   */
  public readonly orders: OrdersResource;

  /**
   * L4 order book (snapshots, diffs, history)
   */
  public readonly l4Orderbook: L4OrderBookResource;

  /**
   * L2 full-depth order book (derived from L4)
   */
  public readonly l2Orderbook: L2OrderBookResource;

  /**
   * Account positions: wallet positions (live or as of any instant), hourly
   * history, the position change log, account summaries, wallet funding
   * payments, and market-wide listings. Change log from 2025-05-25; hourly
   * snapshots from 2026-06-07; live about every 5 minutes; funding payments
   * from 2025-09-27 10:00 UTC.
   */
  public readonly positions: HyperliquidPositionsResource;

  /**
   * Cumulative volume delta: taker buy and sell notional per bucket, cursor
   * paged
   */
  public readonly cvd: CvdResource;

  /**
   * Wallet classification: precomputed daily behavioral metrics per wallet
   */
  public readonly wallets: HyperliquidWalletsResource;

  /**
   * Trade intent: each bucket's USD volume by why it traded (new positions,
   * profit taken, stopped out, flips), market makers apart, and the trailing
   * 72-hour winners and losers as aggregates. Hourly intervals from
   * 2025-05-25 15:00 UTC. Build, Pro, Scale and Enterprise plans.
   */
  public readonly tradeIntent: TradeIntentResource;

  /**
   * USDC entering and leaving HyperCore (Arbitrum bridge and HyperEVM): every
   * event, and totals per interval. From 2025-09-27 09:33 UTC. Build, Pro,
   * Scale and Enterprise plans.
   */
  public readonly usdcFlows: UsdcFlowsResource;

  /**
   * Breadth above the n-day moving average (n = 5, 20, 50 or 200; n = 5 from
   * 2025-03-27). Build, Pro, Scale and Enterprise plans.
   */
  public readonly breadthMa: BreadthMaResource;

  /**
   * Positioning: every listed perp's open interest change, taker flow and
   * liquidations over the current 1h, 4h or 24h window. Build, Pro, Scale and
   * Enterprise plans.
   */
  public readonly positioning: PositioningResource;

  /**
   * Factors on core perps: `factors.momentum`, every perp's momentum score at
   * an hour and the long-short factor's returns (from 2025-05-24 01:00 UTC).
   * Build, Pro, Scale and Enterprise plans.
   */
  public readonly factors: FactorsResource;

  /**
   * HIP-3 builder-deployed perpetuals (trades from 2025-10-13)
   */
  public readonly hip3: Hip3Client;

  /**
   * HIP-4 outcome markets (binary YES/NO; from 2026-05-02)
   */
  public readonly hip4: Hip4Client;

  private http: HttpClient;

  /** Aggregate market breadth above the current UTC-session VWAP (core Hyperliquid perps). */
  public readonly breadth: Hip3BreadthResource;

  constructor(http: HttpClient) {
    this.http = http;
    const basePath = '/v1/hyperliquid';
    this.orderbook = new OrderBookResource(http, basePath);
    this.trades = new TradesResource(http, basePath);
    this.instruments = new InstrumentsResource(http, basePath);
    this.funding = new FundingResource(http, basePath);
    this.openInterest = new OpenInterestResource(http, basePath);
    this.candles = new CandlesResource(http, basePath);
    this.liquidations = new LiquidationsResource(http, basePath);
    this.orders = new OrdersResource(http, basePath);
    this.l4Orderbook = new L4OrderBookResource(http, basePath);
    this.l2Orderbook = new L2OrderBookResource(http, basePath);
    this.positions = new HyperliquidPositionsResource(http, basePath);
    this.cvd = new CvdResource(http, basePath);
    this.wallets = new HyperliquidWalletsResource(http, basePath);
    this.breadth = new Hip3BreadthResource(http, basePath);
    this.tradeIntent = new TradeIntentResource(http, basePath);
    this.usdcFlows = new UsdcFlowsResource(http, basePath);
    this.breadthMa = new BreadthMaResource(http, basePath);
    this.positioning = new PositioningResource(http, basePath);
    this.factors = new FactorsResource(http, basePath);
    this.hip3 = new Hip3Client(http);
    this.hip4 = new Hip4Client(http);
  }

  /**
   * Get per-symbol data freshness across all data types
   *
   * @param symbol - The symbol (e.g., 'BTC', 'ETH')
   * @returns Per-symbol freshness with last_updated and lag_ms for each data type
   */
  async freshness(symbol: string): Promise<CoinFreshness> {
    const response = await this.http.get<ApiResponse<CoinFreshness>>(
      `/v1/hyperliquid/freshness/${symbol.toUpperCase()}`,
      undefined,
      this.http.validationEnabled ? CoinFreshnessResponseSchema as any : undefined
    );
    return response.data;
  }

  /**
   * Get combined market summary (price, funding, OI, volume, liquidations) in one call
   *
   * @param symbol - The symbol (e.g., 'BTC', 'ETH')
   * @returns Combined market summary
   */
  async summary(symbol: string): Promise<CoinSummary> {
    const response = await this.http.get<ApiResponse<CoinSummary>>(
      `/v1/hyperliquid/summary/${symbol.toUpperCase()}`,
      undefined,
      this.http.validationEnabled ? CoinSummaryResponseSchema as any : undefined
    );
    return response.data;
  }

  /**
   * Get mark/oracle/mid price history (projected from OI data)
   *
   * @param symbol - The symbol (e.g., 'BTC', 'ETH')
   * @param params - Time range, cursor, and interval parameters
   * @returns CursorResponse with price snapshots
   */
  async priceHistory(symbol: string, params: PriceHistoryParams): Promise<CursorResponse<PriceSnapshot[]>> {
    const response = await this.http.get<ApiResponse<PriceSnapshot[]>>(
      `/v1/hyperliquid/prices/${symbol.toUpperCase()}`,
      params as unknown as Record<string, unknown>,
      this.http.validationEnabled ? PriceSnapshotArrayResponseSchema as any : undefined
    );
    return cursorPage(response);
  }
}

/**
 * HIP-3 builder-deployed perpetuals client
 *
 * Access Hyperliquid HIP-3 builder perps data through the 0xarchive API.
 * Coverage is family- and schema-specific; use the route that matches the
 * dataset being requested.
 *
 * @example
 * ```typescript
 * const client = new OxArchive({ apiKey: '...' });
 * const orderbook = await client.hyperliquid.hip3.orderbook.get('xyz:XYZ100');
 * const trades = await client.hyperliquid.hip3.trades.recent('xyz:XYZ100');
 * ```
 */
export class Hip3Client {
  /**
   * HIP-3 instruments with latest market data
   */
  public readonly instruments: Hip3InstrumentsResource;

  /**
   * Order book snapshots (2026-02-16+)
   */
  public readonly orderbook: OrderBookResource;

  /**
   * Trade/fill history
   */
  public readonly trades: TradesResource;

  /**
   * Funding rates
   */
  public readonly funding: FundingResource;

  /**
   * Open interest
   */
  public readonly openInterest: OpenInterestResource;

  /**
   * OHLCV candle data (up to 10,000 rows per request)
   */
  public readonly candles: CandlesResource;

  /**
   * Liquidation events, volume and levels (no lookup by user on HIP-3)
   */
  public readonly liquidations: MarketLiquidationsResource;

  /**
   * Order history, flow, TP/SL and trigger levels
   */
  public readonly orders: OrdersResource;

  /**
   * L4 order book (snapshots, diffs, history)
   */
  public readonly l4Orderbook: L4OrderBookResource;

  /**
   * L2 full-depth order book (derived from L4)
   */
  public readonly l2Orderbook: L2OrderBookResource;

  /** Aggregate market breadth above the current UTC-session VWAP. */
  public readonly breadth: Hip3BreadthResource;

  /**
   * Account positions, with an optional `dex` filter. Change log from
   * 2025-10-13; hourly snapshots from 2026-06-07; live about every 5 minutes;
   * wallet funding payments from 2025-10-13 13:00 UTC.
   */
  public readonly positions: Hip3PositionsResource;

  /**
   * Cumulative volume delta: taker buy and sell notional per bucket, cursor
   * paged
   */
  public readonly cvd: CvdResource;

  /** Oracle reads: deployer-pushed external price and discovery bounds. */
  public readonly oracle: Hip3OracleResource;

  /**
   * Wallet classification: precomputed daily behavioral metrics per wallet
   */
  public readonly wallets: WalletsResource<Hip3WalletPerformanceParams>;

  /**
   * Trade intent: each bucket's USD volume by why it traded, market makers
   * apart, and the trailing 72-hour winners and losers as aggregates. Hourly
   * intervals from 2025-10-13 12:00 UTC. Build, Pro, Scale and Enterprise
   * plans.
   */
  public readonly tradeIntent: TradeIntentResource;

  /**
   * Breadth above the n-day moving average for HIP-3 perps (n = 5, 20, 50 or
   * 200; n = 5 from 2025-12-27). Build, Pro, Scale and Enterprise plans.
   */
  public readonly breadthMa: BreadthMaResource;

  /**
   * Positioning: every listed HIP-3 perp's open interest change, taker flow
   * and liquidations over the current 1h, 4h or 24h window. Build, Pro, Scale
   * and Enterprise plans.
   */
  public readonly positioning: PositioningResource;

  /**
   * SEC EDGAR filings of companies with a HIP-3 market, each with every one
   * of the company's perps and its reaction: the book's mid at acceptance and
   * at +5 minutes, +1 hour, +24 hours and the next 09:30 ET open. From
   * 2026-02-16 16:57 UTC. Source: SEC EDGAR. Build, Pro, Scale and
   * Enterprise plans.
   */
  public readonly filings: Hip3FilingsResource;

  private http: HttpClient;

  constructor(http: HttpClient) {
    this.http = http;
    const basePath = '/v1/hyperliquid/hip3';
    // HIP-3 coins use case-sensitive symbols like 'xyz:XYZ100'; do not uppercase
    const coinTransform = (c: string) => c;
    this.instruments = new Hip3InstrumentsResource(http, basePath, coinTransform);
    this.orderbook = new OrderBookResource(http, basePath, coinTransform);
    this.trades = new TradesResource(http, basePath, coinTransform);
    this.funding = new FundingResource(http, basePath, coinTransform);
    this.openInterest = new OpenInterestResource(http, basePath, coinTransform);
    this.candles = new CandlesResource(http, basePath, coinTransform, 10_000);
    this.liquidations = new MarketLiquidationsResource(http, basePath, coinTransform);
    this.orders = new OrdersResource(http, basePath, coinTransform);
    this.l4Orderbook = new L4OrderBookResource(http, basePath, coinTransform);
    this.l2Orderbook = new L2OrderBookResource(http, basePath, coinTransform);
    this.breadth = new Hip3BreadthResource(http, basePath);
    this.positions = new Hip3PositionsResource(http, basePath);
    this.cvd = new CvdResource(http, basePath, coinTransform);
    this.oracle = new Hip3OracleResource(http, basePath);
    this.wallets = new WalletsResource<Hip3WalletPerformanceParams>(http, basePath);
    this.tradeIntent = new TradeIntentResource(http, basePath, coinTransform);
    this.breadthMa = new BreadthMaResource(http, basePath);
    this.positioning = new PositioningResource(http, basePath);
    this.filings = new Hip3FilingsResource(http, basePath);
  }

  /**
   * Get per-symbol data freshness across all data types
   *
   * @param symbol - The symbol (case-sensitive, e.g., 'km:US500')
   * @returns Per-symbol freshness with last_updated and lag_ms for each data type
   */
  async freshness(symbol: string): Promise<CoinFreshness> {
    const response = await this.http.get<ApiResponse<CoinFreshness>>(
      `/v1/hyperliquid/hip3/freshness/${symbol}`,
      undefined,
      this.http.validationEnabled ? CoinFreshnessResponseSchema as any : undefined
    );
    return response.data;
  }

  /**
   * Get combined market summary (price, funding, OI) in one call
   *
   * @param symbol - The symbol (case-sensitive, e.g., 'km:US500')
   * @returns Combined market summary
   */
  async summary(symbol: string): Promise<CoinSummary> {
    const response = await this.http.get<ApiResponse<CoinSummary>>(
      `/v1/hyperliquid/hip3/summary/${symbol}`,
      undefined,
      this.http.validationEnabled ? CoinSummaryResponseSchema as any : undefined
    );
    return response.data;
  }

  /**
   * Get mark/oracle/mid price history (projected from OI data)
   *
   * @param symbol - The symbol (case-sensitive, e.g., 'km:US500')
   * @param params - Time range, cursor, and interval parameters
   * @returns CursorResponse with price snapshots
   */
  async priceHistory(symbol: string, params: PriceHistoryParams): Promise<CursorResponse<PriceSnapshot[]>> {
    const response = await this.http.get<ApiResponse<PriceSnapshot[]>>(
      `/v1/hyperliquid/hip3/prices/${symbol}`,
      params as unknown as Record<string, unknown>,
      this.http.validationEnabled ? PriceSnapshotArrayResponseSchema as any : undefined
    );
    return cursorPage(response);
  }
}

/**
 * HIP-4 outcome-market client
 *
 * Access Hyperliquid HIP-4 binary outcome markets through the 0xarchive API.
 *
 * Coin format: `#<10*outcome_id + side>` (e.g. `#0` is outcome 0 / Yes, `#1` is outcome 0 / No).
 * The backend accepts both the bare numeric form (`0`, `1`) and the on-chain
 * `#`-prefixed form (`#0`, `#1`). The bare numeric form is recommended as the
 * primary path; the SDK URL-encodes `#` to `%23` so the legacy form survives
 * transit.
 *
 * `mark_price` (and `midPrice`) for HIP-4 is an implied probability in [0, 1],
 * not a USD price. HIP-4 markets are fully collateralized so there are no
 * funding rates or liquidations. Candle history and outcome-side open interest
 * are served from 2026-05-02; HIP-4 open interest updates at ~10s.
 *
 * @example
 * ```typescript
 * const client = new OxArchive({ apiKey: '...' });
 *
 * // Bare numeric form is the primary documented path.
 * const orderbook = await client.hyperliquid.hip4.getOrderbook('0');
 * // Legacy `#`-prefixed input remains accepted and is encoded as `%23`.
 * const orderbookLegacy = await client.hyperliquid.hip4.getOrderbook('#0');
 *
 * // Filter outcomes by slug
 * const outcomes = await client.hyperliquid.hip4.listOutcomes({ isSettled: false });
 * const bySlug = await client.hyperliquid.hip4.getOutcomeBySlug('btc-above-78213-may-04-0600');
 * ```
 */
export class Hip4Client {
  /**
   * HIP-4 per-side instruments (one row per `#N`).
   */
  public readonly instruments: Hip4InstrumentsResource;

  /**
   * HIP-4 per-outcome aggregates (one row per outcome). HIP-4-specific, no HIP-3 analog.
   */
  public readonly outcomes: Hip4OutcomesResource;

  /**
   * HIP-4 questions: groupings of binary outcomes under one ballot.
   */
  public readonly questions: Hip4QuestionsResource;

  /**
   * L2 orderbook snapshots.
   */
  public readonly orderbook: OrderBookResource;

  /**
   * Trade/fill history.
   */
  public readonly trades: TradesResource;

  /**
   * Open interest (per side).
   */
  public readonly openInterest: Hip4OpenInterestResource;

  /**
   * OHLCV candle data (served from 2026-05-02; HIP-4 prices are probabilities).
   */
  public readonly candles: CandlesResource;

  /**
   * Order history, flow, and TP/SL (trigger levels are Hyperliquid core and
   * HIP-3 only).
   */
  public readonly orders: OrderFlowResource;

  /**
   * L4 orderbook (snapshots, diffs, history).
   */
  public readonly l4Orderbook: L4OrderBookResource;

  private http: HttpClient;

  constructor(http: HttpClient) {
    this.http = http;
    const basePath = '/v1/hyperliquid/hip4';
    // HIP-4 coins like `#0` contain `#`, which `fetch` (and the WHATWG URL
    // parser underneath it) treats as a URL fragment delimiter. Without
    // encoding, the path `/v1/.../trades/#0/recent` arrives at the server as
    // `/v1/.../trades/` and the rest is silently dropped: the user gets a
    // 404 with an empty body and a confusing `Unexpected end of JSON input`
    // from the JSON parser. Encoding `#` to `%23` makes both the bare form
    // (`'0'`) and the canonical `#`-prefixed form (`'#0'`, the form the API
    // returns in `coin` fields) work. `encodeURIComponent` is a no-op for
    // the bare-numeric form, so this is purely additive.
    const coinTransform = (c: string) => encodeURIComponent(c);
    this.instruments = new Hip4InstrumentsResource(http, basePath, coinTransform);
    this.outcomes = new Hip4OutcomesResource(http, basePath);
    this.questions = new Hip4QuestionsResource(http, basePath);
    this.orderbook = new OrderBookResource(http, basePath, coinTransform);
    this.trades = new TradesResource(http, basePath, coinTransform);
    this.openInterest = new Hip4OpenInterestResource(http, basePath, coinTransform);
    this.candles = new CandlesResource(http, basePath, coinTransform, 1_000);
    this.orders = new OrderFlowResource(http, basePath, coinTransform);
    this.l4Orderbook = new L4OrderBookResource(http, basePath, coinTransform);
  }

  /** @internal Encode a HIP-4 coin for use in URL paths. */
  private encodeCoin(coin: string): string {
    return encodeURIComponent(coin);
  }

  /**
   * List per-outcome aggregates. `aggregatedOi` is omitted on list responses.
   */
  async listOutcomes(params?: import('./types').Hip4ListOutcomesParams): Promise<CursorResponse<import('./types').Hip4OutcomeAggregate[]>> {
    return this.outcomes.list(params);
  }

  /**
   * Get a single outcome aggregate (includes `aggregatedOi`).
   */
  async getOutcome(outcomeId: number | string): Promise<import('./types').Hip4OutcomeAggregate> {
    return this.outcomes.get(outcomeId);
  }

  /**
   * Look up an outcome aggregate by slug. Accepts the per-outcome slug
   * (e.g. `btc-above-78213-may-04-0600`) OR a per-side slug
   * (e.g. `btc-above-78213-yes-may-04-0600`). Includes `aggregatedOi`.
   */
  async getOutcomeBySlug(slug: string): Promise<import('./types').Hip4OutcomeAggregate> {
    return this.outcomes.getBySlug(slug);
  }

  /**
   * List HIP-4 questions (groupings of binary outcomes), one page at a time.
   */
  async listQuestions(params?: Hip4ListQuestionsParams): Promise<CursorResponse<Hip4Question[]>> {
    return this.questions.list(params);
  }

  /**
   * Get one HIP-4 question by id.
   */
  async getQuestion(questionId: number | string): Promise<Hip4Question> {
    return this.questions.get(questionId);
  }

  /**
   * List all per-side instruments (one row per `#N`).
   */
  async getInstruments(): Promise<import('./types').Hip4Outcome[]> {
    return this.instruments.list();
  }

  /**
   * Get a single per-side instrument by coin (e.g. `#0`).
   */
  async getInstrument(coin: string): Promise<import('./types').Hip4Outcome> {
    return this.instruments.get(coin);
  }

  /**
   * Get current L2 orderbook snapshot for a HIP-4 coin.
   * @param coin Coin string with leading `#` (e.g. `#0`).
   */
  async getOrderbook(coin: string, params?: import('./types').GetOrderBookParams) {
    return this.orderbook.get(coin, params);
  }

  /**
   * Get historical L2 orderbook snapshots for a HIP-4 coin.
   */
  async getOrderbookHistory(coin: string, params: import('./types').OrderBookHistoryParams) {
    return this.orderbook.history(coin, params);
  }

  /**
   * Get historical fills for a HIP-4 coin, one page at a time (optional
   * `side: 'buy' | 'sell'`).
   */
  async getTrades(coin: string, params: import('./types').GetTradesCursorParams) {
    return this.trades.list(coin, params);
  }

  /**
   * Get most recent N fills for a HIP-4 coin (latest first). Pass
   * `{ limit, side }` to keep only buys or only sells.
   */
  async getTradesRecent(coin: string, limitOrParams?: number | import('./types').RecentTradesParams) {
    return this.trades.recent(coin, limitOrParams);
  }

  /**
   * Get per-side open interest history for a HIP-4 coin.
   * Note: `markPrice` on the response is an implied probability (0..1), not USD.
   */
  async getOpenInterest(
    coin: string,
    params: import('./types').OpenInterestHistoryParams,
  ): Promise<CursorResponse<Hip4OpenInterest[]>> {
    return this.openInterest.history(coin, params);
  }

  /**
   * Get current per-side open interest for a HIP-4 coin.
   * Note: `markPrice` on the response is an implied probability (0..1), not USD.
   */
  async getOpenInterestCurrent(coin: string): Promise<Hip4OpenInterest> {
    return this.openInterest.current(coin);
  }

  /**
   * Get combined market summary for a HIP-4 coin.
   * @param coin Either bare numeric form (`'0'`) or `#`-prefixed form (`'#0'`). The SDK URL-encodes `#` so both work.
   */
  async getSummary(coin: string): Promise<CoinSummary> {
    const response = await this.http.get<ApiResponse<CoinSummary>>(
      `/v1/hyperliquid/hip4/summary/${this.encodeCoin(coin)}`,
      undefined,
      this.http.validationEnabled ? CoinSummaryResponseSchema as any : undefined
    );
    return response.data;
  }

  /**
   * Get per-symbol data freshness across all HIP-4 data types.
   * @param coin Either bare numeric form (`'0'`) or `#`-prefixed form (`'#0'`). The SDK URL-encodes `#` so both work.
   */
  async getFreshness(coin: string): Promise<CoinFreshness> {
    const response = await this.http.get<ApiResponse<CoinFreshness>>(
      `/v1/hyperliquid/hip4/freshness/${this.encodeCoin(coin)}`,
      undefined,
      this.http.validationEnabled ? CoinFreshnessResponseSchema as any : undefined
    );
    return response.data;
  }

  /**
   * Get mid-price history for a HIP-4 coin.
   * Note: returned `markPrice`/`midPrice` are probabilities (0..1), not USD.
   * @param coin Either bare numeric form (`'0'`) or `#`-prefixed form (`'#0'`). The SDK URL-encodes `#` so both work.
   */
  async getPrices(coin: string, params: PriceHistoryParams): Promise<CursorResponse<PriceSnapshot[]>> {
    const response = await this.http.get<ApiResponse<PriceSnapshot[]>>(
      `/v1/hyperliquid/hip4/prices/${this.encodeCoin(coin)}`,
      params as unknown as Record<string, unknown>,
      this.http.validationEnabled ? PriceSnapshotArrayResponseSchema as any : undefined
    );
    return cursorPage(response);
  }

  /**
   * Get order lifecycle events for a HIP-4 coin.
   */
  async getOrderHistory(coin: string, params: import('./resources/orders').OrderHistoryParams) {
    return this.orders.history(coin, params);
  }

  /**
   * Get time-bucketed order-flow aggregates for a HIP-4 coin.
   */
  async getOrderFlow(coin: string, params: import('./resources/orders').OrderFlowParams) {
    return this.orders.flow(coin, params);
  }

  /**
   * Get TP/SL orders for a HIP-4 coin.
   */
  async getTpsl(coin: string, params: import('./resources/orders').TpslParams) {
    return this.orders.tpsl(coin, params);
  }

  /**
   * Get full L4 reconstruction (current) for a HIP-4 coin.
   */
  async getL4Orderbook(coin: string, params?: import('./resources/l4-orderbook').L4OrderBookParams) {
    return this.l4Orderbook.get(coin, params);
  }

  /**
   * Get L4 diffs (event stream) for a HIP-4 coin.
   */
  async getL4Diffs(coin: string, params: import('./types').CursorPaginationParams) {
    return this.l4Orderbook.diffs(coin, params);
  }

  /**
   * Get L4 checkpoint history for a HIP-4 coin (hard cap limit=10).
   */
  async getL4History(coin: string, params: import('./types').CursorPaginationParams) {
    return this.l4Orderbook.history(coin, params);
  }
}

/**
 * Hyperliquid Spot exchange client.
 *
 * Access Hyperliquid Spot data through the 0xarchive API. Symbols are
 * dashed canonical (`HYPE-USDC`, `PURR-USDC`); the server resolves the
 * dashed form to Hyperliquid's wire formats (`PURR/USDC`, `@107`)
 * internally.
 *
 * Spot has no funding, open interest, or liquidations. Candle history is
 * served through the REST candles route; the SDK does not expose perp-only
 * funding, open-interest, or liquidation resources on the spot client.
 *
 * Coverage:
 * - Candles: from 2025-03-22 10:50 UTC; intervals 1m, 5m, 15m, 30m, 1h,
 *   4h, 1d, and 1w; maximum limit 1000. The API returns numeric-string
 *   cursors; preserve and resend them unchanged.
 * - Trades: from 2025-03-22 10:50:22 UTC.
 * - Order events and L4 diffs: from 2026-03-10 22:00 UTC over REST.
 * - Order book, L4 book, TWAP statuses: from 2026-05-05 (PURR-USDC L4 book from 2026-03-11).
 *   TWAP statuses are served over REST only.
 *
 * @example
 * ```typescript
 * const client = new OxArchive({ apiKey: '0xa_...' });
 *
 * const orderbook = await client.spot.orderbook.get('HYPE-USDC');
 * const recentTrades = await client.spot.trades.recent('HYPE-USDC');
 * const pairs = await client.spot.pairs.list();
 *
 * // L4
 * const l4 = await client.spot.l4Orderbook.get('HYPE-USDC');
 * const diffs = await client.spot.l4Orderbook.diffs('HYPE-USDC', { start, end });
 *
 * // TWAP statuses
 * const byUser = await client.spot.twap.byUser('0xabc...', { start, end });
 * ```
 */
export class SpotClient {
  /** Spot pair metadata (one row per dashed symbol). */
  public readonly pairs: SpotPairsResource;

  /** L2 order book snapshots (from 2026-05-05). */
  public readonly orderbook: OrderBookResource;

  /** Trade history (from 2025-03-22 10:50:22 UTC, live since). */
  public readonly trades: TradesResource;

  /**
   * OHLCV candle history (served from 2025-03-22 10:50 UTC).
   * Spot accepts the shared candle intervals, up to 1000 rows per request,
   * and returns numeric-string pagination cursors that callers should pass
   * through unchanged.
   */
  public readonly candles: CandlesResource;

  /** Order lifecycle history (from 2026-03-10 22:00 UTC). Spot serves order history only. */
  public readonly orders: OrderHistoryResource;

  /** L4 order book: snapshots, diffs, and checkpoint history. */
  public readonly l4Orderbook: L4OrderBookResource;

  /** TWAP statuses by symbol or by user wallet. */
  public readonly twap: SpotTwapResource;

  private http: HttpClient;

  constructor(http: HttpClient) {
    this.http = http;
    const basePath = '/v1/hyperliquid/spot';
    // Spot symbols are dashed canonical (HYPE-USDC). Uppercasing is a no-op
    // for already-canonical input and forgiving for lowercased input.
    const coinTransform = (c: string) => c.toUpperCase();
    this.pairs = new SpotPairsResource(http, basePath, coinTransform);
    this.orderbook = new OrderBookResource(http, basePath, coinTransform);
    this.trades = new TradesResource(http, basePath, coinTransform);
    this.candles = new CandlesResource(http, basePath, coinTransform, 1_000);
    this.orders = new OrderHistoryResource(http, basePath, coinTransform);
    this.l4Orderbook = new L4OrderBookResource(http, basePath, coinTransform);
    this.twap = new SpotTwapResource(http, basePath, coinTransform);
  }

  /**
   * Get per-symbol data freshness across all spot data types: order book,
   * trades, L4 checkpoints and diffs, order lifecycle and TWAP.
   *
   * @param symbol Dashed canonical (e.g. `HYPE-USDC`).
   */
  async freshness(symbol: string): Promise<SpotFreshness> {
    const response = await this.http.get<ApiResponse<SpotFreshness>>(
      `/v1/hyperliquid/spot/freshness/${symbol.toUpperCase()}`,
      undefined,
      this.http.validationEnabled ? SpotFreshnessResponseSchema as any : undefined,
    );
    return response.data;
  }
}

/**
 * Resources shared by both Lighter deployments: mainnet
 * (`client.lighter`, `/v1/lighter`) and Robinhood Chain
 * (`client.rhLighter`, `/v1/rh-lighter`). Lighter symbols are
 * case-insensitive; the SDK sends them uppercase.
 */
export class LighterDeploymentClient {
  /**
   * Order book data (L2 snapshots)
   */
  public readonly orderbook: OrderBookResource;

  /**
   * Trade/fill history (one row per fill; maker/taker context where returned).
   * `history()` (also `list()`) serves reconciled trades up to `meta.finalizedThrough`;
   * `recent()` serves the preliminary tier.
   */
  public readonly trades: TradesResource;

  /**
   * Trading instruments metadata (returns LighterInstrument with fees, min amounts, etc.)
   */
  public readonly instruments: LighterInstrumentsResource;

  /**
   * Funding rates
   */
  public readonly funding: FundingResource;

  /**
   * Open interest
   */
  public readonly openInterest: OpenInterestResource;

  /**
   * OHLCV candle data
   */
  public readonly candles: CandlesResource;

  /**
   * Liquidation trades and liquidation volume (`LighterLiquidation`,
   * `LighterLiquidationVolume`)
   */
  public readonly liquidations: LighterLiquidationsResource;

  /**
   * Account positions by Lighter account index: live about every 2 minutes,
   * hourly snapshots, the position change log, and market-wide listings.
   */
  public readonly positions: LighterPositionsResource;

  protected readonly http: HttpClient;

  /** API path prefix of this deployment. */
  protected readonly basePath: string;

  constructor(http: HttpClient, basePath: string) {
    this.http = http;
    this.basePath = basePath;
    this.orderbook = new OrderBookResource(http, basePath);
    this.trades = new TradesResource(http, basePath);
    this.instruments = new LighterInstrumentsResource(http, basePath);
    this.funding = new FundingResource(http, basePath);
    this.openInterest = new OpenInterestResource(http, basePath);
    this.candles = new CandlesResource(http, basePath);
    this.liquidations = new LighterLiquidationsResource(http, basePath);
    this.positions = new LighterPositionsResource(http, basePath);
  }

  /**
   * Get per-symbol data freshness across all data types
   *
   * @param symbol - The symbol (e.g., 'BTC', 'ETH')
   * @returns Per-symbol freshness with last_updated and lag_ms for each data type
   */
  async freshness(symbol: string): Promise<CoinFreshness> {
    const response = await this.http.get<ApiResponse<CoinFreshness>>(
      `${this.basePath}/freshness/${symbol.toUpperCase()}`,
      undefined,
      this.http.validationEnabled ? CoinFreshnessResponseSchema as any : undefined
    );
    return response.data;
  }

  /**
   * Get combined market summary (price, funding, OI) in one call
   *
   * @param symbol - The symbol (e.g., 'BTC', 'ETH')
   * @returns Combined market summary
   */
  async summary(symbol: string): Promise<CoinSummary> {
    const response = await this.http.get<ApiResponse<CoinSummary>>(
      `${this.basePath}/summary/${symbol.toUpperCase()}`,
      undefined,
      this.http.validationEnabled ? CoinSummaryResponseSchema as any : undefined
    );
    return response.data;
  }

  /**
   * Get mark/oracle price history (projected from OI data)
   *
   * @param symbol - The symbol (e.g., 'BTC', 'ETH')
   * @param params - Time range, cursor, and interval parameters
   * @returns CursorResponse with price snapshots
   */
  async priceHistory(symbol: string, params: PriceHistoryParams): Promise<CursorResponse<PriceSnapshot[]>> {
    const response = await this.http.get<ApiResponse<PriceSnapshot[]>>(
      `${this.basePath}/prices/${symbol.toUpperCase()}`,
      params as unknown as Record<string, unknown>,
      this.http.validationEnabled ? PriceSnapshotArrayResponseSchema as any : undefined
    );
    return cursorPage(response);
  }
}

/**
 * Lighter exchange client (mainnet deployment)
 *
 * Access Lighter market data through the 0xarchive API. The Robinhood
 * Chain deployment of Lighter is `client.rhLighter`. Candles are served from
 * 2025-08-01.
 *
 * @example
 * ```typescript
 * const client = new OxArchive({ apiKey: '...' });
 * const orderbook = await client.lighter.orderbook.get('BTC');
 * const trades = await client.lighter.trades.history('ETH', { start, end });
 * const instruments = await client.lighter.instruments.list();
 * console.log(`ETH taker fee: ${instruments[0].takerFee}`);
 * ```
 */
export class LighterClient extends LighterDeploymentClient {
  /**
   * L3 order book (Lighter only; capped at 250 orders per side)
   */
  public readonly l3Orderbook: L3OrderBookResource;

  /**
   * Account lookup by L1 address (`accounts.byL1()`), mainnet only
   */
  public readonly accounts: LighterAccountsResource;

  constructor(http: HttpClient) {
    const basePath = '/v1/lighter';
    super(http, basePath);
    this.l3Orderbook = new L3OrderBookResource(http, basePath);
    this.accounts = new LighterAccountsResource(http, basePath);
  }
}

/**
 * Lighter on Robinhood Chain client: the second deployment of Lighter
 * (`/v1/rh-lighter`).
 *
 * The same resources as `client.lighter`, except the L3 order book (not
 * captured on this deployment) and the L1 account lookup. Markets are quoted
 * in USDG: perpetuals use uppercase symbols (`BTC`) and spot markets use
 * dashed symbols (`AAPL-USDG`). Funding and open interest are perpetuals only.
 *
 * Coverage: trades and liquidations from 2026-06-26 20:10:26 UTC (venue
 * launch); order book, open interest and funding from 2026-08-22 18:43 UTC;
 * candles from 2026-06-26 20:10 UTC. Trades are reconciled up to
 * `meta.finalizedThrough`, about a day behind; `trades.recent()` serves the
 * preliminary tier, exactly as on mainnet.
 *
 * @example
 * ```typescript
 * const client = new OxArchive({ apiKey: '...' });
 * const instruments = await client.rhLighter.instruments.list();
 * const book = await client.rhLighter.orderbook.get('BTC');
 * const trades = await client.rhLighter.trades.history('AAPL-USDG', { start, end });
 * console.log(trades.meta?.finalizedThrough);
 * ```
 */
export class RhLighterClient extends LighterDeploymentClient {
  /** Account P&L and performance by account index. */
  public readonly accounts: LighterPerformanceResource;

  constructor(http: HttpClient) {
    super(http, '/v1/rh-lighter');
    this.accounts = new LighterPerformanceResource(http, '/v1/rh-lighter');
  }
}

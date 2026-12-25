import type { z } from 'zod';
import { type HttpClient, cursorPage } from '../http';
import type {
  AccountSummary,
  ApiResponse,
  FundingPayment,
  FundingPaymentsParams,
  Hip3FundingPaymentsParams,
  IterateFundingPaymentsParams,
  IterateHip3FundingPaymentsParams,
  Hip3PositionsAccountHistoryParams,
  Hip3PositionsAccountParams,
  Hip3PositionsGetParams,
  Hip3PositionsRangeParams,
  LighterAccountsByL1Params,
  LighterL1Account,
  LighterL1Accounts,
  LighterPositionsBulkParams,
  LighterPositionsMarketParams,
  LighterPositionsMarketSummaryParams,
  LighterPositionsMarketSummaryRangeParams,
  MarketPosition,
  MarketPositionsSummary,
  Position,
  PositionChange,
  PositionsAccountHistoryParams,
  PositionsBulkParams,
  PositionsGetParams,
  PositionsMarketParams,
  PositionsMarketSummaryParams,
  PositionsMarketSummaryRangeParams,
  PositionsRangeParams,
  PositionsResponse,
  PositionsTime,
  WalletPositions,
  WalletWindowParams,
  WalletPerformance,
  WalletPerformanceParams,
  WalletPnlPoint,
  WalletPnlParams,
} from '../types';
import {
  AccountSummaryArrayResponseSchema,
  FundingPaymentArrayResponseSchema,
  LighterL1AccountsResponseSchema,
  MarketPositionArrayResponseSchema,
  MarketPositionsSummaryArrayResponseSchema,
  PositionArrayResponseSchema,
  PositionChangeArrayResponseSchema,
  WalletPositionsResponseSchema,
  WalletPerformanceResponseSchema,
  WalletPnlPointArrayResponseSchema,
} from '../schemas';
import { toUnixMs } from '../time';

const HOUR_MS = 3_600_000;

/** The longest `[start, end)` window the funding payments routes serve in one request. */
const FUNDING_WINDOW_MS = 31 * 86_400_000;

/**
 * A Lighter account index: a non-negative integer. Pass a string or a bigint
 * for indices above `Number.MAX_SAFE_INTEGER`.
 */
export type LighterAccountIndex = number | string | bigint;

type Query = Record<string, unknown>;

/**
 * Convert a positions time value (Unix ms, an ISO 8601 string, or a Date) to
 * integer Unix milliseconds, the only form the positions routes accept. A time
 * without a time zone is UTC.
 *
 * @internal Exported for testing
 */
export function toEpochMs(value: PositionsTime, field: string): number {
  return toUnixMs(value, field);
}

function optionalMs(value: PositionsTime | undefined, field: string): number | undefined {
  return value === undefined || value === null ? undefined : toEpochMs(value, field);
}

export function walletWindow(params?: WalletWindowParams): Query {
  return { start: optionalMs(params?.start, 'start'), end: optionalMs(params?.end, 'end') };
}

function requiredMs(value: PositionsTime | undefined, field: string): number {
  if (value === undefined || value === null) {
    throw new TypeError(`${field} is required`);
  }
  return toEpochMs(value, field);
}

/** Snapshot hours are exact UTC hours; anything else is refused before sending. */
function hourMs(value: PositionsTime, field = 'hour'): number {
  const ms = toEpochMs(value, field);
  if (ms % HOUR_MS !== 0) {
    throw new RangeError(`${field} must be an exact UTC hour (Unix milliseconds divisible by 3600000)`);
  }
  return ms;
}

function accountIndexPath(value: LighterAccountIndex): string {
  let text: string;
  if (typeof value === 'bigint') {
    text = value.toString();
  } else if (typeof value === 'number') {
    text = Number.isSafeInteger(value) ? String(value) : '';
  } else {
    text = String(value).trim();
  }
  if (!/^\d+$/.test(text)) {
    throw new TypeError(
      'accountIndex must be a non-negative integer Lighter account index. ' +
        'Resolve a mainnet L1 address with client.lighter.accounts.byL1().',
    );
  }
  return text;
}

/**
 * Follow `nextCursor` until the last page. Pages can be empty and still carry
 * a cursor (a window with hours that hold no rows), so a short or empty page
 * does not end the walk: `hasMore === false`, a missing cursor or a repeated
 * cursor does.
 */
export async function* followCursor<P, T>(
  fetchPage: (cursor: string | undefined) => Promise<PositionsResponse<P>>,
  rows: (data: P) => T[],
  startCursor?: string,
): AsyncGenerator<T, void, undefined> {
  let cursor = startCursor;
  const seen = new Set<string>();
  for (;;) {
    const page = await fetchPage(cursor);
    for (const row of rows(page.data)) {
      yield row;
    }
    const next = page.nextCursor;
    if (page.hasMore === false || !next || seen.has(next)) {
      return;
    }
    seen.add(next);
    cursor = next;
  }
}

const asRows = <T>(data: T[]): T[] => data;

/** Request plumbing shared by the Hyperliquid and Lighter positions resources. */
export abstract class PositionsRoutes {
  constructor(
    protected readonly http: HttpClient,
    protected readonly basePath: string,
    protected readonly symbolTransform: (symbol: string) => string,
  ) {}

  protected async page<T>(
    path: string,
    query: Query | undefined,
    schema: z.ZodTypeAny,
  ): Promise<PositionsResponse<T>> {
    const response = await this.http.get<ApiResponse<T>>(
      `${this.basePath}${path}`,
      query,
      this.http.validationEnabled ? (schema as unknown as z.ZodType<ApiResponse<T>>) : undefined,
    );
    return { ...cursorPage(response), meta: response.meta };
  }

  protected symbolFilter(symbol: string | undefined): string | undefined {
    return symbol === undefined || symbol === '' ? undefined : this.symbolTransform(symbol);
  }

  /** True only on HIP-3, the one venue that serves the `dex` filter. */
  protected get acceptsDex(): boolean {
    return false;
  }

  /** True only on the Lighter deployments, which list system accounts. */
  protected get acceptsIncludeSystem(): boolean {
    return false;
  }

  /**
   * The `dex` filter, refused before sending on every venue but HIP-3 (the
   * server rejects it there too, rather than ignoring it).
   */
  protected dexParam(dex: unknown): string | undefined {
    if (dex === undefined || dex === null) {
      return undefined;
    }
    if (!this.acceptsDex) {
      throw new TypeError('dex applies to HIP-3 positions only (client.hyperliquid.hip3.positions)');
    }
    if (typeof dex !== 'string') {
      throw new TypeError('dex must be a string');
    }
    return dex === '' ? undefined : dex;
  }

  /** The `includeSystem` flag, refused before sending outside the Lighter deployments. */
  protected includeSystemParam(includeSystem: unknown): boolean | undefined {
    if (includeSystem === undefined || includeSystem === null) {
      return undefined;
    }
    if (!this.acceptsIncludeSystem) {
      throw new TypeError(
        'includeSystem applies to Lighter positions only (client.lighter.positions, client.rhLighter.positions)',
      );
    }
    return Boolean(includeSystem);
  }

  protected getQuery(params: Hip3PositionsGetParams | undefined): Query {
    return {
      timestamp: optionalMs(params?.timestamp, 'timestamp'),
      symbol: this.symbolFilter(params?.symbol),
      dex: this.dexParam(params?.dex),
      cursor: params?.cursor,
      limit: params?.limit,
    };
  }

  protected rangeQuery(params: Hip3PositionsRangeParams): Query {
    return {
      start: requiredMs(params?.start, 'start'),
      end: requiredMs(params?.end, 'end'),
      symbol: this.symbolFilter(params.symbol),
      dex: this.dexParam(params.dex),
      cursor: params.cursor,
      limit: params.limit,
    };
  }

  protected fundingQuery(params: Hip3FundingPaymentsParams | undefined): Query {
    // A funding cursor is bound to the resolved window, and an omitted `end`
    // resolves to a new "now" on every request, so the server would refuse
    // the cursor. Say so before sending.
    if (params?.cursor && (params.end === undefined || params.end === null)) {
      throw new TypeError(
        'end is required with a cursor: a funding payments cursor is bound to its window, ' +
          'so send the same start and end on every page (or use iterateFundingPayments)',
      );
    }
    return {
      start: optionalMs(params?.start, 'start'),
      end: optionalMs(params?.end, 'end'),
      symbol: this.symbolFilter(params?.symbol),
      dex: this.dexParam(params?.dex),
      cursor: params?.cursor,
      limit: params?.limit,
    };
  }

  protected marketQuery(params: LighterPositionsMarketParams | undefined): Query {
    return {
      hour: params?.hour === undefined ? undefined : hourMs(params.hour),
      side: params?.side,
      min_value: params?.minValue,
      include_system: this.includeSystemParam(params?.includeSystem),
      cursor: params?.cursor,
      limit: params?.limit,
    };
  }

  protected summaryQuery(params: LighterPositionsMarketSummaryParams | undefined): Query {
    // A series cursor is bound to the resolved window, and an omitted `end`
    // resolves to a new "now" on every request, so the server would refuse
    // the cursor. Say so before sending.
    if (params?.cursor && (params.end === undefined || params.end === null)) {
      throw new TypeError(
        'end is required with a cursor: a summary cursor is bound to its window, ' +
          'so send the same start and end on every page (or use iterateMarketSummary)',
      );
    }
    return {
      start: optionalMs(params?.start, 'start'),
      end: optionalMs(params?.end, 'end'),
      include_system: this.includeSystemParam(params?.includeSystem),
      cursor: params?.cursor,
      limit: params?.limit,
    };
  }

  protected bulkQuery(params: LighterPositionsBulkParams): Query {
    if (params?.hour === undefined || params?.hour === null) {
      throw new TypeError('hour is required');
    }
    return {
      hour: hourMs(params.hour),
      include_system: this.includeSystemParam(params.includeSystem),
      cursor: params.cursor,
      limit: params.limit,
    };
  }

  protected marketPage(symbol: string, params?: LighterPositionsMarketParams): Promise<PositionsResponse<MarketPosition[]>> {
    return this.page<MarketPosition[]>(
      `/positions/${this.symbolTransform(symbol)}`,
      this.marketQuery(params),
      MarketPositionArrayResponseSchema,
    );
  }

  protected summaryPage(
    symbol: string,
    params?: LighterPositionsMarketSummaryParams,
  ): Promise<PositionsResponse<MarketPositionsSummary[]>> {
    return this.page<MarketPositionsSummary[]>(
      `/positions/${this.symbolTransform(symbol)}/summary`,
      this.summaryQuery(params),
      MarketPositionsSummaryArrayResponseSchema,
    );
  }

  protected bulkPage(params: LighterPositionsBulkParams): Promise<PositionsResponse<MarketPosition[]>> {
    return this.page<MarketPosition[]>('/positions', this.bulkQuery(params), MarketPositionArrayResponseSchema);
  }

  /**
   * Walk an hourly summary series. The window is resolved once and the same
   * explicit `start` and `end` go out on every page, because the server binds
   * each cursor to the window it was issued for.
   */
  protected async *summarySeries(
    symbol: string,
    params: LighterPositionsMarketSummaryParams,
  ): AsyncGenerator<MarketPositionsSummary, void, undefined> {
    const start = requiredMs(params?.start, 'start');
    const end = requiredMs(params?.end, 'end');
    yield* followCursor(
      (cursor) => this.summaryPage(symbol, { ...params, start, end, cursor }),
      asRows,
      params?.cursor,
    );
  }
}

/**
 * Account positions for Hyperliquid core (`client.hyperliquid.positions`).
 * HIP-3 uses {@link Hip3PositionsResource}, which adds the `dex` filter.
 *
 * Wallet routes take a `0x` address. Reads without a `timestamp` serve the
 * latest live snapshot (refreshed about every 5 minutes); an exact hour with a
 * committed snapshot serves that hour; any other instant is reconstructed
 * from the change log. Coverage: the change log from 2025-05-25 on core and
 * 2025-10-13 on HIP-3; hourly snapshots from 2026-06-07; wallet funding
 * payments from 2025-09-27 10:00 UTC on core and 2025-10-13 13:00 UTC on
 * HIP-3.
 *
 * Every method returns `{ data, nextCursor, meta }`. Check `meta.asOf`,
 * `meta.source`, `meta.quality`, `meta.stale`, `meta.builtThrough` and
 * `meta.finalizedThrough` before relying on a read. A 409 with
 * `errorCode === 'snapshot_advanced'` means a market cursor's snapshot was
 * replaced: restart without a cursor.
 *
 * @example
 * ```typescript
 * const { data, meta } = await client.hyperliquid.positions.get('0xabc...');
 * for (const p of data.positions) console.log(p.symbol, p.size, p.unrealizedPnl);
 * console.log(`as of ${meta.asOf} (${meta.source}, ${meta.quality})`);
 *
 * for await (const leg of client.hyperliquid.positions.iterateChanges('0xabc...', {
 *   start: Date.now() - 7 * 86_400_000,
 *   end: Date.now(),
 *   symbol: 'BTC',
 * })) {
 *   console.log(leg.timestamp, leg.eventType, leg.endPosition);
 * }
 * ```
 */
export class HyperliquidPositionsResource extends PositionsRoutes {
  constructor(
    http: HttpClient,
    basePath: string = '/v1/hyperliquid',
    symbolTransform: (symbol: string) => string = (s) => s.toUpperCase(),
  ) {
    super(http, basePath, symbolTransform);
  }

  private walletPath(address: string, suffix: string): string {
    return `/wallets/${encodeURIComponent(address)}${suffix}`;
  }

  /**
   * Positions of one wallet: the latest live snapshot, or the state as of
   * `timestamp`. `data.account` holds the account summary on the first page;
   * `data.accountSeen` explains an empty result.
   */
  async get(address: string, params?: PositionsGetParams): Promise<PositionsResponse<WalletPositions>> {
    return this.page<WalletPositions>(
      this.walletPath(address, '/positions'),
      this.getQuery(params),
      WalletPositionsResponseSchema,
    );
  }

  /** Hourly position rows of one wallet over `[start, end)`. */
  async history(address: string, params: PositionsRangeParams): Promise<PositionsResponse<Position[]>> {
    return this.page<Position[]>(
      this.walletPath(address, '/positions/history'),
      this.rangeQuery(params),
      PositionArrayResponseSchema,
    );
  }

  /** Change-log legs of one wallet over `[start, end)`, clamped to `meta.builtThrough`. */
  async changes(address: string, params: PositionsRangeParams): Promise<PositionsResponse<PositionChange[]>> {
    return this.page<PositionChange[]>(
      this.walletPath(address, '/positions/changes'),
      this.rangeQuery(params),
      PositionChangeArrayResponseSchema,
    );
  }

  protected accountPage(
    address: string,
    params: Hip3PositionsAccountParams | undefined,
  ): Promise<PositionsResponse<AccountSummary[]>> {
    return this.page<AccountSummary[]>(
      this.walletPath(address, '/account'),
      { dex: this.dexParam(params?.dex) },
      AccountSummaryArrayResponseSchema,
    );
  }

  /**
   * Account summary at the latest live snapshot (one row). The `dex` filter
   * is HIP-3 only: see `client.hyperliquid.hip3.positions.account()`.
   */
  account(address: string): Promise<PositionsResponse<AccountSummary[]>>;
  async account(address: string, params?: Hip3PositionsAccountParams): Promise<PositionsResponse<AccountSummary[]>> {
    return this.accountPage(address, params);
  }

  /** Hourly account summaries over `[start, end)`. */
  async accountHistory(
    address: string,
    params: PositionsAccountHistoryParams,
  ): Promise<PositionsResponse<AccountSummary[]>> {
    return this.page<AccountSummary[]>(
      this.walletPath(address, '/account/history'),
      {
        start: requiredMs(params?.start, 'start'),
        end: requiredMs(params?.end, 'end'),
        dex: this.dexParam((params as Hip3PositionsAccountHistoryParams | undefined)?.dex),
        cursor: params.cursor,
        limit: params.limit,
      },
      AccountSummaryArrayResponseSchema,
    );
  }

  /**
   * Every open position in one market, largest position value first, at the
   * latest live snapshot or at `hour`. `meta.totals` (first page) holds the
   * long/short summary of the whole filtered set.
   */
  async market(symbol: string, params?: PositionsMarketParams): Promise<PositionsResponse<MarketPosition[]>> {
    return this.marketPage(symbol, params);
  }

  /**
   * Long/short counts, sizes, values, average entries and top-10 shares of one
   * market: the latest live snapshot (no `start`/`end`), or an hourly series.
   * To page a series with `cursor`, send the same explicit `start` and `end`
   * on every page, or use {@link iterateMarketSummary}.
   */
  async marketSummary(
    symbol: string,
    params?: PositionsMarketSummaryParams,
  ): Promise<PositionsResponse<MarketPositionsSummary[]>> {
    return this.summaryPage(symbol, params);
  }

  /** Every open position across markets at one committed hour (bulk). */
  async all(params: PositionsBulkParams): Promise<PositionsResponse<MarketPosition[]>> {
    return this.bulkPage(params);
  }

  /**
   * Funding one wallet paid or received over `[start, end)`: one row per
   * position per hourly settlement, ordered by timestamp then symbol.
   * `fundingAmount` is in the market's collateral, positive when received and
   * negative when paid. `start` defaults to `end` minus 24 hours and `end` to
   * now. The window is at most 31 days: a longer one is refused by the server
   * with a 400 (`errorCode === 'invalid_parameter'`), so use
   * {@link iterateFundingPayments} for longer ranges. A cursor is bound to its
   * window, so page by hand with the same explicit `start` and `end` on every
   * page; the SDK refuses a `cursor` without an `end`. Coverage starts
   * 2025-09-27T10:00:00Z on core and 2025-10-13T13:00:00Z on HIP-3; a window
   * that ends before then returns no rows, with `meta.coverageFrom` and
   * `meta.notice`. Billed at 1 credit per 1,000 rows, at least 1 per request.
   */
  async fundingPayments(address: string, params?: FundingPaymentsParams): Promise<PositionsResponse<FundingPayment[]>> {
    return this.page<FundingPayment[]>(
      this.walletPath(address, '/funding'),
      this.fundingQuery(params),
      FundingPaymentArrayResponseSchema,
    );
  }

  /** Iterate every hourly position row of a wallet, following cursors. */
  iterateHistory(address: string, params: PositionsRangeParams): AsyncGenerator<Position, void, undefined> {
    return followCursor((cursor) => this.history(address, { ...params, cursor }), asRows, params.cursor);
  }

  /**
   * Iterate every funding payment of a wallet over `[start, end)`. `start` and
   * `end` are required, and `start` must be before `end`. The range is split
   * into consecutive windows of at most 31 days, each window is walked to its
   * last page, and the same filters go out on every request.
   */
  iterateFundingPayments(
    address: string,
    params: IterateFundingPaymentsParams,
  ): AsyncGenerator<FundingPayment, void, undefined> {
    return this.fundingSeries(address, params);
  }

  private async *fundingSeries(
    address: string,
    params: IterateFundingPaymentsParams,
  ): AsyncGenerator<FundingPayment, void, undefined> {
    const start = requiredMs(params?.start, 'start');
    const end = requiredMs(params?.end, 'end');
    if (start >= end) {
      throw new RangeError('start must be before end');
    }
    for (let from = start; from < end; from += FUNDING_WINDOW_MS) {
      const to = Math.min(from + FUNDING_WINDOW_MS, end);
      yield* followCursor(
        (cursor) => this.fundingPayments(address, { ...params, start: from, end: to, cursor }),
        asRows,
      );
    }
  }

  /** Iterate every change-log leg of a wallet, following cursors. */
  iterateChanges(address: string, params: PositionsRangeParams): AsyncGenerator<PositionChange, void, undefined> {
    return followCursor((cursor) => this.changes(address, { ...params, cursor }), asRows, params.cursor);
  }

  /** Iterate every hourly account summary of a wallet, following cursors. */
  iterateAccountHistory(
    address: string,
    params: PositionsAccountHistoryParams,
  ): AsyncGenerator<AccountSummary, void, undefined> {
    return followCursor((cursor) => this.accountHistory(address, { ...params, cursor }), asRows, params.cursor);
  }

  /** Iterate every open position in one market at one snapshot, following cursors. */
  iterateMarket(symbol: string, params?: PositionsMarketParams): AsyncGenerator<MarketPosition, void, undefined> {
    return followCursor((cursor) => this.market(symbol, { ...params, cursor }), asRows, params?.cursor);
  }

  /**
   * Iterate an hourly market summary series over `[start, end)`, following
   * cursors. Both bounds are required and sent unchanged on every page.
   */
  iterateMarketSummary(
    symbol: string,
    params: PositionsMarketSummaryRangeParams,
  ): AsyncGenerator<MarketPositionsSummary, void, undefined> {
    return this.summarySeries(symbol, params);
  }

  /** Iterate every open position at one hour across markets, following cursors. */
  iterateAll(params: PositionsBulkParams): AsyncGenerator<MarketPosition, void, undefined> {
    return followCursor((cursor) => this.all({ ...params, cursor }), asRows, params.cursor);
  }
}

/**
 * Account positions for HIP-3 (`client.hyperliquid.hip3.positions`). Same
 * methods as {@link HyperliquidPositionsResource}, plus an optional `dex`
 * filter on wallet and account reads. HIP-3 symbols are case-sensitive and
 * dex-prefixed (e.g. `xyz:TSLA`). An `account` read without a `dex` returns
 * one row per dex; `get` includes `data.account` only when `dex` is set.
 */
export class Hip3PositionsResource extends HyperliquidPositionsResource {
  constructor(http: HttpClient, basePath: string = '/v1/hyperliquid/hip3') {
    super(http, basePath, (s) => s);
  }

  protected override get acceptsDex(): boolean {
    return true;
  }

  /**
   * Account summary at the latest live snapshot: one row per dex, or the one
   * `dex` asked for.
   */
  override account(address: string, params?: Hip3PositionsAccountParams): Promise<PositionsResponse<AccountSummary[]>> {
    return this.accountPage(address, params);
  }

  /** Hourly account summaries over `[start, end)`, optionally for one `dex`. */
  override accountHistory(
    address: string,
    params: Hip3PositionsAccountHistoryParams,
  ): Promise<PositionsResponse<AccountSummary[]>> {
    return super.accountHistory(address, params);
  }

  override iterateAccountHistory(
    address: string,
    params: Hip3PositionsAccountHistoryParams,
  ): AsyncGenerator<AccountSummary, void, undefined> {
    return super.iterateAccountHistory(address, params);
  }

  override get(address: string, params?: Hip3PositionsGetParams): Promise<PositionsResponse<WalletPositions>> {
    return super.get(address, params);
  }

  override history(address: string, params: Hip3PositionsRangeParams): Promise<PositionsResponse<Position[]>> {
    return super.history(address, params);
  }

  override changes(address: string, params: Hip3PositionsRangeParams): Promise<PositionsResponse<PositionChange[]>> {
    return super.changes(address, params);
  }

  /** Funding payments of one wallet over `[start, end)`, optionally for one `dex`. HIP-3 symbols are dex-prefixed (`xyz:GOLD`). */
  override fundingPayments(
    address: string,
    params?: Hip3FundingPaymentsParams,
  ): Promise<PositionsResponse<FundingPayment[]>> {
    return super.fundingPayments(address, params);
  }

  override iterateFundingPayments(
    address: string,
    params: IterateHip3FundingPaymentsParams,
  ): AsyncGenerator<FundingPayment, void, undefined> {
    return super.iterateFundingPayments(address, params);
  }

  override iterateHistory(address: string, params: Hip3PositionsRangeParams): AsyncGenerator<Position, void, undefined> {
    return super.iterateHistory(address, params);
  }

  override iterateChanges(
    address: string,
    params: Hip3PositionsRangeParams,
  ): AsyncGenerator<PositionChange, void, undefined> {
    return super.iterateChanges(address, params);
  }
}

/**
 * Account positions for Lighter (`client.lighter.positions`, mainnet) and
 * Lighter on Robinhood Chain (`client.rhLighter.positions`).
 *
 * Account routes take an integer Lighter account index (resolve a mainnet L1
 * address with `client.lighter.accounts.byL1()`). The live snapshot refreshes
 * about every 2 minutes and hourly snapshots cover the whole history: mainnet
 * from 2025-01-17, Robinhood Chain from 2026-06-26. Perpetual markets only.
 * Settlement, insurance and other system accounts are left out of market
 * routes unless `includeSystem: true`, and every row names its `accountKind`.
 * `account()` and `accountHistory()` return the account's position
 * aggregates (totals, long/short value, position count).
 *
 * @example
 * ```typescript
 * const { data } = await client.lighter.positions.get(281474976623827);
 * const btcLongs = await client.rhLighter.positions.market('BTC', { side: 'long', minValue: 10_000 });
 * console.log(btcLongs.meta.totals?.longCount);
 * ```
 */
export class LighterPositionsResource extends PositionsRoutes {
  constructor(
    http: HttpClient,
    basePath: string = '/v1/lighter',
    symbolTransform: (symbol: string) => string = (s) => s.toUpperCase(),
  ) {
    super(http, basePath, symbolTransform);
  }

  protected override get acceptsIncludeSystem(): boolean {
    return true;
  }

  private accountPath(accountIndex: LighterAccountIndex, suffix: string): string {
    return `/accounts/${accountIndexPath(accountIndex)}${suffix}`;
  }

  /**
   * Positions of one account: the latest live snapshot, or the state as of
   * `timestamp`. `data.account` carries the account's position aggregates on
   * the first page of a snapshot read without a `symbol` filter.
   */
  async get(accountIndex: LighterAccountIndex, params?: PositionsGetParams): Promise<PositionsResponse<WalletPositions>> {
    return this.page<WalletPositions>(
      this.accountPath(accountIndex, '/positions'),
      this.getQuery(params),
      WalletPositionsResponseSchema,
    );
  }

  /** Hourly position rows of one account over `[start, end)`. */
  async history(accountIndex: LighterAccountIndex, params: PositionsRangeParams): Promise<PositionsResponse<Position[]>> {
    return this.page<Position[]>(
      this.accountPath(accountIndex, '/positions/history'),
      this.rangeQuery(params),
      PositionArrayResponseSchema,
    );
  }

  /** Change-log legs of one account over `[start, end)`, clamped to `meta.builtThrough`. */
  async changes(
    accountIndex: LighterAccountIndex,
    params: PositionsRangeParams,
  ): Promise<PositionsResponse<PositionChange[]>> {
    return this.page<PositionChange[]>(
      this.accountPath(accountIndex, '/positions/changes'),
      this.rangeQuery(params),
      PositionChangeArrayResponseSchema,
    );
  }

  /**
   * Position aggregates of one account at the latest live snapshot (one row):
   * `totalPositionValue`, `totalUnrealizedPnl`, `longValue`, `shortValue`,
   * `nPositions` and `quality`. Lighter does not report margin or account
   * value here, so those fields are absent. An account with no open position
   * has zero totals.
   */
  async account(accountIndex: LighterAccountIndex): Promise<PositionsResponse<AccountSummary[]>> {
    return this.page<AccountSummary[]>(
      this.accountPath(accountIndex, '/account'),
      undefined,
      AccountSummaryArrayResponseSchema,
    );
  }

  /**
   * Hourly position aggregates of one account over `[start, end)`: one row
   * per hourly snapshot, stamped with `snapshotTs` (an hour with no open
   * position has zero totals). `limit` is hours per page (default 500, at
   * most 744).
   */
  async accountHistory(
    accountIndex: LighterAccountIndex,
    params: PositionsAccountHistoryParams,
  ): Promise<PositionsResponse<AccountSummary[]>> {
    return this.page<AccountSummary[]>(
      this.accountPath(accountIndex, '/account/history'),
      {
        start: requiredMs(params?.start, 'start'),
        end: requiredMs(params?.end, 'end'),
        cursor: params.cursor,
        limit: params.limit,
      },
      AccountSummaryArrayResponseSchema,
    );
  }

  /** Iterate every hourly account summary of an account, following cursors. */
  iterateAccountHistory(
    accountIndex: LighterAccountIndex,
    params: PositionsAccountHistoryParams,
  ): AsyncGenerator<AccountSummary, void, undefined> {
    return followCursor((cursor) => this.accountHistory(accountIndex, { ...params, cursor }), asRows, params.cursor);
  }

  /**
   * Every open position in one perpetual market, largest position value
   * first, at the latest live snapshot or at `hour`. `meta.totals` (first
   * page) holds the long/short summary of the whole filtered set.
   */
  async market(symbol: string, params?: LighterPositionsMarketParams): Promise<PositionsResponse<MarketPosition[]>> {
    return this.marketPage(symbol, params);
  }

  /**
   * Long/short summary of one market: the latest live snapshot, or an hourly
   * series. To page a series with `cursor`, send the same explicit `start`
   * and `end` on every page, or use {@link iterateMarketSummary}.
   */
  async marketSummary(
    symbol: string,
    params?: LighterPositionsMarketSummaryParams,
  ): Promise<PositionsResponse<MarketPositionsSummary[]>> {
    return this.summaryPage(symbol, params);
  }

  /** Every open position across markets at one committed hour (bulk). */
  async all(params: LighterPositionsBulkParams): Promise<PositionsResponse<MarketPosition[]>> {
    return this.bulkPage(params);
  }

  /** Iterate every hourly position row of an account, following cursors. */
  iterateHistory(accountIndex: LighterAccountIndex, params: PositionsRangeParams): AsyncGenerator<Position, void, undefined> {
    return followCursor((cursor) => this.history(accountIndex, { ...params, cursor }), asRows, params.cursor);
  }

  /** Iterate every change-log leg of an account, following cursors. */
  iterateChanges(
    accountIndex: LighterAccountIndex,
    params: PositionsRangeParams,
  ): AsyncGenerator<PositionChange, void, undefined> {
    return followCursor((cursor) => this.changes(accountIndex, { ...params, cursor }), asRows, params.cursor);
  }

  /** Iterate every open position in one market at one snapshot, following cursors. */
  iterateMarket(symbol: string, params?: LighterPositionsMarketParams): AsyncGenerator<MarketPosition, void, undefined> {
    return followCursor((cursor) => this.market(symbol, { ...params, cursor }), asRows, params?.cursor);
  }

  /**
   * Iterate an hourly market summary series over `[start, end)`, following
   * cursors. Both bounds are required and sent unchanged on every page.
   */
  iterateMarketSummary(
    symbol: string,
    params: LighterPositionsMarketSummaryRangeParams,
  ): AsyncGenerator<MarketPositionsSummary, void, undefined> {
    return this.summarySeries(symbol, params);
  }

  /** Iterate every open position at one hour across markets, following cursors. */
  iterateAll(params: LighterPositionsBulkParams): AsyncGenerator<MarketPosition, void, undefined> {
    return followCursor((cursor) => this.all({ ...params, cursor }), asRows, params.cursor);
  }
}

/** Account P&L and performance by Lighter account index. */
export class LighterPerformanceResource extends PositionsRoutes {
  constructor(http: HttpClient, basePath: string) {
    super(http, basePath, (s) => s.toUpperCase());
  }

  /**
   * Realized P&L in UTC buckets, oldest first. Use `1h`, `4h` or `1d` (default).
   * An explicit start rounds up to the next UTC bucket.
   * The API refuses more than 366 days or 2,000 full intervals after start
   * alignment (83 days and 8 hours at `1h`; 333 days and 8 hours at `4h`).
   * Not paginated. A long window on an active wallet can return 400 or 503.
   * Narrow it or add `symbol`.
   * `feesUsd` already includes `builderFeesUsd`. Do not add the two.
   * Included with Build, Pro, Scale and Enterprise.
   */
  pnl(accountIndex: LighterAccountIndex, params?: WalletPnlParams): Promise<PositionsResponse<WalletPnlPoint[]>> {
    return this.page(
      `/accounts/${accountIndexPath(accountIndex)}/pnl`,
      { ...walletWindow(params), interval: params?.interval, symbol: this.symbolFilter(params?.symbol) },
      WalletPnlPointArrayResponseSchema,
    );
  }

  /**
   * Realized P&L totals and statistics from UTC days. At most 366 days.
   * An explicit start rounds up to midnight UTC; the last day can be partial.
   * No interval or pagination. A long window on an active wallet can return
   * 400 or 503. Narrow it or add `symbol`.
   * `feesUsd` already includes `builderFeesUsd`. Do not add the two.
   * Included with Build, Pro, Scale and Enterprise.
   */
  performance(accountIndex: LighterAccountIndex, params?: WalletPerformanceParams): Promise<PositionsResponse<WalletPerformance>> {
    return this.page(
      `/accounts/${accountIndexPath(accountIndex)}/performance`,
      { ...walletWindow(params), symbol: this.symbolFilter(params?.symbol) },
      WalletPerformanceResponseSchema,
    );
  }
}

/**
 * Account P&L, performance and L1 address lookup on Lighter mainnet.
 *
 * @example
 * ```typescript
 * const { data } = await client.lighter.accounts.byL1('0xabc...');
 * console.log(`${data.totalAccounts} accounts`, data.accounts.map((a) => a.accountIndex));
 * ```
 */
export class LighterAccountsResource extends LighterPerformanceResource {
  constructor(http: HttpClient, basePath: string = '/v1/lighter') {
    super(http, basePath);
  }

  /** Account indices owned by an L1 (`0x`) address, with `totalAccounts`. */
  async byL1(l1Address: string, params?: LighterAccountsByL1Params): Promise<PositionsResponse<LighterL1Accounts>> {
    return this.page<LighterL1Accounts>(
      '/accounts',
      { l1_address: l1Address, cursor: params?.cursor, limit: params?.limit },
      LighterL1AccountsResponseSchema,
    );
  }

  /** Iterate every account owned by an L1 address, following cursors. */
  iterateByL1(l1Address: string, params?: LighterAccountsByL1Params): AsyncGenerator<LighterL1Account, void, undefined> {
    return followCursor(
      (cursor) => this.byL1(l1Address, { ...params, cursor }),
      (data) => data.accounts,
      params?.cursor,
    );
  }
}

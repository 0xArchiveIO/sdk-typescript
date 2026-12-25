import type { HttpClient } from '../http';
import type {
  ApiResponse, PositionsResponse, WalletClassification, WalletClassifyParams,
  WalletFill, WalletFillsParams, WalletPerformance, WalletPerformanceParams,
  WalletPnlParams, WalletPnlPoint, WalletTransfer, WalletTransfersParams,
  WalletTransferSummary, WalletWindowParams, Hip3WalletPerformanceParams,
} from '../types';
import {
  WalletClassificationResponseSchema, WalletFillArrayResponseSchema,
  WalletPerformanceResponseSchema, WalletPnlPointArrayResponseSchema,
  WalletTransferArrayResponseSchema, WalletTransferSummaryResponseSchema,
} from '../schemas';
import { followCursor, PositionsRoutes, walletWindow } from './positions';

/**
 * Wallet classification: precomputed daily behavioral metrics for active
 * wallets (order and fill counts, cancel and fill rates, maker ratio, volume,
 * fees, realized PnL, TWAP and priority-gas usage and more), with filtering,
 * sorting and offset paging. Hyperliquid core and HIP-3.
 *
 * Wallet positions and account summaries are on `positions`.
 *
 * @example
 * ```typescript
 * const page = await client.hyperliquid.wallets.classify({
 *   sort: 'total_volume_usd',
 *   min_orders: 1000,
 *   limit: 100,
 * });
 * console.log(`${page.total} wallets on ${page.date}`);
 * for (const w of page.wallets) console.log(w.address, w.metrics.makerRatio);
 * ```
 */
export class WalletsResource<Filters extends WalletPerformanceParams = WalletPerformanceParams> extends PositionsRoutes {
  private readonly hip3: boolean;

  constructor(http: HttpClient, basePath: string = '/v1/hyperliquid') {
    const hip3 = basePath.endsWith('/hip3');
    super(http, basePath, hip3 ? (s) => s : (s) => s.toUpperCase());
    this.hip3 = hip3;
  }

  protected walletPath(address: string, suffix: string): string {
    return `/wallets/${encodeURIComponent(address)}/${suffix}`;
  }

  private query(params?: Hip3WalletPerformanceParams) {
    if (params?.dex != null && !this.hip3) {
      throw new TypeError('dex applies only to client.hyperliquid.hip3.wallets');
    }
    return { ...walletWindow(params), symbol: this.symbolFilter(params?.symbol), dex: params?.dex };
  }

  /**
   * Classify active wallets for one daily snapshot (yesterday by default).
   *
   * Page with `offset` (capped at 100000) and `limit` (1 to 1000) against
   * `total`.
   *
   * @param params - Filters, sort, page and snapshot date, in the API's parameter names
   */
  async classify(params: WalletClassifyParams = {}): Promise<WalletClassification> {
    const response = await this.http.get<ApiResponse<WalletClassification>>(
      `${this.basePath}/wallets/classify`,
      params as unknown as Record<string, unknown>,
      this.http.validationEnabled ? WalletClassificationResponseSchema : undefined
    );
    return response.data;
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
  async pnl(address: string, params?: WalletPnlParams & Filters): Promise<PositionsResponse<WalletPnlPoint[]>> {
    return this.page(this.walletPath(address, 'pnl'), { ...this.query(params), interval: params?.interval }, WalletPnlPointArrayResponseSchema);
  }

  /**
   * Realized P&L totals and statistics from UTC days. At most 366 days.
   * An explicit start rounds up to midnight UTC; the last day can be partial.
   * No interval or pagination. A long window on an active wallet can return
   * 400 or 503. Narrow it or add `symbol`.
   * `feesUsd` already includes `builderFeesUsd`. Do not add the two.
   * Included with Build, Pro, Scale and Enterprise.
   */
  async performance(address: string, params?: Filters): Promise<PositionsResponse<WalletPerformance>> {
    return this.page(this.walletPath(address, 'performance'), this.query(params), WalletPerformanceResponseSchema);
  }

  /**
   * Recorded perpetual fills, newest first. At most 31 days, default 30.
   * Limit: 1 to 1,000, default 500. Pass the cursor and filters unchanged for the next page.
   * Included with Build, Pro, Scale and Enterprise.
   */
  async fills(address: string, params?: WalletFillsParams & Filters): Promise<PositionsResponse<WalletFill[]>> {
    return this.page(this.walletPath(address, 'fills'), { ...this.query(params), limit: params?.limit, cursor: params?.cursor }, WalletFillArrayResponseSchema);
  }

  /** Yield fills within one request window, following cursors. See {@link fills} for limits. */
  iterateFills(address: string, params?: WalletFillsParams & Filters): AsyncGenerator<WalletFill, void, undefined> {
    return followCursor((cursor) => this.fills(address, { ...params, cursor } as WalletFillsParams & Filters), (rows) => rows, params?.cursor);
  }
}

/** Wallet classification, realized P&L, performance, fills and transfers on Hyperliquid core. */
export class HyperliquidWalletsResource extends WalletsResource {
  /**
   * Ledger events for the whole account, including HIP-3, oldest first.
   * At most 366 days, default 30 or your plan's history window if shorter.
   * Limit: 1 to 1,000, default 500. Pass the cursor and filters unchanged for the next page.
   * Included with Build, Pro, Scale and Enterprise.
   */
  transfers(address: string, params?: WalletTransfersParams): Promise<PositionsResponse<WalletTransfer[]>> {
    return this.page(
      this.walletPath(address, 'transfers'),
      { ...walletWindow(params), type: params?.type, limit: params?.limit, cursor: params?.cursor },
      WalletTransferArrayResponseSchema,
    );
  }

  /** Yield transfers within one request window, following cursors. See {@link transfers} for limits. */
  iterateTransfers(address: string, params?: WalletTransfersParams): AsyncGenerator<WalletTransfer, void, undefined> {
    return followCursor((cursor) => this.transfers(address, { ...params, cursor }), (rows) => rows, params?.cursor);
  }

  /**
   * USD transfer totals by event type and direction. At most 366 days,
   * default 30 or your plan's history window if shorter. Not paginated.
   * Included with Build, Pro, Scale and Enterprise.
   */
  transfersSummary(address: string, params?: WalletWindowParams): Promise<PositionsResponse<WalletTransferSummary>> {
    return this.page(this.walletPath(address, 'transfers/summary'), walletWindow(params), WalletTransferSummaryResponseSchema);
  }
}

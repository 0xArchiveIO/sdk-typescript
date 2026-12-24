import { type HttpClient, cursorPage } from '../http';
import type {
  ApiResponse,
  CursorResponse,
  OrderBook,
  GetOrderBookParams,
  OrderBookHistoryParams,
  OrderbookDelta,
} from '../types';
import { OrderBookResponseSchema, OrderBookArrayResponseSchema } from '../schemas';
import { toUnixMs } from '../time';
import {
  OrderBookReconstructor,
  byApiOrder,
  type TickData,
  type ReconstructedOrderBook,
  type ReconstructOptions,
} from '../orderbook-reconstructor';

const NO_TICK_DATA =
  'Tick-level orderbook data was not returned for this request. ' +
  'Check the symbol and time range, or use a different granularity.';

interface TickPage {
  checkpoint?: OrderBook | null;
  deltas?: OrderbookDelta[];
  nextCursor?: string | null;
  nextCursorSeq?: number | null;
}

/**
 * Parameters for tick-level orderbook history
 */
export interface TickHistoryParams {
  /** Start timestamp (Unix ms or ISO string) - REQUIRED */
  start: number | string;
  /** End timestamp (Unix ms or ISO string) - REQUIRED */
  end: number | string;
  /** Number of price levels in checkpoint (default: all) */
  depth?: number;
}

/**
 * Order book API resource
 *
 * @example
 * ```typescript
 * // Get current order book
 * const orderbook = await client.orderbook.get('BTC');
 *
 * // Get order book at specific timestamp
 * const historical = await client.orderbook.get('ETH', {
 *   timestamp: 1704067200000,
 *   depth: 10
 * });
 *
 * // Get order book history
 * const history = await client.orderbook.history('BTC', {
 *   start: Date.now() - 86400000,
 *   end: Date.now(),
 *   limit: 100
 * });
 *
 * // Get tick-level data with reconstruction
 * const snapshots = await client.lighter.orderbook.historyReconstructed('BTC', {
 *   start: Date.now() - 3600000,
 *   end: Date.now()
 * });
 *
 * // Get raw tick data for custom reconstruction
 * const tickData = await client.lighter.orderbook.historyTick('BTC', {
 *   start: Date.now() - 3600000,
 *   end: Date.now()
 * });
 * ```
 */
export class OrderBookResource {
  constructor(
    private http: HttpClient,
    private basePath: string = '/v1',
    private coinTransform: (coin: string) => string = (c) => c.toUpperCase()
  ) {}

  /**
   * Get order book snapshot for a symbol
   *
   * @param symbol - The symbol (e.g., 'BTC', 'ETH')
   * @param params - Optional parameters
   * @returns Order book snapshot
   */
  async get(symbol: string, params?: GetOrderBookParams): Promise<OrderBook> {
    const response = await this.http.get<ApiResponse<OrderBook>>(
      `${this.basePath}/orderbook/${this.coinTransform(symbol)}`,
      params as Record<string, unknown>,
      this.http.validationEnabled ? OrderBookResponseSchema : undefined
    );
    return response.data;
  }

  /**
   * Get historical order book snapshots with cursor-based pagination
   *
   * @param symbol - The symbol (e.g., 'BTC', 'ETH')
   * @param params - Time range and cursor pagination parameters (start and end are required)
   * @returns CursorResponse with order book snapshots and nextCursor for pagination
   *
   * @example
   * ```typescript
   * // First page
   * let result = await client.orderbook.history('BTC', {
   *   start: Date.now() - 86400000,
   *   end: Date.now(),
   *   limit: 1000
   * });
   *
   * // Subsequent pages
   * while (result.hasMore) {
   *   result = await client.orderbook.history('BTC', {
   *     start: Date.now() - 86400000,
   *     end: Date.now(),
   *     cursor: result.nextCursor,
   *     limit: 1000
   *   });
   * }
   * ```
   */
  async history(
    symbol: string,
    params: OrderBookHistoryParams
  ): Promise<CursorResponse<OrderBook[]>> {
    const response = await this.http.get<ApiResponse<OrderBook[]>>(
      `${this.basePath}/orderbook/${this.coinTransform(symbol)}/history`,
      params as unknown as Record<string, unknown>,
      this.http.validationEnabled ? OrderBookArrayResponseSchema : undefined
    );
    return cursorPage(response);
  }

  /**
   * Get raw tick-level orderbook data.
   *
   * Returns a checkpoint (full orderbook state) and array of deltas.
   * Use this when you want to implement custom reconstruction logic
   * (e.g., in Rust for maximum performance).
   *
   * For automatic reconstruction, use `historyReconstructed()` instead.
   *
   * @param symbol - The symbol (e.g., 'BTC', 'ETH')
   * @param params - Time range parameters
   * @returns Tick data with checkpoint and deltas
   *
   * @example
   * ```typescript
   * const tickData = await client.lighter.orderbook.historyTick('BTC', {
   *   start: Date.now() - 3600000,
   *   end: Date.now()
   * });
   *
   * console.log('Checkpoint:', tickData.checkpoint);
   * console.log('Deltas:', tickData.deltas.length);
   *
   * // Implement your own reconstruction...
   * for (const delta of tickData.deltas) {
   *   // delta: { timestamp, side, price, size, sequence }
   * }
   * ```
   */
  async historyTick(
    symbol: string,
    params: TickHistoryParams
  ): Promise<TickData> {
    const tickData = await this.tickPage(symbol, params);
    if (!tickData.checkpoint || !tickData.deltas) {
      throw new Error(NO_TICK_DATA);
    }

    return {
      checkpoint: tickData.checkpoint,
      deltas: tickData.deltas,
    };
  }

  /** One page of tick data, with the server's position for the next one. */
  private async tickPage(symbol: string, params: object): Promise<TickPage> {
    const response = await this.http.get<{
      success: boolean;
      data?: TickPage;
      error?: string;
      message?: string;
    }>(
      `${this.basePath}/orderbook/${this.coinTransform(symbol)}/history`,
      {
        ...params,
        granularity: 'tick',
      } as Record<string, unknown>
    );
    if (!response.data) {
      throw new Error(response.error || response.message || NO_TICK_DATA);
    }
    return response.data;
  }

  /**
   * Get reconstructed tick-level orderbook history.
   *
   * Fetches raw tick data and reconstructs full orderbook state at each delta.
   * All reconstruction happens client-side for optimal server performance.
   *
   * For large time ranges, consider using `historyTick()` with the
   * `OrderBookReconstructor.iterate()` method for memory efficiency.
   *
   * @param symbol - The symbol (e.g., 'BTC', 'ETH')
   * @param params - Time range parameters
   * @param options - Reconstruction options
   * @returns Array of reconstructed orderbook snapshots
   *
   * @example
   * ```typescript
   * // Get all snapshots
   * const snapshots = await client.lighter.orderbook.historyReconstructed('BTC', {
   *   start: Date.now() - 3600000,
   *   end: Date.now()
   * });
   *
   * for (const ob of snapshots) {
   *   console.log(ob.timestamp, 'Best bid:', ob.bids[0]?.px, 'Best ask:', ob.asks[0]?.px);
   * }
   *
   * // Get only final state
   * const [final] = await client.lighter.orderbook.historyReconstructed('BTC',
   *   { start, end },
   *   { emitAll: false }
   * );
   * ```
   */
  async historyReconstructed(
    symbol: string,
    params: TickHistoryParams,
    options: ReconstructOptions = {}
  ): Promise<ReconstructedOrderBook[]> {
    // `depth` trims the output, not the checkpoint the book is built from.
    const { depth, ...range } = params;
    const tickData = await this.historyTick(symbol, range);
    const reconstructor = new OrderBookReconstructor();
    return reconstructor.reconstructAll(tickData.checkpoint, tickData.deltas, {
      ...options,
      depth: options.depth ?? depth,
    });
  }

  /**
   * Create a reconstructor for streaming tick-level data.
   *
   * Returns an OrderBookReconstructor instance that you can use
   * to process tick data incrementally or with custom logic.
   *
   * @returns A new OrderBookReconstructor instance
   *
   * @example
   * ```typescript
   * const reconstructor = client.lighter.orderbook.createReconstructor();
   * const tickData = await client.lighter.orderbook.historyTick('BTC', { start, end });
   *
   * // Memory-efficient iteration
   * for (const snapshot of reconstructor.iterate(tickData.checkpoint, tickData.deltas)) {
   *   // Process each snapshot
   *   if (someCondition(snapshot)) break; // Early exit if needed
   * }
   * ```
   */
  createReconstructor(): OrderBookReconstructor {
    return new OrderBookReconstructor();
  }

  /**
   * Iterate over tick-level orderbook history with automatic pagination.
   *
   * This async generator automatically handles pagination, fetching up to 1,000 deltas
   * per API request and yielding reconstructed orderbook snapshots one at a time.
   * Memory-efficient for processing large time ranges.
   *
   * @param symbol - The symbol (e.g., 'BTC', 'ETH')
   * @param params - Time range parameters
   * @param depth - Maximum price levels to include in output snapshots
   * @yields Reconstructed orderbook snapshots
   *
   * @example
   * ```typescript
   * // Process one minute of tick data with automatic pagination
   * for await (const snapshot of client.lighter.orderbook.iterateTickHistory('BTC', {
   *   start: Date.now() - 60000,
   *   end: Date.now()
   * })) {
   *   console.log(snapshot.timestamp, 'Mid:', snapshot.midPrice);
   *   if (someCondition) break; // Early exit supported
   * }
   *
   * // Collect all snapshots (caution: may use significant memory for large ranges)
   * const allSnapshots: ReconstructedOrderBook[] = [];
   * for await (const snapshot of client.lighter.orderbook.iterateTickHistory('BTC', { start, end })) {
   *   allSnapshots.push(snapshot);
   * }
   * ```
   */
  async *iterateTickHistory(
    symbol: string,
    params: TickHistoryParams,
    depth?: number
  ): AsyncGenerator<ReconstructedOrderBook, void, undefined> {
    const startTs = toUnixMs(params.start, 'start');
    const endTs = toUnixMs(params.end, 'end');

    if (startTs >= endTs) return;

    // Trims the output only. Sent to the API, it would trim the checkpoint the
    // book is built from.
    const levels = depth ?? params.depth;

    const book = new OrderBookReconstructor();
    let position: { cursor?: string; cursorSeq?: number } = {};

    for (;;) {
      const page = await this.tickPage(symbol, {
        start: startTs,
        end: endTs,
        limit: 1000,
        cursor: position.cursor,
        cursor_seq: position.cursorSeq,
      });

      // The first page opens at a checkpoint. Later pages carry deltas only,
      // which continue the running book.
      if (position.cursor === undefined) {
        if (!page.checkpoint) throw new Error(NO_TICK_DATA);
        book.initialize(page.checkpoint);
        yield book.getSnapshot(levels);
      }

      const deltas = page.deltas ?? [];
      for (const delta of [...deltas].sort(byApiOrder)) {
        book.applyDelta(delta);
        yield book.getSnapshot(levels);
      }

      const { nextCursor, nextCursorSeq } = page;
      if (
        deltas.length === 0 ||
        nextCursor == null ||
        (nextCursor === position.cursor && nextCursorSeq === position.cursorSeq)
      ) {
        return;
      }
      position = { cursor: nextCursor, cursorSeq: nextCursorSeq ?? undefined };
    }
  }
}

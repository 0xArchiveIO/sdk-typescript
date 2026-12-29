/**
 * Zod schemas for runtime validation of API responses
 *
 * @example
 * ```typescript
 * import { OrderBookSchema, TradeSchema } from '@0xarchive/sdk';
 *
 * // Validate data manually
 * const result = OrderBookSchema.safeParse(data);
 * if (result.success) {
 *   console.log(result.data.midPrice);
 * } else {
 *   console.error(result.error);
 * }
 * ```
 */

import { z } from 'zod';

// =============================================================================
// Base Schemas
// =============================================================================

export const VenueSchema = z.enum(['hyperliquid', 'hip3', 'hip4', 'spot', 'lighter', 'rh-lighter']);

export const ApiMetaSchema = z.object({
  count: z.number(),
  nextCursor: z.string().optional(),
  hasMore: z.boolean().optional(),
  requestId: z.string(),
  // Per-symbol routes: the canonical public symbol and its venue
  symbol: z.string().optional(),
  venue: VenueSchema.optional(),
  // Sports odds: the canonical event a per-event response describes
  eventId: z.string().optional(),
  coverageFrom: z.string().optional(),
  notice: z.string().optional(),
  // Finalization (Lighter trades, account positions)
  finalizedThrough: z.string().optional(),
  requestedEnd: z.string().optional(),
  clampedTo: z.string().optional(),
  preliminaryRowCount: z.number().optional(),
  // Account positions context
  asOf: z.string().optional(),
  snapshotTs: z.string().optional(),
  source: z.string().optional(),
  quality: z.string().optional(),
  stale: z.boolean().optional(),
  // Defined further down with the positions schemas.
  totals: z.lazy(() => MarketPositionsSummarySchema).optional(),
  builtThrough: z.string().optional(),
});

export const ApiResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.object({
    success: z.boolean(),
    data: dataSchema,
    meta: ApiMetaSchema,
  });

// =============================================================================
// Order Book Schemas
// =============================================================================

export const PriceLevelSchema = z.object({
  px: z.string(),
  sz: z.string(),
  n: z.number(),
});

export const OrderBookSchema = z.object({
  coin: z.string(),
  timestamp: z.string(),
  bids: z.array(PriceLevelSchema),
  asks: z.array(PriceLevelSchema),
  midPrice: z.string().optional(),
  spread: z.string().optional(),
  spreadBps: z.string().optional(),
});

// =============================================================================
// Trade/Fill Schemas
// =============================================================================

export const TradeSideSchema = z.enum(['A', 'B']);

// Direction can include 'Open Long', 'Close Short', 'Long > Short', etc.
export const TradeDirectionSchema = z.string();

export const TradeSchema = z.object({
  coin: z.string(),
  side: TradeSideSchema,
  price: z.string(),
  size: z.string(),
  timestamp: z.string(),
  txHash: z.string().optional(),
  tradeId: z.number().optional(),
  orderId: z.number().optional(),
  crossed: z.boolean().optional(),
  fee: z.string().optional(),
  feeToken: z.string().optional(),
  closedPnl: z.string().optional(),
  direction: TradeDirectionSchema.optional(),
  startPosition: z.string().optional(),
  userAddress: z.string().optional(),
  accountIndex: z.string().optional(),
  makerAddress: z.string().optional(),
  takerAddress: z.string().optional(),
  builderAddress: z.string().optional(),
  builderFee: z.string().optional(),
  deployerFee: z.string().optional(),
  priorityGas: z.number().optional(),
  cloid: z.string().optional(),
  twapId: z.number().optional(),
});

// =============================================================================
// Instrument Schemas
// =============================================================================

export const InstrumentTypeSchema = z.enum(['perp', 'spot']);

export const InstrumentSchema = z.object({
  name: z.string(),
  szDecimals: z.number(),
  maxLeverage: z.number().optional(),
  onlyIsolated: z.boolean().optional(),
  instrumentType: InstrumentTypeSchema.optional(),
  isActive: z.boolean(),
});

// =============================================================================
// Funding Schemas
// =============================================================================

export const FundingRateSchema = z.object({
  coin: z.string(),
  timestamp: z.string(),
  fundingRate: z.string(),
  premium: z.string().optional(),
});

// =============================================================================
// Open Interest Schemas
// =============================================================================

export const OpenInterestSchema = z.object({
  coin: z.string(),
  timestamp: z.string(),
  openInterest: z.string(),
  markPrice: z.string().optional(),
  oraclePrice: z.string().optional(),
  dayNtlVolume: z.string().optional(),
  prevDayPrice: z.string().optional(),
  midPrice: z.string().optional(),
  impactBidPrice: z.string().optional(),
  impactAskPrice: z.string().optional(),
});

/** HIP-4 side index: 0 = Yes, 1 = No. */
export const Hip4SideSchema = z.union([z.literal(0), z.literal(1)]);

/**
 * HIP-4 per-side open interest. This is intentionally separate from the
 * generic open-interest schema so Zod does not strip outcome identity fields.
 */
export const Hip4OpenInterestSchema = z.object({
  coin: z.string(),
  symbol: z.string(),
  outcomeId: z.number().int(),
  side: Hip4SideSchema,
  timestamp: z.string(),
  openInterest: z.string(),
  markPrice: z.string().nullable().optional(),
  midPrice: z.string().nullable().optional(),
});

// =============================================================================
// HIP-3 Breadth Schemas
// =============================================================================

const NonNegativeIntegerSchema = z.number().int().nonnegative();

export const Hip3BreadthCountsSchema = z.object({
  candidates: NonNegativeIntegerSchema,
  eligible: NonNegativeIntegerSchema,
  above: NonNegativeIntegerSchema,
  at: NonNegativeIntegerSchema,
  below: NonNegativeIntegerSchema,
  excludedNoSessionVolume: NonNegativeIntegerSchema,
  excludedStalePrice: NonNegativeIntegerSchema,
});

export const Hip3BreadthNamespaceCountsSchema = z.record(NonNegativeIntegerSchema);

export const Hip3BreadthSnapshotSchema = z.object({
  sessionDate: z.string(),
  calculatedAt: z.string(),
  valuePct: z.number().nullable(),
  coverageRatio: z.number().min(0).max(1),
  counts: Hip3BreadthCountsSchema,
  namespaces: z.object({
    eligible: Hip3BreadthNamespaceCountsSchema,
    above: Hip3BreadthNamespaceCountsSchema,
    at: Hip3BreadthNamespaceCountsSchema,
    below: Hip3BreadthNamespaceCountsSchema,
  }),
});

// =============================================================================
// Liquidation Schemas
// =============================================================================

// Liquidations now share the trade wire shape (each row is a fill with
// `is_liquidation: true`), so `side` follows the trade convention `A`/`B`
// rather than the legacy `B`/`S` long/short pair. See CHANGELOG 1.6.0.
export const LiquidationSideSchema = z.enum(['A', 'B']);

export const LiquidationSchema = z.object({
  coin: z.string(),
  timestamp: z.string(),
  liquidatedUser: z.string(),
  liquidatorUser: z.string(),
  price: z.string(),
  size: z.string(),
  side: LiquidationSideSchema,
  markPrice: z.string().optional(),
  closedPnl: z.string().optional(),
  direction: z.string().optional(),
  tradeId: z.number().optional(),
  txHash: z.string().optional(),
});

// =============================================================================
// Candle Schemas
// =============================================================================

export const CandleIntervalSchema = z.enum(['1m', '5m', '15m', '30m', '1h', '4h', '1d', '1w']);

export const CandleSchema = z.object({
  timestamp: z.string(),
  open: z.number(),
  high: z.number(),
  low: z.number(),
  close: z.number(),
  volume: z.number(),
  quoteVolume: z.number().optional(),
  tradeCount: z.number().optional(),
});

// =============================================================================
// WebSocket Message Schemas
// =============================================================================

export const WsChannelSchema = z.enum([
  'orderbook', 'trades', 'candles', 'liquidations', 'ticker', 'all_tickers',
  'open_interest', 'funding',
  'lighter_orderbook', 'lighter_trades', 'lighter_candles',
  'lighter_open_interest', 'lighter_funding', 'lighter_l3_orderbook',
  'rh_lighter_orderbook', 'rh_lighter_trades', 'rh_lighter_candles',
  'rh_lighter_open_interest', 'rh_lighter_funding',
  'hip3_orderbook', 'hip3_trades', 'hip3_candles',
  'hip3_open_interest', 'hip3_funding', 'hip3_liquidations',
  'hip4_orderbook', 'hip4_trades', 'hip4_open_interest',
  'spot_orderbook', 'spot_trades', 'spot_l4_diffs', 'spot_l4_orders', 'spot_twap',
  'l4_diffs', 'l4_orders',
  'hip3_l4_diffs', 'hip3_l4_orders',
  'hip4_l4_diffs', 'hip4_l4_orders',
  'orderbook_full', 'hip3_orderbook_full',
  'mempool',
]);

export const WsConnectionStateSchema = z.enum(['connecting', 'connected', 'disconnected', 'reconnecting']);

// Server -> Client messages. `coin` and `symbol` are null on the unfiltered
// `mempool` stream, the channel whose symbol filter is optional.
export const WsSubscribedSchema = z.object({
  type: z.literal('subscribed'),
  channel: WsChannelSchema,
  coin: z.string().nullable().optional(),
  symbol: z.string().nullable().optional(),
  version: z.string().optional(),
});

export const WsUnsubscribedSchema = z.object({
  type: z.literal('unsubscribed'),
  channel: WsChannelSchema,
  coin: z.string().nullable().optional(),
  symbol: z.string().nullable().optional(),
});

export const WsPongSchema = z.object({
  type: z.literal('pong'),
});

export const WsErrorSchema = z.object({
  type: z.literal('error'),
  message: z.string(),
  error_code: z.string().optional(),
  errorCode: z.string().optional(),
});

export const WsDataSchema = z.object({
  type: z.literal('data'),
  channel: WsChannelSchema,
  coin: z.string().nullable(),
  symbol: z.string().nullable().optional(),
  data: z.unknown(),
});

// Live Lighter payloads (the `data` of live lighter_* and rh_lighter_*
// messages). Replay rows for the same channels use these shapes too; a
// replayed trade is an array holding one leg.
export const LighterLiveBookLevelSchema = z.object({
  px: z.string(),
  sz: z.string(),
  n: z.number(),
});

export const LighterLiveOrderbookSchema = z.object({
  coin: z.string(),
  time: z.number(),
  levels: z.tuple([z.array(LighterLiveBookLevelSchema), z.array(LighterLiveBookLevelSchema)]),
});

export const LighterLiveTradeSchema = z.object({
  coin: z.string(),
  side: TradeSideSchema,
  px: z.string(),
  sz: z.string(),
  time: z.number(),
  hash: z.string().nullable(),
  tid: z.number(),
  oid: z.number().nullable(),
  crossed: z.boolean(),
  dir: z.string().nullable(),
  fee: z.string().nullable(),
  fee_token: z.string().nullable(),
  closed_pnl: z.string().nullable(),
  start_position: z.string().nullable(),
  users: z.array(z.string()),
});

export const LighterLiveTradesSchema = z.array(LighterLiveTradeSchema);

export const LighterLiveAssetCtxSchema = z.object({
  openInterest: z.string().nullable(),
  funding: z.string().nullable(),
  premium: z.string().nullable(),
  markPx: z.string().nullable(),
  oraclePx: z.string().nullable(),
  midPx: z.string().nullable(),
  dayNtlVlm: z.string().nullable(),
  dayBaseVlm: z.string().nullable(),
  prevDayPx: z.string().nullable(),
  impactPxs: z.null(),
});

export const LighterLiveStatsSchema = z.object({
  coin: z.string(),
  ctx: LighterLiveAssetCtxSchema,
});

// Pending transactions (the `data` items of `mempool` messages). The action
// keeps every field it was signed with.
export const MempoolSignatureSchema = z.object({
  r: z.string(),
  s: z.string(),
  v: z.number(),
});

export const MempoolActionSchema = z.object({ type: z.string() }).passthrough();

export const MempoolItemSchema = z.object({
  received_at: z.string(),
  received_at_ms: z.number().int(),
  symbols: z.array(z.string()),
  action: MempoolActionSchema,
  nonce: z.number().int(),
  vault_address: z.string().nullable(),
  expires_after_ms: z.number().int().nullable(),
  signature: MempoolSignatureSchema,
});

export const WsMempoolDataSchema = z.object({
  type: z.literal('data'),
  channel: z.literal('mempool'),
  coin: z.string().nullable(),
  symbol: z.string().nullable(),
  data: z.array(MempoolItemSchema),
});

// Replay messages
export const WsReplayStartedSchema = z.object({
  type: z.literal('replay_started'),
  channel: WsChannelSchema,
  coin: z.string(),
  symbol: z.string().optional(),
  start: z.number(),
  end: z.number(),
  speed: z.number(),
  version: z.string().optional(),
});

export const WsReplayPausedSchema = z.object({
  type: z.literal('replay_paused'),
  current_timestamp: z.number(),
});

export const WsReplayResumedSchema = z.object({
  type: z.literal('replay_resumed'),
  current_timestamp: z.number(),
});

export const WsReplayCompletedSchema = z.object({
  type: z.literal('replay_completed'),
  channel: WsChannelSchema,
  coin: z.string(),
  snapshots_sent: z.number(),
});

export const WsReplayStoppedSchema = z.object({
  type: z.literal('replay_stopped'),
});

export const WsHistoricalDataSchema = z.object({
  type: z.literal('historical_data'),
  channel: WsChannelSchema,
  coin: z.string(),
  timestamp: z.number(),
  data: z.unknown(),
});

export const WsReplaySnapshotSchema = z.object({
  type: z.literal('replay_snapshot'),
  channel: WsChannelSchema,
  coin: z.string(),
  timestamp: z.number(),
  data: z.unknown(),
});

const WsL4ChannelSchema = z.enum([
  'l4_diffs', 'l4_orders',
  'hip3_l4_diffs', 'hip3_l4_orders',
  'hip4_l4_diffs', 'hip4_l4_orders',
  'spot_l4_diffs', 'spot_l4_orders',
]);

const WsL4SnapshotEntrySchema = z.tuple([z.string(), z.record(z.unknown())]);

/** Full-depth L2 channels share the `l4_snapshot` / `l4_batch` message types. */
const WsFullDepthL2ChannelSchema = z.enum(['orderbook_full', 'hip3_orderbook_full']);

export const WsL2FullDepthLevelSchema = z.object({
  px: z.number(),
  sz: z.number(),
  n: z.number().int().nonnegative(),
});

export const WsL2FullDepthSnapshotDataSchema = z.object({
  bids: z.array(WsL2FullDepthLevelSchema),
  asks: z.array(WsL2FullDepthLevelSchema),
  bid_count: z.number().int().nonnegative(),
  ask_count: z.number().int().nonnegative(),
  total_bid_size: z.number(),
  total_ask_size: z.number(),
  mid_price: z.number().nullable(),
  spread: z.number().nullable(),
  spread_bps: z.number().nullable(),
  is_crossed: z.boolean(),
});

export const WsL2FullDepthDeltaSchema = z.object({
  side: z.enum(['B', 'A']),
  px: z.number(),
  sz: z.number(),
  n: z.number().int().nonnegative(),
  bn: z.number().int().nonnegative(),
  // Exchange time of block `bn`; null when that block's time is unknown.
  block_time_ms: z.number().int().nullable().optional(),
});

export const WsL4SnapshotSchema = z.object({
  type: z.literal('l4_snapshot'),
  channel: z.union([WsL4ChannelSchema, WsFullDepthL2ChannelSchema]),
  coin: z.string(),
  symbol: z.string(),
  last_block_number: z.number().int().nonnegative(),
  // Block time of last_block_number; null while that block's time is unknown.
  timestamp: z.number().int().nullable().optional(),
  data: z.union([
    z.object({
      bids: z.array(WsL4SnapshotEntrySchema),
      asks: z.array(WsL4SnapshotEntrySchema),
    }),
    WsL2FullDepthSnapshotDataSchema,
  ]),
});

const WsL4DiffEventSchema = z.object({
  timestamp: z.number().int(),
  block_number: z.number().int().nonnegative(),
  seq: z.number().int().nonnegative(),
  oid: z.number().int().nonnegative(),
  user: z.string(),
  side: z.string(),
  price: z.number(),
  diff_type: z.string(),
  new_size: z.number().nullable(),
  insert_before: z.number().int().nonnegative().nullable(),
});

const WsL4OrderEventSchema = z.object({
  timestamp: z.number().int(),
  block_number: z.number().int().nonnegative(),
  seq: z.number().int().nonnegative(),
  oid: z.number().int().nonnegative(),
  user: z.string(),
  status: z.string(),
  side: z.string(),
  limit_price: z.number(),
  size: z.number(),
  orig_size: z.number(),
  order_type: z.string(),
  trigger_condition: z.string(),
  is_trigger: z.boolean(),
  trigger_price: z.number(),
  is_position_tpsl: z.boolean(),
  reduce_only: z.boolean(),
  tif: z.string().nullable(),
  cloid: z.string().nullable(),
});

export const WsL4BatchSchema = z.object({
  type: z.literal('l4_batch'),
  channel: z.union([WsL4ChannelSchema, WsFullDepthL2ChannelSchema]),
  coin: z.string(),
  symbol: z.string(),
  data: z.array(z.union([WsL4DiffEventSchema, WsL4OrderEventSchema, WsL2FullDepthDeltaSchema])),
});

// Stream messages (bulk streaming has been discontinued; kept for compatibility)
/**
 * @deprecated Bulk streaming has been discontinued, so the server no longer
 * sends this message. For large dataset downloads, use the S3 Parquet bulk
 * export at https://www.0xarchive.io/data.
 */
export const WsStreamStartedSchema = z.object({
  type: z.literal('stream_started'),
  channel: WsChannelSchema,
  coin: z.string(),
  start: z.number(),
  end: z.number(),
});

/**
 * @deprecated Bulk streaming has been discontinued, so the server no longer
 * sends this message. For large dataset downloads, use the S3 Parquet bulk
 * export at https://www.0xarchive.io/data.
 */
export const WsStreamProgressSchema = z.object({
  type: z.literal('stream_progress'),
  snapshots_sent: z.number(),
});

/**
 * @deprecated Bulk streaming has been discontinued, so the server no longer
 * sends batches of these records. For large dataset downloads, use the S3
 * Parquet bulk export at https://www.0xarchive.io/data.
 */
export const TimestampedRecordSchema = z.object({
  timestamp: z.number(),
  data: z.unknown(),
});

/**
 * @deprecated Bulk streaming has been discontinued, so the server no longer
 * sends this message. For large dataset downloads, use the S3 Parquet bulk
 * export at https://www.0xarchive.io/data.
 */
export const WsHistoricalBatchSchema = z.object({
  type: z.literal('historical_batch'),
  channel: WsChannelSchema,
  coin: z.string(),
  data: z.array(TimestampedRecordSchema),
});

/**
 * @deprecated Bulk streaming has been discontinued, so the server no longer
 * sends this message. For large dataset downloads, use the S3 Parquet bulk
 * export at https://www.0xarchive.io/data.
 */
export const WsStreamCompletedSchema = z.object({
  type: z.literal('stream_completed'),
  channel: WsChannelSchema,
  coin: z.string(),
  snapshots_sent: z.number(),
});

/**
 * @deprecated Bulk streaming has been discontinued, so the server no longer
 * sends this message. For large dataset downloads, use the S3 Parquet bulk
 * export at https://www.0xarchive.io/data.
 */
export const WsStreamStoppedSchema = z.object({
  type: z.literal('stream_stopped'),
  snapshots_sent: z.number(),
});

/**
 * HIP-4 outcome settlement event. Fired once per `(outcome_id, side)` when the
 * outcome flips to settled. After delivery the server unsubscribes the client
 * from every hip4_* subscription on this coin — treat as a terminal signal.
 */
export const WsOutcomeSettledSchema = z.object({
  type: z.literal('outcome_settled'),
  coin: z.string(),
  outcome_id: z.number(),
  side: z.number(),
  settlement_value: z.number().optional(),
  settlement_at: z.string().optional(),
});

// Union of all server messages
export const WsServerMessageSchema = z.discriminatedUnion('type', [
  WsSubscribedSchema,
  WsUnsubscribedSchema,
  WsPongSchema,
  WsErrorSchema,
  WsDataSchema,
  WsReplayStartedSchema,
  WsReplayPausedSchema,
  WsReplayResumedSchema,
  WsReplayCompletedSchema,
  WsReplayStoppedSchema,
  WsL4SnapshotSchema,
  WsL4BatchSchema,
  WsReplaySnapshotSchema,
  WsHistoricalDataSchema,
  WsStreamStartedSchema,
  WsStreamProgressSchema,
  WsHistoricalBatchSchema,
  WsStreamCompletedSchema,
  WsStreamStoppedSchema,
  WsOutcomeSettledSchema,
]);

// =============================================================================
// API Response Schemas (pre-built for common endpoints)
// =============================================================================

export const OrderBookResponseSchema = ApiResponseSchema(OrderBookSchema);
export const OrderBookArrayResponseSchema = ApiResponseSchema(z.array(OrderBookSchema));
export const TradeArrayResponseSchema = ApiResponseSchema(z.array(TradeSchema));
export const InstrumentResponseSchema = ApiResponseSchema(InstrumentSchema);
export const InstrumentArrayResponseSchema = ApiResponseSchema(z.array(InstrumentSchema));
export const FundingRateResponseSchema = ApiResponseSchema(FundingRateSchema);
export const FundingRateArrayResponseSchema = ApiResponseSchema(z.array(FundingRateSchema));
export const OpenInterestResponseSchema = ApiResponseSchema(OpenInterestSchema);
export const OpenInterestArrayResponseSchema = ApiResponseSchema(z.array(OpenInterestSchema));
export const Hip4OpenInterestResponseSchema = ApiResponseSchema(Hip4OpenInterestSchema);
export const Hip4OpenInterestArrayResponseSchema = ApiResponseSchema(z.array(Hip4OpenInterestSchema));
export const Hip3BreadthResponseSchema = ApiResponseSchema(Hip3BreadthSnapshotSchema);
export const Hip3BreadthArrayResponseSchema = ApiResponseSchema(z.array(Hip3BreadthSnapshotSchema));
export const CandleArrayResponseSchema = ApiResponseSchema(z.array(CandleSchema));
export const LiquidationArrayResponseSchema = ApiResponseSchema(z.array(LiquidationSchema));

// =============================================================================
// Liquidation Volume Schemas
// =============================================================================

export const LiquidationVolumeSchema = z.object({
  coin: z.string(),
  timestamp: z.string(),
  totalUsd: z.number(),
  longUsd: z.number(),
  shortUsd: z.number(),
  count: z.number(),
  longCount: z.number(),
  shortCount: z.number(),
});

export const LiquidationVolumeArrayResponseSchema = z.object({
  success: z.boolean().optional(),
  data: z.array(LiquidationVolumeSchema),
  meta: ApiMetaSchema.optional(),
});

// =============================================================================
// Lighter Liquidation Schemas (mainnet and Robinhood Chain)
// =============================================================================

export const LighterLiquidationSchema = z.object({
  symbol: z.string(),
  timestamp: z.string(),
  timestampMs: z.number(),
  transactionTimeUs: z.number(),
  tradeId: z.number(),
  liquidationType: z.string(),
  price: z.number(),
  size: z.number(),
  usdAmount: z.number(),
  askAccount: z.string(),
  bidAccount: z.string(),
  askOrderId: z.number(),
  bidOrderId: z.number(),
  isMakerAsk: z.boolean(),
  takerPositionSizeBefore: z.number(),
  makerPositionSizeBefore: z.number(),
  takerEntryQuoteBefore: z.number(),
  makerEntryQuoteBefore: z.number(),
  takerInitialMarginFractionBefore: z.number(),
  makerInitialMarginFractionBefore: z.number(),
  takerAllocatedMarginUsdcBefore: z.number(),
  takerAllocatedMarginUsdcAfter: z.number(),
  makerAllocatedMarginUsdcBefore: z.number(),
  makerAllocatedMarginUsdcAfter: z.number(),
  takerFee: z.number(),
  makerFee: z.number(),
  takerPositionSignChanged: z.boolean(),
  makerPositionSignChanged: z.boolean(),
  blockHeight: z.number(),
  txHash: z.string(),
  rawJson: z.string(),
  source: z.string(),
});

export const LighterLiquidationVolumeSchema = z.object({
  symbol: z.string(),
  timestamp: z.string(),
  timestampMs: z.number(),
  totalUsd: z.number(),
  count: z.number(),
});

export const LighterLiquidationArrayResponseSchema = ApiResponseSchema(z.array(LighterLiquidationSchema));
export const LighterLiquidationVolumeArrayResponseSchema = ApiResponseSchema(
  z.array(LighterLiquidationVolumeSchema)
);

// =============================================================================
// Account Positions Schemas
// =============================================================================

export const PositionSideSchema = z.enum(['long', 'short']);

export const PositionLeverageSchema = z.object({
  type: z.string(),
  value: z.string().nullable(),
});

export const PositionCumFundingSchema = z.object({
  allTime: z.string().nullable(),
  sinceOpen: z.string().nullable(),
  sinceChange: z.string().nullable(),
});

export const PositionSchema = z.object({
  snapshotTs: z.string().optional(),
  accountIndex: z.string().optional(),
  accountKind: z.string().optional(),
  symbol: z.string(),
  coin: z.string(),
  dex: z.string().optional(),
  size: z.string(),
  side: PositionSideSchema,
  entryPrice: z.string().nullable(),
  markPrice: z.string().nullable(),
  markTime: z.string().nullable(),
  positionValue: z.string().nullable(),
  unrealizedPnl: z.string().nullable(),
  returnOnEquity: z.string().nullable(),
  leverage: PositionLeverageSchema,
  maxLeverage: z.number().nullable(),
  marginUsed: z.string().nullable(),
  liquidationPrice: z.string().nullable(),
  liquidationPriceStatus: z.string(),
  cumFunding: PositionCumFundingSchema,
  openedAt: z.string().nullable(),
  snapshotAsOf: z.string().nullable(),
  quality: z.string(),
  initialMarginFraction: z.string().nullable().optional(),
  allocatedMargin: z.string().nullable().optional(),
  marginMode: z.string().optional(),
  markSource: z.string().optional(),
  finalized: z.boolean().optional(),
});

export const MarketPositionSchema = z.object({
  snapshotTs: z.string().optional(),
  userAddress: z.string().optional(),
  accountIndex: z.string().optional(),
  accountKind: z.string().optional(),
  symbol: z.string(),
  coin: z.string(),
  dex: z.string().optional(),
  size: z.string(),
  side: PositionSideSchema,
  entryPrice: z.string().nullable(),
  markPrice: z.string().nullable(),
  positionValue: z.string().nullable(),
  unrealizedPnl: z.string().nullable(),
  leverageType: z.string(),
  liquidationPrice: z.string().nullable(),
  quality: z.string(),
});

export const WalletPnlPointSchema = z.object({
  timestamp: z.string(),
  realizedPnlUsd: z.string(),
  feesUsd: z.string(),
  builderFeesUsd: z.string(),
  fundingUsd: z.string().nullable(),
  netPnlUsd: z.string(),
  cumulativeNetPnlUsd: z.string(),
  volumeUsd: z.string(),
  fills: z.number().int(),
  closingFills: z.number().int(),
  winningCloses: z.number().int(),
  liquidations: z.number().int(),
});

export const WalletPnlDaySchema = z.object({
  date: z.string(),
  netPnlUsd: z.string(),
});

export const WalletPerformanceSchema = z.object({
  windowStart: z.string(),
  windowEnd: z.string(),
  realizedPnlUsd: z.string(),
  feesUsd: z.string(),
  builderFeesUsd: z.string(),
  fundingUsd: z.string().nullable(),
  netPnlUsd: z.string(),
  volumeUsd: z.string(),
  returnOnVolume: z.string().nullable(),
  fills: z.number().int(),
  closingFills: z.number().int(),
  winningCloses: z.number().int(),
  winRate: z.string().nullable(),
  liquidations: z.number().int(),
  activeDays: z.number().int(),
  bestDay: WalletPnlDaySchema.nullable(),
  worstDay: WalletPnlDaySchema.nullable(),
  maxDrawdownUsd: z.string(),
  dailyPnlSharpe: z.string().nullable(),
  firstTradeAt: z.string().nullable(),
  lastTradeAt: z.string().nullable(),
});

export const WalletFillSchema = z.object({
  timestamp: z.string(),
  tradeId: z.number().int(),
  symbol: z.string(),
  side: z.enum(['buy', 'sell']),
  price: z.string().nullable(),
  size: z.string().nullable(),
  notionalUsd: z.string().nullable(),
  direction: z.string().nullable(),
  taker: z.boolean(),
  closedPnl: z.string().nullable(),
  fee: z.string().nullable(),
  feeToken: z.string().nullable(),
  startPosition: z.string().nullable(),
  liquidation: z.boolean(),
  orderId: z.number().int(),
  txHash: z.string().nullable(),
});

export const WalletTransferSchema = z.object({
  id: z.string(),
  timestamp: z.string(),
  type: z.string(),
  direction: z.enum(['in', 'out', 'internal', 'other']),
  counterparty: z.string().optional(),
  token: z.string().nullable(),
  amount: z.string().nullable(),
  usdValue: z.string().nullable(),
  fee: z.string().nullable(),
  feeToken: z.string().nullable(),
  txHash: z.string(),
});

export const WalletTransferTypeTotalSchema = z.object({
  type: z.string(),
  direction: z.enum(['in', 'out', 'internal', 'other']),
  events: z.number().int(),
  usdValue: z.string(),
  feesUsd: z.string(),
});

export const WalletTransferSummarySchema = z.object({
  windowStart: z.string(),
  windowEnd: z.string(),
  depositsUsd: z.string(),
  withdrawalsUsd: z.string(),
  transfersInUsd: z.string(),
  transfersOutUsd: z.string(),
  netFlowUsd: z.string(),
  feesUsd: z.string(),
  events: z.number().int(),
  byType: z.array(WalletTransferTypeTotalSchema),
});

export const WalletPnlPointArrayResponseSchema = ApiResponseSchema(z.array(WalletPnlPointSchema));
export const WalletPerformanceResponseSchema = ApiResponseSchema(WalletPerformanceSchema);
export const WalletFillArrayResponseSchema = ApiResponseSchema(z.array(WalletFillSchema));
export const WalletTransferArrayResponseSchema = ApiResponseSchema(z.array(WalletTransferSchema));
export const WalletTransferSummaryResponseSchema = ApiResponseSchema(WalletTransferSummarySchema);

export const FundingPaymentSchema = z.object({
  timestamp: z.string(),
  symbol: z.string(),
  coin: z.string(),
  dex: z.string().optional(),
  positionSize: z.string().nullable(),
  fundingRate: z.string().nullable(),
  fundingAmount: z.string().nullable(),
  direction: z.string(),
  blockNumber: z.number().optional(),
});

export const PositionChangeSchema = z.object({
  timestamp: z.string(),
  accountIndex: z.string().optional(),
  accountKind: z.string().optional(),
  symbol: z.string(),
  coin: z.string(),
  dex: z.string().optional(),
  side: TradeSideSchema,
  price: z.string().nullable(),
  size: z.string().nullable(),
  startPosition: z.string().nullable(),
  endPosition: z.string().nullable(),
  entryPriceAfter: z.string().nullable(),
  eventType: z.string(),
  cause: z.string(),
  direction: z.string().optional(),
  closedPnl: z.string().nullable().optional(),
  realizedPnl: z.string().optional(),
  fee: z.string().nullable(),
  feeToken: z.string(),
  crossed: z.boolean().optional(),
  isMaker: z.boolean().optional(),
  tradeId: z.number(),
  orderId: z.number().nullable(),
  openedAt: z.string().nullable(),
  seq: z.number().optional(),
  blockNumber: z.number().optional(),
  eventIndex: z.number().optional(),
  continuity: z.string(),
  positionSizeBefore: z.string().optional(),
  positionSizeAfter: z.string().optional(),
  feeRate: z.string().nullable().optional(),
  feeUsdc: z.string().nullable().optional(),
  usdcAmount: z.string().optional(),
  finalized: z.boolean().optional(),
});

export const AccountSummarySchema = z.object({
  snapshotTs: z.string().optional(),
  accountIndex: z.string().optional(),
  dex: z.string().optional(),
  accountValue: z.string().nullable().optional(),
  crossAccountValue: z.string().nullable().optional(),
  collateral: z.string().nullable().optional(),
  totalMarginUsed: z.string().nullable().optional(),
  crossMaintenanceMarginUsed: z.string().nullable().optional(),
  withdrawable: z.string().nullable().optional(),
  totalPositionValue: z.string().nullable(),
  totalUnrealizedPnl: z.string().nullable(),
  longValue: z.string().nullable(),
  shortValue: z.string().nullable(),
  nPositions: z.number(),
  accountMode: z.string().optional(),
  snapshotAsOf: z.string().nullable().optional(),
  quality: z.string(),
});

export const MarketPositionsSummarySchema = z.object({
  snapshotTs: z.string().nullable(),
  symbol: z.string(),
  coin: z.string(),
  dex: z.string().optional(),
  longCount: z.number(),
  shortCount: z.number(),
  longSize: z.string(),
  shortSize: z.string(),
  longValue: z.string().nullable(),
  shortValue: z.string().nullable(),
  longAvgEntryPrice: z.string().nullable(),
  shortAvgEntryPrice: z.string().nullable(),
  longPositionsWithEntry: z.number(),
  shortPositionsWithEntry: z.number(),
  longTop10ValueShare: z.string().nullable(),
  shortTop10ValueShare: z.string().nullable(),
  top10ValueShare: z.string().nullable(),
  quality: z.string(),
});

export const WalletPositionsSchema = z.object({
  positions: z.array(PositionSchema),
  account: AccountSummarySchema.nullable(),
  accountSeen: z.string().optional(),
});

export const LighterL1AccountSchema = z.object({
  accountIndex: z.string(),
  accountType: z.number(),
  firstSeen: z.string().nullable(),
});

export const LighterL1AccountsSchema = z.object({
  l1Address: z.string(),
  totalAccounts: z.number(),
  accounts: z.array(LighterL1AccountSchema),
});

export const WalletPositionsResponseSchema = ApiResponseSchema(WalletPositionsSchema);
export const PositionArrayResponseSchema = ApiResponseSchema(z.array(PositionSchema));
export const MarketPositionArrayResponseSchema = ApiResponseSchema(z.array(MarketPositionSchema));
export const FundingPaymentArrayResponseSchema = ApiResponseSchema(z.array(FundingPaymentSchema));
export const PositionChangeArrayResponseSchema = ApiResponseSchema(z.array(PositionChangeSchema));
export const AccountSummaryArrayResponseSchema = ApiResponseSchema(z.array(AccountSummarySchema));
export const MarketPositionsSummaryArrayResponseSchema = ApiResponseSchema(z.array(MarketPositionsSummarySchema));
export const LighterL1AccountsResponseSchema = ApiResponseSchema(LighterL1AccountsSchema);

export const PositionsFreshnessSchema = z.object({
  venue: z.string(),
  product: z.string(),
  liveSnapshotTs: z.string().nullable(),
  liveAgeSeconds: z.number().nullable(),
  stale: z.boolean(),
  liveQuality: z.string().nullable(),
  hourlySnapshotTs: z.string().nullable(),
  builtThrough: z.string().nullable(),
  finalizedThrough: z.string().nullable(),
});

export const PositionsFreshnessArrayResponseSchema = ApiResponseSchema(z.array(PositionsFreshnessSchema));

// =============================================================================
// Liquidation Levels Schemas (projected forced-liquidation levels)
// =============================================================================

export const LiquidationLevelBucketSchema = z.object({
  price: z.number(),
  longNotional: z.number(),
  shortNotional: z.number(),
  longCount: z.number(),
  shortCount: z.number(),
});

export const LiquidationLevelsSchema = z.object({
  midPrice: z.number(),
  snapshotTs: z.string(),
  snapshotTsMs: z.number(),
  blockNumber: z.number(),
  totalLong: z.number(),
  totalShort: z.number(),
  flaggedNotional: z.number(),
  levels: z.array(LiquidationLevelBucketSchema),
});

export const LiquidationLevelsResponseSchema = ApiResponseSchema(LiquidationLevelsSchema);

export const LiquidationLevelsHistoryItemSchema = z.object({
  snapshotTs: z.string(),
  snapshotTsMs: z.number(),
  blockNumber: z.number(),
  midPrice: z.number(),
  totalLong: z.number(),
  totalShort: z.number(),
  flaggedNotional: z.number(),
  levels: z.array(LiquidationLevelBucketSchema).optional(),
});

export const LiquidationLevelsHistoryResponseSchema = ApiResponseSchema(
  z.array(LiquidationLevelsHistoryItemSchema)
);

// =============================================================================
// Trigger Levels Schemas (pending stop-loss / take-profit orders)
// =============================================================================

export const TriggerLevelBucketSchema = z.object({
  priceBucket: z.number(),
  bidCount: z.number(),
  bidSize: z.number(),
  askCount: z.number(),
  askSize: z.number(),
});

export const TriggerLevelsSchema = z.object({
  midPrice: z.number(),
  // Block time of the newest trigger order event; null when unknown.
  asOf: z.string().nullable().optional(),
  asOfBlock: z.number().int().nonnegative().nullable().optional(),
  totalBidSize: z.number(),
  totalAskSize: z.number(),
  levels: z.array(TriggerLevelBucketSchema),
});

export const TriggerLevelsResponseSchema = ApiResponseSchema(TriggerLevelsSchema);

export const TriggerLevelsHistoryItemSchema = z.object({
  snapshotTs: z.string(),
  snapshotTsMs: z.number(),
  midPrice: z.number(),
  totalBidSize: z.number(),
  totalAskSize: z.number(),
  levels: z.array(TriggerLevelBucketSchema).optional(),
});

export const TriggerLevelsHistoryResponseSchema = ApiResponseSchema(
  z.array(TriggerLevelsHistoryItemSchema)
);

// =============================================================================
// Coin Freshness Schemas
// =============================================================================

export const DataTypeFreshnessInfoSchema = z.object({
  lastUpdated: z.string().nullable().optional(),
  lagMs: z.number().nullable().optional(),
});

export const CoinFreshnessSchema = z.object({
  symbol: z.string().optional(),
  coin: z.string(),
  exchange: z.string(),
  measuredAt: z.string(),
  orderbook: DataTypeFreshnessInfoSchema,
  trades: DataTypeFreshnessInfoSchema,
  // HIP-4 has no funding, so its freshness leaves the bucket out.
  funding: DataTypeFreshnessInfoSchema.optional(),
  openInterest: DataTypeFreshnessInfoSchema,
  liquidations: DataTypeFreshnessInfoSchema.optional(),
});

export const CoinFreshnessResponseSchema = z.object({
  success: z.boolean().optional(),
  data: CoinFreshnessSchema,
  meta: ApiMetaSchema.optional(),
});

export const SpotFreshnessSchema = z
  .object({
    symbol: z.string(),
    coin: z.string(),
    exchange: z.string(),
    measuredAt: z.string(),
    orderbook: DataTypeFreshnessInfoSchema.optional(),
    trades: DataTypeFreshnessInfoSchema.optional(),
    l4Checkpoints: DataTypeFreshnessInfoSchema.optional(),
    l4Diffs: DataTypeFreshnessInfoSchema.optional(),
    orders: DataTypeFreshnessInfoSchema.optional(),
    twap: DataTypeFreshnessInfoSchema.optional(),
  })
  .passthrough();

export const SpotFreshnessResponseSchema = z.object({
  success: z.boolean().optional(),
  data: SpotFreshnessSchema,
  meta: ApiMetaSchema.optional(),
});

// =============================================================================
// Coin Summary Schemas
// =============================================================================

export const CoinSummarySchema = z.object({
  coin: z.string(),
  // Time of the market data the summary is built from; null when unknown.
  timestamp: z.string().nullable().optional(),
  markPrice: z.string().nullable().optional(),
  oraclePrice: z.string().nullable().optional(),
  midPrice: z.string().nullable().optional(),
  fundingRate: z.string().nullable().optional(),
  premium: z.string().nullable().optional(),
  openInterest: z.string().nullable().optional(),
  volume24h: z.string().nullable().optional(),
  liquidationVolume24h: z.number().nullable().optional(),
  longLiquidationVolume24h: z.number().nullable().optional(),
  shortLiquidationVolume24h: z.number().nullable().optional(),
});

export const CoinSummaryResponseSchema = z.object({
  success: z.boolean().optional(),
  data: CoinSummarySchema,
  meta: ApiMetaSchema.optional(),
});

// =============================================================================
// Price Snapshot Schemas
// =============================================================================

export const PriceSnapshotSchema = z.object({
  timestamp: z.string(),
  markPrice: z.string().nullable().optional(),
  oraclePrice: z.string().nullable().optional(),
  midPrice: z.string().nullable().optional(),
});

export const PriceSnapshotArrayResponseSchema = z.object({
  success: z.boolean().optional(),
  data: z.array(PriceSnapshotSchema),
  meta: ApiMetaSchema.optional(),
});

// =============================================================================
// Cumulative Volume Delta Schemas
// =============================================================================

export const CvdBucketSchema = z.object({
  timestamp: z.string(),
  timestampMs: z.number(),
  buyVolume: z.number(),
  sellVolume: z.number(),
  delta: z.number(),
  cumulativeDelta: z.number(),
});

export const CvdBucketArrayResponseSchema = ApiResponseSchema(z.array(CvdBucketSchema));

// =============================================================================
// Build-and-above dataset schemas: trade intent, USDC flows, moving-average
// breadth and positioning
// =============================================================================

export const TradeIntentBucketSchema = z.object({
  timestamp: z.string(),
  timestampMs: z.number(),
  close: z.number().nullable(),
  priceSource: z.string().nullable(),
  openLong: z.number(),
  openShort: z.number(),
  tpLong: z.number(),
  tpShort: z.number(),
  stopLong: z.number(),
  stopShort: z.number(),
  flipLs: z.number(),
  flipSl: z.number(),
  mmUsd: z.number(),
  winnersFlow: z.number().nullable(),
  losersFlow: z.number().nullable(),
  winnersNet: z.number().nullable(),
  winnersGross: z.number().nullable(),
  losersNet: z.number().nullable(),
  losersGross: z.number().nullable(),
  winnersCount: z.number().int().nullable(),
  losersCount: z.number().int().nullable(),
  quality: z.string(),
  isFinal: z.boolean(),
  preliminary: z.boolean(),
  preliminaryFrom: z.string().nullable(),
  preliminaryFromMs: z.number().nullable(),
  method: z.string(),
});

export const TradeIntentBucketArrayResponseSchema = ApiResponseSchema(z.array(TradeIntentBucketSchema));

export const UsdcFlowEventSchema = z.object({
  id: z.string(),
  timestamp: z.string(),
  timestampMs: z.number(),
  kind: z.string(),
  amountUsd: z.number(),
  feeUsd: z.number(),
  user: z.string().nullable(),
  txHash: z.string().nullable(),
  blockNumber: z.number(),
  eventIndex: z.number(),
});

export const UsdcFlowEventArrayResponseSchema = ApiResponseSchema(z.array(UsdcFlowEventSchema));

export const UsdcFlowVolumeBucketSchema = z.object({
  timestamp: z.string(),
  timestampMs: z.number(),
  depositUsd: z.number(),
  depositCount: NonNegativeIntegerSchema,
  withdrawUsd: z.number(),
  withdrawCount: NonNegativeIntegerSchema,
  evmInUsd: z.number(),
  evmInCount: NonNegativeIntegerSchema,
  evmOutUsd: z.number(),
  evmOutCount: NonNegativeIntegerSchema,
  netUsd: z.number(),
});

export const UsdcFlowVolumeBucketArrayResponseSchema = ApiResponseSchema(z.array(UsdcFlowVolumeBucketSchema));

export const BreadthMaCountsSchema = z.object({
  candidates: NonNegativeIntegerSchema,
  eligible: NonNegativeIntegerSchema,
  above: NonNegativeIntegerSchema,
  at: NonNegativeIntegerSchema,
  below: NonNegativeIntegerSchema,
  excludedStalePrice: NonNegativeIntegerSchema,
  excludedShortHistory: NonNegativeIntegerSchema,
});

export const BreadthMaDistanceSchema = z.object({
  p25: z.number().nullable(),
  median: z.number().nullable(),
  p75: z.number().nullable(),
});

export const BreadthMaReadingSchema = z.object({
  timestamp: z.string(),
  timestampMs: z.number(),
  calculatedAt: z.string(),
  calculatedAtMs: z.number(),
  n: z.number().int(),
  method: z.string(),
  valuePct: z.number().nullable(),
  coverageRatio: z.number().min(0).max(1),
  counts: BreadthMaCountsSchema,
  distance: BreadthMaDistanceSchema,
  isFinal: z.boolean(),
});

export const BreadthMaReadingResponseSchema = ApiResponseSchema(BreadthMaReadingSchema);
export const BreadthMaReadingArrayResponseSchema = ApiResponseSchema(z.array(BreadthMaReadingSchema));

export const PositioningReadingSchema = z.object({
  symbol: z.string(),
  window: z.string(),
  windowStart: z.string(),
  windowStartMs: z.number(),
  windowEnd: z.string(),
  windowEndMs: z.number(),
  oiStart: z.number().nullable(),
  oiEnd: z.number().nullable(),
  markStart: z.number().nullable(),
  markEnd: z.number().nullable(),
  oiBuckets: NonNegativeIntegerSchema,
  buyUsd: z.number(),
  sellUsd: z.number(),
  liqLongUsd: z.number(),
  liqShortUsd: z.number(),
  liqLongCount: NonNegativeIntegerSchema,
  liqShortCount: NonNegativeIntegerSchema,
  typicalPrice: z.number().nullable(),
  typicalOi: z.number().nullable(),
  typicalFlow: z.number().nullable(),
  typicalWindows: NonNegativeIntegerSchema,
});

export const PositioningReadingArrayResponseSchema = ApiResponseSchema(z.array(PositioningReadingSchema));

export const MomentumScoreSchema = z.object({
  symbol: z.string(),
  timestamp: z.string(),
  timestampMs: z.number(),
  lookback: z.string(),
  method: z.string(),
  ret: z.number().nullable(),
  vol: z.number().nullable(),
  score: z.number(),
  pctRank: z.number().min(0).max(1),
  quintile: z.number().int().min(1).max(5),
  inTop25: z.boolean(),
  inTop50: z.boolean(),
  isFinal: z.boolean(),
});

export const MomentumScoreArrayResponseSchema = ApiResponseSchema(z.array(MomentumScoreSchema));

export const MomentumHoldingSchema = z.object({
  symbol: z.string(),
  weight: z.number(),
});

export const MomentumReturnSchema = z.object({
  timestamp: z.string(),
  timestampMs: z.number(),
  calculatedAt: z.string(),
  calculatedAtMs: z.number(),
  lookback: z.string(),
  universe: z.string(),
  method: z.string(),
  ret: z.number(),
  longRet: z.number(),
  shortRet: z.number(),
  hours: NonNegativeIntegerSchema,
  longs: NonNegativeIntegerSchema,
  shorts: NonNegativeIntegerSchema,
  holdings: z.array(MomentumHoldingSchema).optional(),
  isFinal: z.boolean(),
});

export const MomentumReturnArrayResponseSchema = ApiResponseSchema(z.array(MomentumReturnSchema));

// =============================================================================
// HIP-3 Oracle Schemas
// =============================================================================

export const Hip3OracleDiscoveryBoundsSchema = z.object({
  symbol: z.string(),
  referencePrice: z.number(),
  referenceSource: z.enum(['external', 'mark']),
  maxLeverage: z.number(),
  boundFraction: z.number(),
  lowerBound: z.number(),
  upperBound: z.number(),
  blockNumber: z.number(),
  timestamp: z.string(),
  timestampMs: z.number(),
});

export const Hip3OracleExternalPriceSchema = z.object({
  symbol: z.string(),
  externalPrice: z.number().nullable().optional(),
  markPrice: z.number().nullable().optional(),
  blockNumber: z.number(),
  timestamp: z.string(),
  timestampMs: z.number(),
});

export const Hip3OracleDiscoveryBoundsResponseSchema = ApiResponseSchema(Hip3OracleDiscoveryBoundsSchema);
export const Hip3OracleExternalPriceResponseSchema = ApiResponseSchema(Hip3OracleExternalPriceSchema);

// =============================================================================
// HIP-4 Question Schemas
// =============================================================================

export const Hip4QuestionSchema = z
  .object({
    questionId: z.number(),
    name: z.string(),
    description: z.string(),
    fallbackOutcomeId: z.number(),
    namedOutcomeIds: z.array(z.number()),
    settledNamedOutcomes: z.array(z.number()),
    firstSeenAt: z.string(),
    lastUpdatedAt: z.string(),
  })
  .passthrough();

export const Hip4QuestionResponseSchema = ApiResponseSchema(Hip4QuestionSchema);
export const Hip4QuestionArrayResponseSchema = ApiResponseSchema(z.array(Hip4QuestionSchema));

// =============================================================================
// Wallet Classification Schemas
// =============================================================================

export const WalletClassifyMetricsSchema = z.object({
  totalOrders: z.number().optional(),
  cancelRate: z.number().optional(),
  fillRate: z.number().optional(),
  orderToTradeRatio: z.number().optional(),
  iocRatio: z.number().optional(),
  postOnlyRatio: z.number().optional(),
  tpslRatio: z.number().optional(),
  triggerOrderRatio: z.number().optional(),
  uniqueCoinsTraded: z.number().optional(),
  usesTpsl: z.boolean().optional(),
  usesBuilder: z.boolean().optional(),
  topBuilder: z.string().nullable().optional(),
  avgOrderSizeUsd: z.number().optional(),
  maxOrderSizeUsd: z.number().optional(),
  medianCancelSpeedMs: z.number().optional(),
  activeHours: z.number().optional(),
  totalFills: z.number().optional(),
  totalVolumeUsd: z.number().optional(),
  makerRatio: z.number().optional(),
  longShortRatio: z.number().optional(),
  buyVolumeUsd: z.number().optional(),
  sellVolumeUsd: z.number().optional(),
  totalFeesUsd: z.number().optional(),
  realizedPnlUsd: z.number().optional(),
  liquidationCount: z.number().optional(),
  maxSingleFillUsd: z.number().optional(),
  uniqueFillCoins: z.number().optional(),
  usesTwap: z.boolean().optional(),
  twapFillRatio: z.number().optional(),
  usesCloid: z.boolean().optional(),
  cloidRatio: z.number().optional(),
  usesPriorityGas: z.boolean().optional(),
  totalPriorityGasPaid: z.number().optional(),
  totalBuilderFeesPaid: z.number().optional(),
});

export const ClassifiedWalletSchema = z.object({
  address: z.string(),
  metrics: WalletClassifyMetricsSchema,
  period: z.string(),
});

export const WalletClassificationSchema = z.object({
  wallets: z.array(ClassifiedWalletSchema),
  total: z.number(),
  date: z.string(),
});

export const WalletClassificationResponseSchema = ApiResponseSchema(WalletClassificationSchema);

// =============================================================================
// Symbol Universe Schemas
// =============================================================================

export const SymbolEntrySchema = z.object({
  symbol: z.string(),
  exchange: z.string(),
  coverageFrom: z.string().nullable().optional(),
  coverageTo: z.string().nullable().optional(),
  dataTypes: z.array(z.string()),
  coverageByType: z.record(z.string()).optional(),
  sizePerDay: z.record(z.number()).optional(),
  slug: z.string().nullable().optional(),
  outcomePair: z.tuple([z.string(), z.string()]).nullable().optional(),
  displayTitle: z.string().nullable().optional(),
  isSettled: z.boolean().nullable().optional(),
  isActive: z.boolean().nullable().optional(),
});

/**
 * `GET /v1/symbols`. With the API version the SDK sends, the list is the
 * standard envelope's `data`; the older body carried it as `symbols`.
 */
export const SymbolsResponseSchema = z.union([
  ApiResponseSchema(z.array(SymbolEntrySchema)),
  z.object({ symbols: z.array(SymbolEntrySchema) }),
]);

// =============================================================================
// Sports Odds Schemas
// =============================================================================
//
// Enumerated fields are plain strings here so a value added to the API later
// does not fail validation; the types name the values served today.

export const SportsLeagueSchema = z.object({
  league: z.string(),
  name: z.string(),
  sport: z.string(),
  way: z.number().int(),
  venues: z.array(z.string()),
});

export const SportsLeagueArrayResponseSchema = ApiResponseSchema(z.array(SportsLeagueSchema));

export const SportsFeeScheduleSchema = z.object({
  schedule: z.string(),
  effectiveFrom: z.string(),
  source: z.string(),
});

export const SportsVenueSchema = z.object({
  venue: z.string(),
  name: z.string(),
  kind: z.string(),
  priceFormat: z.string(),
  clock: z.string(),
  hasBid: z.boolean(),
  feeSchedule: SportsFeeScheduleSchema.nullable(),
  availableFrom: z.string().nullable(),
  availableFromMs: z.number().nullable(),
});

export const SportsVenueArrayResponseSchema = ApiResponseSchema(z.array(SportsVenueSchema));

export const SportsCoverageGapSchema = z.object({
  from: z.string(),
  fromMs: z.number(),
  to: z.string().nullable(),
  toMs: z.number().nullable(),
  reason: z.string(),
});

export const SportsVenueCoverageSchema = z.object({
  venue: z.string(),
  name: z.string(),
  availableFrom: z.string().nullable(),
  availableFromMs: z.number().nullable(),
  gaps: z.array(SportsCoverageGapSchema),
});

export const SportsVenueCoverageArrayResponseSchema = ApiResponseSchema(z.array(SportsVenueCoverageSchema));

export const SportsTeamSchema = z.object({
  teamId: z.string(),
  name: z.string().nullable(),
  short: z.string().nullable(),
  abbr: z.string().nullable(),
});

export const SportsVenueRefSchema = z.object({
  venue: z.string(),
  venueEventId: z.string(),
  method: z.string(),
  confidence: z.number(),
});

const SportsEventBaseSchema = z.object({
  eventId: z.string(),
  slug: z.string(),
  league: z.string(),
  leagueName: z.string().nullable(),
  sport: z.string(),
  home: SportsTeamSchema,
  away: SportsTeamSchema,
  homeKnown: z.boolean(),
  neutralSite: z.boolean().nullable(),
  scheduledStart: z.string(),
  scheduledStartMs: z.number(),
  status: z.string(),
});

export const SportsEventSchema = SportsEventBaseSchema.extend({
  venues: z.array(SportsVenueRefSchema),
});

export const SportsEventArrayResponseSchema = ApiResponseSchema(z.array(SportsEventSchema));

export const SportsVenueEventSchema = SportsVenueRefSchema.extend({
  venueName: z.string(),
  title: z.string().nullable(),
  participantA: z.string().nullable(),
  participantB: z.string().nullable(),
  participantAIsHome: z.boolean(),
  scheduledStart: z.string().nullable(),
  scheduledStartMs: z.number().nullable(),
  startPrecision: z.string().nullable(),
  status: z.string().nullable(),
});

export const SportsFeeAdjustedSchema = z.object({
  prob: z.number(),
  decimal: z.number(),
  basis: z.string(),
  schedule: z.string(),
});

export const SportsOutcomeSchema = z.object({
  side: z.string(),
  line: z.number().nullable(),
  negated: z.boolean(),
  marketId: z.string(),
  outcomeId: z.string(),
  status: z.string(),
  phase: z.string(),
  prob: z.number().nullable(),
  decimal: z.number().nullable(),
  american: z.number().nullable(),
  bidProb: z.number().nullable(),
  priceNative: z.number().nullable(),
  priceFormat: z.string(),
  feeAdjusted: SportsFeeAdjustedSchema.nullable(),
  time: z.string().nullable(),
  timeMs: z.number().nullable(),
  observedAt: z.string().nullable(),
  observedAtMs: z.number().nullable(),
  bn: z.number().optional(),
  blockTime: z.string().nullable().optional(),
  blockTimeMs: z.number().nullable().optional(),
});

export const SportsMarketLineSchema = z.object({
  marketType: z.string(),
  line: z.number().nullable(),
  main: z.boolean(),
  outcomes: z.array(SportsOutcomeSchema),
});

export const SportsVenueOddsSchema = z.object({
  venue: z.string(),
  venueName: z.string(),
  venueEventIds: z.array(z.string()),
  collected: z.boolean(),
  markets: z.array(SportsMarketLineSchema),
  otherOutcomes: z.array(SportsOutcomeSchema.extend({ marketType: z.string() })).optional(),
});

export const SportsOddsSchema = z.object({
  eventId: z.string(),
  venues: z.array(SportsVenueOddsSchema),
});

export const SportsOddsResponseSchema = ApiResponseSchema(SportsOddsSchema);

export const SportsEventDetailSchema = SportsEventBaseSchema.extend({
  venues: z.array(SportsVenueEventSchema),
  odds: z.object({ venues: z.array(SportsVenueOddsSchema) }),
});

export const SportsEventDetailResponseSchema = ApiResponseSchema(SportsEventDetailSchema);

export const SportsOddsHistoryRowSchema = SportsOutcomeSchema.extend({
  venue: z.string(),
  marketType: z.string(),
  kind: z.string(),
});

export const SportsOddsHistoryRowArrayResponseSchema = ApiResponseSchema(z.array(SportsOddsHistoryRowSchema));

// =============================================================================
// SEC EDGAR Schemas
// =============================================================================
//
// Form types, statuses and units are plain strings so a value SEC adds later
// does not fail validation. Times the API does not know are null.

export const SecFilingItemSchema = z.object({
  code: z.string(),
  title: z.string().nullable(),
});

export const SecFilingCompanySchema = z.object({
  cik: z.number().int(),
  name: z.string(),
});

export const SecFilingSchema = z.object({
  accession: z.string(),
  form: z.string(),
  items: z.array(SecFilingItemSchema),
  acceptedAt: z.string().nullable(),
  acceptedAtMs: z.number().nullable(),
  filedDate: z.string(),
  periodOfReport: z.string().nullable(),
  observedAt: z.string().nullable(),
  observedAtMs: z.number().nullable(),
  companies: z.array(SecFilingCompanySchema),
  primaryDocument: z.string().nullable(),
  sizeBytes: z.number().nullable(),
  isXbrl: z.boolean().nullable(),
  isInlineXbrl: z.boolean().nullable(),
  url: z.string().nullable(),
  indexUrl: z.string(),
});

export const SecFilingArrayResponseSchema = ApiResponseSchema(z.array(SecFilingSchema));
export const SecFilingResponseSchema = ApiResponseSchema(SecFilingSchema);

export const SecReactionPointSchema = z.object({
  time: z.string().nullable(),
  timeMs: z.number().nullable(),
  mid: z.number().nullable(),
  bookTime: z.string().nullable(),
  bookTimeMs: z.number().nullable(),
  movePct: z.number().nullable().optional(),
});

export const SecReactionSchema = z.object({
  status: z.string(),
  at: SecReactionPointSchema,
  '5m': SecReactionPointSchema,
  '1h': SecReactionPointSchema,
  '24h': SecReactionPointSchema,
  nextOpen: SecReactionPointSchema,
  measuredAt: z.string().nullable(),
});

export const Hip3FilingMarketSchema = z.object({
  symbol: z.string(),
  cik: z.number().int(),
  reaction: SecReactionSchema.nullable(),
});

export const Hip3FilingSchema = SecFilingSchema.extend({
  markets: z.array(Hip3FilingMarketSchema),
});

export const Hip3FilingArrayResponseSchema = ApiResponseSchema(z.array(Hip3FilingSchema));

export const SecFactSchema = z.object({
  taxonomy: z.string(),
  concept: z.string(),
  unit: z.string(),
  periodStart: z.string().nullable(),
  periodEnd: z.string(),
  value: z.number(),
  accession: z.string(),
  form: z.string(),
  fy: z.number().int().nullable(),
  fp: z.string().nullable(),
  filedDate: z.string(),
  frame: z.string().nullable(),
  acceptedAt: z.string().nullable(),
  acceptedAtMs: z.number().nullable(),
  reports: z.number().int(),
  firstValue: z.number(),
  firstAccession: z.string(),
});

export const SecFactArrayResponseSchema = ApiResponseSchema(z.array(SecFactSchema));

export const SecCompanyMarketSchema = z.object({
  venue: z.string(),
  symbol: z.string(),
});

export const SecCompanySchema = z.object({
  cik: z.number().int(),
  name: z.string(),
  tickers: z.array(z.string()),
  exchanges: z.array(z.string()),
  entityType: z.string(),
  sic: z.string(),
  sicDescription: z.string(),
  formerNames: z.array(z.string()),
  markets: z.array(SecCompanyMarketSchema),
});

export const SecCompanyArrayResponseSchema = ApiResponseSchema(z.array(SecCompanySchema));

export const SecDocumentSchema = z.object({
  accession: z.string(),
  seq: z.number().int(),
  type: z.string(),
  filename: z.string().nullable(),
  description: z.string().nullable(),
  markup: z.string().nullable(),
  size: z.number(),
  textAvailable: z.boolean(),
  textLength: z.number().int(),
  originalLength: z.number().int(),
  textTruncated: z.boolean(),
  textOmitted: z.string().nullable(),
  url: z.string(),
});

export const SecDocumentArrayResponseSchema = ApiResponseSchema(z.array(SecDocumentSchema));

export const SecDocumentTextSchema = z.object({
  accession: z.string(),
  seq: z.number().int(),
  type: z.string(),
  filename: z.string().nullable(),
  description: z.string().nullable(),
  markup: z.string(),
  format: z.string(),
  text: z.string(),
  offset: z.number().int(),
  length: z.number().int(),
  textLength: z.number().int(),
  textTruncated: z.boolean(),
  url: z.string(),
});

export const SecDocumentTextResponseSchema = ApiResponseSchema(SecDocumentTextSchema);

// =============================================================================
// Capabilities Schemas
// =============================================================================

export const CapabilitySchema = z.object({
  // `all`: a row that belongs to no single venue (sports odds, SEC filings, facts and documents).
  venue: z.union([VenueSchema, z.literal('all')]),
  datatype: z.string(),
  restRoutes: z.array(z.string()),
  wsChannels: z.array(z.string()),
  live: z.boolean(),
  replay: z.boolean(),
  availableFrom: z.string().nullable(),
  cadence: z.string(),
  pageLimit: z.number().nullable(),
  intervals: z.array(z.string()),
  notes: z.string().nullable(),
  wsEndpoint: z.string().optional(),
  plans: z.array(z.string()).optional(),
});

export const CapabilitiesResponseSchema = ApiResponseSchema(z.array(CapabilitySchema));

// =============================================================================
// Type exports (inferred from schemas)
// =============================================================================

export type ValidatedApiMeta = z.infer<typeof ApiMetaSchema>;
export type ValidatedPriceLevel = z.infer<typeof PriceLevelSchema>;
export type ValidatedOrderBook = z.infer<typeof OrderBookSchema>;
export type ValidatedTrade = z.infer<typeof TradeSchema>;
export type ValidatedInstrument = z.infer<typeof InstrumentSchema>;
export type ValidatedFundingRate = z.infer<typeof FundingRateSchema>;
export type ValidatedOpenInterest = z.infer<typeof OpenInterestSchema>;
export type ValidatedHip4OpenInterest = z.infer<typeof Hip4OpenInterestSchema>;
export type ValidatedCandle = z.infer<typeof CandleSchema>;
export type ValidatedLiquidation = z.infer<typeof LiquidationSchema>;
export type ValidatedWsServerMessage = z.infer<typeof WsServerMessageSchema>;
export type ValidatedLighterLiveOrderbook = z.infer<typeof LighterLiveOrderbookSchema>;
export type ValidatedLighterLiveTrade = z.infer<typeof LighterLiveTradeSchema>;
export type ValidatedLighterLiveStats = z.infer<typeof LighterLiveStatsSchema>;
export type ValidatedMempoolItem = z.infer<typeof MempoolItemSchema>;
export type ValidatedLighterLiquidation = z.infer<typeof LighterLiquidationSchema>;
export type ValidatedLighterLiquidationVolume = z.infer<typeof LighterLiquidationVolumeSchema>;
export type ValidatedPosition = z.infer<typeof PositionSchema>;
export type ValidatedMarketPosition = z.infer<typeof MarketPositionSchema>;
export type ValidatedFundingPayment = z.infer<typeof FundingPaymentSchema>;
export type ValidatedPositionChange = z.infer<typeof PositionChangeSchema>;
export type ValidatedAccountSummary = z.infer<typeof AccountSummarySchema>;
export type ValidatedMarketPositionsSummary = z.infer<typeof MarketPositionsSummarySchema>;
export type ValidatedWalletPositions = z.infer<typeof WalletPositionsSchema>;
export type ValidatedCvdBucket = z.infer<typeof CvdBucketSchema>;
export type ValidatedTradeIntentBucket = z.infer<typeof TradeIntentBucketSchema>;
export type ValidatedUsdcFlowEvent = z.infer<typeof UsdcFlowEventSchema>;
export type ValidatedUsdcFlowVolumeBucket = z.infer<typeof UsdcFlowVolumeBucketSchema>;
export type ValidatedBreadthMaReading = z.infer<typeof BreadthMaReadingSchema>;
export type ValidatedPositioningReading = z.infer<typeof PositioningReadingSchema>;
export type ValidatedMomentumScore = z.infer<typeof MomentumScoreSchema>;
export type ValidatedMomentumReturn = z.infer<typeof MomentumReturnSchema>;
export type ValidatedHip3OracleDiscoveryBounds = z.infer<typeof Hip3OracleDiscoveryBoundsSchema>;
export type ValidatedHip3OracleExternalPrice = z.infer<typeof Hip3OracleExternalPriceSchema>;
export type ValidatedHip4Question = z.infer<typeof Hip4QuestionSchema>;
export type ValidatedWalletClassification = z.infer<typeof WalletClassificationSchema>;
export type ValidatedSymbolEntry = z.infer<typeof SymbolEntrySchema>;
export type ValidatedCapability = z.infer<typeof CapabilitySchema>;
export type ValidatedSportsLeague = z.infer<typeof SportsLeagueSchema>;
export type ValidatedSportsVenue = z.infer<typeof SportsVenueSchema>;
export type ValidatedSportsVenueCoverage = z.infer<typeof SportsVenueCoverageSchema>;
export type ValidatedSportsEvent = z.infer<typeof SportsEventSchema>;
export type ValidatedSportsEventDetail = z.infer<typeof SportsEventDetailSchema>;
export type ValidatedSportsOdds = z.infer<typeof SportsOddsSchema>;
export type ValidatedSportsOddsHistoryRow = z.infer<typeof SportsOddsHistoryRowSchema>;
export type ValidatedSecFiling = z.infer<typeof SecFilingSchema>;
export type ValidatedHip3Filing = z.infer<typeof Hip3FilingSchema>;
export type ValidatedSecFact = z.infer<typeof SecFactSchema>;
export type ValidatedSecCompany = z.infer<typeof SecCompanySchema>;
export type ValidatedSecDocument = z.infer<typeof SecDocumentSchema>;
export type ValidatedSecDocumentText = z.infer<typeof SecDocumentTextSchema>;

import type { z } from 'zod';
import { type HttpClient, cursorPage } from '../http';
import type {
  ApiResponse,
  SportsCoverageParams,
  SportsEvent,
  SportsEventDetail,
  SportsEventStatus,
  SportsEventsIterateParams,
  SportsEventsParams,
  SportsLeague,
  SportsLines,
  SportsMarket,
  SportsOdds,
  SportsOddsCurrentParams,
  SportsOddsHistoryIterateParams,
  SportsOddsHistoryParams,
  SportsOddsHistoryRow,
  SportsOddsParams,
  SportsOutcomes,
  SportsResponse,
  SportsVenue,
  SportsVenueCoverage,
  SportsVenues,
} from '../types';
import {
  SportsEventArrayResponseSchema,
  SportsEventDetailResponseSchema,
  SportsLeagueArrayResponseSchema,
  SportsOddsHistoryRowArrayResponseSchema,
  SportsOddsResponseSchema,
  SportsVenueArrayResponseSchema,
  SportsVenueCoverageArrayResponseSchema,
} from '../schemas';
import { checkLimit, checkOneOf, pinnedEnd, walkCursor } from './paging';

/** The market filters the sports odds routes accept. */
export const SPORTS_MARKETS: readonly SportsMarket[] = ['moneyline', 'spread', 'total'];

/** The event statuses the sports events route filters on. */
export const SPORTS_EVENT_STATUSES: readonly SportsEventStatus[] = [
  'scheduled', 'live', 'final', 'postponed', 'cancelled',
];

/** Largest page the sports events route accepts. */
export const SPORTS_EVENTS_MAX_LIMIT = 1000;

/** Largest page the sports odds history route accepts. */
export const SPORTS_HISTORY_MAX_LIMIT = 5000;

const LINES: readonly SportsLines[] = ['main', 'all'];
const OUTCOMES: readonly SportsOutcomes[] = ['canonical', 'all'];
const DAY_MS = 86_400_000;

/** `venues` as the one comma-separated value the API reads, or undefined for every venue. */
function venuesParam(venues: SportsVenues | undefined): string | undefined {
  if (venues === undefined || venues === null) return undefined;
  const list = typeof venues === 'string' ? [venues] : [...venues];
  const joined = list.map((v) => String(v).trim()).filter((v) => v !== '').join(',');
  return joined === '' ? undefined : joined;
}

/** The `{event_id}` path segment; refuses an empty id before sending. */
function eventPath(eventId: unknown): string {
  if (typeof eventId !== 'string' || eventId.trim() === '') {
    throw new TypeError('eventId is required: a sports event id from client.sports.events.list()');
  }
  return encodeURIComponent(eventId.trim());
}

function schema<T>(http: HttpClient, s: unknown): z.ZodType<ApiResponse<T>> | undefined {
  return http.validationEnabled ? (s as z.ZodType<ApiResponse<T>>) : undefined;
}

/** A response with its `meta`, which every sports route sends. */
function withMeta<T>(response: ApiResponse<T>): SportsResponse<T> {
  return { ...cursorPage(response), meta: response.meta };
}

/** Leagues at least one served venue lists (`client.sports.leagues`). */
export class SportsLeaguesResource {
  constructor(
    private http: HttpClient,
    private basePath: string = '/v1/sports',
  ) {}

  /**
   * List the leagues at least one served venue lists, with those venues.
   * The `league` id is the filter `events.list()` takes. 1 credit per call.
   */
  async list(): Promise<SportsLeague[]> {
    const response = await this.http.get<ApiResponse<SportsLeague[]>>(
      `${this.basePath}/leagues`,
      undefined,
      schema<SportsLeague[]>(this.http, SportsLeagueArrayResponseSchema),
    );
    return response.data;
  }
}

/** The venues served (`client.sports.venues`). */
export class SportsVenuesResource {
  constructor(
    private http: HttpClient,
    private basePath: string = '/v1/sports',
  ) {}

  /**
   * List the venues served: kind, price format, which clock their prices
   * carry, whether they quote a bid, the fee schedule in force, and the
   * first served instant (`availableFrom`). The `venue` slug is what the
   * `venue` and `venues` filters take. 1 credit per call.
   */
  async list(): Promise<SportsVenue[]> {
    const response = await this.http.get<ApiResponse<SportsVenue[]>>(
      `${this.basePath}/venues`,
      undefined,
      schema<SportsVenue[]>(this.http, SportsVenueArrayResponseSchema),
    );
    return response.data;
  }
}

/** Coverage per venue (`client.sports.coverage`). */
export class SportsCoverageResource {
  constructor(
    private http: HttpClient,
    private basePath: string = '/v1/sports',
  ) {}

  /**
   * Get each venue's first served instant and its coverage gaps in a window:
   * intervals when its prices were not collected (`not_collected`) or were
   * collected with a known loss (`incomplete`). Gaps shorter than 5 minutes
   * are not listed. 1 credit per call.
   *
   * @param params - `venues` (default every venue served) and the window (default the 30 days before now)
   */
  async get(params: SportsCoverageParams = {}): Promise<SportsVenueCoverage[]> {
    const response = await this.http.get<ApiResponse<SportsVenueCoverage[]>>(
      `${this.basePath}/coverage`,
      { venues: venuesParam(params.venues), start: params.start, end: params.end },
      schema<SportsVenueCoverage[]>(this.http, SportsVenueCoverageArrayResponseSchema),
    );
    return response.data;
  }
}

/** Canonical sports events (`client.sports.events`). */
export class SportsEventsResource {
  constructor(
    private http: HttpClient,
    private basePath: string = '/v1/sports',
  ) {}

  /**
   * Get one page of canonical events (games) by scheduled start, then event
   * id, each with the venue listings matched to it and how they were
   * matched. Only events at least one served venue lists.
   *
   * The window is on the scheduled start: by default from 24 hours before
   * now to 8 days after `start`. While `nextCursor` is set, pass it back with
   * the same filters and the same explicit `start`, and stop when it is
   * absent: a page can be short, or empty, and still have more to follow. The
   * SDK refuses a `cursor` without `start`, because the default `start` moves
   * with the clock and the API binds a cursor to its window.
   * 1 credit per call.
   *
   * @param params - `league`, `status`, `venue`, the window, cursor and page size (default 100, max 1000)
   * @returns Events, `nextCursor` and `hasMore`, and `meta`
   */
  async list(params: SportsEventsParams = {}): Promise<SportsResponse<SportsEvent[]>> {
    checkEventsParams(params);
    if (params.cursor && (params.start === undefined || params.start === null)) {
      throw new TypeError(
        'start is required with a cursor: a sports events cursor is bound to its window, ' +
          'so send the same start (and end) on every page, or use events.iterate()',
      );
    }
    const response = await this.http.get<ApiResponse<SportsEvent[]>>(
      `${this.basePath}/events`,
      {
        league: params.league,
        status: params.status,
        venue: params.venue,
        start: params.start,
        end: params.end,
        cursor: params.cursor,
        limit: params.limit,
      },
      schema<SportsEvent[]>(this.http, SportsEventArrayResponseSchema),
    );
    return withMeta(response);
  }

  /**
   * Yield every event of the window, following `nextCursor` until it is
   * absent, through short and empty pages too. Every page is requested with
   * the same filters and window; when `start` is left out it is fixed to 24
   * hours before the current time before the first request.
   *
   * @param params - `league`, `status`, `venue`, the window and page size
   */
  iterate(params: SportsEventsIterateParams = {}): AsyncGenerator<SportsEvent, void, undefined> {
    checkEventsParams(params);
    const start = params.start ?? Date.now() - DAY_MS;
    const window: SportsEventsParams = { ...params, start };
    return walkCursor((cursor) => this.list({ ...window, cursor }));
  }

  /**
   * Get one event: its teams, scheduled start and status, each venue
   * listing matched to it (title, participants, the venue's own start and
   * status, match method and confidence), and the current main line of
   * every market on every venue (`odds`). `meta.asOf` is the instant the
   * prices describe and `meta.notice` names any venue that was not
   * collecting. A missing or merged event is HTTP 404 `not_found`; for a
   * merged event the error's `body.mergedInto` names the event to use.
   * 1 credit per call.
   *
   * @param eventId - Canonical event id (UUID) from `events.list()`
   */
  async get(eventId: string): Promise<SportsResponse<SportsEventDetail>> {
    const response = await this.http.get<ApiResponse<SportsEventDetail>>(
      `${this.basePath}/events/${eventPath(eventId)}`,
      undefined,
      schema<SportsEventDetail>(this.http, SportsEventDetailResponseSchema),
    );
    return withMeta(response);
  }
}

/** Prices per venue for one event (`client.sports.odds`). */
export class SportsOddsResource {
  constructor(
    private http: HttpClient,
    private basePath: string = '/v1/sports',
  ) {}

  /**
   * Get each venue's prices for the event now: per market and line, each
   * outcome's takeable price as the venue quotes it (`priceNative`,
   * `priceFormat`) with its implied probability (`prob`), decimal and
   * American odds, the best bid where the venue quotes one, and
   * `feeAdjusted` with its `basis`. A venue that is not collecting has
   * `collected: false` and no prices, and `meta.notice` says why. By default
   * only each market's main line; `lines: 'all'` returns every line with
   * `main` set. 1 credit per call, every venue included.
   *
   * @param eventId - Canonical event id (UUID) from `events.list()`
   * @param params - `market`, `venues`, `lines` and `outcomes`
   */
  async current(eventId: string, params: SportsOddsCurrentParams = {}): Promise<SportsResponse<SportsOdds>> {
    const { market, venues, lines, outcomes } = params;
    return this.oddsAt(eventId, { market, venues, lines, outcomes });
  }

  /**
   * Get each venue's prices for the event at an instant (`timestamp`,
   * default now), in the same shape as {@link current}. `meta.asOf` is the
   * instant the prices describe. 1 credit per call, every venue included.
   *
   * @param eventId - Canonical event id (UUID) from `events.list()`
   * @param params - `timestamp`, `market`, `venues`, `lines` and `outcomes`
   */
  async get(eventId: string, params: SportsOddsParams = {}): Promise<SportsResponse<SportsOdds>> {
    return this.oddsAt(eventId, params);
  }

  /**
   * Get one page of every change of every outcome's price, status or line
   * over a window, across venues, in time order (then venue, market,
   * outcome). Each row is the outcome's full state after the change
   * (`kind` is `new`, `change` or `removed`). Coverage gaps that overlap the
   * window are named in `meta.notice`.
   *
   * `end` defaults to now and `start` to 24 hours before `end`. While
   * `nextCursor` is set, pass it back with the same filters and the same
   * explicit `end`, and stop when it is absent. The SDK refuses a `cursor`
   * without `end`, because the default `end` moves with the clock and the
   * API binds a cursor to its window. 1 credit per 1,000 rows, at least 1
   * per call.
   *
   * @param eventId - Canonical event id (UUID) from `events.list()`
   * @param params - `market`, `venues`, `outcomes`, the window, cursor and page size (default 1000, max 5000)
   * @returns Rows, `nextCursor` and `hasMore`, and `meta`
   */
  async history(
    eventId: string,
    params: SportsOddsHistoryParams = {},
  ): Promise<SportsResponse<SportsOddsHistoryRow[]>> {
    const path = `${this.basePath}/odds/${eventPath(eventId)}/history`;
    checkHistoryParams(params);
    if (params.cursor && (params.end === undefined || params.end === null)) {
      throw new TypeError(
        'end is required with a cursor: a sports odds history cursor is bound to its window, ' +
          'so send the same start and end on every page, or use odds.iterateHistory()',
      );
    }
    const response = await this.http.get<ApiResponse<SportsOddsHistoryRow[]>>(
      path,
      {
        market: params.market,
        venues: venuesParam(params.venues),
        outcomes: params.outcomes,
        start: params.start,
        end: params.end,
        cursor: params.cursor,
        limit: params.limit,
      },
      schema<SportsOddsHistoryRow[]>(this.http, SportsOddsHistoryRowArrayResponseSchema),
    );
    return withMeta(response);
  }

  /**
   * Yield every history row of the window, following `nextCursor` until it
   * is absent. Every page is requested with the same filters and window;
   * when `end` is left out it is fixed to the current time before the first
   * request, and `start` then defaults to 24 hours before it.
   *
   * @param eventId - Canonical event id (UUID) from `events.list()`
   * @param params - `market`, `venues`, `outcomes`, the window and page size
   */
  iterateHistory(
    eventId: string,
    params: SportsOddsHistoryIterateParams = {},
  ): AsyncGenerator<SportsOddsHistoryRow, void, undefined> {
    eventPath(eventId);
    checkHistoryParams(params);
    const window: SportsOddsHistoryParams = { ...params, end: pinnedEnd(params.end) };
    return walkCursor((cursor) => this.history(eventId, { ...window, cursor }));
  }

  private async oddsAt(eventId: string, params: SportsOddsParams): Promise<SportsResponse<SportsOdds>> {
    const path = `${this.basePath}/odds/${eventPath(eventId)}`;
    checkOneOf(params.market, SPORTS_MARKETS, 'market', 'sports odds');
    checkOneOf(params.lines, LINES, 'lines', 'sports odds');
    checkOneOf(params.outcomes, OUTCOMES, 'outcomes', 'sports odds');
    const response = await this.http.get<ApiResponse<SportsOdds>>(
      path,
      {
        market: params.market,
        venues: venuesParam(params.venues),
        lines: params.lines,
        outcomes: params.outcomes,
        timestamp: params.timestamp,
      },
      schema<SportsOdds>(this.http, SportsOddsResponseSchema),
    );
    return withMeta(response);
  }
}

/**
 * Sports odds (`client.sports`): main game lines (moneyline, spread and
 * total) across the leagues in `leagues.list()`, from every venue in
 * `venues.list()`, matched to one canonical event per game. Prices are the
 * venue's own number with the implied probability, decimal and American
 * odds, and the fee-inclusive price with its basis.
 *
 * Every plan, Free included, can call every sports route; Free is limited by
 * its monthly credits and 30 days of history. Each venue's coverage starts at
 * its `availableFrom` in `venues.list()`.
 *
 * Credits: the catalogs (`leagues.list()`, `venues.list()`,
 * `coverage.get()`, `events.list()`), one event (`events.get()`) and the
 * odds at an instant (`odds.current()`, `odds.get()`) cost 1 credit per
 * call; odds history costs 1 credit per 1,000 rows, at least 1 per call.
 *
 * @example
 * ```typescript
 * const venues = await client.sports.venues.list();
 * const { data: games } = await client.sports.events.list({ league: 'nfl', status: 'scheduled' });
 * const { data: odds, meta } = await client.sports.odds.current(games[0].eventId, { market: 'moneyline' });
 * for (const v of odds.venues) {
 *   for (const m of v.markets) {
 *     console.log(v.venue, m.marketType, m.outcomes.map((o) => `${o.side} ${o.prob}`), meta.asOf);
 *   }
 * }
 * ```
 */
export class SportsResource {
  /** Leagues at least one served venue lists. */
  public readonly leagues: SportsLeaguesResource;
  /** The venues served, with each one's first served instant. */
  public readonly venues: SportsVenuesResource;
  /** Each venue's first served instant and coverage gaps in a window. */
  public readonly coverage: SportsCoverageResource;
  /** Canonical events (games), and one event with its current main lines. */
  public readonly events: SportsEventsResource;
  /** Each venue's prices for an event now or at an instant, and every change over a window. */
  public readonly odds: SportsOddsResource;

  constructor(http: HttpClient, basePath: string = '/v1/sports') {
    this.leagues = new SportsLeaguesResource(http, basePath);
    this.venues = new SportsVenuesResource(http, basePath);
    this.coverage = new SportsCoverageResource(http, basePath);
    this.events = new SportsEventsResource(http, basePath);
    this.odds = new SportsOddsResource(http, basePath);
  }
}

function checkEventsParams(params: SportsEventsParams): void {
  checkOneOf(params.status, SPORTS_EVENT_STATUSES, 'status', 'sports events');
  checkLimit(params.limit, SPORTS_EVENTS_MAX_LIMIT, 'sports events');
}

function checkHistoryParams(params: SportsOddsHistoryParams): void {
  checkOneOf(params.market, SPORTS_MARKETS, 'market', 'sports odds history');
  checkOneOf(params.outcomes, OUTCOMES, 'outcomes', 'sports odds history');
  checkLimit(params.limit, SPORTS_HISTORY_MAX_LIMIT, 'sports odds history');
}

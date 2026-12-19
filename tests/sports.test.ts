/**
 * Sports odds (client.sports): leagues, venues, coverage, events and odds,
 * against bodies in the shapes the API's /v1/sports routes return.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  API_VERSION,
  CapabilitiesResponseSchema,
  OxArchive,
  OxArchiveError,
  SPORTS_EVENTS_MAX_LIMIT,
  SPORTS_EVENT_STATUSES,
  SPORTS_HISTORY_MAX_LIMIT,
  SPORTS_MARKETS,
  SportsCoverageResource,
  SportsEventsResource,
  SportsLeaguesResource,
  SportsOddsResource,
  SportsResource,
  SportsVenuesResource,
  type Capability,
  type SportsEvent,
  type SportsEventDetail,
  type SportsOdds,
  type SportsOddsHistoryRow,
  type SportsResponse,
} from '../src';

const BASE = 'https://api.example.test';
const EVENT_ID = '01900000-0000-7000-8000-000000000001';
const START = '2026-12-06T00:00:00Z';
const END = '2026-12-14T00:00:00Z';
const START_MS = Date.parse(START);
const END_MS = Date.parse(END);
const DAY = 86_400_000;

type Body = Record<string, unknown>;

function reply(body: Body, status = 200) {
  return { ok: status < 400, status, json: async () => structuredClone(body) };
}

function ok(data: unknown, meta: Body = {}) {
  return reply({
    success: true,
    data,
    meta: { count: Array.isArray(data) ? data.length : 1, request_id: 'req-1', ...meta },
  });
}

function fail(status: number, errorCode: string, error: string, extra: Body = {}) {
  return reply({ success: false, code: status, error_code: errorCode, error, request_id: 'req-err', ...extra }, status);
}

function stubFetch(...responses: Array<ReturnType<typeof reply>>) {
  const fetchMock = vi.fn();
  for (const response of responses) fetchMock.mockResolvedValueOnce(response);
  fetchMock.mockRejectedValue(new Error('unexpected extra request'));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function urlAt(fetchMock: ReturnType<typeof vi.fn>, call = 0): URL {
  return new URL(String(fetchMock.mock.calls[call]?.[0]));
}

function queryAt(fetchMock: ReturnType<typeof vi.fn>, call = 0): Record<string, string> {
  return Object.fromEntries(urlAt(fetchMock, call).searchParams.entries());
}

function headersAt(fetchMock: ReturnType<typeof vi.fn>, call = 0): Record<string, string> {
  return (fetchMock.mock.calls[call]?.[1] as RequestInit).headers as Record<string, string>;
}

function client(validate = false) {
  return new OxArchive({ apiKey: 'test-key', baseUrl: BASE, validate });
}

async function collect<T>(gen: AsyncGenerator<T, void, undefined>): Promise<T[]> {
  const out: T[] = [];
  for await (const row of gen) out.push(row);
  return out;
}

const methodsOf = (obj: object): string[] => {
  const names = new Set<string>();
  let proto = Object.getPrototypeOf(obj);
  while (proto && proto !== Object.prototype) {
    for (const name of Object.getOwnPropertyNames(proto)) {
      if (name !== 'constructor' && typeof (obj as Record<string, unknown>)[name] === 'function') names.add(name);
    }
    proto = Object.getPrototypeOf(proto);
  }
  return [...names].sort();
};

// ---------------------------------------------------------------------------
// Bodies, snake_case as the API sends them
// ---------------------------------------------------------------------------

const LEAGUES = [
  { league: 'nfl', name: 'NFL', sport: 'american_football', way: 2, venues: ['hip4', 'kalshi', 'polymarket'] },
  { league: 'epl', name: 'Premier League', sport: 'soccer', way: 3, venues: ['hip4', 'polymarket'] },
];

const VENUES = [
  {
    venue: 'hip4',
    name: 'HIP-4',
    kind: 'prediction_market',
    price_format: 'probability',
    clock: 'block',
    has_bid: true,
    fee_schedule: null,
    available_from: '2026-09-04T13:47:00.000Z',
    available_from_ms: 1788529620000,
  },
  {
    venue: 'kalshi',
    name: 'Kalshi',
    kind: 'prediction_market',
    price_format: 'probability',
    clock: 'observed',
    has_bid: true,
    fee_schedule: { schedule: 'kalshi-2026-10-24', effective_from: '2026-10-24', source: 'Kalshi fee schedule' },
    available_from: null,
    available_from_ms: null,
  },
];

const COVERAGE = [
  {
    venue: 'kalshi',
    name: 'Kalshi',
    available_from: '2026-12-04T17:12:00.000Z',
    available_from_ms: 1796404320000,
    gaps: [
      {
        from: '2026-12-05T03:00:00.000Z',
        from_ms: 1796439600000,
        to: '2026-12-05T03:20:00.000Z',
        to_ms: 1796440800000,
        reason: 'not_collected',
      },
      { from: '2026-12-06T10:00:00.000Z', from_ms: 1796551200000, to: null, to_ms: null, reason: 'incomplete' },
    ],
  },
];

const team = (id: string, name: string, short: string, abbr: string) => ({ team_id: id, name, short, abbr });

const EVENT = {
  event_id: EVENT_ID,
  slug: 'nfl-buf-kc-2026-12-07',
  league: 'nfl',
  league_name: 'NFL',
  sport: 'american_football',
  home: team('nfl:kc', 'Kansas City Chiefs', 'Chiefs', 'KC'),
  away: team('nfl:buf', 'Buffalo Bills', 'Bills', 'BUF'),
  home_known: true,
  neutral_site: null,
  scheduled_start: '2026-12-07T21:25:00.000Z',
  scheduled_start_ms: 1796678700000,
  status: 'scheduled',
  venues: [
    { venue: 'kalshi', venue_event_id: 'KXNFLGAME-26DEC07BUFKC', method: 'external_id', confidence: 1 },
    { venue: 'polymarket', venue_event_id: 'nfl-buf-kc-2026-12-07', method: 'structured', confidence: 0.97 },
  ],
};

const EVENT_2 = { ...EVENT, event_id: '01900000-0000-7000-8000-000000000002', slug: 'nfl-det-gb-2026-12-07' };

function price(extra: Body = {}): Body {
  return {
    status: 'open',
    phase: 'pre',
    prob: 0.56,
    decimal: 1.7857142857142856,
    american: -127,
    bid_prob: 0.55,
    price_native: 0.56,
    price_format: 'probability',
    fee_adjusted: { prob: 0.5773, decimal: 1.7321, basis: 'published', schedule: 'kalshi-2026-10-24' },
    time: null,
    time_ms: null,
    observed_at: '2026-12-07T15:00:01.250Z',
    observed_at_ms: 1796655601250,
    ...extra,
  };
}

const HIP4_PRICE = {
  status: 'open',
  phase: 'pre',
  prob: 0.57,
  decimal: 1.7543859649122806,
  american: -133,
  bid_prob: 0.56,
  price_native: 0.57,
  price_format: 'probability',
  fee_adjusted: null,
  time: '2026-12-07T15:00:00.812Z',
  time_ms: 1796655600812,
  observed_at: null,
  observed_at_ms: null,
  bn: 845512345,
  block_time: '2026-12-07T15:00:00.812Z',
  block_time_ms: 1796655600812,
};

const ODDS_VENUES = [
  {
    venue: 'hip4',
    venue_name: 'HIP-4',
    venue_event_ids: ['4120'],
    collected: true,
    markets: [
      {
        market_type: 'moneyline',
        line: null,
        main: true,
        outcomes: [
          { side: 'home', line: null, negated: false, market_id: '4120', outcome_id: '41200', ...HIP4_PRICE },
          {
            side: 'away',
            line: null,
            negated: false,
            market_id: '4120',
            outcome_id: '41201',
            ...HIP4_PRICE,
            prob: 0.44,
          },
        ],
      },
    ],
  },
  {
    venue: 'kalshi',
    venue_name: 'Kalshi',
    venue_event_ids: ['KXNFLGAME-26DEC07BUFKC'],
    collected: true,
    markets: [
      {
        market_type: 'spread',
        line: -2.5,
        main: true,
        outcomes: [
          { side: 'home', line: -2.5, negated: false, market_id: 'KXNFLSPREAD-KC2', outcome_id: 'yes', ...price() },
          {
            side: 'away',
            line: 2.5,
            negated: true,
            market_id: 'KXNFLSPREAD-KC2',
            outcome_id: 'no',
            ...price({ prob: 0.46, bid_prob: 0.44 }),
          },
        ],
      },
    ],
  },
  { venue: 'polymarket', venue_name: 'Polymarket', venue_event_ids: ['nfl-buf-kc-2026-12-07'], collected: false, markets: [] },
];

const NOT_COLLECTING = 'Polymarket was not collecting at 2026-12-07T15:00:00.000Z; no prices are shown for it.';

const EVENT_DETAIL = {
  ...EVENT,
  venues: [
    {
      venue: 'kalshi',
      venue_event_id: 'KXNFLGAME-26DEC07BUFKC',
      method: 'external_id',
      confidence: 1,
      venue_name: 'Kalshi',
      title: 'Buffalo at Kansas City',
      participant_a: 'Buffalo',
      participant_b: 'Kansas City',
      participant_a_is_home: false,
      scheduled_start: '2026-12-07T21:25:00.000Z',
      scheduled_start_ms: 1796678700000,
      start_precision: 'exact',
      status: 'scheduled',
    },
  ],
  odds: { venues: ODDS_VENUES.slice(0, 2) },
};

function historyRow(i: number, extra: Body = {}): Body {
  return {
    venue: 'kalshi',
    market_type: 'moneyline',
    side: 'home',
    line: null,
    negated: false,
    market_id: 'KXNFLGAME-26DEC07BUFKC-KC',
    outcome_id: 'yes',
    kind: i === 0 ? 'new' : 'change',
    ...price({ prob: 0.5 + i / 100, observed_at_ms: 1796655600000 + i * 1000 }),
    ...extra,
  };
}

// ---------------------------------------------------------------------------

describe('client.sports', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('has leagues, venues, coverage, events and odds with the SDK verbs', () => {
    const sports = client().sports;
    expect(sports).toBeInstanceOf(SportsResource);
    expect(sports.leagues).toBeInstanceOf(SportsLeaguesResource);
    expect(sports.venues).toBeInstanceOf(SportsVenuesResource);
    expect(sports.coverage).toBeInstanceOf(SportsCoverageResource);
    expect(sports.events).toBeInstanceOf(SportsEventsResource);
    expect(sports.odds).toBeInstanceOf(SportsOddsResource);
    expect(methodsOf(sports.leagues)).toEqual(['list']);
    expect(methodsOf(sports.venues)).toEqual(['list']);
    expect(methodsOf(sports.coverage)).toEqual(['get']);
    expect(methodsOf(sports.events)).toEqual(['get', 'iterate', 'list']);
    expect(methodsOf(sports.odds).filter((m) => m !== 'oddsAt')).toEqual(['current', 'get', 'history', 'iterateHistory']);
  });

  it('exports the accepted filter values and page limits', () => {
    expect(SPORTS_MARKETS).toEqual(['moneyline', 'spread', 'total']);
    expect(SPORTS_EVENT_STATUSES).toEqual(['scheduled', 'live', 'final', 'postponed', 'cancelled']);
    expect(SPORTS_EVENTS_MAX_LIMIT).toBe(1000);
    expect(SPORTS_HISTORY_MAX_LIMIT).toBe(5000);
  });
});

describe('sports.leagues, sports.venues, sports.coverage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('leagues.list() GETs /v1/sports/leagues with the key and API version', async () => {
    const fetchMock = stubFetch(ok(LEAGUES));
    const leagues = await client().sports.leagues.list();
    expect(urlAt(fetchMock).pathname).toBe('/v1/sports/leagues');
    expect(urlAt(fetchMock).search).toBe('');
    expect(headersAt(fetchMock)['X-API-Key']).toBe('test-key');
    expect(headersAt(fetchMock)['0xArchive-Version']).toBe(API_VERSION);
    expect(leagues).toEqual(LEAGUES);
  });

  it('venues.list() returns camelCased venues with their floor and fee schedule', async () => {
    const fetchMock = stubFetch(ok(VENUES));
    const venues = await client().sports.venues.list();
    expect(urlAt(fetchMock).pathname).toBe('/v1/sports/venues');
    expect(venues[0]).toEqual({
      venue: 'hip4',
      name: 'HIP-4',
      kind: 'prediction_market',
      priceFormat: 'probability',
      clock: 'block',
      hasBid: true,
      feeSchedule: null,
      availableFrom: '2026-09-04T13:47:00.000Z',
      availableFromMs: 1788529620000,
    });
    expect(venues[1]?.feeSchedule).toEqual({
      schedule: 'kalshi-2026-10-24',
      effectiveFrom: '2026-10-24',
      source: 'Kalshi fee schedule',
    });
    expect(venues[1]?.availableFrom).toBeNull();
  });

  it('coverage.get() sends venues as one comma-separated value and times as Unix ms', async () => {
    const fetchMock = stubFetch(ok(COVERAGE));
    const coverage = await client().sports.coverage.get({ venues: ['kalshi', 'polymarket'], start: START, end: new Date(END_MS) });
    expect(urlAt(fetchMock).pathname).toBe('/v1/sports/coverage');
    expect(queryAt(fetchMock)).toEqual({ venues: 'kalshi,polymarket', start: String(START_MS), end: String(END_MS) });
    expect(coverage[0]?.gaps).toEqual([
      { from: '2026-12-05T03:00:00.000Z', fromMs: 1796439600000, to: '2026-12-05T03:20:00.000Z', toMs: 1796440800000, reason: 'not_collected' },
      { from: '2026-12-06T10:00:00.000Z', fromMs: 1796551200000, to: null, toMs: null, reason: 'incomplete' },
    ]);
    expect(coverage[0]?.availableFromMs).toBe(1796404320000);
  });

  it('coverage.get() sends nothing for the defaults, and one venue as it is', async () => {
    const fetchMock = stubFetch(ok(COVERAGE), ok(COVERAGE), ok(COVERAGE));
    await client().sports.coverage.get();
    await client().sports.coverage.get({ venues: 'kalshi' });
    await client().sports.coverage.get({ venues: [] });
    expect(urlAt(fetchMock, 0).search).toBe('');
    expect(queryAt(fetchMock, 1)).toEqual({ venues: 'kalshi' });
    expect(urlAt(fetchMock, 2).search).toBe('');
  });
});

describe('sports.events', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('list() sends every filter and returns events, cursor, hasMore and meta', async () => {
    const fetchMock = stubFetch(ok([EVENT], { next_cursor: 'se1.page2', has_more: true }));
    const page: SportsResponse<SportsEvent[]> = await client().sports.events.list({
      league: 'nfl', status: 'scheduled', venue: 'kalshi', start: START, end: END, limit: 1,
    });
    expect(urlAt(fetchMock).pathname).toBe('/v1/sports/events');
    expect(queryAt(fetchMock)).toEqual({
      league: 'nfl', status: 'scheduled', venue: 'kalshi', start: String(START_MS), end: String(END_MS), limit: '1',
    });
    expect(page.nextCursor).toBe('se1.page2');
    expect(page.hasMore).toBe(true);
    expect(page.meta.requestId).toBe('req-1');
    const e = page.data[0]!;
    expect(e).toMatchObject({
      eventId: EVENT_ID,
      leagueName: 'NFL',
      homeKnown: true,
      neutralSite: null,
      scheduledStart: '2026-12-07T21:25:00.000Z',
      scheduledStartMs: 1796678700000,
      status: 'scheduled',
    });
    expect(e.home).toEqual({ teamId: 'nfl:kc', name: 'Kansas City Chiefs', short: 'Chiefs', abbr: 'KC' });
    expect(e.venues[0]).toEqual({ venue: 'kalshi', venueEventId: 'KXNFLGAME-26DEC07BUFKC', method: 'external_id', confidence: 1 });
  });

  it('list() sends a cursor alone unchanged, with no window added', async () => {
    const fetchMock = stubFetch(ok([], { has_more: false }));
    const page = await client().sports.events.list({ cursor: 'se1.page2' });
    expect(queryAt(fetchMock)).toEqual({ cursor: 'se1.page2' });
    expect(page.hasMore).toBe(false);
    expect(page.nextCursor).toBeUndefined();
  });

  it('list() sends a cursor with the filters and the window as given', async () => {
    const fetchMock = stubFetch(ok([], { has_more: false }));
    await client().sports.events.list({ league: 'nfl', start: START, cursor: 'se1.page2' });
    expect(queryAt(fetchMock)).toEqual({ league: 'nfl', start: String(START_MS), cursor: 'se1.page2' });
  });

  it('list() refuses bad values before sending', async () => {
    const fetchMock = stubFetch();
    const events = client().sports.events;
    await expect(events.list({ status: 'over' as never })).rejects.toThrow(RangeError);
    await expect(events.list({ limit: 0 })).rejects.toThrow(/limit must be an integer from 1 to 1000/);
    await expect(events.list({ limit: 1001 })).rejects.toThrow(RangeError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('iterate() follows the cursor through an empty page, with the same start on every page', async () => {
    const fetchMock = stubFetch(
      ok([EVENT], { next_cursor: 'se1.a', has_more: true }),
      ok([], { next_cursor: 'se1.b', has_more: true }),
      ok([EVENT_2], { has_more: false }),
    );
    const before = Date.now();
    const rows = await collect(client().sports.events.iterate({ league: 'nfl', limit: 1 }));
    const after = Date.now();
    expect(rows.map((r) => r.eventId)).toEqual([EVENT.event_id, EVENT_2.event_id]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const starts = [0, 1, 2].map((i) => Number(queryAt(fetchMock, i).start));
    expect(new Set(starts).size).toBe(1);
    expect(starts[0]).toBeGreaterThanOrEqual(before - DAY);
    expect(starts[0]).toBeLessThanOrEqual(after - DAY);
    expect(queryAt(fetchMock, 0).cursor).toBeUndefined();
    expect(queryAt(fetchMock, 1).cursor).toBe('se1.a');
    expect(queryAt(fetchMock, 2).cursor).toBe('se1.b');
    expect(queryAt(fetchMock, 2).league).toBe('nfl');
    expect(queryAt(fetchMock, 2).end).toBeUndefined();
  });

  it('iterate() keeps an explicit window as given', async () => {
    const fetchMock = stubFetch(ok([EVENT], { has_more: false }));
    await collect(client().sports.events.iterate({ start: START, end: END }));
    expect(queryAt(fetchMock)).toEqual({ start: String(START_MS), end: String(END_MS) });
  });

  it('get() GETs one event with its venue listings, current odds and meta', async () => {
    const fetchMock = stubFetch(ok(EVENT_DETAIL, { event_id: EVENT_ID, as_of: '2026-12-07T15:00:02.000Z' }));
    const { data, meta, hasMore }: SportsResponse<SportsEventDetail> = await client().sports.events.get(EVENT_ID);
    expect(urlAt(fetchMock).pathname).toBe(`/v1/sports/events/${EVENT_ID}`);
    expect(urlAt(fetchMock).search).toBe('');
    expect(meta.eventId).toBe(EVENT_ID);
    expect(meta.asOf).toBe('2026-12-07T15:00:02.000Z');
    expect(hasMore).toBe(false);
    expect(data.venues[0]).toEqual({
      venue: 'kalshi',
      venueEventId: 'KXNFLGAME-26DEC07BUFKC',
      method: 'external_id',
      confidence: 1,
      venueName: 'Kalshi',
      title: 'Buffalo at Kansas City',
      participantA: 'Buffalo',
      participantB: 'Kansas City',
      participantAIsHome: false,
      scheduledStart: '2026-12-07T21:25:00.000Z',
      scheduledStartMs: 1796678700000,
      startPrecision: 'exact',
      status: 'scheduled',
    });
    expect(data.odds.venues.map((v) => v.venue)).toEqual(['hip4', 'kalshi']);
  });

  it('get() encodes the id into the path and refuses an empty one', async () => {
    const fetchMock = stubFetch(ok(EVENT_DETAIL));
    await client().sports.events.get(' a/b ');
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(`${BASE}/v1/sports/events/a%2Fb`);
    await expect(client().sports.events.get('')).rejects.toThrow(TypeError);
    await expect(client().sports.events.get(undefined as never)).rejects.toThrow(/eventId is required/);
  });

  it('get() of a merged event throws not_found with the event to use', async () => {
    const to = '01900000-0000-7000-8000-000000000009';
    stubFetch(fail(404, 'not_found', `Sports event ${EVENT_ID} was merged into ${to}; use that id.`, { merged_into: to }));
    const error = await client().sports.events.get(EVENT_ID).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(OxArchiveError);
    const e = error as OxArchiveError;
    expect(e.code).toBe(404);
    expect(e.errorCode).toBe('not_found');
    expect(e.requestId).toBe('req-err');
    expect(e.body?.mergedInto).toBe(to);
  });
});

describe('sports.odds', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('current() GETs the odds now, with the filters and never a timestamp', async () => {
    const fetchMock = stubFetch(
      ok({ event_id: EVENT_ID, venues: ODDS_VENUES }, { event_id: EVENT_ID, as_of: '2026-12-07T15:00:00.000Z', notice: NOT_COLLECTING }),
    );
    const params = { market: 'spread', venues: ['kalshi', 'hip4'], lines: 'all', outcomes: 'canonical', timestamp: 1 };
    const { data, meta }: SportsResponse<SportsOdds> = await client().sports.odds.current(EVENT_ID, params as never);
    expect(urlAt(fetchMock).pathname).toBe(`/v1/sports/odds/${EVENT_ID}`);
    expect(queryAt(fetchMock)).toEqual({ market: 'spread', venues: 'kalshi,hip4', lines: 'all', outcomes: 'canonical' });
    expect(meta).toMatchObject({ eventId: EVENT_ID, asOf: '2026-12-07T15:00:00.000Z', notice: NOT_COLLECTING });
    expect(data.eventId).toBe(EVENT_ID);
    const [hip4, kalshi, polymarket] = data.venues;
    expect(hip4).toMatchObject({ venue: 'hip4', venueName: 'HIP-4', venueEventIds: ['4120'], collected: true });
    expect(hip4!.markets[0]!.outcomes[0]).toEqual({
      side: 'home',
      line: null,
      negated: false,
      marketId: '4120',
      outcomeId: '41200',
      status: 'open',
      phase: 'pre',
      prob: 0.57,
      decimal: 1.7543859649122806,
      american: -133,
      bidProb: 0.56,
      priceNative: 0.57,
      priceFormat: 'probability',
      feeAdjusted: null,
      time: '2026-12-07T15:00:00.812Z',
      timeMs: 1796655600812,
      observedAt: null,
      observedAtMs: null,
      bn: 845512345,
      blockTime: '2026-12-07T15:00:00.812Z',
      blockTimeMs: 1796655600812,
    });
    expect(kalshi!.markets[0]).toMatchObject({ marketType: 'spread', line: -2.5, main: true });
    expect(kalshi!.markets[0]!.outcomes[1]).toMatchObject({ side: 'away', line: 2.5, negated: true, prob: 0.46, bidProb: 0.44 });
    expect(kalshi!.markets[0]!.outcomes[0]!.feeAdjusted).toEqual({
      prob: 0.5773, decimal: 1.7321, basis: 'published', schedule: 'kalshi-2026-10-24',
    });
    expect(polymarket).toEqual({
      venue: 'polymarket', venueName: 'Polymarket', venueEventIds: ['nfl-buf-kc-2026-12-07'], collected: false, markets: [],
    });
  });

  it('get() reads the odds at an instant, sent as Unix ms', async () => {
    const at = '2026-12-07T12:00:00Z';
    const fetchMock = stubFetch(ok({ event_id: EVENT_ID, venues: ODDS_VENUES.slice(0, 1) }, { event_id: EVENT_ID, as_of: at }));
    const { meta } = await client().sports.odds.get(EVENT_ID, { timestamp: at, market: 'moneyline' });
    expect(queryAt(fetchMock)).toEqual({ timestamp: String(Date.parse(at)), market: 'moneyline' });
    expect(meta.asOf).toBe(at);
  });

  it('outcomes: all returns the outcomes off the canonical lines in otherOutcomes', async () => {
    const other = { market_type: 'moneyline', side: 'home', line: null, negated: true, market_id: 'm', outcome_id: 'no', ...price() };
    stubFetch(ok({ event_id: EVENT_ID, venues: [{ ...ODDS_VENUES[1], other_outcomes: [other] }] }));
    const { data } = await client().sports.odds.current(EVENT_ID, { outcomes: 'all' });
    expect(data.venues[0]!.otherOutcomes![0]).toMatchObject({ marketType: 'moneyline', side: 'home', negated: true, outcomeId: 'no' });
  });

  it('refuses bad filter values and an empty id before sending', async () => {
    const fetchMock = stubFetch();
    const odds = client().sports.odds;
    await expect(odds.current(EVENT_ID, { market: 'winner' as never })).rejects.toThrow(/market must be one of moneyline, spread, total/);
    await expect(odds.current(EVENT_ID, { lines: 'alt' as never })).rejects.toThrow(RangeError);
    await expect(odds.get(EVENT_ID, { outcomes: 'yes' as never })).rejects.toThrow(RangeError);
    await expect(odds.get(EVENT_ID, { timestamp: 'not a time' })).rejects.toThrow(TypeError);
    await expect(odds.current('')).rejects.toThrow(TypeError);
    await expect(odds.history(EVENT_ID, { market: 'props' as never })).rejects.toThrow(RangeError);
    await expect(odds.history(EVENT_ID, { limit: 5001 })).rejects.toThrow(/limit must be an integer from 1 to 5000/);
    expect(() => odds.iterateHistory('')).toThrow(TypeError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('an unknown venue comes back as invalid_parameter with the accepted values', async () => {
    stubFetch(
      fail(400, 'invalid_parameter', "'nowhere' is not a sports venue here. Use one of: hip4, kalshi, polymarket, polymarket_us.", {
        param: 'venues',
        valid_values: ['hip4', 'kalshi', 'polymarket', 'polymarket_us'],
      }),
    );
    const error = (await client().sports.odds.current(EVENT_ID, { venues: 'nowhere' }).catch((e: unknown) => e)) as OxArchiveError;
    expect(error).toBeInstanceOf(OxArchiveError);
    expect(error.errorCode).toBe('invalid_parameter');
    expect(error.param).toBe('venues');
    expect(error.validValues).toEqual(['hip4', 'kalshi', 'polymarket', 'polymarket_us']);
  });

  it('history() sends the filters and window and returns rows, cursor and the gap notice', async () => {
    const notice = 'Kalshi prices were not collected from 2026-12-05 03:00 UTC to 2026-12-05 03:20 UTC; no prices are shown for that time.';
    const fetchMock = stubFetch(
      ok([historyRow(0), historyRow(1)], { event_id: EVENT_ID, next_cursor: 'sh1.next', has_more: true, notice }),
    );
    const page: SportsResponse<SportsOddsHistoryRow[]> = await client().sports.odds.history(EVENT_ID, {
      market: 'moneyline', venues: ['kalshi'], outcomes: 'all', start: START, end: END, limit: 2,
    });
    expect(urlAt(fetchMock).pathname).toBe(`/v1/sports/odds/${EVENT_ID}/history`);
    expect(queryAt(fetchMock)).toEqual({
      market: 'moneyline', venues: 'kalshi', outcomes: 'all', start: String(START_MS), end: String(END_MS), limit: '2',
    });
    expect(page).toMatchObject({ nextCursor: 'sh1.next', hasMore: true });
    expect(page.meta).toMatchObject({ eventId: EVENT_ID, notice });
    expect(page.data[0]).toMatchObject({
      venue: 'kalshi', marketType: 'moneyline', kind: 'new', side: 'home', marketId: 'KXNFLGAME-26DEC07BUFKC-KC', prob: 0.5,
    });
    expect(page.data[1]).toMatchObject({ kind: 'change', prob: 0.51, observedAtMs: 1796655601000 });
  });

  it('history() sends a cursor alone unchanged, with no window added', async () => {
    const fetchMock = stubFetch(ok([], { has_more: false }), ok([], { has_more: false }));
    await client().sports.odds.history(EVENT_ID, { cursor: 'sh1.x' });
    expect(queryAt(fetchMock, 0)).toEqual({ cursor: 'sh1.x' });
    await client().sports.odds.history(EVENT_ID, { venues: ['kalshi'], market: 'spread', end: END, cursor: 'sh1.x' });
    expect(queryAt(fetchMock, 1)).toEqual({ market: 'spread', venues: 'kalshi', end: String(END_MS), cursor: 'sh1.x' });
  });

  it('history() reads a window before coverage as an empty page with coverageFrom', async () => {
    const coverageFrom = '2026-12-04T17:12:00.000Z';
    stubFetch(ok([], { event_id: EVENT_ID, has_more: false, coverage_from: coverageFrom, notice: 'No data in the requested range.' }));
    const page = await client().sports.odds.history(EVENT_ID, { start: '2026-11-01', end: '2026-11-02' });
    expect(page.data).toEqual([]);
    expect(page.hasMore).toBe(false);
    expect(page.meta.coverageFrom).toBe(coverageFrom);
  });

  it('iterateHistory() fixes end once and follows every page', async () => {
    const fetchMock = stubFetch(
      ok([historyRow(0), historyRow(1)], { next_cursor: 'sh1.a', has_more: true }),
      ok([historyRow(2)], { has_more: false }),
    );
    const before = Date.now();
    const rows = await collect(client().sports.odds.iterateHistory(EVENT_ID, { venues: ['kalshi', 'polymarket_us'] }));
    expect(rows.map((r) => r.prob)).toEqual([0.5, 0.51, 0.52]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [first, second] = [queryAt(fetchMock, 0), queryAt(fetchMock, 1)];
    expect(first.end).toBe(second.end);
    expect(Number(first.end)).toBeGreaterThanOrEqual(before);
    expect(first.start).toBeUndefined();
    expect(first.venues).toBe('kalshi,polymarket_us');
    expect(second).toMatchObject({ venues: 'kalshi,polymarket_us', cursor: 'sh1.a' });
  });

  it('iterateHistory() stops with an error when a page repeats its cursor', async () => {
    stubFetch(ok([historyRow(0)], { next_cursor: 'sh1.a', has_more: true }), ok([historyRow(1)], { next_cursor: 'sh1.a', has_more: true }));
    await expect(collect(client().sports.odds.iterateHistory(EVENT_ID, { end: END }))).rejects.toThrow(/returned the cursor it was sent/);
  });
});

describe('sports under validation', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('every route parses with validate: true and keeps the sports meta', async () => {
    stubFetch(
      ok(LEAGUES),
      ok(VENUES),
      ok(COVERAGE),
      ok([EVENT], { next_cursor: 'se1.a', has_more: true }),
      ok(EVENT_DETAIL, { event_id: EVENT_ID, as_of: '2026-12-07T15:00:02.000Z' }),
      ok({ event_id: EVENT_ID, venues: ODDS_VENUES }, { event_id: EVENT_ID, as_of: '2026-12-07T15:00:00.000Z', notice: NOT_COLLECTING }),
      ok([historyRow(0)], { event_id: EVENT_ID, has_more: false }),
    );
    const sports = client(true).sports;
    expect(await sports.leagues.list()).toHaveLength(2);
    expect((await sports.venues.list())[1]?.feeSchedule?.effectiveFrom).toBe('2026-10-24');
    expect((await sports.coverage.get())[0]?.gaps).toHaveLength(2);
    expect((await sports.events.list()).nextCursor).toBe('se1.a');
    const detail = await sports.events.get(EVENT_ID);
    expect(detail.meta.eventId).toBe(EVENT_ID);
    expect(detail.data.odds.venues[0]!.markets[0]!.outcomes[0]!.bn).toBe(845512345);
    const odds = await sports.odds.current(EVENT_ID);
    expect(odds.meta).toMatchObject({ eventId: EVENT_ID, notice: NOT_COLLECTING });
    expect(odds.data.venues[2]!.collected).toBe(false);
    const history = await sports.odds.history(EVENT_ID);
    expect(history.data[0]!.kind).toBe('new');
  });

  it('rejects a body that breaks the shape', async () => {
    stubFetch(ok({ event_id: EVENT_ID, venues: [{ ...ODDS_VENUES[0], collected: 'yes' }] }));
    const error = (await client(true).sports.odds.current(EVENT_ID).catch((e: unknown) => e)) as OxArchiveError;
    expect(error).toBeInstanceOf(OxArchiveError);
    expect(error.code).toBe(422);
  });
});

describe('capabilities rows for sports', () => {
  afterEach(() => vi.unstubAllGlobals());

  const SPORTS_ROWS = [
    {
      venue: 'all',
      datatype: 'sports_events',
      rest_routes: ['/v1/sports/leagues', '/v1/sports/venues', '/v1/sports/events', '/v1/sports/events/{event_id}'],
      ws_channels: [],
      live: false,
      replay: false,
      available_from: '2026-09-04T13:47:00.000Z',
      cadence: 'reference',
      page_limit: 1000,
      intervals: [],
      notes: 'Canonical sports events matched across venues.',
    },
    {
      venue: 'all',
      datatype: 'sports_odds',
      rest_routes: ['/v1/sports/odds/{event_id}', '/v1/sports/odds/{event_id}/history', '/v1/sports/coverage'],
      ws_channels: [],
      live: false,
      replay: false,
      available_from: '2026-09-04T13:47:00.000Z',
      cadence: 'event',
      page_limit: 5000,
      intervals: [],
      notes: "Each venue's takeable price per outcome.",
    },
  ];

  it('parse under validation, with venue all', async () => {
    stubFetch(ok(SPORTS_ROWS));
    const rows: Capability[] = await client(true).capabilities();
    expect(rows.map((r) => [r.venue, r.datatype, r.pageLimit])).toEqual([
      ['all', 'sports_events', 1000],
      ['all', 'sports_odds', 5000],
    ]);
    expect(rows[1]!.restRoutes).toContain('/v1/sports/odds/{event_id}/history');
  });

  it('still refuses a venue that is neither a market venue nor all', () => {
    const parsed = CapabilitiesResponseSchema.safeParse({
      success: true,
      data: [{ ...SPORTS_ROWS[0], restRoutes: [], wsChannels: [], availableFrom: null, pageLimit: null, venue: 'sports' }],
      meta: { count: 1, requestId: 'r' },
    });
    expect(parsed.success).toBe(false);
  });
});

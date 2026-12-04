import { afterEach, describe, expect, it, vi } from 'vitest';
import { OxArchive, OxArchiveError } from '../src';
import type { FundingPayment } from '../src';

const BASE = 'https://api.example.test';
const WALLET = `0x${'ab'.repeat(20)}`;
const DAY = 86_400_000;

function reply(body: Record<string, unknown>, status = 200) {
  return { ok: status < 400, status, json: async () => body };
}

function ok(data: unknown[], meta: Record<string, unknown> = {}) {
  return reply({ success: true, data, meta: { count: data.length, request_id: 'req', source: 'funding', ...meta } });
}

function stubFetch(...responses: Array<ReturnType<typeof reply>>) {
  const fetchMock = vi.fn();
  for (const response of responses) {
    fetchMock.mockResolvedValueOnce(response);
  }
  fetchMock.mockResolvedValue(ok([]));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function urlOf(fetchMock: ReturnType<typeof vi.fn>, call = 0): URL {
  return new URL(String(fetchMock.mock.calls[call]?.[0]));
}

function query(url: URL): Record<string, string> {
  return Object.fromEntries(url.searchParams.entries());
}

function newClient(validate = true) {
  return new OxArchive({ apiKey: 'test-key', baseUrl: BASE, validate });
}

// Rows in the shape the API serves: core, symbol=BTC, 2026-11-06T00:00:00Z to 02:00:00Z.
const ROW_1 = {
  timestamp: '2026-11-06T00:00:00.025Z',
  symbol: 'BTC',
  coin: 'BTC',
  position_size: '-2328.12331',
  funding_rate: '0.0000125',
  funding_amount: '2214.350833',
  direction: 'received',
  block_number: 1210632898,
};
const ROW_2 = {
  timestamp: '2026-11-06T01:00:00.095Z',
  symbol: 'BTC',
  coin: 'BTC',
  position_size: '-2328.12331',
  funding_rate: '0.0000125',
  funding_amount: '2221.407957',
  direction: 'received',
  block_number: 1210684428,
};
const START = Date.parse('2026-11-06T00:00:00Z');
const END = Date.parse('2026-11-06T02:00:00Z');

describe('wallet funding payments', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reads core funding payments with the path, query and camelCase rows', async () => {
    const fetchMock = stubFetch(ok([ROW_1, ROW_2], { has_more: false }));

    const { data, nextCursor, meta } = await newClient().hyperliquid.positions.fundingPayments(WALLET, {
      start: '2026-11-06T00:00:00Z',
      end: new Date(END),
      symbol: 'btc',
      limit: 100,
    });

    expect(data).toEqual<FundingPayment[]>([
      {
        timestamp: '2026-11-06T00:00:00.025Z',
        symbol: 'BTC',
        coin: 'BTC',
        positionSize: '-2328.12331',
        fundingRate: '0.0000125',
        fundingAmount: '2214.350833',
        direction: 'received',
        blockNumber: 1210632898,
      },
      expect.objectContaining({ fundingAmount: '2221.407957', blockNumber: 1210684428 }),
    ]);
    expect(nextCursor).toBeUndefined();
    expect(meta).toMatchObject({ count: 2, source: 'funding' });
    const url = urlOf(fetchMock);
    expect(url.pathname).toBe(`/v1/hyperliquid/wallets/${WALLET}/funding`);
    expect(query(url)).toEqual({ start: String(START), end: String(END), symbol: 'BTC', limit: '100' });
  });

  it('sends no start or end when omitted, so the server defaults apply', async () => {
    const fetchMock = stubFetch(ok([]));
    await newClient().hyperliquid.positions.fundingPayments(WALLET);
    expect(query(urlOf(fetchMock))).toEqual({});
  });

  it('reads HIP-3 funding payments with the dex filter and case-sensitive symbols', async () => {
    const fetchMock = stubFetch(
      ok([{ ...ROW_1, symbol: 'xyz:GOLD', coin: 'xyz:GOLD', dex: 'xyz' }]),
    );

    const { data } = await newClient().hyperliquid.hip3.positions.fundingPayments(WALLET, {
      start: START,
      end: END,
      symbol: 'xyz:GOLD',
      dex: 'xyz',
    });

    expect(data[0]).toMatchObject({ symbol: 'xyz:GOLD', coin: 'xyz:GOLD', dex: 'xyz' });
    const url = urlOf(fetchMock);
    expect(url.pathname).toBe(`/v1/hyperliquid/hip3/wallets/${WALLET}/funding`);
    expect(query(url)).toEqual({ start: String(START), end: String(END), symbol: 'xyz:GOLD', dex: 'xyz' });
  });

  it('refuses dex on core before sending', async () => {
    const fetchMock = stubFetch();
    const core = newClient().hyperliquid.positions as unknown as {
      fundingPayments: (a: string, p: unknown) => Promise<unknown>;
    };
    await expect(core.fundingPayments(WALLET, { dex: 'xyz' })).rejects.toThrow(TypeError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('parses null amounts, a missing block number and a direction of none', async () => {
    stubFetch(
      ok([
        {
          timestamp: '2026-11-06T02:00:00.000Z',
          symbol: 'ETH',
          coin: 'ETH',
          position_size: null,
          funding_rate: null,
          funding_amount: null,
          direction: 'none',
        },
        { ...ROW_1, direction: 'paid' },
      ]),
    );

    const { data } = await newClient(true).hyperliquid.positions.fundingPayments(WALLET, { start: START, end: END });

    expect(data[0]).toEqual({
      timestamp: '2026-11-06T02:00:00.000Z',
      symbol: 'ETH',
      coin: 'ETH',
      positionSize: null,
      fundingRate: null,
      fundingAmount: null,
      direction: 'none',
    });
    expect('blockNumber' in data[0]!).toBe(false);
    expect(data[1]?.direction).toBe('paid');
  });

  it('surfaces the coverage notice on an empty window before the coverage floor', async () => {
    stubFetch(
      ok([], {
        coverage_from: '2025-09-27T10:00:00.000Z',
        notice: 'Funding payments are recorded from 2025-09-27 10:00 (UTC).',
      }),
    );
    const { data, meta } = await newClient().hyperliquid.positions.fundingPayments(WALLET, {
      start: '2025-01-01T00:00:00Z',
      end: '2025-01-02T00:00:00Z',
    });
    expect(data).toEqual([]);
    expect(meta.coverageFrom).toBe('2025-09-27T10:00:00.000Z');
    expect(meta.notice).toContain('2025-09-27');
  });

  it('returns the next cursor and sends it back unchanged', async () => {
    const fetchMock = stubFetch(ok([ROW_1], { has_more: true, next_cursor: 'cur1' }), ok([ROW_2]));
    const positions = newClient().hyperliquid.positions;

    const first = await positions.fundingPayments(WALLET, { start: START, end: END, limit: 1 });
    expect(first.nextCursor).toBe('cur1');
    await positions.fundingPayments(WALLET, { start: START, end: END, limit: 1, cursor: first.nextCursor });

    expect(query(urlOf(fetchMock, 1))).toEqual({ start: String(START), end: String(END), limit: '1', cursor: 'cur1' });
  });

  it('refuses a cursor without an explicit end before sending', async () => {
    const fetchMock = stubFetch();
    const positions = newClient().hyperliquid.positions;
    await expect(positions.fundingPayments(WALLET, { cursor: 'cur1' })).rejects.toThrow(TypeError);
    await expect(positions.fundingPayments(WALLET, { start: START, cursor: 'cur1' })).rejects.toThrow(
      'end is required with a cursor',
    );
    await expect(
      newClient().hyperliquid.hip3.positions.fundingPayments(WALLET, { start: START, cursor: 'cur1', dex: 'xyz' }),
    ).rejects.toThrow('end is required with a cursor');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('lets the server 400 for a window over 31 days surface as an OxArchiveError', async () => {
    stubFetch(
      reply(
        {
          error_code: 'invalid_parameter',
          param: 'start',
          error:
            'Funding payments are served for at most 31 days per request. Narrow start and end, and page through longer histories one window at a time.',
        },
        400,
      ),
    );
    const error = await newClient()
      .hyperliquid.positions.fundingPayments(WALLET, { start: START, end: START + 32 * DAY })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(OxArchiveError);
    expect((error as OxArchiveError).code).toBe(400);
  });

  describe('iterateFundingPayments', () => {
    it('follows cursors within a window, through empty pages', async () => {
      const fetchMock = stubFetch(
        ok([ROW_1], { has_more: true, next_cursor: 'c1' }),
        ok([], { has_more: true, next_cursor: 'c2' }),
        ok([ROW_2], { has_more: false }),
      );
      const stamps: string[] = [];
      for await (const row of newClient().hyperliquid.positions.iterateFundingPayments(WALLET, {
        start: START,
        end: END,
        symbol: 'BTC',
        limit: 1,
      })) {
        stamps.push(row.timestamp);
      }

      expect(stamps).toEqual([ROW_1.timestamp, ROW_2.timestamp]);
      expect(fetchMock).toHaveBeenCalledTimes(3);
      const base = { start: String(START), end: String(END), symbol: 'BTC', limit: '1' };
      expect(query(urlOf(fetchMock, 0))).toEqual(base);
      expect(query(urlOf(fetchMock, 1))).toEqual({ ...base, cursor: 'c1' });
      expect(query(urlOf(fetchMock, 2))).toEqual({ ...base, cursor: 'c2' });
    });

    it('splits a 70-day range into 31, 31 and 8 day windows with unchanged filters', async () => {
      const start = Date.parse('2026-08-01T00:00:00Z');
      const end = start + 70 * DAY;
      const fetchMock = stubFetch(
        ok([{ ...ROW_1, timestamp: 'w1' }], { has_more: true, next_cursor: 'w1c' }),
        ok([{ ...ROW_1, timestamp: 'w1b' }]),
        ok([{ ...ROW_1, timestamp: 'w2' }]),
        ok([{ ...ROW_1, timestamp: 'w3' }]),
      );

      const stamps: string[] = [];
      for await (const row of newClient().hyperliquid.hip3.positions.iterateFundingPayments(WALLET, {
        start: new Date(start),
        end,
        symbol: 'xyz:GOLD',
        dex: 'xyz',
        limit: 10,
      })) {
        stamps.push(row.timestamp);
      }

      expect(stamps).toEqual(['w1', 'w1b', 'w2', 'w3']);
      expect(fetchMock).toHaveBeenCalledTimes(4);
      const filters = { symbol: 'xyz:GOLD', dex: 'xyz', limit: '10' };
      expect(urlOf(fetchMock, 0).pathname).toBe(`/v1/hyperliquid/hip3/wallets/${WALLET}/funding`);
      expect(query(urlOf(fetchMock, 0))).toEqual({ ...filters, start: String(start), end: String(start + 31 * DAY) });
      expect(query(urlOf(fetchMock, 1))).toEqual({
        ...filters,
        start: String(start),
        end: String(start + 31 * DAY),
        cursor: 'w1c',
      });
      expect(query(urlOf(fetchMock, 2))).toEqual({
        ...filters,
        start: String(start + 31 * DAY),
        end: String(start + 62 * DAY),
      });
      expect(query(urlOf(fetchMock, 3))).toEqual({ ...filters, start: String(start + 62 * DAY), end: String(end) });
    });

    it('sends one request for a range of exactly 31 days', async () => {
      const fetchMock = stubFetch(ok([]));
      const positions = newClient().hyperliquid.positions;
      for await (const _ of positions.iterateFundingPayments(WALLET, { start: START, end: START + 31 * DAY })) {
        // no rows
      }
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(query(urlOf(fetchMock))).toEqual({ start: String(START), end: String(START + 31 * DAY) });
    });

    it('refuses a start that is not before end, before sending', async () => {
      const fetchMock = stubFetch();
      const positions = newClient().hyperliquid.positions;
      await expect(positions.iterateFundingPayments(WALLET, { start: END, end: START }).next()).rejects.toThrow(
        RangeError,
      );
      await expect(positions.iterateFundingPayments(WALLET, { start: END, end: END }).next()).rejects.toThrow(
        'start must be before end',
      );
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('requires start and end', async () => {
      const fetchMock = stubFetch();
      const iterate = newClient().hyperliquid.positions.iterateFundingPayments as unknown as (
        a: string,
        p: unknown,
      ) => AsyncGenerator<unknown>;
      const positions = newClient().hyperliquid.positions;
      await expect(iterate.call(positions, WALLET, { end: END }).next()).rejects.toThrow('start is required');
      await expect(iterate.call(positions, WALLET, { start: START }).next()).rejects.toThrow('end is required');
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });
});

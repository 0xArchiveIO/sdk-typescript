// Typed fields of refused requests. Bodies as the API builds them.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OxArchive, OxArchiveError, PlanRequiredError } from '../src';

const FIELDS = [
  'minimumPlan',
  'earliestStartMs',
  'latestEndMs',
  'maxRangeMs',
  'retryQuery',
  'hint',
  'dataCatalogUrl',
] as const;
const LINK = 'https://0xarchive.io/pricing';
const PLANS = ['build', 'pro', 'scale', 'enterprise'];

const refusal = (code: number, errorCode: string, error: string, extra: Record<string, unknown> = {}) => ({
  success: false,
  code,
  error_code: errorCode,
  error,
  request_id: 'req-1',
  ...extra,
});

async function raised(body: ReturnType<typeof refusal>): Promise<OxArchiveError> {
  const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: body.code, json: async () => body });
  vi.stubGlobal('fetch', fetchMock);
  const client = new OxArchive({ apiKey: '0xa_test', baseUrl: 'https://api.example.test' });
  const error = await client.hyperliquid.trades.list('BTC', { start: 1, end: 2 }).catch((e: unknown) => e);
  const url = new URL(String(fetchMock.mock.calls[0][0]));
  expect(url.pathname).toBe('/v1/hyperliquid/trades/BTC');
  expect([url.searchParams.get('start'), url.searchParams.get('end')]).toEqual(['1', '2']);
  expect(error).toBeInstanceOf(OxArchiveError);
  expect((error as OxArchiveError).status).toBe(body.code);
  expect((error as OxArchiveError).message).toBe(body.error);
  return error as OxArchiveError;
}

const typed = (error: OxArchiveError) =>
  Object.fromEntries(FIELDS.filter((f) => error[f] !== undefined).map((f) => [f, error[f]]));

describe('refusal fields', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('today refusal', async () => {
    const end = 1_797_983_999_999;
    const retry = { start: end - 3_600_000, end };
    const error = await raised(
      refusal(403, 'forbidden', 'Free data runs through yesterday.', {
        reason: 'today_needs_build',
        data_ends_on: '2026-12-22',
        required_plans: PLANS,
        upgrade_url: LINK,
        minimum_plan: 'build',
        latest_end_ms: end,
        retry_query: retry,
      }),
    );
    expect(error).toBeInstanceOf(PlanRequiredError);
    expect(typed(error)).toEqual({ minimumPlan: 'build', latestEndMs: end, retryQuery: retry });
  });

  it('depth refusal', async () => {
    const error = await raised(
      refusal(403, 'historical_depth_exceeded', 'Your plan includes the most recent 30 days of history.', {
        upgrade_url: LINK,
        required_plans: PLANS,
        minimum_plan: 'build',
        earliest_start_ms: 1_795_392_000_001,
      }),
    );
    expect(typed(error)).toEqual({ minimumPlan: 'build', earliestStartMs: 1_795_392_000_001 });
  });

  it('span refusal', async () => {
    const retry = { start: 1_797_980_399_999, end: 1_797_983_999_999 };
    const error = await raised(
      refusal(403, 'historical_range_exceeded', 'Maximum range is 30 days per request on your plan.', {
        upgrade_url: LINK,
        required_plans: PLANS,
        minimum_plan: 'build',
        max_range_ms: 2_592_000_000,
        retry_query: retry,
        build_reach: { available_from_ms: 1_681_862_400_000 },
      }),
    );
    expect(typed(error)).toEqual({ minimumPlan: 'build', maxRangeMs: 2_592_000_000, retryQuery: retry });
  });

  it('429 with hint', async () => {
    const error = await raised(
      refusal(429, 'rate_limited', 'Rate limit exceeded. Please slow down.', {
        retry_after: 1,
        hint: 'For large date ranges, consider a bulk export.',
        data_catalog_url: 'https://0xarchive.io/data',
      }),
    );
    expect(typed(error)).toEqual({
      hint: 'For large date ranges, consider a bulk export.',
      dataCatalogUrl: 'https://0xarchive.io/data',
    });
  });

  it('none of the fields', async () => {
    const error = await raised(refusal(400, 'invalid_parameter', 'Invalid side.'));
    expect(typed(error)).toEqual({});
  });

  it.each(['soon', null, {}, { later: 1 }, { start: 1, end: '2' }, { at: true }])(
    'wrong types read as absent (retry_query %j)',
    async (retryQuery) => {
      const error = await raised(
        refusal(403, 'historical_depth_exceeded', 'Too old.', {
          minimum_plan: 7,
          earliest_start_ms: '1795392000001',
          latest_end_ms: 1.5,
          max_range_ms: true,
          retry_query: retryQuery,
          hint: ['x'],
          data_catalog_url: null,
        }),
      );
      expect(error.errorCode).toBe('historical_depth_exceeded');
      expect(typed(error)).toEqual({});
    },
  );

  it.each(['timestamp', 'hour', 'at'])('single-time retry (%s)', async (key) => {
    const retry = { [key]: 1_797_980_400_000 };
    const error = await raised(refusal(403, 'forbidden', 'No.', { minimum_plan: 'build', retry_query: retry }));
    expect(typed(error)).toEqual({ minimumPlan: 'build', retryQuery: retry });
  });

  it('latest end without a retry', async () => {
    const error = await raised(refusal(403, 'forbidden', 'No.', { minimum_plan: 'build', latest_end_ms: 1_797_983_999_999 }));
    expect(typed(error)).toEqual({ minimumPlan: 'build', latestEndMs: 1_797_983_999_999 });
  });

  it('ignores unknown retry_query keys', async () => {
    const error = await raised(refusal(403, 'forbidden', 'No.', { retry_query: { hour: 3_600_000, new: 'x' } }));
    expect(error.retryQuery).toEqual({ hour: 3_600_000 });
  });
});

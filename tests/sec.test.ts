/**
 * SEC EDGAR (client.sec and client.hyperliquid.hip3.filings): filings,
 * financial facts, companies and HIP-3 reactions, against bodies in the
 * shapes the API's /v1/sec routes and /v1/hyperliquid/hip3/filings return.
 * The NVIDIA filing, facts and company are as SEC EDGAR records them (one
 * synthetic filing tests the live-poll shape); the
 * reaction mids are xyz:NVDA's book around its 2026-11-17 earnings 8-K.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  API_VERSION,
  Hip3FilingsResource,
  SEC_DOCUMENT_FORMATS,
  SEC_DOCUMENT_MAX_LIMIT,
  SEC_DOCUMENT_MIN_LIMIT,
  OxArchive,
  OxArchiveError,
  PlanRequiredError,
  SEC_COMPANIES_MAX_LIMIT,
  SEC_FILINGS_MAX_LIMIT,
  SEC_FILTER_MAX_VALUES,
  SecCompaniesResource,
  SecFactsResource,
  SecFilingsResource,
  SecResource,
  type Capability,
  type Hip3Filing,
  type SecDocument,
  type SecDocumentText,
  type SecFact,
  type SecFiling,
  type SecResponse,
} from '../src';

const BASE = 'https://api.example.test';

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

const ACCESSION = '0001045810-26-000088';
const ACCEPTED = '2026-11-17T21:20:51.000Z';
const ACCEPTED_MS = 1_794_950_451_000;
const FOLDER = 'https://www.sec.gov/Archives/edgar/data/1045810/000104581026000088';

/** NVIDIA's Q3 FY2027 results 8-K, as loaded from SEC's archive (observed_at null: that time was not recorded). */
const EARNINGS_8K = {
  accession: ACCESSION,
  form: '8-K',
  items: [
    { code: '2.02', title: 'Results of Operations and Financial Condition' },
    { code: '9.01', title: 'Financial Statements and Exhibits' },
  ],
  accepted_at: ACCEPTED,
  accepted_at_ms: ACCEPTED_MS,
  filed_date: '2026-11-17',
  period_of_report: '2026-11-17',
  observed_at: null,
  observed_at_ms: null,
  companies: [{ cik: 1045810, name: 'NVIDIA CORP' }],
  primary_document: 'nvda-20261117.htm',
  size_bytes: 1062246,
  is_xbrl: true,
  is_inline_xbrl: true,
  url: `${FOLDER}/nvda-20261117.htm`,
  index_url: `${FOLDER}/${ACCESSION}-index.htm`,
};

/**
 * A synthetic filing in the shape the live poll first writes: two filers, an
 * observedAt after acceptedAt, and the document fields null until the nightly
 * refresh fills them. Not a real filing.
 */
const LIVE_FILING = {
  accession: '0000000001-26-000001',
  form: '425',
  items: [],
  accepted_at: '2026-12-18T23:05:12.000Z',
  accepted_at_ms: 1_797_635_112_000,
  filed_date: '2026-12-18',
  period_of_report: null,
  observed_at: '2026-12-18T23:05:31.000Z',
  observed_at_ms: 1_797_635_131_000,
  companies: [
    { cik: 1, name: 'EXAMPLE ACQUIRER INC' },
    { cik: 2, name: 'EXAMPLE TARGET CORP' },
  ],
  primary_document: null,
  size_bytes: null,
  is_xbrl: null,
  is_inline_xbrl: null,
  url: null,
  index_url: 'https://www.sec.gov/Archives/edgar/data/1/000000000126000001/0000000001-26-000001-index.htm',
};

/** The 10-Q that reported NVIDIA's fiscal Q1 2017 net income again, as SEC's index page lists it. */
const Q3_FY17_10Q = {
  accession: '0001045810-16-000353',
  form: '10-Q',
  items: [],
  accepted_at: '2016-11-22T21:29:33.000Z',
  accepted_at_ms: 1_479_850_173_000,
  filed_date: '2016-11-22',
  period_of_report: '2016-10-30',
  observed_at: null,
  observed_at_ms: null,
  companies: [{ cik: 1045810, name: 'NVIDIA CORP' }],
  primary_document: 'nvda2017q310q.htm',
  size_bytes: 8076804,
  is_xbrl: true,
  is_inline_xbrl: false,
  url: 'https://www.sec.gov/Archives/edgar/data/1045810/000104581016000353/nvda2017q310q.htm',
  index_url: 'https://www.sec.gov/Archives/edgar/data/1045810/000104581016000353/0001045810-16-000353-index.htm',
};

const point = (time: string, timeMs: number, mid: number | null, move?: number | null) => ({
  time,
  time_ms: timeMs,
  mid,
  book_time: mid === null ? null : time,
  book_time_ms: mid === null ? null : timeMs,
  ...(move === undefined ? {} : { move_pct: move }),
});

/** xyz:NVDA's mids at the 8-K's points. */
const REACTION = {
  status: 'final',
  at: point(ACCEPTED, ACCEPTED_MS, 160.36),
  '5m': point('2026-11-17T21:25:51.000Z', 1_794_950_751_000, 158.785, -0.98),
  '1h': point('2026-11-17T22:20:51.000Z', 1_794_954_051_000, 157.97, -1.49),
  '24h': point('2026-11-18T21:20:51.000Z', 1_795_036_851_000, 151.45499999999998, -5.55),
  next_open: point('2026-11-18T14:30:00.000Z', 1_795_012_200_000, 159.215, -0.71),
  measured_at: '2026-11-18T21:21:52.000Z',
};

const HIP3_FILINGS = [
  { ...EARNINGS_8K, markets: [{ symbol: 'xyz:NVDA', cik: 1045810, reaction: REACTION }] },
];

/**
 * NVIDIA's net income for the quarter ended 2016-05-01: first reported as 196M
 * (10-Q accepted 2016-05-25); its Q3 10-Q (accepted 2016-11-22 21:29:33 UTC)
 * reported the same quarter as 208M, a retrospective accounting change.
 */
const FIRST_REPORT = {
  taxonomy: 'us-gaap',
  concept: 'NetIncomeLoss',
  unit: 'USD',
  period_start: '2016-02-01',
  period_end: '2016-05-01',
  value: 196000000,
  accession: '0001045810-16-000275',
  form: '10-Q',
  fy: 2017,
  fp: 'Q1',
  filed_date: '2016-05-25',
  frame: null,
  accepted_at: '2016-05-25T20:55:13.000Z',
  accepted_at_ms: 1_464_209_713_000,
  reports: 1,
  first_value: 196000000,
  first_accession: '0001045810-16-000275',
};

const REVISED = {
  ...FIRST_REPORT,
  value: 208000000,
  accession: '0001045810-16-000353',
  fp: 'Q3',
  filed_date: '2016-11-22',
  accepted_at: '2016-11-22T21:29:33.000Z',
  accepted_at_ms: 1_479_850_173_000,
  reports: 2,
};

const NVIDIA = {
  cik: 1045810,
  name: 'NVIDIA CORP',
  tickers: ['NVDA'],
  exchanges: ['Nasdaq'],
  entity_type: 'operating',
  sic: '3674',
  sic_description: 'Semiconductors & Related Devices',
  former_names: ['NVIDIA CORP/CA'],
  markets: ['cash:NVDA', 'flx:NVDA', 'io:NVDA', 'km:NVDA', 'mkts:NVDA', 'xyz:NVDA'].map((symbol) => ({ venue: 'hip3', symbol })),
};

const CURSOR = `${ACCEPTED_MS}_${ACCESSION}`;

// ---------------------------------------------------------------------------

describe('client.sec', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('has filings, facts and companies with the SDK verbs, and filings on HIP-3', () => {
    const c = client();
    expect(c.sec).toBeInstanceOf(SecResource);
    expect(c.sec.filings).toBeInstanceOf(SecFilingsResource);
    expect(c.sec.facts).toBeInstanceOf(SecFactsResource);
    expect(c.sec.companies).toBeInstanceOf(SecCompaniesResource);
    expect(c.hyperliquid.hip3.filings).toBeInstanceOf(Hip3FilingsResource);
    expect(methodsOf(c.sec.filings)).toEqual(['document', 'documentText', 'documents', 'get', 'iterate', 'list']);
    expect(methodsOf(c.sec.facts)).toEqual(['history']);
    expect(methodsOf(c.sec.companies)).toEqual(['list']);
    expect(methodsOf(c.hyperliquid.hip3.filings)).toEqual(['iterate', 'list']);
    expect('filings' in c.hyperliquid).toBe(false);
  });

  it('exports the page limits', () => {
    expect(SEC_FILINGS_MAX_LIMIT).toBe(200);
    expect(SEC_COMPANIES_MAX_LIMIT).toBe(100);
    expect(SEC_FILTER_MAX_VALUES).toBe(20);
    expect(SEC_DOCUMENT_FORMATS).toEqual(['text', 'original']);
    expect(SEC_DOCUMENT_MIN_LIMIT).toBe(1000);
    expect(SEC_DOCUMENT_MAX_LIMIT).toBe(1_000_000);
  });
});

describe('sec.filings', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('list() sends every filter and returns camelCased filings, cursor, hasMore and meta', async () => {
    const fetchMock = stubFetch(ok([EARNINGS_8K], { has_more: true, next_cursor: CURSOR }));
    const page: SecResponse<SecFiling[]> = await client().sec.filings.list({
      cik: 1045810,
      form: ['8-k', '10-Q'],
      items: '2.02, 9.01',
      start: '2026-11-01T00:00:00Z',
      end: new Date(ACCEPTED_MS),
      limit: 1,
    });
    expect(urlAt(fetchMock).pathname).toBe('/v1/sec/filings');
    expect(queryAt(fetchMock)).toEqual({
      cik: '1045810',
      form: '8-k,10-Q',
      items: '2.02,9.01',
      start: String(Date.parse('2026-11-01T00:00:00Z')),
      end: String(ACCEPTED_MS),
      limit: '1',
    });
    expect(headersAt(fetchMock)['X-API-Key']).toBe('test-key');
    expect(headersAt(fetchMock)['0xArchive-Version']).toBe(API_VERSION);
    const f = page.data[0]!;
    expect(f.acceptedAt).toBe(ACCEPTED);
    expect(f.acceptedAtMs).toBe(ACCEPTED_MS);
    expect(f.observedAt).toBeNull();
    expect(f.observedAtMs).toBeNull();
    expect(f.items.map((i) => i.code)).toEqual(['2.02', '9.01']);
    expect(f.companies).toEqual([{ cik: 1045810, name: 'NVIDIA CORP' }]);
    expect(f.primaryDocument).toBe('nvda-20261117.htm');
    expect(f.sizeBytes).toBe(1062246);
    expect(f.isInlineXbrl).toBe(true);
    expect(f.indexUrl).toBe(`${FOLDER}/${ACCESSION}-index.htm`);
    expect(page.nextCursor).toBe(CURSOR);
    expect(page.hasMore).toBe(true);
    expect(page.meta.requestId).toBe('req-1');
  });

  it('list() sends a ticker or a market as given and nothing for the defaults', async () => {
    const fetchMock = stubFetch(ok([]), ok([LIVE_FILING], { has_more: false }), ok([]));
    await client().sec.filings.list();
    expect(urlAt(fetchMock, 0).search).toBe('');
    const page = await client().sec.filings.list({ ticker: 'NVDA', form: [] });
    expect(queryAt(fetchMock, 1)).toEqual({ ticker: 'NVDA' });
    expect(page.hasMore).toBe(false);
    expect(page.nextCursor).toBeUndefined();
    expect(page.data[0]!.url).toBeNull();
    expect(page.data[0]!.companies.map((c) => c.name)).toEqual(['EXAMPLE ACQUIRER INC', 'EXAMPLE TARGET CORP']);
    expect(page.data[0]!.observedAtMs! - page.data[0]!.acceptedAtMs!).toBe(19_000);
    await client().sec.filings.list({ market: 'xyz:NVDA', cursor: CURSOR });
    expect(queryAt(fetchMock, 2)).toEqual({ market: 'xyz:NVDA', cursor: CURSOR });
  });

  it('list() refuses two companies, a bad limit and too many forms before sending', async () => {
    const fetchMock = stubFetch();
    const filings = client().sec.filings;
    await expect(filings.list({ cik: 1045810, ticker: 'NVDA' })).rejects.toThrow(/one of cik, ticker and market/);
    await expect(filings.list({ ticker: 'NVDA', market: 'xyz:NVDA' })).rejects.toThrow(TypeError);
    await expect(filings.list({ limit: 0 })).rejects.toThrow(RangeError);
    await expect(filings.list({ limit: 201 })).rejects.toThrow(/1 to 200/);
    await expect(filings.list({ form: Array.from({ length: 21 }, (_, i) => `F${i}`) })).rejects.toThrow(/at most 20/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('a market that is not a company comes back as not_found naming the parameter', async () => {
    stubFetch(
      fail(404, 'not_found', 'xyz:CL is not a company that files with the SEC (commodities, indexes, currencies, crypto and ETFs are not; GET /v1/sec/companies lists the markets that are).', { param: 'market' }),
    );
    const error = (await client().sec.filings.list({ market: 'xyz:CL' }).catch((e: unknown) => e)) as OxArchiveError;
    expect(error).toBeInstanceOf(OxArchiveError);
    expect(error.code).toBe(404);
    expect(error.errorCode).toBe('not_found');
    expect(error.param).toBe('market');
  });

  it('iterate() fixes end once and follows the cursor through an empty page', async () => {
    const fetchMock = stubFetch(
      ok([EARNINGS_8K], { has_more: true, next_cursor: CURSOR }),
      ok([], { has_more: true, next_cursor: 'c2' }),
      ok([LIVE_FILING], { has_more: false }),
    );
    const before = Date.now();
    const rows = await collect(client().sec.filings.iterate({ ticker: 'NVDA', limit: 1 }));
    expect(rows.map((r) => r.accession)).toEqual([ACCESSION, '0000000001-26-000001']);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const ends = [0, 1, 2].map((i) => queryAt(fetchMock, i).end);
    expect(new Set(ends).size).toBe(1);
    expect(Number(ends[0])).toBeGreaterThanOrEqual(before);
    expect(queryAt(fetchMock, 0).cursor).toBeUndefined();
    expect(queryAt(fetchMock, 1).cursor).toBe(CURSOR);
    expect(queryAt(fetchMock, 2).cursor).toBe('c2');
    expect(queryAt(fetchMock, 2).ticker).toBe('NVDA');
  });

  it('iterate() with a company and no start walks back through short and empty pages until hasMore is false', async () => {
    // A company's history, newest first, one bounded window a page: the second window holds no filing.
    const fetchMock = stubFetch(
      ok([EARNINGS_8K], { has_more: true, next_cursor: CURSOR }),
      ok([], { has_more: true, next_cursor: '1668988800000_0000000000-00-000000' }),
      ok([], { has_more: true, next_cursor: '1542758400000_0000000000-00-000000' }),
      ok([Q3_FY17_10Q], { has_more: false }),
    );
    const rows = await collect(client().sec.filings.iterate({ ticker: 'NVDA', limit: 50 }));
    expect(rows.map((r) => r.accession)).toEqual([ACCESSION, Q3_FY17_10Q.accession]);
    expect(fetchMock).toHaveBeenCalledTimes(4);
    for (const i of [0, 1, 2, 3]) {
      expect(queryAt(fetchMock, i).start).toBeUndefined();
      expect(queryAt(fetchMock, i).ticker).toBe('NVDA');
    }
    expect(new Set([0, 1, 2, 3].map((i) => queryAt(fetchMock, i).end)).size).toBe(1);
    expect(queryAt(fetchMock, 3).cursor).toBe('1542758400000_0000000000-00-000000');
  });

  it('iterate() reads a run of empty pages and stops only on the empty last page with hasMore false', async () => {
    // The shape of NVIDIA's 10-K walk (ticker NVDA, form 10-K, limit 200): twelve windows,
    // the last five empty, and only the twelfth with has_more false.
    const sizes = [4, 4, 4, 4, 4, 4, 1, 0, 0, 0, 0, 0];
    const cursors = sizes.slice(1).map((_, i) => `${1671565959963 - i * 126144000001}_9999999999-99-999999`);
    const fetchMock = stubFetch(
      ...sizes.map((n, i) =>
        ok(Array.from({ length: n }, () => EARNINGS_8K), i < cursors.length ? { has_more: true, next_cursor: cursors[i] } : { has_more: false }),
      ),
    );
    const rows = await collect(client().sec.filings.iterate({ ticker: 'NVDA', form: '10-K', limit: 200 }));
    expect(rows).toHaveLength(25);
    expect(fetchMock).toHaveBeenCalledTimes(12);
    expect(sizes.map((_, i) => queryAt(fetchMock, i).cursor)).toEqual([undefined, ...cursors]);
  });

  it('an explicit start beyond the plan\'s per-request range comes back as historical_range_exceeded', async () => {
    stubFetch(
      fail(400, 'historical_range_exceeded', 'Maximum range is 1460 days per request. Requested range is 17152 days. Ask for at most 1460 days at a time and page each window with meta.next_cursor, or pass cik, ticker or market without start: the filings come newest first and meta.next_cursor pages back through the whole history.', { param: 'start' }),
    );
    const error = (await client()
      .sec.filings.list({ ticker: 'NVDA', start: '1980-01-02T05:00:00Z' })
      .catch((e: unknown) => e)) as OxArchiveError;
    expect(error.code).toBe(400);
    expect(error.errorCode).toBe('historical_range_exceeded');
  });

  it('iterate() stops with an error when a page repeats its cursor', async () => {
    stubFetch(ok([EARNINGS_8K], { has_more: true, next_cursor: CURSOR }), ok([], { has_more: true, next_cursor: CURSOR }));
    await expect(collect(client().sec.filings.iterate({ end: ACCEPTED_MS }))).rejects.toThrow(/cursor it was sent/);
  });

  it('get() GETs one filing by accession number', async () => {
    const fetchMock = stubFetch(ok(EARNINGS_8K));
    const f = await client().sec.filings.get(` ${ACCESSION} `);
    expect(urlAt(fetchMock).pathname).toBe(`/v1/sec/filings/${ACCESSION}`);
    expect(urlAt(fetchMock).search).toBe('');
    expect(f.form).toBe('8-K');
    expect(f.items[0]).toEqual({ code: '2.02', title: 'Results of Operations and Financial Condition' });
  });

  it('a filing loaded from SEC\'s archive parses with observedAt null, with validation on', async () => {
    stubFetch(
      ok([EARNINGS_8K, Q3_FY17_10Q], { has_more: false }),
      ok(EARNINGS_8K),
      ok([{ ...EARNINGS_8K, markets: [{ symbol: 'xyz:NVDA', cik: 1045810, reaction: null }] }], { has_more: false }),
    );
    const page = await client(true).sec.filings.list({ ticker: 'NVDA' });
    const one = await client(true).sec.filings.get(ACCESSION);
    const hip3 = await client(true).hyperliquid.hip3.filings.list({ symbol: 'xyz:NVDA' });
    for (const f of [...page.data, one, ...hip3.data]) {
      expect(f.observedAt).toBeNull();
      expect(f.observedAtMs).toBeNull();
      expect(f.acceptedAt).not.toBeNull();
    }
  });

  it('get() refuses what is not an accession number, and a filing not held is not_found', async () => {
    const fetchMock = stubFetch(fail(404, 'not_found', `No filing 0000000000-26-000001 is held.`));
    for (const bad of ['', 'x', '0001045810-26-00008', '../facts', '0001045810_26_000088']) {
      await expect(client().sec.filings.get(bad)).rejects.toThrow(TypeError);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    const error = (await client().sec.filings.get('0000000000-26-000001').catch((e: unknown) => e)) as OxArchiveError;
    expect(error.errorCode).toBe('not_found');
  });
});

// The 8-K's documents as the text loader read them (descriptions from SEC's
// index page). original_length is illustrative.
const doc = (
  seq: number,
  type: string,
  filename: string,
  description: string | null,
  size: number,
  textLength: number,
  omitted: string | null,
) => ({
  accession: ACCESSION,
  seq,
  type,
  filename,
  description,
  markup: omitted === null ? 'html' : null,
  size,
  text_available: omitted === null,
  text_length: textLength,
  original_length: omitted === null ? size : 0,
  text_truncated: false,
  text_omitted: omitted,
  url: `${FOLDER}/${filename}`,
});

const DOCUMENTS = [
  doc(1, '8-K', 'nvda-20261117.htm', '8-K', 26826, 4347, null),
  doc(2, 'EX-99.1', 'q3fy27pr.htm', 'EX-99.1', 347955, 25330, null),
  doc(5, 'EX-101.SCH', 'nvda-20261117.xsd', 'XBRL TAXONOMY EXTENSION SCHEMA DOCUMENT', 2140, 0, 'xbrl'),
  doc(8, 'GRAPHIC', 'nvdalogoa19.jpg', 'NVDA LOGO', 18540, 0, 'attachment'),
  doc(10, 'XML', 'R1.htm', null, 38110, 0, 'xbrl'),
  doc(17, 'ZIP', '0001045810-26-000088-xbrl.zip', null, 72253, 0, 'attachment'),
];

/** The press release's first characters as held; the page's text is shortened to them. */
const PRESS_RELEASE_START =
  'NVIDIA Announces Financial Results for Third Quarter Fiscal 2027\n•Revenue of $115.8 billion, up 103% from a year ago\n•Data Center revenue of $107.6 billion, up ';

const PAGE_1 = {
  accession: ACCESSION,
  seq: 2,
  type: 'EX-99.1',
  filename: 'q3fy27pr.htm',
  description: 'EX-99.1',
  markup: 'html',
  format: 'text',
  text: PRESS_RELEASE_START,
  offset: 0,
  length: 1000,
  text_length: 25330,
  text_truncated: false,
  url: `${FOLDER}/q3fy27pr.htm`,
};

describe('sec.filings documents', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('documents() lists every document with whether its text is held and SEC\'s copy', async () => {
    const fetchMock = stubFetch(ok(DOCUMENTS));
    const page: SecResponse<SecDocument[]> = await client().sec.filings.documents(ACCESSION);
    expect(urlAt(fetchMock).pathname).toBe(`/v1/sec/filings/${ACCESSION}/documents`);
    expect(urlAt(fetchMock).search).toBe('');
    expect(page.data.map((d) => [d.seq, d.type, d.textAvailable, d.textOmitted])).toEqual([
      [1, '8-K', true, null],
      [2, 'EX-99.1', true, null],
      [5, 'EX-101.SCH', false, 'xbrl'],
      [8, 'GRAPHIC', false, 'attachment'],
      [10, 'XML', false, 'xbrl'],
      [17, 'ZIP', false, 'attachment'],
    ]);
    expect(page.data[1]).toMatchObject({ markup: 'html', textLength: 25330, textTruncated: false, url: `${FOLDER}/q3fy27pr.htm` });
    expect(page.data[3]).toMatchObject({ description: 'NVDA LOGO', markup: null, textLength: 0, originalLength: 0 });
    expect(page.data[4]!.description).toBeNull();
  });

  it('documents() of a filing whose text is not held is empty with the notice and coverageFrom', async () => {
    const notice = 'The text of this filing is not held.';
    stubFetch(ok([], { notice, coverage_from: '2026-12-04T05:00:00.000Z' }));
    const page = await client(true).sec.filings.documents('0001045810-11-000015');
    expect(page.data).toEqual([]);
    expect(page.meta.notice).toBe(notice);
    expect(page.meta.coverageFrom).toBe('2026-12-04T05:00:00.000Z');
  });

  it('document() sends format, limit and cursor and returns the page with its cursor', async () => {
    const fetchMock = stubFetch(ok(PAGE_1, { has_more: true, next_cursor: 'c1000' }));
    const page: SecResponse<SecDocumentText> = await client().sec.filings.document(ACCESSION, 2, { format: 'text', limit: 1000 });
    expect(urlAt(fetchMock).pathname).toBe(`/v1/sec/filings/${ACCESSION}/documents/2`);
    expect(queryAt(fetchMock)).toEqual({ format: 'text', limit: '1000' });
    expect(page.data).toMatchObject({ seq: 2, format: 'text', offset: 0, length: 1000, textLength: 25330, textTruncated: false });
    expect(page.data.text.startsWith('NVIDIA Announces Financial Results for Third Quarter Fiscal 2027\n•Revenue of $115.8 billion')).toBe(true);
    expect(page.nextCursor).toBe('c1000');
    expect(page.hasMore).toBe(true);
  });

  it('document() refuses a bad seq, format or limit before sending', async () => {
    const fetchMock = stubFetch();
    const filings = client().sec.filings;
    for (const seq of [0, -1, 1.5, 1_000_000, Number.NaN]) {
      await expect(filings.document(ACCESSION, seq)).rejects.toThrow(TypeError);
    }
    await expect(filings.document('x', 1)).rejects.toThrow(TypeError);
    await expect(filings.document(ACCESSION, 1, { format: 'html' as never })).rejects.toThrow(/text, original/);
    await expect(filings.document(ACCESSION, 1, { limit: 999 })).rejects.toThrow(/1000 to 1000000/);
    await expect(filings.document(ACCESSION, 1, { limit: 1_000_001 })).rejects.toThrow(RangeError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('a document without text comes back as not_found naming SEC\'s copy', async () => {
    const message = `Document 8 of filing ${ACCESSION} has no text held (attachment: an image, PDF, spreadsheet or archive). SEC's copy: ${FOLDER}/nvdalogoa19.jpg`;
    stubFetch(fail(404, 'not_found', message));
    const error = (await client().sec.filings.document(ACCESSION, 8).catch((e: unknown) => e)) as OxArchiveError;
    expect(error.errorCode).toBe('not_found');
    expect(error.message).toContain(`${FOLDER}/nvdalogoa19.jpg`);
  });

  it('documentText() follows the cursor and joins every page, with the same format and limit', async () => {
    const fetchMock = stubFetch(
      ok({ ...PAGE_1, format: 'original', text: 'a'.repeat(1000) }, { has_more: true, next_cursor: 'c1000' }),
      ok({ ...PAGE_1, format: 'original', text: 'b'.repeat(1000), offset: 1000 }, { has_more: true, next_cursor: 'c2000' }),
      ok({ ...PAGE_1, format: 'original', text: 'c'.repeat(500), offset: 2000, length: 500 }, { has_more: false }),
    );
    const text = await client(true).sec.filings.documentText(ACCESSION, 2, { format: 'original', limit: 1000 });
    expect(text).toBe('a'.repeat(1000) + 'b'.repeat(1000) + 'c'.repeat(500));
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(queryAt(fetchMock, 0)).toEqual({ format: 'original', limit: '1000' });
    expect(queryAt(fetchMock, 1)).toEqual({ format: 'original', limit: '1000', cursor: 'c1000' });
    expect(queryAt(fetchMock, 2)).toEqual({ format: 'original', limit: '1000', cursor: 'c2000' });
  });

  it('documentText() stops with an error when a page repeats its cursor', async () => {
    stubFetch(ok(PAGE_1, { has_more: true, next_cursor: 'c1000' }), ok(PAGE_1, { has_more: true, next_cursor: 'c1000' }));
    await expect(client().sec.filings.documentText(ACCESSION, 2)).rejects.toThrow(/cursor it was sent/);
  });

  it('both routes parse with validate: true, and a broken body is refused', async () => {
    stubFetch(ok(DOCUMENTS), ok(PAGE_1, { has_more: false }), ok({ ...PAGE_1, offset: 'zero' }));
    const c = client(true);
    expect((await c.sec.filings.documents(ACCESSION)).data).toHaveLength(6);
    expect((await c.sec.filings.document(ACCESSION, 2)).data.markup).toBe('html');
    const error = (await c.sec.filings.document(ACCESSION, 2).catch((e: unknown) => e)) as OxArchiveError;
    expect(error.code).toBe(422);
  });
});

describe('sec.facts', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('history() reads what was known at asOf, sent as Unix ms', async () => {
    const asOf = '2016-11-22T21:00:00Z';
    const fetchMock = stubFetch(ok([FIRST_REPORT], { as_of: '2016-11-22T21:00:00.000Z' }));
    const page: SecResponse<SecFact[]> = await client().sec.facts.history({
      ticker: 'NVDA',
      concept: 'us-gaap:NetIncomeLoss',
      unit: 'USD',
      start: '2016-04-01',
      end: '2016-05-31',
      asOf,
    });
    expect(urlAt(fetchMock).pathname).toBe('/v1/sec/facts');
    expect(queryAt(fetchMock)).toEqual({
      ticker: 'NVDA',
      concept: 'us-gaap:NetIncomeLoss',
      unit: 'USD',
      start: String(Date.parse('2016-04-01T00:00:00Z')),
      end: String(Date.parse('2016-05-31T00:00:00Z')),
      as_of: String(Date.parse(asOf)),
    });
    expect(page.meta.asOf).toBe('2016-11-22T21:00:00.000Z');
    const fact = page.data[0]!;
    expect([fact.periodStart, fact.periodEnd, fact.value, fact.reports]).toEqual(['2016-02-01', '2016-05-01', 196000000, 1]);
    expect(fact.firstValue).toBe(196000000);
    expect(fact.acceptedAtMs).toBe(1_464_209_713_000);
  });

  it('history() without asOf returns the revised value with the first report alongside', async () => {
    const fetchMock = stubFetch(ok([REVISED]));
    const page = await client().sec.facts.history({ cik: '0001045810', concept: 'NetIncomeLoss' });
    expect(queryAt(fetchMock)).toEqual({ cik: '0001045810', concept: 'NetIncomeLoss' });
    const fact = page.data[0]!;
    expect(fact.value).toBe(208000000);
    expect(fact.firstValue).toBe(196000000);
    expect(fact.firstAccession).toBe('0001045810-16-000275');
    expect(fact.reports).toBe(2);
    expect(page.meta.asOf).toBeUndefined();
  });

  it('history() refuses a missing company or concept, and both cik and ticker, before sending', async () => {
    const fetchMock = stubFetch();
    const facts = client().sec.facts;
    await expect(facts.history({ concept: 'NetIncomeLoss' })).rejects.toThrow(/cik or ticker/);
    await expect(facts.history({ ticker: 'NVDA', concept: ' ' })).rejects.toThrow(/concept/);
    await expect(facts.history({ cik: 1045810, ticker: 'NVDA', concept: 'NetIncomeLoss' })).rejects.toThrow(/not both/);
    await expect(facts.history({ ticker: 'NVDA', concept: 'NetIncomeLoss', asOf: 'yesterday' })).rejects.toThrow(TypeError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('too many reports come back as invalid_parameter', async () => {
    stubFetch(fail(400, 'invalid_parameter', 'More reports than one call returns: pass unit, or narrow start and end.', { param: 'start' }));
    const error = (await client()
      .sec.facts.history({ ticker: 'AAPL', concept: 'Revenues' })
      .catch((e: unknown) => e)) as OxArchiveError;
    expect(error.errorCode).toBe('invalid_parameter');
    expect(error.param).toBe('start');
  });
});

describe('sec.companies', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('list() sends q and limit and returns each company with its markets', async () => {
    const fetchMock = stubFetch(ok([NVIDIA]), ok([NVIDIA]));
    const companies = await client().sec.companies.list({ q: 'nvidia', limit: 5 });
    expect(urlAt(fetchMock).pathname).toBe('/v1/sec/companies');
    expect(queryAt(fetchMock)).toEqual({ q: 'nvidia', limit: '5' });
    expect(companies[0]!.sicDescription).toBe('Semiconductors & Related Devices');
    expect(companies[0]!.formerNames).toEqual(['NVIDIA CORP/CA']);
    expect(companies[0]!.markets.map((m) => m.symbol)).toContain('xyz:NVDA');
    await client().sec.companies.list();
    expect(urlAt(fetchMock, 1).search).toBe('');
  });

  it('list() refuses a limit over 100 before sending', async () => {
    const fetchMock = stubFetch();
    await expect(client().sec.companies.list({ limit: 101 })).rejects.toThrow(/1 to 100/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('hyperliquid.hip3.filings', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('list() sends the filters and returns each market with its reaction', async () => {
    const fetchMock = stubFetch(ok(HIP3_FILINGS, { symbol: 'xyz:NVDA', venue: 'hip3', has_more: false }));
    const page: SecResponse<Hip3Filing[]> = await client().hyperliquid.hip3.filings.list({
      symbol: 'xyz:NVDA',
      form: '8-K',
      items: ['2.02'],
      start: Date.parse('2026-11-01T00:00:00Z'),
      limit: 10,
    });
    expect(urlAt(fetchMock).pathname).toBe('/v1/hyperliquid/hip3/filings');
    expect(queryAt(fetchMock)).toEqual({
      symbol: 'xyz:NVDA',
      form: '8-K',
      items: '2.02',
      start: String(Date.parse('2026-11-01T00:00:00Z')),
      limit: '10',
    });
    expect(page.meta.symbol).toBe('xyz:NVDA');
    expect(page.meta.venue).toBe('hip3');
    const market = page.data[0]!.markets[0]!;
    expect(market.symbol).toBe('xyz:NVDA');
    const r = market.reaction!;
    expect(r.status).toBe('final');
    expect(r.at.mid).toBe(160.36);
    expect(r.at.movePct).toBeUndefined();
    expect(r['5m'].movePct).toBe(-0.98);
    expect(r['1h'].mid).toBe(157.97);
    expect(r['24h'].movePct).toBe(-5.55);
    expect(r.nextOpen.time).toBe('2026-11-18T14:30:00.000Z');
    expect(r.nextOpen.movePct).toBe(-0.71);
    expect(r.measuredAt).toBe('2026-11-18T21:21:52.000Z');
  });

  it('keeps a reaction that is not measured yet as null, and null mids as null', async () => {
    const measuring = {
      ...REACTION,
      status: 'measuring',
      '1h': point('2026-11-17T22:20:51.000Z', 1_794_954_051_000, null, null),
    };
    stubFetch(
      ok([
        {
          ...EARNINGS_8K,
          markets: [
            { symbol: 'cash:NVDA', cik: 1045810, reaction: null },
            { symbol: 'xyz:NVDA', cik: 1045810, reaction: measuring },
          ],
        },
      ]),
    );
    const page = await client(true).hyperliquid.hip3.filings.list();
    expect(page.data[0]!.markets[0]!.reaction).toBeNull();
    const r = page.data[0]!.markets[1]!.reaction!;
    expect(r.status).toBe('measuring');
    expect(r['1h'].mid).toBeNull();
    expect(r['1h'].bookTime).toBeNull();
    expect(r['1h'].movePct).toBeNull();
  });

  it('a start before the first HIP-3 order book carries coverageFrom and the notice', async () => {
    const notice = 'HIP-3 filings start with the HIP-3 order books; earlier filings of these companies are at /v1/sec/filings.';
    stubFetch(ok([], { has_more: false, coverage_from: '2026-02-16T16:57:00.000Z', notice }));
    const page = await client().hyperliquid.hip3.filings.list({ start: '2026-01-01', end: '2026-02-01' });
    expect(page.data).toEqual([]);
    expect(page.meta.coverageFrom).toBe('2026-02-16T16:57:00.000Z');
    expect(page.meta.notice).toBe(notice);
  });

  it('iterate() fixes end once and follows every page, through an empty one while hasMore is true', async () => {
    const fetchMock = stubFetch(
      ok(HIP3_FILINGS, { has_more: true, next_cursor: CURSOR }),
      ok([], { has_more: true, next_cursor: '1771261020000_0000000000-00-000000' }),
      ok([], { has_more: false }),
    );
    const rows = await collect(client().hyperliquid.hip3.filings.iterate({ symbol: 'xyz:NVDA' }));
    expect(rows).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(queryAt(fetchMock, 0).end).toBe(queryAt(fetchMock, 2).end);
    expect(queryAt(fetchMock, 0).start).toBeUndefined();
    expect(queryAt(fetchMock, 1)).toMatchObject({ symbol: 'xyz:NVDA', cursor: CURSOR });
    expect(queryAt(fetchMock, 2)).toMatchObject({ symbol: 'xyz:NVDA', cursor: '1771261020000_0000000000-00-000000' });
  });

  it('list() refuses a bad limit before sending', async () => {
    const fetchMock = stubFetch();
    await expect(client().hyperliquid.hip3.filings.list({ limit: 1000 })).rejects.toThrow(RangeError);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('SEC plans and validation', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('a Free key gets PlanRequiredError naming the plans', async () => {
    stubFetch(
      fail(403, 'forbidden', 'SEC filings are included with the Build, Pro, Scale and Enterprise plans.', {
        datatype: 'sec_filings',
        required_plans: ['build', 'pro', 'scale', 'enterprise'],
        upgrade_url: 'https://www.0xarchive.io/pricing',
      }),
    );
    const error = (await client().sec.filings.list().catch((e: unknown) => e)) as PlanRequiredError;
    expect(error).toBeInstanceOf(PlanRequiredError);
    expect(error.datatype).toBe('sec_filings');
    expect(error.requiredPlans).toEqual(['build', 'pro', 'scale', 'enterprise']);
  });

  it('every route parses with validate: true and keeps the meta', async () => {
    stubFetch(
      ok([EARNINGS_8K, LIVE_FILING], { has_more: true, next_cursor: CURSOR }),
      ok(EARNINGS_8K),
      ok([FIRST_REPORT], { as_of: '2016-11-22T21:00:00.000Z' }),
      ok([NVIDIA]),
      ok(HIP3_FILINGS, { symbol: 'xyz:NVDA', venue: 'hip3', has_more: false }),
    );
    const c = client(true);
    const page = await c.sec.filings.list({ ticker: 'NVDA' });
    expect(page.nextCursor).toBe(CURSOR);
    expect(page.data[1]!.isXbrl).toBeNull();
    expect((await c.sec.filings.get(ACCESSION)).isXbrl).toBe(true);
    expect((await c.sec.facts.history({ ticker: 'NVDA', concept: 'NetIncomeLoss', asOf: 1_479_848_400_000 })).meta.asOf).toBe(
      '2016-11-22T21:00:00.000Z',
    );
    expect((await c.sec.companies.list({ q: 'NVDA' }))[0]!.markets).toHaveLength(6);
    const hip3 = await c.hyperliquid.hip3.filings.list({ symbol: 'xyz:NVDA' });
    expect(hip3.data[0]!.markets[0]!.reaction!['5m'].mid).toBe(158.785);
    expect(hip3.data[0]!.markets[0]!.reaction!.nextOpen.mid).toBe(159.215);
  });

  it('rejects a body that breaks the shape', async () => {
    stubFetch(ok([{ ...EARNINGS_8K, accepted_at_ms: 'yesterday' }]));
    const error = (await client(true).sec.filings.list().catch((e: unknown) => e)) as OxArchiveError;
    expect(error).toBeInstanceOf(OxArchiveError);
    expect(error.code).toBe(422);
  });

  it('capabilities rows for SEC parse under validation, with venue all and their plans', async () => {
    const plans = ['build', 'pro', 'scale', 'enterprise'];
    stubFetch(
      ok([
        {
          venue: 'all',
          datatype: 'sec_filings',
          rest_routes: ['/v1/sec/filings', '/v1/sec/filings/{accession}', '/v1/sec/companies'],
          ws_channels: [],
          live: false,
          replay: false,
          available_from: '1980-01-02T05:00:00.000Z',
          cadence: 'event',
          page_limit: 200,
          intervals: [],
          notes: 'SEC EDGAR filings from 1980, each with its acceptance time to the second. Source: SEC EDGAR.',
          plans,
        },
        {
          venue: 'all',
          datatype: 'sec_facts',
          rest_routes: ['/v1/sec/facts'],
          ws_channels: [],
          live: false,
          replay: false,
          available_from: '2009-04-15T00:00:00.000Z',
          cadence: 'event',
          page_limit: null,
          intervals: [],
          notes: 'Each company\'s reported XBRL values. Source: SEC EDGAR.',
          plans,
        },
        {
          venue: 'hip3',
          datatype: 'sec_filings',
          rest_routes: ['/v1/hyperliquid/hip3/filings'],
          ws_channels: [],
          live: false,
          replay: false,
          available_from: '2026-02-16T16:57:00.000Z',
          cadence: 'event',
          page_limit: 200,
          intervals: [],
          notes: 'SEC EDGAR filings of companies with a HIP-3 market. Source: SEC EDGAR.',
          plans,
        },
      ]),
    );
    const rows: Capability[] = await client(true).capabilities();
    expect(rows.map((r) => [r.venue, r.datatype, r.availableFrom])).toEqual([
      ['all', 'sec_filings', '1980-01-02T05:00:00.000Z'],
      ['all', 'sec_facts', '2009-04-15T00:00:00.000Z'],
      ['hip3', 'sec_filings', '2026-02-16T16:57:00.000Z'],
    ]);
    expect(rows[0]!.plans).toEqual(plans);
  });
});

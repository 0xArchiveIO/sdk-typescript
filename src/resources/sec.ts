import type { z } from 'zod';
import { type HttpClient, cursorPage } from '../http';
import { toUnixMs } from '../time';
import type {
  ApiResponse,
  Hip3Filing,
  Hip3FilingsIterateParams,
  Hip3FilingsParams,
  SecCompaniesParams,
  SecCompany,
  SecFact,
  SecFactsParams,
  SecFiling,
  SecFilingsIterateParams,
  SecFilingsParams,
  SecFilterValues,
  SecResponse,
} from '../types';
import {
  Hip3FilingArrayResponseSchema,
  SecCompanyArrayResponseSchema,
  SecFactArrayResponseSchema,
  SecFilingArrayResponseSchema,
  SecFilingResponseSchema,
} from '../schemas';
import { checkLimit, pinnedEnd, walkCursor } from './paging';

/** Largest page `client.sec.filings.list()` and `client.hyperliquid.hip3.filings.list()` accept. */
export const SEC_FILINGS_MAX_LIMIT = 200;

/** Most companies `client.sec.companies.list()` returns. */
export const SEC_COMPANIES_MAX_LIMIT = 100;

/** Most values the `form` and `items` filters take. */
export const SEC_FILTER_MAX_VALUES = 20;

const ACCESSION = /^\d{10}-\d{2}-\d{6}$/;

function schema<T>(http: HttpClient, s: unknown): z.ZodType<ApiResponse<T>> | undefined {
  return http.validationEnabled ? (s as z.ZodType<ApiResponse<T>>) : undefined;
}

function withMeta<T>(response: ApiResponse<T>): SecResponse<T> {
  return { ...cursorPage(response), meta: response.meta };
}

/** `form` or `items` as the one comma-separated value the API reads, or undefined for none. */
function listParam(name: string, values: SecFilterValues | undefined): string | undefined {
  if (values === undefined || values === null) return undefined;
  const list = (typeof values === 'string' ? values.split(',') : [...values])
    .map((v) => String(v).trim())
    .filter((v) => v !== '');
  if (list.length > SEC_FILTER_MAX_VALUES) {
    throw new RangeError(`${name} takes at most ${SEC_FILTER_MAX_VALUES} values`);
  }
  return list.length === 0 ? undefined : list.join(',');
}

function present(value: unknown): boolean {
  return value !== undefined && value !== null && String(value).trim() !== '';
}

/** Refuse more than one of `cik`, `ticker` and `market` before sending. */
function checkCompany(params: { cik?: unknown; ticker?: unknown; market?: unknown }, what: string): void {
  const given = (['cik', 'ticker', 'market'] as const).filter((k) => present(params[k]));
  if (given.length > 1) {
    throw new TypeError(`Pass one of cik, ticker and market to ${what}, not ${given.join(' and ')}`);
  }
}

function cikParam(cik: number | string | undefined): string | undefined {
  return present(cik) ? String(cik).trim() : undefined;
}

/** The `{accession}` path segment; refuses anything that is not an accession number before sending. */
function accessionPath(accession: unknown): string {
  const text = typeof accession === 'string' ? accession.trim() : '';
  if (!ACCESSION.test(text)) {
    throw new TypeError('accession must be an SEC accession number such as 0001045810-26-000088');
  }
  return text;
}

function filingsQuery(params: SecFilingsParams): Record<string, unknown> {
  return {
    cik: cikParam(params.cik),
    ticker: params.ticker,
    market: params.market,
    form: listParam('form', params.form),
    items: listParam('items', params.items),
    start: params.start,
    end: params.end,
    cursor: params.cursor,
    limit: params.limit,
  };
}

function checkFilingsParams(params: SecFilingsParams): void {
  checkCompany(params, 'sec.filings');
  checkLimit(params.limit, SEC_FILINGS_MAX_LIMIT, 'SEC filings');
  listParam('form', params.form);
  listParam('items', params.items);
}

/** SEC EDGAR filings (`client.sec.filings`). */
export class SecFilingsResource {
  constructor(
    private http: HttpClient,
    private basePath: string = '/v1/sec',
  ) {}

  /**
   * Get one page of SEC EDGAR filings, one item per filing with all its filers,
   * newest first by acceptance time (UTC, to the second).
   *
   * Filter by one company (`cik`, `ticker` or `market`), `form` and `items`.
   * Without a company the window defaults to the 30 days before `end`. With
   * one and no `start`, the company's filings come newest first and page back
   * through its whole history: each page reads at most the plan's
   * per-request range (1,460 days on paid plans) back from the cursor or
   * `end`, never before 1980-01-02. A page can hold fewer filings than
   * `limit`, or none, while `hasMore` is true: pass `nextCursor` back as
   * `cursor` with the same filters and window until `hasMore` is false, and
   * never stop on a short or empty page. An explicit `start` more than 1,460
   * days before `end` is HTTP 400 `historical_range_exceeded`. 1 credit per
   * call.
   *
   * @param params - company, `form`, `items`, the window on acceptance time, cursor and page size (default 50, max 200)
   * @returns Filings, `nextCursor` and `hasMore`, and `meta`
   */
  async list(params: SecFilingsParams = {}): Promise<SecResponse<SecFiling[]>> {
    checkFilingsParams(params);
    const response = await this.http.get<ApiResponse<SecFiling[]>>(
      `${this.basePath}/filings`,
      filingsQuery(params),
      schema<SecFiling[]>(this.http, SecFilingArrayResponseSchema),
    );
    return withMeta(response);
  }

  /**
   * Yield every filing of the window, newest first, following `nextCursor`
   * until it is absent (`hasMore` false), through short and empty pages.
   * When `end` is left out it is fixed to the current time before the first
   * request and sent on every page. With a company and no `start`, the walk
   * pages back through the company's whole history, to 1980-01-02.
   *
   * @param params - company, `form`, `items`, the window and page size
   */
  iterate(params: SecFilingsIterateParams = {}): AsyncGenerator<SecFiling, void, undefined> {
    checkFilingsParams(params);
    const window: SecFilingsParams = { ...params, end: pinnedEnd(params.end) };
    return walkCursor((cursor) => this.list({ ...window, cursor }));
  }

  /**
   * Get one filing by accession number, with all its filers. A filing that is
   * not held is HTTP 404 `not_found`. 1 credit per call.
   *
   * @param accession - Accession number, for example `0001045810-26-000088`
   */
  async get(accession: string): Promise<SecFiling> {
    const response = await this.http.get<ApiResponse<SecFiling>>(
      `${this.basePath}/filings/${accessionPath(accession)}`,
      undefined,
      schema<SecFiling>(this.http, SecFilingResponseSchema),
    );
    return response.data;
  }
}

/** A company's reported XBRL values (`client.sec.facts`). */
export class SecFactsResource {
  constructor(
    private http: HttpClient,
    private basePath: string = '/v1/sec',
  ) {}

  /**
   * Get a company's reported values of one XBRL concept, one per period
   * (taxonomy, unit, period start and end), ordered by period end.
   *
   * With `asOf`, only values from filings accepted by then count, the latest
   * per period: a later filing can restate or revise a value, and before it
   * this is the first-reported value, after it the new one, so a backtest
   * sees what was known. `firstValue`, `firstAccession` and `reports` show
   * whether a period was reported again with a different value, and
   * `meta.asOf` echoes the time used. More than 20,000 reports in one call
   * is HTTP 400 `invalid_parameter`: pass `unit`, or narrow `start` and
   * `end`. 1 credit per call.
   *
   * @param params - `cik` or `ticker`, `concept`, `unit`, the period-end window and `asOf`
   * @returns One fact per period, and `meta`
   */
  async history(params: SecFactsParams): Promise<SecResponse<SecFact[]>> {
    const p = (params ?? {}) as SecFactsParams;
    if (present(p.cik) && present(p.ticker)) {
      throw new TypeError('Pass one of cik and ticker to sec.facts.history(), not both');
    }
    if (!present(p.cik) && !present(p.ticker)) {
      throw new TypeError('sec.facts.history() needs cik or ticker');
    }
    if (!present(p.concept)) {
      throw new TypeError('sec.facts.history() needs concept: an XBRL concept such as NetIncomeLoss or us-gaap:Revenues');
    }
    const response = await this.http.get<ApiResponse<SecFact[]>>(
      `${this.basePath}/facts`,
      {
        cik: cikParam(p.cik),
        ticker: p.ticker,
        concept: p.concept.trim(),
        unit: p.unit,
        start: p.start,
        end: p.end,
        as_of: p.asOf === undefined || p.asOf === null ? undefined : toUnixMs(p.asOf, 'asOf'),
      },
      schema<SecFact[]>(this.http, SecFactArrayResponseSchema),
    );
    return withMeta(response);
  }
}

/** Companies that file with the SEC (`client.sec.companies`). */
export class SecCompaniesResource {
  constructor(
    private http: HttpClient,
    private basePath: string = '/v1/sec',
  ) {}

  /**
   * Find companies by CIK, ticker or part of the name, with their tickers,
   * exchanges and Hyperliquid markets (the curated company map). Exact
   * ticker and CIK matches come first. Without `q`, the companies that have
   * a Hyperliquid market. 1 credit per call.
   *
   * @param params - `q` and `limit` (default 20, max 100)
   */
  async list(params: SecCompaniesParams = {}): Promise<SecCompany[]> {
    checkLimit(params.limit, SEC_COMPANIES_MAX_LIMIT, 'SEC companies');
    const response = await this.http.get<ApiResponse<SecCompany[]>>(
      `${this.basePath}/companies`,
      { q: present(params.q) ? params.q : undefined, limit: params.limit },
      schema<SecCompany[]>(this.http, SecCompanyArrayResponseSchema),
    );
    return response.data;
  }
}

/**
 * SEC EDGAR data (`client.sec`): SEC EDGAR filings from 1980, each with its
 * acceptance time to the second, each company's reported XBRL values as known at any past
 * time, and companies with their Hyperliquid markets. Filings of companies
 * with a HIP-3 market, with what each perp did after them, are on
 * `client.hyperliquid.hip3.filings`.
 *
 * Source: SEC EDGAR. 0xArchive is not affiliated with the SEC, and the SEC
 * does not endorse it.
 *
 * Plans: Build, Pro, Scale and Enterprise. A Free key gets HTTP 403
 * `forbidden`, thrown as `PlanRequiredError`. Every call costs 1 credit.
 *
 * @example
 * ```typescript
 * const { data: filings } = await client.sec.filings.list({ ticker: 'NVDA', form: '8-K', items: '2.02', limit: 5 });
 * for (const f of filings) console.log(f.acceptedAt, f.form, f.items.map((i) => i.code), f.url);
 *
 * // Net income as known before and after a later 10-Q revised it
 * const { data: facts, meta } = await client.sec.facts.history({
 *   ticker: 'NVDA', concept: 'NetIncomeLoss', unit: 'USD', asOf: '2016-11-22T21:00:00Z',
 * });
 * console.log(meta.asOf, facts.map((f) => [f.periodEnd, f.value, f.firstValue, f.reports]));
 * ```
 */
export class SecResource {
  /** Filings: a page, every page, or one by accession number. */
  public readonly filings: SecFilingsResource;
  /** A company's reported XBRL values, as known at any past time. */
  public readonly facts: SecFactsResource;
  /** Companies by CIK, ticker or name, with their Hyperliquid markets. */
  public readonly companies: SecCompaniesResource;

  constructor(http: HttpClient, basePath: string = '/v1/sec') {
    this.filings = new SecFilingsResource(http, basePath);
    this.facts = new SecFactsResource(http, basePath);
    this.companies = new SecCompaniesResource(http, basePath);
  }
}

function hip3Query(params: Hip3FilingsParams): Record<string, unknown> {
  return {
    symbol: present(params.symbol) ? String(params.symbol).trim() : undefined,
    form: listParam('form', params.form),
    items: listParam('items', params.items),
    start: params.start,
    end: params.end,
    cursor: params.cursor,
    limit: params.limit,
  };
}

function checkHip3Params(params: Hip3FilingsParams): void {
  checkLimit(params.limit, SEC_FILINGS_MAX_LIMIT, 'HIP-3 filings');
  listParam('form', params.form);
  listParam('items', params.items);
}

/**
 * SEC filings of companies with a HIP-3 market, each with what every one of
 * the company's perps did after it (`client.hyperliquid.hip3.filings`).
 * Source: SEC EDGAR. Build, Pro, Scale and Enterprise plans.
 */
export class Hip3FilingsResource {
  constructor(
    private http: HttpClient,
    private basePath: string = '/v1/hyperliquid/hip3',
  ) {}

  /**
   * Get one page of SEC filings of companies with a HIP-3 market, newest
   * first by acceptance time. Each filing lists the company's markets (only
   * `symbol` when given), each with its reaction: the order book's mid at
   * acceptance and at +5 minutes, +1 hour, +24 hours and the next 09:30 ET
   * open, with the move from acceptance in percent. A price is null, never 0,
   * where the book had no mid within 15 minutes or the point has not passed;
   * `reaction` is null until it has been measured.
   *
   * Filings start with the first HIP-3 order book (2026-02-16 16:57 UTC). A
   * `start` before it sets `meta.coverageFrom` and `meta.notice`; earlier
   * filings of these companies are on `client.sec.filings.list()`. Without
   * `symbol` the window defaults to the 30 days before `end`; with it and no
   * `start`, from the first HIP-3 order book, paged back the same way. While
   * `nextCursor` is set, pass it back as `cursor` with the same filters and
   * window: a page can be short or empty while `hasMore` is true, so stop
   * only when `hasMore` is false. 1 credit per call.
   *
   * @param params - `symbol`, `form`, `items`, the window, cursor and page size (default 50, max 200)
   * @returns Filings with markets and reactions, `nextCursor` and `hasMore`, and `meta`
   */
  async list(params: Hip3FilingsParams = {}): Promise<SecResponse<Hip3Filing[]>> {
    checkHip3Params(params);
    const response = await this.http.get<ApiResponse<Hip3Filing[]>>(
      `${this.basePath}/filings`,
      hip3Query(params),
      schema<Hip3Filing[]>(this.http, Hip3FilingArrayResponseSchema),
    );
    return withMeta(response);
  }

  /**
   * Yield every filing of the window, newest first, following `nextCursor`
   * until it is absent (`hasMore` false), through short and empty pages.
   * When `end` is left out it is fixed to the current time before the first
   * request and sent on every page. With `symbol` and no `start`, the walk
   * pages back to the first HIP-3 order book.
   *
   * @param params - `symbol`, `form`, `items`, the window and page size
   */
  iterate(params: Hip3FilingsIterateParams = {}): AsyncGenerator<Hip3Filing, void, undefined> {
    checkHip3Params(params);
    const window: Hip3FilingsParams = { ...params, end: pinnedEnd(params.end) };
    return walkCursor((cursor) => this.list({ ...window, cursor }));
  }
}

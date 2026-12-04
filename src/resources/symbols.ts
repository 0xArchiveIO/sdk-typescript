import { type HttpClient, type KeyPreserver, unwrapEnvelope } from '../http';
import type { z } from 'zod';
import type { SymbolEntry, SymbolsListParams } from '../types';
import { SymbolsResponseSchema } from '../schemas';

/**
 * `coverageByType` and `sizePerDay` are keyed by data type (for example
 * `l4_orderbook`); those keys are data, so they keep the API's spelling.
 *
 * @internal Exported for testing
 */
export const preserveSymbolMaps: KeyPreserver = (path) => {
  const key = path[path.length - 1];
  return key === 'coverage_by_type' || key === 'size_per_day';
};

/**
 * The public symbol universe across every venue family, with coverage dates
 * and available data types per symbol.
 *
 * @example
 * ```typescript
 * const hip3 = await client.symbols.list({ exchange: 'hip3' });
 * const symbols = await client.symbols.list();
 * const btc = symbols.find((s) => s.exchange === 'hyperliquid' && s.symbol === 'BTC');
 * console.log(btc?.dataTypes, btc?.coverageByType?.['trades']);
 * ```
 */
export class SymbolsResource {
  constructor(private http: HttpClient) {}

  /**
   * List public symbols: venue family (`exchange`), coverage start and end,
   * available data types, earliest coverage per data type, estimated size
   * per day, and HIP-4 outcome metadata where it applies.
   *
   * Without parameters the list covers every venue and is large (every HIP-4
   * outcome side is an entry), so pass `exchange` to fetch only the venues
   * you need, and cache the result rather than calling it per request.
   *
   * @param params - Optional filters
   * @param params.exchange - One venue family or a list of them: `hyperliquid`,
   *   `hip3`, `hip4`, `spot`, `lighter` or `rh-lighter`. Sent as one
   *   comma-separated `exchange` query parameter. Omit it for every venue.
   *   An unknown value is refused by the API with HTTP 400
   *   `invalid_parameter`, thrown as an `OxArchiveError` whose `validValues`
   *   lists the accepted names.
   *
   * @example
   * ```typescript
   * const hip3 = await client.symbols.list({ exchange: 'hip3' });
   * const lighter = await client.symbols.list({ exchange: ['lighter', 'rh-lighter'] });
   * ```
   */
  async list(params?: SymbolsListParams): Promise<SymbolEntry[]> {
    const exchange = params?.exchange;
    const venues = exchange == null ? '' : typeof exchange === 'string' ? exchange : exchange.join(',');
    const body = await this.http.get<unknown>(
      '/v1/symbols',
      venues ? { exchange: venues } : undefined,
      this.http.validationEnabled ? (SymbolsResponseSchema as unknown as z.ZodType<unknown>) : undefined,
      preserveSymbolMaps
    );
    // The API version the SDK sends returns the list as the envelope's
    // `data`; the older body carried it as `symbols`.
    const payload = unwrapEnvelope<SymbolEntry[] | { symbols: SymbolEntry[] }>(body);
    return Array.isArray(payload) ? payload : payload.symbols;
  }
}

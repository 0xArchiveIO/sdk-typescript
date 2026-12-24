import type { z } from 'zod';
import { userAgentHeaders } from './user-agent';
import type { ApiResponse, ApiError, CursorResponse } from './types';
import { OxArchiveError, PlanRequiredError } from './types';
import { TIME_PARAMS, toUnixMs } from './time';
import { API_VERSION, API_VERSION_HEADER } from './contract';

/**
 * Convert a snake_case string to camelCase.
 *
 * Only `_` followed by a lowercase letter is collapsed. Underscores before
 * digits are preserved so that, e.g., `value_1_test` becomes `value_1Test`
 * (not `value1Test`), matching the JS convention of treating numbers as
 * delimiters rather than word starts.
 *
 * @internal Exported for testing
 */
export function snakeToCamel(str: string): string {
  return str.replace(/_([a-z])/g, (_, char) => char.toUpperCase());
}

/**
 * Decides whether a value should be left exactly as the API sent it.
 *
 * Called with the key path of the value being considered, outermost key
 * first and the value's own key last, using the keys as the API sent them.
 * Array indices are not part of the path, so `data.deliveries[3].payload`
 * is `['data', 'deliveries', 'payload']`.
 *
 * Returning `true` renames the key itself (the SDK convention still
 * applies) but copies the value underneath verbatim, keys included. That is
 * what free-form JSON needs: webhook event payloads, subscription filter
 * objects, the event catalog's parameter and metric maps, and maps keyed by
 * data type are data whose keys carry meaning, not wire-format fields to be
 * translated.
 */
export type KeyPreserver = (path: readonly string[]) => boolean;

/**
 * Recursively transform all object keys from snake_case to camelCase.
 *
 * @param obj - Parsed JSON to transform
 * @param preserve - Optional predicate marking subtrees to copy verbatim
 * @param path - Key path of `obj` (internal; used to feed `preserve`)
 * @internal Exported for testing
 */
export function transformKeys(
  obj: unknown,
  preserve?: KeyPreserver,
  path: readonly string[] = []
): unknown {
  if (obj === null || obj === undefined) {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => transformKeys(item, preserve, path));
  }

  if (typeof obj === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      const childPath = preserve ? [...path, key] : path;
      result[snakeToCamel(key)] =
        preserve && preserve(childPath) ? value : transformKeys(value, preserve, childPath);
    }
    return result;
  }

  return obj;
}

export interface HttpClientOptions {
  integration?: string;
  userAgent?: string;
  baseUrl: string;
  apiKey: string;
  timeout: number;
  /** Enable runtime validation of API responses using Zod schemas (default: false) */
  validate?: boolean;
}

/**
 * One page of a cursor-paged route, from its response envelope: the rows,
 * `nextCursor`, `hasMore` and the whole `meta`.
 *
 * `hasMore` is `meta.hasMore` when the API sends it. When it is missing (an
 * older server), it is true exactly when a cursor was returned.
 *
 * @internal Exported for testing
 */
export function cursorPage<T>(response: ApiResponse<T>): CursorResponse<T> {
  const meta = response.meta;
  const nextCursor = meta?.nextCursor ?? undefined;
  const hasMore = typeof meta?.hasMore === 'boolean' ? meta.hasMore : nextCursor !== undefined;
  return { data: response.data, nextCursor, hasMore, meta };
}

/**
 * The payload of a route whose body was not the standard envelope before
 * the 2026-10-01 API version (data quality, `/v1/symbols`). With the version
 * the SDK sends, the body is `{ success, data, meta }` and this returns
 * `data`; any other body is returned as it is.
 *
 * @internal Exported for testing
 */
export function unwrapEnvelope<T>(body: unknown): T {
  if (
    body !== null &&
    typeof body === 'object' &&
    !Array.isArray(body) &&
    'data' in body &&
    'meta' in body &&
    (body as { success?: unknown }).success === true
  ) {
    return (body as { data: T }).data;
  }
  return body as T;
}

export function missingKeyMessage(signupUrl?: string, docsUrl?: string): string {
  const signup = signupUrl || 'https://0xarchive.io/signup';
  const docs = docsUrl || 'https://docs.0xarchive.io/authentication';
  return `No API key provided. Use your existing key or get a free key without a card at ${signup}. Docs: ${docs}`;
}

/**
 * Build the error for a non-2xx response from its (camelCased) body.
 *
 * @internal Exported for testing
 */
export function errorFromResponse(status: number, body: unknown): OxArchiveError {
  const error = (body && typeof body === 'object' ? body : {}) as Partial<ApiError> & Record<string, unknown>;
  const message =
    typeof error.error === 'string' && error.error
      ? error.error
      : typeof error.message === 'string' && error.message
        ? error.message
        : `Request failed with status ${status}`;
  const validValues = Array.isArray(error.validValues)
    ? error.validValues.filter((v): v is string => typeof v === 'string')
    : undefined;
  const errorCode = typeof error.errorCode === 'string' ? error.errorCode : undefined;
  const details = {
    param: typeof error.param === 'string' ? error.param : undefined,
    validValues,
    body: body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : undefined,
  };
  // A plan refusal names the plans that include the datatype.
  if (status === 403 && errorCode === 'forbidden' && Array.isArray(error.requiredPlans)) {
    return new PlanRequiredError(message, status, requestIdOf(body), errorCode, {
      ...details,
      datatype: typeof error.datatype === 'string' ? error.datatype : undefined,
      requiredPlans: error.requiredPlans.filter((p): p is string => typeof p === 'string'),
      upgradeUrl: typeof error.upgradeUrl === 'string' ? error.upgradeUrl : undefined,
    });
  }
  const result = new OxArchiveError(message, status, requestIdOf(body), errorCode, details);
  if (status === 401 && result.reason === 'missing_credentials') {
    result.message = missingKeyMessage(result.signupUrl, result.docsUrl);
  }
  return result;
}

/**
 * Pull the request id out of a parsed response envelope.
 *
 * Success envelopes carry it under `meta`. The error envelope has no `meta`:
 * it is `{ code, error, request_id, ... }`, which reaches this point already
 * camelCased to `requestId` at the top level.
 */
function requestIdOf(data: unknown): string | undefined {
  const envelope = data as (Partial<ApiResponse<unknown>> & { requestId?: unknown }) | null;
  const fromMeta = envelope?.meta?.requestId;
  if (typeof fromMeta === 'string') return fromMeta;
  return typeof envelope?.requestId === 'string' ? envelope.requestId : undefined;
}

/** HTTP verbs the API uses. */
export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

/** Per-request options shared by every verb. */
export interface RequestOptions<T> {
  /** Query string parameters */
  params?: Record<string, unknown>;
  /** JSON request body. Sent verbatim: request keys are never rewritten. */
  body?: Record<string, unknown>;
  /** Zod schema used when validation is enabled */
  schema?: z.ZodType<T>;
  /** Subtrees of the response to copy verbatim instead of camelCasing */
  preserve?: KeyPreserver;
}

/**
 * Internal HTTP client for making API requests
 */
export class HttpClient {
  private baseUrl: string;
  private apiKey: string;
  private timeout: number;
  private validate: boolean;

  readonly userAgentHeaders: Record<string, string>;

  constructor(options: HttpClientOptions) {
    this.userAgentHeaders = userAgentHeaders(options.integration, options.userAgent);
    this.baseUrl = options.baseUrl.replace(/\/$/, '');
    this.apiKey = options.apiKey;
    this.timeout = options.timeout;
    this.validate = options.validate ?? false;
  }

  /** Whether validation is enabled */
  get validationEnabled(): boolean {
    return this.validate;
  }

  /** Base URL for raw requests (used by web3 subscribe) */
  getBaseUrl(): string {
    return this.baseUrl;
  }

  /** Timeout in ms for raw requests (used by web3 subscribe) */
  getTimeout(): number {
    return this.timeout;
  }

  /**
   * Make a GET request to the API
   *
   * @param path - API endpoint path
   * @param params - Query parameters
   * @param schema - Optional Zod schema for validation (used when validation is enabled)
   * @param preserve - Optional predicate marking response subtrees to copy verbatim
   */
  async get<T>(
    path: string,
    params?: Record<string, unknown>,
    schema?: z.ZodType<T>,
    preserve?: KeyPreserver
  ): Promise<T> {
    return this.request<T>('GET', path, { params, schema, preserve });
  }

  /**
   * Make a POST request to the API
   *
   * @param path - API endpoint path
   * @param body - JSON request body
   * @param schema - Optional Zod schema for validation (used when validation is enabled)
   * @param preserve - Optional predicate marking response subtrees to copy verbatim
   */
  async post<T>(
    path: string,
    body?: Record<string, unknown>,
    schema?: z.ZodType<T>,
    preserve?: KeyPreserver
  ): Promise<T> {
    return this.request<T>('POST', path, { body, schema, preserve });
  }

  /**
   * Make a PATCH request to the API
   *
   * @param path - API endpoint path
   * @param body - JSON request body
   * @param schema - Optional Zod schema for validation (used when validation is enabled)
   * @param preserve - Optional predicate marking response subtrees to copy verbatim
   */
  async patch<T>(
    path: string,
    body?: Record<string, unknown>,
    schema?: z.ZodType<T>,
    preserve?: KeyPreserver
  ): Promise<T> {
    return this.request<T>('PATCH', path, { body, schema, preserve });
  }

  /**
   * Make a DELETE request to the API
   *
   * @param path - API endpoint path
   * @param schema - Optional Zod schema for validation (used when validation is enabled)
   */
  async delete<T>(path: string, schema?: z.ZodType<T>): Promise<T> {
    return this.request<T>('DELETE', path, { schema });
  }

  /**
   * Single request path for every verb: build the URL, apply the timeout,
   * parse the envelope, raise {@link OxArchiveError} on a non-2xx, then
   * optionally validate.
   */
  private async request<T>(
    method: HttpMethod,
    path: string,
    options: RequestOptions<T> = {}
  ): Promise<T> {
    const { params, body, schema, preserve } = options;
    const url = new URL(`${this.baseUrl}${path}`);

    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null) {
          // Times go out as Unix milliseconds: a Date is its instant, and a
          // time string is ISO 8601, read as UTC when it has no offset.
          if (value instanceof Date) {
            url.searchParams.set(key, String(value.getTime()));
          } else if (typeof value === 'string' && TIME_PARAMS.has(key)) {
            url.searchParams.set(key, String(toUnixMs(value, key)));
          } else {
            url.searchParams.set(key, String(value));
          }
        }
      }
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const response = await fetch(url.toString(), {
        method,
        headers: {
          ...this.userAgentHeaders,
          'X-API-Key': this.apiKey,
          'Content-Type': 'application/json',
          // Selects the response shapes this SDK parses (see ./contract).
          [API_VERSION_HEADER]: API_VERSION,
        },
        body: body ? JSON.stringify(body) : undefined,
        // Never replay X-API-Key to another origin on a 3xx.
        redirect: 'error',
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      let rawData: unknown;
      try {
        rawData = await response.json();
      } catch (parseError) {
        // A non-JSON body (for example a proxy error page). Keep the HTTP
        // status rather than reporting a parse error as a 500.
        if (!response.ok) {
          throw new OxArchiveError(`Request failed with status ${response.status}`, response.status);
        }
        throw parseError;
      }
      // Transform snake_case keys to camelCase for JavaScript conventions
      const data = transformKeys(rawData, preserve) as Record<string, unknown>;

      if (!response.ok) {
        throw errorFromResponse(response.status, data);
      }

      // Validate response if validation is enabled and schema is provided
      if (this.validate && schema) {
        const result = schema.safeParse(data);
        if (!result.success) {
          throw new OxArchiveError(
            `Response validation failed: ${result.error.message}`,
            422,
            requestIdOf(data)
          );
        }
        return result.data;
      }

      return data as T;
    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof OxArchiveError) {
        throw error;
      }

      if (error instanceof Error && error.name === 'AbortError') {
        throw new OxArchiveError(`Request timeout after ${this.timeout}ms`, 408);
      }

      throw new OxArchiveError(
        error instanceof Error ? error.message : 'Unknown error',
        500
      );
    }
  }
}

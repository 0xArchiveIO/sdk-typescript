import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { OxArchive, OxArchiveError, type WalletsResource } from '../src';

const fixtures = JSON.parse(readFileSync(new URL('./fixtures/wallet_performance.json', import.meta.url), 'utf8'));
const wallet = '0xAbCd';
const start = '2026-12-20T00:00:00Z';
const startMs = '1797724800000';
const client = () => new OxArchive({ apiKey: '0xa_test', baseUrl: 'https://api.example.test', validate: true });
const reply = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body });

function camel(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(camel);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, v]) => [key.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase()), camel(v)]));
}

afterEach(() => vi.unstubAllGlobals());

it.each([
  ['hyperliquid', 'pnl', 'pnl', 'pnl'],
  ['hyperliquid', 'performance', 'performance', 'perf'],
  ['hyperliquid', 'fills', 'fills', 'fills'],
  ['hyperliquid', 'transfers', 'transfers', 'tr_H'],
  ['hyperliquid', 'transfersSummary', 'transfers/summary', 'trsum_W'],
  ['hip3', 'pnl', 'pnl', 'h3_pnl'],
  ['hip3', 'performance', 'performance', 'h3_perf'],
  ['hip3', 'fills', 'fills', 'h3_fills_dex'],
  ['lighter', 'pnl', 'pnl', 'li_ex_pnl'],
  ['lighter', 'performance', 'performance', 'lighter_perf'],
  ['rh-lighter', 'pnl', 'pnl', 'rh-lighter_pnl'],
  ['rh-lighter', 'performance', 'performance', 'rh-lighter_perf'],
] as const)('%s %s returns the full recorded response', async (venue, method, suffix, fixture) => {
  const c = client();
  const body = fixtures[fixture];
  const fetch = vi.fn().mockResolvedValue(reply(body));
  vi.stubGlobal('fetch', fetch);
  const root = venue === 'hip3' ? 'hyperliquid/hip3' : venue;
  const isWallet = venue === 'hip3' || venue === 'hyperliquid';
  const resources = { hyperliquid: c.hyperliquid.wallets, hip3: c.hyperliquid.hip3.wallets, lighter: c.lighter.accounts, 'rh-lighter': c.rhLighter.accounts };
  const resource = resources[venue] as unknown as Record<string, (key: string | bigint, opt: object) => Promise<{ data: unknown; meta: unknown; nextCursor?: string }>>;
  const extra = venue === 'hip3' ? { dex: 'xyz', symbol: 'xyz:TSLA' } : {};
  const filters = { ...extra, ...(method === 'pnl' ? { interval: '4h' } : method === 'transfers' ? { type: 'send' } : {}) };
  const result = await resource[method](isWallet ? wallet : 9007199254740993n, { start, ...filters });
  expect(result.data).toEqual(camel(body.data));
  expect(result.meta).toEqual(camel(body.meta));
  expect(result.nextCursor).toBe(body.meta.next_cursor);
  const url = new URL(String(fetch.mock.calls[0][0]));
  expect(url.pathname).toBe(`/v1/${root}/${isWallet ? `wallets/${wallet}` : 'accounts/9007199254740993'}/${suffix}`);
  expect(Object.fromEntries(url.searchParams)).toEqual({ start: startMs, ...filters });
});

it.each(['core fills', 'HIP-3 fills', 'transfers'] as const)('%s replays the exact cursor', async (route) => {
  const c = client();
  const [first, filters] = route === 'transfers' ? [fixtures.tr_H, { type: 'send' }] : route === 'HIP-3 fills' ? [fixtures.h3_fills_dex, { dex: 'xyz' }] : [fixtures.fills, {}];
  const fetch = vi.fn().mockResolvedValueOnce(reply(first)).mockResolvedValueOnce(reply({ success: true, data: [], meta: { count: 0, request_id: 'end', has_more: false } }));
  vi.stubGlobal('fetch', fetch);
  const options = { start, limit: 2, ...filters };
  const iterator = route === 'transfers' ? c.hyperliquid.wallets.iterateTransfers('0x/a', options) : route === 'HIP-3 fills' ? c.hyperliquid.hip3.wallets.iterateFills('0x/a', options) : c.hyperliquid.wallets.iterateFills('0x/a', options);
  const rows: unknown[] = [];
  for await (const row of iterator) rows.push(row);
  expect(rows).toEqual(camel(first.data));
  const urls = fetch.mock.calls.map(([url]) => new URL(String(url)));
  expect(urls.every((url) => url.pathname.includes('0x%2Fa'))).toBe(true);
  expect(urls.map((url) => Object.fromEntries(url.searchParams))).toEqual([
    { start: startMs, limit: '2', ...filters },
    { start: startMs, limit: '2', ...filters, cursor: first.meta.next_cursor },
  ]);
});

it('uses the existing SDK error for a wide P&L window', async () => {
  const fetch = vi.fn().mockResolvedValue(reply(fixtures['1h_84'], 400));
  vi.stubGlobal('fetch', fetch);
  await expect(client().hyperliquid.wallets.pnl(wallet, { start: 0, end: 7257600000, interval: '1h' })).rejects.toThrow(OxArchiveError);
  expect(fetch).toHaveBeenCalledOnce();
});

it('does not expose unsupported routes or alter classification and mainnet lookup', () => {
  const c = client();
  const core: WalletsResource = c.hyperliquid.wallets;
  const hip3: WalletsResource = c.hyperliquid.hip3.wallets;
  expect(typeof core.classify).toBe('function');
  expect(typeof hip3.classify).toBe('function');
  expect(typeof c.lighter.accounts.byL1).toBe('function');
  expect(c.rhLighter.accounts).toBeDefined();
  for (const key of ['byL1', 'iterateByL1', 'fills', 'rankings', 'groups']) expect(key in c.rhLighter.accounts).toBe(false);
  for (const key of ['transfers', 'transfersSummary', 'iterateTransfers', 'rankings', 'groups']) expect(key in c.hyperliquid.hip3.wallets).toBe(false);
  expect('fills' in c.lighter.accounts).toBe(false);
});

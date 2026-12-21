import { afterEach, expect, it, vi } from 'vitest';
import { OxArchive, OxArchiveError } from '@0xarchive/sdk';
import { loadDay, render } from '../examples/exchange-safe-charts';

afterEach(() => { vi.unstubAllGlobals(); });
const client = new OxArchive({ apiKey: 'test', integration: 'exchange-safe-charts' });
const start = Date.UTC(2026, 10, 9);
const timestamp = new Date(start).toISOString();

function reply(rows: unknown[], venue?: string) {
  return Response.json({ success: true, data: rows, meta: { venue, count: rows.length, request_id: 'test' } });
}

it('keeps matching hours separate from request through display, including zero funding', async () => {
  const fetch = vi.fn((url: string, init: RequestInit) => {
    expect(new Headers(init.headers).get('user-agent')).toContain('integration/exchange-safe-charts');
    const { pathname, searchParams } = new URL(url);
    expect(searchParams.get('interval')).toBe('1h');
    const price = pathname.includes('/lighter/') ? 500 : 100;
    return pathname.includes('/candles/')
      ? reply([{ timestamp, open: price, high: price, low: price, close: price, volume: 1 }])
      : reply([{ timestamp, coin: 'BTC', funding_rate: price === 100 ? '0' : '-0.0001' }]);
  });
  vi.stubGlobal('fetch', fetch);
  const series = await loadDay(client, start);
  expect(fetch).toHaveBeenCalledTimes(4);
  expect(series.size).toBe(4);
  const html = render(series, start);
  const [hl, lighter] = html.split('<h2>Lighter</h2>');
  expect(hl).toContain('Close 100');
  expect(hl).not.toContain('Close 500');
  expect(hl).toContain('0.0000 bps');
  expect(lighter).toContain('Close 500');
  expect(lighter).toContain('-1.0000 bps');
  expect(render(series, start + 86_400_000)).not.toContain('Close 500');
});

it('retains a typed failure while successful empty arrays stay empty', async () => {
  vi.stubGlobal('fetch', (url: string) => url.includes('/lighter/funding/')
    ? Response.json({ error: 'Unavailable' }, { status: 503 }) : reply([]));
  const series = await loadDay(client, start);
  const failed = [...series.values()].filter(s => s.state === 'failed');
  expect(failed).toHaveLength(1);
  expect(failed[0].error).toBeInstanceOf(OxArchiveError);
  const html = render(series, start);
  expect(html.match(/No rows/g)).toHaveLength(3);
  expect(html.split('<h2>Lighter</h2>')[1]).toContain('Request failed (503)');
});

it('rejects the wrong venue instead of relabeling its rows', async () => {
  vi.stubGlobal('fetch', () => reply([], 'lighter'));
  const html = render(await loadDay(client, start), start);
  expect(html.match(/Unexpected response/g)).toHaveLength(2);
  expect(html.match(/No rows/g)).toHaveLength(2);
});

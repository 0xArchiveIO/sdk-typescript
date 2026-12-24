/** Lighter tick deltas are applied in the API's (timestamp, sequence) order. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OrderBookReconstructor, OxArchive } from '../src';
import type { OrderBook } from '../src';

const checkpoint: OrderBook = {
  coin: 'WTI',
  timestamp: '2026-12-15T01:26:00Z',
  bids: [{ px: '76.797', sz: '1', n: 1 }],
  asks: [{ px: '76.805', sz: '1', n: 1 }],
};

// `sequence` restarts between the second and the third delta.
const deltas = [
  { timestamp: 1000, side: 'bid' as const, price: 76.798, size: 2, sequence: 1279889068 },
  { timestamp: 1000, side: 'bid' as const, price: 76.798, size: 3, sequence: 1279889069 },
  { timestamp: 2000, side: 'ask' as const, price: 76.805, size: 0, sequence: 43977 },
  { timestamp: 2000, side: 'ask' as const, price: 76.88, size: 4, sequence: 43978 },
  { timestamp: 2000, side: 'bid' as const, price: 76.798, size: 0, sequence: 43979 },
  { timestamp: 2000, side: 'bid' as const, price: 76.872, size: 5, sequence: 43980 },
].reverse();

describe('a sequence restart keeps time order', () => {
  const book = () => new OrderBookReconstructor();
  it.each([
    ['reconstructFinal', () => book().reconstructFinal(checkpoint, deltas)],
    ['reconstructAll', () => book().reconstructAll(checkpoint, deltas).at(-1)!],
    ['reconstructAll, last only', () => book().reconstructAll(checkpoint, deltas, { emitAll: false }).at(-1)!],
    ['iterate', () => [...book().iterate(checkpoint, deltas)].at(-1)!],
  ])('%s', (_name, final) => {
    const snapshot = final();
    expect(snapshot.bids.map(({ px, sz }) => [px, sz])).toEqual([['76.872', '5'], ['76.797', '1']]);
    expect(snapshot.asks.map(({ px, sz }) => [px, sz])).toEqual([['76.88', '4']]);
    expect(snapshot.sequence).toBe(43980);
  });
});

describe('iterateTickHistory', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reads every page from the API cursor', async () => {
    // Short pages, a page end inside one millisecond, and the restart on page two.
    const ordered = [...deltas].reverse();
    const pages = [ordered.slice(0, 1), ordered.slice(1, 4), ordered.slice(4)];
    const queries: Record<string, string>[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: string | URL) => {
      const query = Object.fromEntries(new URL(String(input)).searchParams);
      queries.push(query);
      const n = Number(query.cursor_seq ?? 0);
      const last = n === pages.length - 1;
      return new Response(JSON.stringify({
        success: true,
        data: {
          checkpoint: n === 0 ? checkpoint : null,
          deltas: pages[n],
          next_cursor: last ? null : String(pages[n]!.at(-1)!.timestamp),
          next_cursor_seq: last ? null : n + 1,
        },
        meta: {},
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    }));

    const client = new OxArchive({ apiKey: 'test' });
    const books = [];
    for await (const book of client.lighter.orderbook.iterateTickHistory('WTI', { start: 500, end: 3000 })) {
      books.push(book);
    }

    expect(books.slice(1).map((b) => b.sequence)).toEqual(ordered.map((d) => d.sequence));
    expect(books.at(-1)!.bids.map(({ px, sz }) => [px, sz])).toEqual([['76.872', '5'], ['76.797', '1']]);
    expect(queries.map((q) => [q.start, q.end, q.limit, q.cursor, q.cursor_seq])).toEqual([
      ['500', '3000', '1000', undefined, undefined],
      ['500', '3000', '1000', '1000', '1'],
      ['500', '3000', '1000', '2000', '2'],
    ]);
  });

  it('depth trims the output, not the book it is built from', async () => {
    const urls: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: string | URL) => {
      urls.push(String(input));
      return new Response(JSON.stringify({
        success: true,
        data: {
          checkpoint,
          deltas: [
            { timestamp: 1000, side: 'bid', price: 76.798, size: 2, sequence: 1 },
            { timestamp: 2000, side: 'bid', price: 76.798, size: 0, sequence: 2 },
          ],
          next_cursor: null,
          next_cursor_seq: null,
        },
        meta: {},
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    }));
    const { orderbook } = new OxArchive({ apiKey: 'test' }).lighter;
    const range = { start: 500, end: 3000 };
    const bids = (books: { bids: { px: string }[] }[]) => books.map((b) => b.bids.map((l) => l.px));
    const collect = async (books: AsyncIterable<{ bids: { px: string }[] }>) => {
      const all = [];
      for await (const book of books) all.push(book);
      return bids(all);
    };

    const want = [['76.797'], ['76.798'], ['76.797']];
    expect(await collect(orderbook.iterateTickHistory('WTI', range, 1))).toEqual(want);
    expect(await collect(orderbook.iterateTickHistory('WTI', { ...range, depth: 1 }))).toEqual(want);
    expect(bids(await orderbook.historyReconstructed('WTI', range, { depth: 1 }))).toEqual(want);
    expect(bids(await orderbook.historyReconstructed('WTI', { ...range, depth: 1 }))).toEqual(want);
    expect(urls.every((url) => !new URL(url).searchParams.has('depth'))).toBe(true);
  });
});

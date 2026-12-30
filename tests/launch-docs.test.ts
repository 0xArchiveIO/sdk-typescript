import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const readRepoFile = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const section = (text: string, start: string, end: string): string => {
  const from = text.indexOf(start);
  const to = text.indexOf(end, from + start.length);
  expect(from, `missing section ${start}`).toBeGreaterThanOrEqual(0);
  expect(to, `missing end marker ${end}`).toBeGreaterThan(from);
  return text.slice(from, to);
};

describe('1.25.0 release surface', () => {
  const changelog = readRepoFile('CHANGELOG.md');
  const pkg = JSON.parse(readRepoFile('package.json')) as { version: string };

  it('carries one aligned version', () => {
    expect(pkg.version).toBe('1.25.0');
    expect(changelog.indexOf('## 1.25.0 (2026-12-30)')).toBeGreaterThan(changelog.indexOf('## Unreleased'));
    expect(changelog.indexOf('## 1.25.0')).toBeLessThan(changelog.indexOf('## 1.24.1'));
  });

  it('lists the wallet routes, the block time and the unpublished 1.24 releases', () => {
    const notes = section(changelog, '## 1.25.0', '## 1.24.1');
    for (const text of [
      '`client.hyperliquid.wallets`',
      '`client.hyperliquid.hip3.wallets`',
      '`transfersSummary`',
      '`client.rhLighter.accounts`',
      'Build, Pro, Scale and Enterprise',
      '`block_time_ms`',
      'never published to npm',
    ]) {
      expect(notes).toContain(text);
    }
    expect(notes).not.toContain('\u2014');
  });
});

describe('1.24.1 release surface', () => {
  const changelog = readRepoFile('CHANGELOG.md');

  it('keeps its changelog entry in order', () => {
    expect(changelog.indexOf('## 1.24.1 (2026-12-24)')).toBeGreaterThan(changelog.indexOf('## 1.25.0'));
    expect(changelog.indexOf('## 1.24.1')).toBeLessThan(changelog.indexOf('## 1.24.0'));
    expect(section(changelog, '## 1.24.1', '## 1.24.0')).not.toContain('\u2014');
  });
});

describe('1.24.0 release surface', () => {
  const readme = readRepoFile('README.md');
  const changelog = readRepoFile('CHANGELOG.md');

  it('keeps its changelog entry in order', () => {
    expect(changelog.indexOf('## 1.24.0 (2026-12-24)')).toBeGreaterThan(changelog.indexOf('## 1.24.1'));
    expect(changelog.indexOf('## 1.24.0')).toBeLessThan(changelog.indexOf('## 1.23.0'));
  });

  it('documents request identification and the charts example', () => {
    const identification = section(readme, '## Request identification', '## REST API Reference');
    const notes = section(changelog, '## 1.24.0', '## 1.23.0');
    for (const text of ['`OXARCHIVE_INTEGRATION`', '`DO_NOT_TRACK=1`', '`OXARCHIVE_NO_AGENT_DETECT=1`', 'up to 40 lowercase ASCII']) {
      expect(identification).toContain(text);
      expect(notes).toContain(text);
    }
    expect(notes).toContain('`examples/exchange-safe-charts.ts`');
    expect(notes).not.toContain('—');
  });
});

describe('1.23.0 release surface', () => {
  const readme = readRepoFile('README.md');
  const changelog = readRepoFile('CHANGELOG.md');

  it('keeps its changelog entry in order', () => {
    expect(changelog.indexOf('## 1.23.0')).toBeGreaterThanOrEqual(0);
    expect(changelog.indexOf('## 1.23.0')).toBeLessThan(changelog.indexOf('## 1.22.0'));
  });

  it('documents the filing text: the three methods, the floor, the paging and what is not held', () => {
    const sec = section(readme, '### SEC EDGAR Filings', '### Web3 Authentication');
    for (const text of [
      '`sec.filings.documents(accession)`',
      '`sec.filings.document(accession, seq, { format?, limit?, cursor? })`',
      '`sec.filings.documentText(accession, seq, { format?, limit? })`',
      'GET /v1/sec/filings/{accession}/documents/{seq}',
      '`textAvailable`',
      '`textOmitted`',
      "`format: 'original'`",
      '1,000 to 1,000,000',
      '`meta.notice`',
      '`not_found`',
    ]) {
      expect(sec).toContain(text);
    }
    const coverage = section(readme, '**SEC EDGAR** coverage', '## Free Plan');
    for (const text of ['1995-09-15', '1996-04-01 to 1996-09-30', 'coverage grows daily until complete', '`sec_documents`', '`availableFrom`', 'usually readable within a minute']) {
      expect(coverage).toContain(text);
    }
    // Text is being loaded: no surface may name an older start as served now.
    for (const text of [coverage, sec, section(changelog, '## 1.23.0', '## 1.22.0')]) {
      expect(text).not.toMatch(/text of filings' documents from 1992|floor is 1992|about a minute/i);
    }
    expect(sec).toContain("Filing text is being loaded from SEC's daily feed archive (1995-09-15 onward); coverage grows daily until complete.");
    expect(sec.toLowerCase()).not.toContain("every filing in sec's daily feed archive");
    const notes = section(changelog, '## 1.23.0', '## 1.22.0');
    for (const text of ['`sec.filings.documents(accession)`', '`sec.filings.documentText(', '`sec_documents`', '`SEC_DOCUMENT_MAX_LIMIT`']) {
      expect(notes).toContain(text);
    }
    for (const text of [sec, notes]) {
      expect(text).not.toContain('\u2014');
    }
  });
});

describe('1.22.0 release surface', () => {
  const readme = readRepoFile('README.md');
  const changelog = readRepoFile('CHANGELOG.md');
  const pkg = JSON.parse(readRepoFile('package.json')) as { version: string; description: string; keywords: string[] };

  it('keeps its changelog entry in order', () => {
    expect(changelog.indexOf('## 1.22.0')).toBeGreaterThanOrEqual(0);
    expect(changelog.indexOf('## 1.22.0')).toBeLessThan(changelog.indexOf('## 1.21.0'));
  });

  it('documents SEC EDGAR: every method, the floors, point in time, reactions, credits, plans and the credit line', () => {
    const sec = section(readme, '### SEC EDGAR Filings', '### Web3 Authentication');
    for (const text of [
      '`sec.filings.list({ cik?, ticker?, market?, form?, items?, start?, end?, cursor?, limit? })`',
      '`sec.filings.iterate(',
      '`sec.filings.get(accession)`',
      '`sec.facts.history({ cik? or ticker?, concept, unit?, start?, end?, asOf? })`',
      '`sec.companies.list({ q?, limit? })`',
      '`hyperliquid.hip3.filings.list({ symbol?, form?, items?, start?, end?, cursor?, limit? })`',
      '`hyperliquid.hip3.filings.iterate(',
      'GET /v1/sec/filings/{accession}',
      'GET /v1/hyperliquid/hip3/filings',
      '`acceptedAt`',
      '`observedAt`',
      '`firstValue`',
      '`meta.asOf`',
      '`nextOpen`',
      '`movePct`',
      'null (never 0)',
      '2026-02-16 16:57 UTC',
      '`meta.coverageFrom`',
      'Build, Pro, Scale and Enterprise plans',
      'Each call costs 1 credit',
      '`PlanRequiredError`',
      '`invalid_parameter`',
      '`not_found`',
      'Source: SEC EDGAR.',
      'the SEC does not endorse it',
      "Most filings accepted before 2002-04-29 carry SEC's placeholder acceptance time, midnight Eastern.",
      'not investment advice',
      "null for filings loaded from SEC's archive, where that time was not recorded",
      'a retrospective accounting change',
      'page until `hasMore` is false, never stop on a short or empty page',
      '`historical_range_exceeded`',
      'never before 1980-01-02',
    ]) {
      expect(sec).toContain(text);
    }
    const secNotes = section(changelog, '## 1.22.0', '## 1.21.0');
    for (const text of ['exact acceptance time', 'before 2001', "every company's filings", 'every filing in', 'that restated it', 'seconds after', 'to the start of the archive', 'request_range_exceeded']) {
      expect(sec.toLowerCase()).not.toContain(text.toLowerCase());
      expect(secNotes.toLowerCase()).not.toContain(text.toLowerCase());
    }
    const coverage = section(readme, '**SEC EDGAR** coverage', '## Free Plan');
    for (const floor of ['1980-01-02 05:00', '2009-04-15', '2026-02-16 16:57']) {
      expect(coverage).toContain(floor);
    }
    expect(pkg.description).toContain('SEC EDGAR');
    expect(pkg.keywords).toContain('sec-edgar');
    const notes = section(changelog, '## 1.22.0', '## 1.21.0');
    for (const text of ['`client.sec`', '`sec.facts.history(', '`client.hyperliquid.hip3.filings.list(', '`SecResponse`', '`sec_filings`', '`sec.filing`']) {
      expect(notes).toContain(text);
    }
    for (const text of [sec, coverage, notes]) {
      expect(text).not.toContain('\u2014');
      expect(text).not.toMatch(/\b(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sep(tember)?|oct(ober)?|nov(ember)?|dec(ember)?) 20[0-9]{2} ?(\+|onwards?\b)/i);
      expect(text).not.toMatch(/\bofficial\b|endorsed by|partner(ed)? with the sec/i);
    }
  });

  it('exports the SEC client', async () => {
    const sdk = await import('../src');
    const client = new sdk.OxArchive({ apiKey: 'test-key' });
    expect('sec' in client).toBe(true);
    expect('filings' in client.hyperliquid.hip3).toBe(true);
    expect(sdk.SEC_FILINGS_MAX_LIMIT).toBe(200);
  });
});

describe('1.21.0 release surface', () => {
  const readme = readRepoFile('README.md');
  const changelog = readRepoFile('CHANGELOG.md');
  const pkg = JSON.parse(readRepoFile('package.json')) as { version: string; description: string; keywords: string[] };

  it('keeps its changelog entry in order', () => {
    expect(changelog.indexOf('## 1.21.0')).toBeGreaterThanOrEqual(0);
    expect(changelog.indexOf('## 1.21.0')).toBeLessThan(changelog.indexOf('## 1.20.1'));
  });

  it('documents sports odds: every method, the paging rule, credits and plans', () => {
    const sports = section(readme, '### Sports Odds', '### SEC EDGAR Filings');
    for (const text of [
      '`sports.leagues.list()`',
      '`sports.venues.list()`',
      '`sports.coverage.get({ venues?, start?, end? })`',
      '`sports.events.list({ league?, status?, venue?, start?, end?, cursor?, limit? })`',
      '`sports.events.iterate(',
      '`sports.events.get(eventId)`',
      '`sports.odds.current(eventId, { market?, venues?, lines?, outcomes? })`',
      '`sports.odds.get(eventId, { timestamp?',
      '`sports.odds.history(eventId, { market?, venues?, outcomes?, start?, end?, cursor?, limit? })`',
      '`sports.odds.iterateHistory(',
      'GET /v1/sports/odds/{event_id}/history',
      '`availableFrom`',
      '`feeAdjusted`',
      '`collected: false`',
      '`meta.notice`',
      'the cursor carries the window',
      '1 credit per call',
      '1 credit per 1,000 rows, at least 1 per call',
      'Free included',
      '`invalid_parameter`',
      '`not_found`',
      '`body.mergedInto`',
    ]) {
      expect(sports).toContain(text);
    }
    expect(pkg.description).toContain('sports odds');
    expect(pkg.keywords).toContain('sports-odds');
    const notes = section(changelog, '## 1.21.0', '## 1.20.1');
    for (const text of ['`client.sports`', '`sports.odds.history(', '`CapabilityVenue`', '`SportsResponse`', '`meta.eventId`']) {
      expect(notes).toContain(text);
    }
    for (const text of [sports, notes]) {
      expect(text).not.toContain('\u2014');
    }
  });

  it('exports the sports client', async () => {
    const sdk = await import('../src');
    const client = new sdk.OxArchive({ apiKey: 'test-key' });
    expect('sports' in client).toBe(true);
    expect(sdk.SPORTS_MARKETS).toEqual(['moneyline', 'spread', 'total']);
  });

  it('names the public sports venues and points to the venues call for coverage', () => {
    const sports = section(readme, '### Sports Odds', '### SEC EDGAR Filings');
    const notes = section(changelog, '## 1.21.0', '## 1.20.1');
    for (const text of [sports, notes]) {
      for (const venue of ['HIP-4', 'Kalshi', 'Polymarket', 'Polymarket US']) {
        expect(text).toContain(venue);
      }
      expect(text).not.toMatch(/\bofficial\b|licen[cs]ed/i);
    }
    expect(sports).not.toMatch(/20\d\d-\d\d-\d\d/);
    expect(readme).toContain('`client.sports.venues.list()` returns each venue\'s first served instant');
    expect(sports).toContain(
      "Prices come from each venue's public market data. 0xArchive is not affiliated with or endorsed by Kalshi, Polymarket, Polymarket US or Hyperliquid; their names and marks belong to their owners. Odds are recorded market data, not betting or investment advice.",
    );
    expect(sports).toContain('Kalshi and Polymarket US are polled, about every minute near game time and otherwise every 10 minutes');
    for (const text of [sports, notes]) {
      expect(text).not.toMatch(/every price change|every change of every|tick-level/i);
    }
  });
});

describe('1.20.1 release surface', () => {
  const changelog = readRepoFile('CHANGELOG.md');

  it('keeps its changelog entry in order', () => {
    expect(changelog.indexOf('## 1.20.1')).toBeGreaterThanOrEqual(0);
    expect(changelog.indexOf('## 1.20.1')).toBeLessThan(changelog.indexOf('## 1.20.0'));
    expect(section(changelog, '## 1.20.1', '## 1.20.0')).not.toContain('\u2014');
  });
});

describe('1.20.0 release surface', () => {
  const changelog = readRepoFile('CHANGELOG.md');

  it('keeps its changelog entries in order', () => {
    expect(changelog.indexOf('## 1.20.0')).toBeGreaterThanOrEqual(0);
    expect(changelog.indexOf('## 1.20.0')).toBeLessThan(changelog.indexOf('## 1.19.0'));
    expect(changelog.indexOf('## 1.19.0')).toBeLessThan(changelog.indexOf('## 1.18.1'));
    const notes = section(changelog, '## 1.20.0', '## 1.19.0');
    for (const text of ['`client.sports`', '`CapabilityVenue`', '`meta.eventId`']) {
      expect(notes).toContain(text);
    }
    expect(notes).not.toContain('\u2014');
  });
});

describe('1.18.0 release surface', () => {
  const readme = readRepoFile('README.md');
  const changelog = readRepoFile('CHANGELOG.md');

  it('keeps its changelog entries in order', () => {
    expect(changelog.indexOf('## 1.18.1')).toBeGreaterThanOrEqual(0);
    expect(changelog.indexOf('## 1.18.1')).toBeLessThan(changelog.indexOf('## 1.18.0'));
    expect(changelog.indexOf('## 1.18.0')).toBeGreaterThanOrEqual(0);
    expect(changelog.indexOf('## 1.18.0')).toBeLessThan(changelog.indexOf('## 1.17.0'));
  });

  it('documents the exchange filter on the symbol list', () => {
    const symbols = section(readme, '### Symbol Universe', '### Web3 Authentication');
    for (const text of [
      "client.symbols.list({ exchange: 'hyperliquid' })",
      "client.symbols.list({ exchange: ['lighter', 'rh-lighter'] })",
      'comma-separated',
      '`invalid_parameter`',
      '`validValues`',
    ]) {
      expect(symbols).toContain(text);
    }
    const notes = section(changelog, '## 1.18.0', '## 1.17.0');
    for (const text of ['`SymbolExchange`', '`SymbolsListParams`', '`invalid_parameter`', "`'rh-lighter'`", 'unchanged']) {
      expect(notes).toContain(text);
    }
    for (const text of [symbols, notes]) {
      expect(text).not.toContain('\u2014');
    }
  });
});

describe('1.17.0 release surface', () => {
  const readme = readRepoFile('README.md');
  const changelog = readRepoFile('CHANGELOG.md');

  it('keeps its changelog entry in order', () => {
    expect(changelog.indexOf('## 1.17.0')).toBeGreaterThanOrEqual(0);
    expect(changelog.indexOf('## 1.17.0')).toBeLessThan(changelog.indexOf('## 1.16.0'));
  });

  it('documents wallet funding payments: methods, units, window, cursor and coverage', () => {
    const positions = section(readme, '### Account Positions', '### Wallet Classification');
    for (const text of [
      '`fundingPayments(address, { start?, end?, symbol?, dex?, cursor?, limit? })`',
      '`iterateFundingPayments(address, { start, end, symbol?, dex?, limit? })`',
      '`/wallets/{address}/funding`',
      "in the market's collateral",
      'at most 31 days',
      'the SDK refuses a `cursor` without an `end`',
      '2025-09-27 10:00 UTC',
      '2025-10-13 13:00 UTC',
      '`meta.coverageFrom`',
    ]) {
      expect(positions).toContain(text);
    }
    const notes = section(changelog, '## 1.17.0', '## 1.16.0');
    for (const text of ['`FundingPayment`', 'iterateFundingPayments', "in the market's collateral", '31 days']) {
      expect(notes).toContain(text);
    }
    for (const text of [positions, notes]) {
      expect(text).not.toContain('\u2014');
      // The amount is in the market's collateral, which is not always USDC.
      expect(text).not.toMatch(/fundingAmount[^.]*in USDC/);
    }
  });
});

describe('1.16.0 release surface', () => {
  const readme = readRepoFile('README.md');
  const changelog = readRepoFile('CHANGELOG.md');

  it('keeps its changelog entry in order', () => {
    expect(changelog.indexOf('## 1.16.0')).toBeGreaterThanOrEqual(0);
    expect(changelog.indexOf('## 1.16.0')).toBeLessThan(changelog.indexOf('## 1.15.0'));
  });

  it('documents the momentum factor: methods, lookbacks, coverage and plans', () => {
    const momentum = section(readme, '#### Momentum factor', '### Data Quality Monitoring');
    for (const text of [
      'client.hyperliquid.factors.momentum',
      "`'7d'` or `'14d'`",
      '2025-05-24 01:00 UTC',
      '`meta.coverageFrom`',
      'gross of fees and funding',
      'iterateReturns',
      'holdings: true',
      "`'top25'`",
      "`'top50'`",
    ]) {
      expect(momentum).toContain(text);
    }
    const notes = section(changelog, '## 1.16.0', '## 1.15.0');
    for (const text of ['`PlanRequiredError`', 'Build', '`MomentumScore`', '`MomentumReturn`', '2025-05-24 01:00 UTC']) {
      expect(notes).toContain(text);
    }
    const datasets = section(readme, '### Build-and-above datasets', '### Data Quality Monitoring');
    expect(datasets).toContain('| Momentum factor | `client.hyperliquid.factors.momentum` | none |');
    for (const text of [momentum, notes]) {
      expect(text).not.toContain('\u2014');
      // Only the 7-day and 14-day lookbacks exist.
      expect(text).not.toMatch(/\b(1d|28d) lookback/);
    }
  });
});

describe('1.15.0 release surface', () => {
  const readme = readRepoFile('README.md');
  const changelog = readRepoFile('CHANGELOG.md');

  it('keeps its changelog entry in order', () => {
    expect(changelog.indexOf('## 1.15.0')).toBeGreaterThanOrEqual(0);
    expect(changelog.indexOf('## 1.15.0')).toBeLessThan(changelog.indexOf('## 1.14.0'));
  });

  it('documents the nullable data times', () => {
    const notes = section(changelog, '## 1.15.0', '## 1.14.0');
    for (const text of [
      '`CoinSummary.timestamp`',
      '`TriggerLevels.asOf`',
      '`TriggerLevels.asOfBlock`',
      '`l4_snapshot`',
      'server read time',
    ]) {
      expect(notes).toContain(text);
    }
    expect(readme).toContain('null when the time of the data is unknown');
    expect(notes).not.toContain('\u2014');
  });
});

describe('1.14.0 release surface', () => {
  const readme = readRepoFile('README.md');
  const changelog = readRepoFile('CHANGELOG.md');

  it('keeps its changelog entry in order', () => {
    expect(changelog.indexOf('## 1.14.0')).toBeGreaterThanOrEqual(0);
    expect(changelog.indexOf('## 1.14.0')).toBeLessThan(changelog.indexOf('## 1.13.0'));
  });

  it('documents the four datasets: plans, coverage, iterators and the plan error', () => {
    const section4 = section(readme, '### Build-and-above datasets', '### Data Quality Monitoring');
    for (const text of [
      'Build, Pro, Scale and Enterprise',
      '`PlanRequiredError`',
      'client.hyperliquid.tradeIntent',
      'client.hyperliquid.hip3.tradeIntent',
      'client.hyperliquid.usdcFlows',
      'client.hyperliquid.breadthMa',
      'client.hyperliquid.hip3.breadthMa',
      'client.hyperliquid.positioning',
      'client.hyperliquid.hip3.positioning',
      // Coverage, exact dates
      '2025-05-25 15:00',
      '2025-10-13 12:00',
      '2026-07-14 00:00',
      '2025-09-27 09:33',
      'n = 5 from 2025-03-27, 20 from 2025-04-11, 50 from 2025-05-11, 200 from 2025-10-08',
      'n = 5 from 2025-12-27, 20 from 2026-01-11, 50 from 2026-02-10, 200 from 2026-07-10',
      'never stop on a short or empty page',
      'dedupe on `id`',
      'No wallet is named',
      'not comparable with above-VWAP breadth',
      'no history',
    ]) {
      expect(section4).toContain(text);
    }
    const errors = section(readme, '## Error Handling', '## TypeScript Support');
    expect(errors).toContain('PlanRequiredError');
    expect(errors).toContain('requiredPlans');
    const notes = section(changelog, '## 1.14.0', '## 1.13.0');
    expect(notes).toContain('`PlanRequiredError`');
    expect(notes).toContain('Build, Pro, Scale and Enterprise');
  });

  it('uses no em dashes in the new copy', () => {
    const newCopy = [
      section(readme, '### Build-and-above datasets', '### Data Quality Monitoring'),
      section(changelog, '## 1.14.0', '## 1.13.0'),
    ].join('\n');
    expect(newCopy).not.toContain('\u2014');
  });
});

describe('1.13.0 release surface', () => {
  const readme = readRepoFile('README.md');
  const changelog = readRepoFile('CHANGELOG.md');

  it('keeps its changelog entry in order', () => {
    expect(changelog.indexOf('## 1.13.0')).toBeGreaterThanOrEqual(0);
    expect(changelog.indexOf('## 1.13.0')).toBeLessThan(changelog.indexOf('## 1.12.0'));
  });

  it('documents the mempool channel: endpoint, plans, symbol and errors', () => {
    const mempool = section(readme, '#### Pending Transactions (mempool)', '#### Lighter Channels');
    for (const text of [
      '`wss://stream.0xarchive.io/ws`',
      '`STREAM_WS_URL`',
      'Pro, Scale and Enterprise',
      '`forbidden`',
      '`rate_limited`',
      '`invalid_symbol`',
      'subscribeMempool',
      'onMempool',
      'Live only',
    ]) {
      expect(mempool).toContain(text);
    }
    for (const field of ['received_at', 'received_at_ms', 'symbols', 'action', 'nonce', 'vault_address', 'expires_after_ms', 'signature']) {
      expect(mempool).toContain(`\`${field}\``);
    }
    const notes = section(changelog, '## 1.13.0', '## 1.12.0');
    expect(notes).toContain('`STREAM_WS_URL`');
    expect(notes).toContain('Pro, Scale');
  });

  it('uses no em dashes in the new copy', () => {
    const newCopy = [
      section(readme, '#### Pending Transactions (mempool)', '#### Lighter Channels'),
      section(changelog, '## 1.13.0', '## 1.12.0'),
    ].join('\n');
    expect(newCopy).not.toContain('\u2014');
  });
});

describe('1.12.0 release surface', () => {
  const readme = readRepoFile('README.md');
  const changelog = readRepoFile('CHANGELOG.md');
  const pkg = JSON.parse(readRepoFile('package.json')) as { version: string; files: string[] };

  it('keeps its changelog entry in order', () => {
    expect(changelog.indexOf('## 1.12.0')).toBeLessThan(changelog.indexOf('## 1.11.0'));
  });

  it('keeps the package contents allowlist unchanged', () => {
    expect(pkg.files).toEqual(['dist', 'README.md']);
  });

  it('presents Robinhood Chain as a second Lighter deployment, never a third venue', () => {
    expect(readme).toContain('two venues: Hyperliquid and Lighter');
    expect(readme).toContain('Lighter has two deployments: mainnet (`/v1/lighter`) and Robinhood Chain (`/v1/rh-lighter`)');
    expect(`${readme}\n${changelog}`).not.toMatch(/third venue|three venues/i);
    expect(changelog).toContain('the second deployment of Lighter');
  });

  it('documents Robinhood Chain coverage and channels', () => {
    const rest = section(readme, '### Lighter on Robinhood Chain', '### Account Positions');
    expect(rest).toContain('2026-06-26 20:10:26 UTC');
    expect(rest).toContain('2026-08-22 18:43 UTC');
    expect(rest).toContain('USDG');
    expect(rest).toContain('`AAPL-USDG`');
    expect(rest).toContain('L3 order book | Not available');
    // Liquidations share the trades floor (venue launch), not live capture.
    expect(rest).toContain('| Trades, liquidations | 2026-06-26 20:10:26 UTC (venue launch) |');
    expect(rest).toContain('| Order book, open interest, funding | 2026-08-22 18:43 UTC |');
    const liquidations = section(readme, '### Lighter Liquidations', '### Orders');
    expect(liquidations).toContain('Robinhood Chain liquidations start at the venue launch, 2026-06-26 20:10:26 UTC');
    expect(liquidations).toContain("`source: 'bucket'` and an empty `rawJson`");
    expect(liquidations).toContain("`source: 'ws'`");
    const flat = [readme, changelog, readRepoFile('src/client.ts'), readRepoFile('src/exchanges.ts')]
      .join('\n')
      .replace(/\s+/g, ' ');
    expect(flat).not.toMatch(/liquidations (start|from|are served from) 2026-08-22/i);
    expect(flat).not.toMatch(/funding,? and liquidations (from|start) 2026-08-22/i);
    const ws = section(readme, '#### Lighter on Robinhood Chain Channels', '#### Candle Replay');
    for (const channel of [
      'rh_lighter_orderbook',
      'rh_lighter_trades',
      'rh_lighter_open_interest',
      'rh_lighter_funding',
      'rh_lighter_candles',
    ]) {
      expect(ws).toContain(`\`${channel}\``);
    }
    expect(ws).toContain('not on `wss://stream.0xarchive.io/ws`');
  });

  it('documents account positions coverage, semantics and billing', () => {
    const positions = section(readme, '### Account Positions', '### Data Quality Monitoring');
    for (const date of ['2025-05-25', '2025-10-13', '2026-06-07', '2025-01-17', '2026-06-26']) {
      expect(positions).toContain(date);
    }
    expect(positions).toContain('1,000 rows per credit');
    expect(positions).toContain('snapshot_advanced');
    expect(positions).toContain('meta.builtThrough');
    expect(positions).toContain('meta.finalizedThrough');
  });

  it('uses no em dashes in the new copy', () => {
    const newCopy = [
      section(readme, '### Lighter Liquidations', '### Orders'),
      section(readme, '### Lighter on Robinhood Chain', '### Data Quality Monitoring'),
      section(readme, '#### Lighter on Robinhood Chain Channels', '#### Candle Replay'),
      section(changelog, '## 1.12.0', '## 1.11.0'),
    ].join('\n');
    expect(newCopy).not.toContain('—');
  });
});

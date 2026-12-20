import { afterEach, expect, it, vi } from 'vitest';
import { version } from '../package.json';
import { OxArchive } from '../src';
import { buildUserAgent } from '../src/user-agent';

const base = `0xarchive-sdk-typescript/${version} (node/${process.versions.node}; ${process.platform}/${process.arch})`;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('uses the package version in the SDK User-Agent', () => {
  const ua = buildUserAgent(undefined, {});
  expect(ua.split(' ')[0]).toBe(`0xarchive-sdk-typescript/${version}`);
  console.log(ua);
});

it('identifies REST and raw Web3 requests with bounded metadata', async () => {
  vi.stubEnv('AI_AGENT', ' github-copilot-cli ');
  vi.stubEnv('DO_NOT_TRACK', '0');
  vi.stubEnv('OXARCHIVE_NO_AGENT_DETECT', '0');
  vi.stubEnv('OXARCHIVE_INTEGRATION', 'env');
  const fetch = vi.fn().mockRejectedValue(new Error('offline'));
  vi.stubGlobal('fetch', fetch);
  const client = new OxArchive({ apiKey: 'test', integration: 'My._-App /\r\n!' });
  await expect(client.capabilities()).rejects.toThrow();
  await expect(client.web3.subscribeQuote('build')).rejects.toThrow();
  await expect(client.web3.subscribe('build', 'test')).rejects.toThrow();
  expect(fetch).toHaveBeenCalledTimes(3);
  for (const [, init] of fetch.mock.calls) {
    expect(init.headers['User-Agent']).toBe(`${base} agent/copilot integration/my._-app`);
  }
  expect(fetch.mock.calls[1][1].headers).not.toHaveProperty('X-API-Key');
});

it('respects overrides in Node and adds nothing in a browser', async () => {
  const fetch = vi.fn().mockRejectedValue(new Error('offline'));
  vi.stubGlobal('fetch', fetch);
  const options = { apiKey: 'test', userAgent: 'mine/2' };
  await expect(new OxArchive(options).capabilities()).rejects.toThrow();
  expect(fetch.mock.calls[0][1].headers['User-Agent']).toBe('mine/2');
  vi.stubGlobal('window', {});
  await expect(new OxArchive(options).capabilities()).rejects.toThrow();
  const { 'User-Agent': _, ...unchanged } = fetch.mock.calls[0][1].headers;
  expect(fetch.mock.calls[1][1].headers).toEqual(unchanged);
});

it('only emits fixed agent IDs and strips unsafe or empty tags', () => {
  expect(buildUserAgent(' !/', {})).toBe(base);
  expect(buildUserAgent(undefined, { REPL_ID: 'workspace' })).toBe(base);
  expect(buildUserAgent(undefined, { AI_AGENT: 'replit' })).toBe(`${base} agent/replit`);
  expect(buildUserAgent('', { OPENCODE: '0', CURSOR_EXTENSION_HOST_ROLE: 'editor' })).toBe(base);
  expect(buildUserAgent('A'.repeat(41), { CODEX_THREAD_ID: 'private' }))
    .toBe(`${base} agent/codex integration/${'a'.repeat(40)}`);
  expect(buildUserAgent(undefined, { AI_AGENT: 'private/secret' })).toBe(`${base} agent/other`);
  expect(buildUserAgent(undefined, { AI_AGENT: ' github-copilot-cli ' })).toBe(`${base} agent/copilot`);
  expect(buildUserAgent(undefined, { CLAUDECODE: '1' })).toBe(`${base} agent/claude-code`);
  expect(buildUserAgent(undefined, { CURSOR_TRACE_ID: 'private' })).toBe(`${base} agent/cursor`);
});

it.each(['DO_NOT_TRACK', 'OXARCHIVE_NO_AGENT_DETECT'])('honors %s=1', (flag) => {
  const env = { [flag]: '1', AI_AGENT: 'cursor', OXARCHIVE_INTEGRATION: 'Env._- /\r\n' };
  expect(buildUserAgent(undefined, env)).toBe(`${base} integration/env._-`);
});

import assert from 'node:assert/strict';
import test from 'node:test';

import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

import { VedikaApiClient } from '../src/client.js';
import { registerAllTools } from '../src/tools/index.js';

type Handler = (a: Record<string, unknown>) => Promise<unknown>;

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function serve(t: test.TestContext, clientVersion?: { name: string; version: string }) {
  const originalEnv = { ...process.env };
  process.env['VEDIKA_API_KEY'] = 'dummy-test-key';
  delete process.env['VEDIKA_BASE_URL'];
  t.after(() => { process.env = originalEnv; });
  const seen: Headers[] = [];
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    seen.push(new Headers(init.headers));
    return new Response('{}', { status: 200 });
  });
  const handlers = new Map<string, Handler>();
  const capture = (name: string, ...rest: unknown[]) => { handlers.set(name, rest.at(-1) as Handler); };
  const server = {
    tool: capture,
    registerTool: capture,
    registerResource: () => undefined,
    server: { getClientVersion: () => clientVersion },
  } as unknown as McpServer;
  const client = new VedikaApiClient();
  registerAllTools(server, client);
  return { handlers, seen, client };
}

const person = (gender: 'male' | 'female') => ({
  datetime: '1990-06-15T14:30:00', latitude: 28.61, longitude: 77.2, timezone: '+05:30', gender,
});

test('each request a tool makes names that tool, the session and the client', async (t) => {
  const { handlers, seen } = serve(t, { name: 'claude-ai', version: '0.1.0' });
  // test-change-ok: three tools were added, to read, replace and delete one user's memory.
  assert.equal(handlers.size, 54);
  await handlers.get('vedika_daily_bundle')!({ date: '2026-12-04' });
  await handlers.get('vedika_matrimony_match')!({ bride: person('female'), groom: person('male') });
  assert.deepEqual(seen.map(h => h.get('x-vedika-mcp-tool')), ['vedika_daily_bundle', 'vedika_matrimony_match']);
  for (const headers of seen) {
    assert.match(headers.get('x-vedika-mcp-session') ?? '', UUID_V4);
    assert.equal(headers.get('x-vedika-mcp-client'), 'claude-ai/0.1.0');
  }
});

test('the session is one random id for every call of one server', async (t) => {
  const { handlers, seen } = serve(t);
  await handlers.get('vedika_daily_bundle')!({});
  await handlers.get('vedika_daily_bundle')!({});
  const sessions = seen.map(h => h.get('x-vedika-mcp-session'));
  assert.match(sessions[0] ?? '', UUID_V4);
  assert.equal(sessions[1], sessions[0]);
});

test('two servers in one process never share a session or a client name', async (t) => {
  const first = serve(t, { name: 'first-client', version: '1' });
  const second = serve(t, { name: 'second-client', version: '2' });
  // The first server's tool runs after the second server was made, as in a Worker that serves two customers.
  await first.handlers.get('vedika_daily_bundle')!({});
  await second.handlers.get('vedika_daily_bundle')!({});
  const sent = [...first.seen, ...second.seen];
  assert.deepEqual(sent.map(h => h.get('x-vedika-mcp-client')), ['first-client/1', 'second-client/2']);
  assert.notEqual(sent[0]!.get('x-vedika-mcp-session'), sent[1]!.get('x-vedika-mcp-session'));
});

test('no client header when the client is unknown or not a plain label, and no arguments in any header', async (t) => {
  const { handlers, seen } = serve(t, { name: 'मेरा नाम राजेश', version: '1' });
  await handlers.get('vedika_matrimony_match')!({ bride: person('female'), groom: person('male') });
  assert.equal(seen[0]!.get('x-vedika-mcp-client'), null);
  for (const [name, value] of seen[0]!) {
    if (name === 'authorization' || name === 'content-type') continue;
    assert.doesNotMatch(value, /1990|28\.61|female/, name);
  }
});

test('a request made outside a tool carries no tool headers', async (t) => {
  const { client, seen } = serve(t);
  await client.get('/v2/daily/bundle');
  assert.equal(seen[0]!.get('x-vedika-mcp-tool'), null);
  assert.equal(seen[0]!.get('x-vedika-mcp-session'), null);
});

import assert from 'node:assert/strict';
import test from 'node:test';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

import { VedikaApiClient } from '../src/client.js';
import { registerAllTools } from '../src/tools/index.js';

// The engine's public name is XALEN Ephemeris. The calling model reads these tool descriptions
// and repeats them in its answers (on 14 Dec 2026 a live chat answer named the old engine).
test('no listed tool description names the engine Vedika Ephemeris', async (t) => {
  const originalEnv = { ...process.env };
  process.env['VEDIKA_API_KEY'] = 'dummy-test-key';
  delete process.env['VEDIKA_BASE_URL'];
  t.after(() => { process.env = originalEnv; });
  const server = new McpServer({ name: 'vedika-mcp-server', version: '0.0.0' });
  registerAllTools(server, new VedikaApiClient());
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'engine-name-test', version: '0.0.0' });
  await Promise.all([server.connect(a), client.connect(b)]);
  t.after(async () => { await client.close(); });
  const tools = (await client.listTools()).tools;
  assert.ok(tools.length >= 48, `expected at least 48 tools, got ${tools.length}`);

  const stale = tools
    .filter((tool) => /vedika(?:['’]s)?[\s_-]*ephemeris/i.test(tool.description ?? ''))
    .map((tool) => tool.name);
  assert.deepEqual(stale, [], 'these tool descriptions still name the engine Vedika Ephemeris');

  const named = tools.filter((tool) => /XALEN Ephemeris/.test(tool.description ?? ''));
  assert.ok(named.length >= 3, `the chart tools must name XALEN Ephemeris, found ${named.length}`);
});

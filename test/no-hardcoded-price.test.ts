import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

import { VedikaApiClient } from '../src/client.js';
import { registerAllTools } from '../src/tools/index.js';

// Prices live on the pricing page and the pricing endpoint. A figure typed into a tool description
// goes stale, and the calling model quotes it to its user (in Dec 2026 they were up to 14x high).
test('no tool description or parameter text carries a price', async (t) => {
  const originalEnv = { ...process.env };
  process.env['VEDIKA_API_KEY'] = 'dummy-test-key';
  delete process.env['VEDIKA_BASE_URL'];
  t.after(() => { process.env = originalEnv; });
  const server = new McpServer({ name: 'vedika-mcp-server', version: '0.0.0' });
  registerAllTools(server, new VedikaApiClient());
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'no-price-test', version: '0.0.0' });
  await Promise.all([server.connect(a), client.connect(b)]);
  t.after(async () => { await client.close(); });
  const tools = (await client.listTools()).tools;
  assert.ok(tools.length >= 48, `expected at least 48 tools, got ${tools.length}`);
  const priced = tools.filter((tool) => /\$\d/.test(JSON.stringify(tool))).map((tool) => tool.name);
  assert.deepEqual(priced, []);
});

test('the README tool list states no price', async () => {
  const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');
  const tools = readme.split('\n## Tools\n')[1].split('\n## Input Patterns')[0];
  assert.doesNotMatch(tools, /\$\d|\| *Cost *\|/);
});

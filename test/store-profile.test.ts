import assert from 'node:assert/strict';
import test from 'node:test';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

import { VedikaApiClient } from '../src/client.js';
import { registerAllTools } from '../src/tools/index.js';
import type { ToolProfile } from '../src/tools/index.js';

// Plugin and app stores require a title on every tool, honest behaviour hints, reads and writes in separate
// tools, and no tool that runs an operation chosen by name. The "store" profile is the list that meets this.

async function serve(t: test.TestContext, profile?: ToolProfile) {
  const originalEnv = { ...process.env };
  process.env['VEDIKA_API_KEY'] = 'dummy-test-key';
  delete process.env['VEDIKA_BASE_URL'];
  t.after(() => { process.env = originalEnv; });
  const requests: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    requests.push(`${init.method} ${new URL(url).pathname}`);
    return new Response('{}', { status: 200 });
  });
  const server = new McpServer({ name: 'vedika-mcp-server', version: '0.0.0' });
  registerAllTools(server, new VedikaApiClient(), profile === undefined ? undefined : { profile });
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'store-profile-test', version: '0.0.0' });
  await Promise.all([server.connect(a), client.connect(b)]);
  t.after(async () => { await client.close(); });
  return { client, requests, tools: (await client.listTools()).tools };
}

for (const profile of ['full', 'store'] as const) {
  test(`${profile}: every tool has its own short title`, async (t) => {
    const { tools } = await serve(t, profile);
    const titles = tools.map((tool) => tool.title ?? '');
    for (const tool of tools) {
      assert.ok(tool.title && tool.title.length <= 64, `${tool.name} title: ${tool.title}`);
      assert.equal(tool.annotations?.title, tool.title, tool.name);
      assert.ok(tool.name.length <= 64, tool.name);
    }
    assert.equal(new Set(titles).size, titles.length, 'two tools share a title');
  });
}

test('only a tool that can fetch a caller-chosen link is open world', async (t) => {
  const { tools } = await serve(t, 'store');
  assert.deepEqual(tools.filter((tool) => tool.annotations?.openWorldHint).map((tool) => tool.name), ['vedika_ai_chat']);
});

// test-change-ok: three memory tools join both lists.
test('the default list holds every tool', async (t) => {
  const { tools } = await serve(t);
  const names = tools.map((tool) => tool.name);
  assert.equal(names.length, 54);
  assert.ok(names.includes('vedika_voice_ask'));
  assert.ok(names.includes('vastu_operation'));
  assert.ok(names.includes('vedika_conversation'));
});

test('store: no run-anything tool, and no description points at a tool that is not listed', async (t) => {
  const { tools } = await serve(t, 'store');
  const names = new Set(tools.map((tool) => tool.name));
  assert.equal(names.has('vastu_operation'), false);
  assert.equal(names.has('vedika_conversation'), false);
  assert.equal(tools.length, 54);
  assert.equal(names.has('vedika_voice_ask'), false);
  for (const tool of tools) {
    for (const [mentioned] of JSON.stringify(tool).matchAll(/\b(?:vedika|vastu)_[a-z_]*[a-z]\b/g)) {
      if (mentioned.startsWith('vedika_') || mentioned.startsWith('vastu_')) {
        assert.ok(names.has(mentioned), `${tool.name} mentions ${mentioned}`);
      }
    }
  }
});

test('store: conversations are split into a read, an extend and a delete tool', async (t) => {
  const { client, requests, tools } = await serve(t, 'store');
  const hints = (name: string) => tools.find((tool) => tool.name === name)!.annotations!;
  assert.equal(hints('vedika_conversation_history').readOnlyHint, true);
  assert.equal(hints('vedika_conversation_extend').readOnlyHint, false);
  assert.equal(hints('vedika_conversation_extend').destructiveHint, false);
  assert.equal(hints('vedika_conversation_delete').destructiveHint, true);

  const call = (name: string, args: Record<string, unknown>) => client.callTool({ name, arguments: args });
  await call('vedika_conversation_history', { action: 'list' });
  await call('vedika_conversation_history', { action: 'get', conversationId: 'c1' });
  await call('vedika_conversation_extend', { conversationId: 'c1' });
  await call('vedika_conversation_delete', { conversationId: 'c1' });
  assert.deepEqual(requests, [
    'GET /api/v1/conversations',
    'GET /api/v1/conversations/c1',
    'POST /api/v1/conversations/c1/extend',
    'DELETE /api/v1/conversations/c1',
  ]);

  // The read tool cannot be talked into a write.
  const refused = await call('vedika_conversation_history', { action: 'delete', conversationId: 'c1' });
  assert.equal(refused.isError, true);
  assert.equal(requests.length, 4);
});

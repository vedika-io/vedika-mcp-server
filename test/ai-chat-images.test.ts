import assert from 'node:assert/strict';
import test from 'node:test';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

import { VedikaApiClient } from '../src/client.js';
import { registerAllTools } from '../src/tools/index.js';

// A 1x1 PNG, as a data URL.
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

async function connect(t: test.TestContext, reply: () => Response) {
  const originalEnv = { ...process.env };
  process.env['VEDIKA_API_KEY'] = 'dummy-test-key';
  delete process.env['VEDIKA_BASE_URL'];
  t.after(() => { process.env = originalEnv; });
  const bodies: Array<Record<string, unknown>> = [];
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)));
    return reply();
  });
  const server = new McpServer({ name: 'vedika-mcp-server', version: '0.0.0' });
  registerAllTools(server, new VedikaApiClient());
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'images-test', version: '0.0.0' });
  await Promise.all([server.connect(a), client.connect(b)]);
  t.after(async () => { await client.close(); });
  return { client, bodies };
}

const ok = () => new Response(JSON.stringify({ success: true, response: 'read' }), { status: 200, headers: { 'content-type': 'application/json' } });

test('images and the pro-ultra speed are sent to the query route', async (t) => {
  const { client, bodies } = await connect(t, ok);
  const result = await client.callTool({
    name: 'vedika_ai_chat',
    arguments: { question: 'इस कुंडली में करियर कैसा रहेगा? kya yeh chart theek hai', speed: 'pro-ultra', images: [PNG, 'https://example.com/chart.jpg'] },
  });
  assert.notEqual(result.isError, true);
  assert.deepEqual(bodies[0]!['images'], [PNG, 'https://example.com/chart.jpg']);
  assert.equal(bodies[0]!['speed'], 'pro-ultra');
});

test('a question without images sends no images field', async (t) => {
  const { client, bodies } = await connect(t, ok);
  await client.callTool({ name: 'vedika_ai_chat', arguments: { question: 'btaiye meri dasha' } });
  assert.equal('images' in bodies[0]!, false);
});

// test-change-ok: the limit moved to the model API's own
test('six images reach the API', async (t) => {
  const { client, bodies } = await connect(t, ok);
  const result = await client.callTool({ name: 'vedika_ai_chat', arguments: { question: 'q', speed: 'pro-ultra', images: Array(6).fill(PNG) } });
  assert.notEqual(result.isError, true);
  assert.equal((bodies[0]!['images'] as unknown[]).length, 6);
});

test('the API refusal for the wrong tier reaches the agent with its code', async (t) => {
  const refuse = () => new Response(
    JSON.stringify({ success: false, error: 'IMAGE_INPUT_REQUIRES_PRO_ULTRA', code: 'IMAGE_INPUT_REQUIRES_PRO_ULTRA', message: 'Image input is available only with speed "pro-ultra".' }),
    { status: 400, headers: { 'content-type': 'application/json' } });
  const { client } = await connect(t, refuse);
  const result = await client.callTool({ name: 'vedika_ai_chat', arguments: { question: 'q', images: [PNG] } });
  assert.equal(result.isError, true);
  assert.match(JSON.stringify(result.content), /IMAGE_INPUT_REQUIRES_PRO_ULTRA/);
});

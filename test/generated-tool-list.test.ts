// The generated tool list (src/generated-tool-list.ts, produced from openapi_spec.json
// x-ai-use by scripts/generators/ai_tool_lists.py) stays aligned with the registered MCP
// profiles (`full` and `store`), the Vastu operation surface, and the OpenAPI contract.

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

import { VedikaApiClient } from '../src/client.js';
import {
  AI_TOOL_OPERATIONS,
  TOOL_PROFILES,
  VASTU_OPERATIONS,
  type ToolProfile,
} from '../src/generated-tool-list.js';
import { registerAllTools } from '../src/tools/index.js';
import { VASTU_OPERATIONS as VASTU_EXPORTED } from '../src/tools/vastu.js';

async function registeredNames(t: test.TestContext, profile: ToolProfile): Promise<string[]> {
  const originalEnv = { ...process.env };
  process.env['VEDIKA_API_KEY'] = 'dummy-test-key';
  delete process.env['VEDIKA_BASE_URL'];
  t.after(() => { process.env = originalEnv; });

  const server = new McpServer({ name: 'vedika-mcp-server', version: '0.0.0' });
  registerAllTools(server, new VedikaApiClient(), { profile });
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'generated-tool-list-test', version: '0.0.0' });
  await Promise.all([server.connect(a), client.connect(b)]);
  t.after(async () => { await client.close(); });
  return (await client.listTools()).tools.map((tool) => tool.name).sort();
}

for (const profile of ['full', 'store'] as const) {
  test(`generated TOOL_PROFILES.${profile} matches every tool registered for ${profile}`, async (t) => {
    const live = await registeredNames(t, profile);
    assert.deepEqual(live, [...TOOL_PROFILES[profile]]);
  });
}

test('vastu.ts re-exports the generated VASTU_OPERATIONS list', () => {
  assert.strictEqual(VASTU_EXPORTED, VASTU_OPERATIONS);
  assert.equal(VASTU_OPERATIONS.length, 144);
});

test('AI_TOOL_OPERATIONS is non-empty, unique, and matches OpenAPI x-ai-use: tool', () => {
  assert.ok(AI_TOOL_OPERATIONS.length > 800, `expected > 800 AI tool operations, got ${AI_TOOL_OPERATIONS.length}`);
  const keys = new Set<string>();
  const names = new Set<string>();
  for (const op of AI_TOOL_OPERATIONS) {
    assert.ok(op.method === 'GET' || op.method === 'POST', `${op.method} ${op.path}`);
    assert.ok(op.path.startsWith('/v2/'), op.path);
    const key = `${op.method} ${op.path}`;
    assert.equal(keys.has(key), false, `duplicate operation ${key}`);
    assert.equal(names.has(op.name), false, `duplicate tool name ${op.name}`);
    keys.add(key);
    names.add(op.name);
  }

  const canonicalSpec = fileURLToPath(new URL('../../../web/vedika-public/openapi.json', import.meta.url));
  if (!existsSync(canonicalSpec)) return;

  const spec = JSON.parse(readFileSync(canonicalSpec, 'utf8')) as {
    paths: Record<string, Record<string, { 'x-ai-use'?: string }>>;
  };
  const fromSpec: string[] = [];
  for (const [path, methods] of Object.entries(spec.paths)) {
    for (const [method, op] of Object.entries(methods)) {
      if (op && typeof op === 'object' && op['x-ai-use'] === 'tool') {
        fromSpec.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  assert.deepEqual([...keys].sort(), fromSpec.sort());
});

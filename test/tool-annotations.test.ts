import assert from 'node:assert/strict';
import test from 'node:test';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

import { VedikaApiClient } from '../src/client.js';
import { annotateTools, TOOL_ANNOTATIONS } from '../src/tool-annotations.js';
import { registerAllTools } from '../src/tools/index.js';

async function listTools(t: test.TestContext) {
  const originalEnv = { ...process.env };
  process.env['VEDIKA_API_KEY'] = 'dummy-test-key';
  delete process.env['VEDIKA_BASE_URL'];
  t.after(() => { process.env = originalEnv; });
  const server = new McpServer({ name: 'vedika-mcp-server', version: '0.0.0' });
  registerAllTools(server, new VedikaApiClient());
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'annotations-test', version: '0.0.0' });
  await Promise.all([server.connect(a), client.connect(b)]);
  t.after(async () => { await client.close(); });
  return (await client.listTools()).tools;
}

test('every tool the server lists declares all four behaviour hints, from the manifest', async (t) => {
  const tools = await listTools(t);
  assert.ok(tools.length >= 48, `expected at least 48 tools, got ${tools.length}`);
  const storeOnly = new Set(['vedika_conversation_history', 'vedika_conversation_extend', 'vedika_conversation_delete']);
  const listed = Object.keys(TOOL_ANNOTATIONS).filter((name) => !storeOnly.has(name));
  assert.deepEqual(tools.map((tool) => tool.name).sort(), listed.sort(), 'manifest and tools differ');
  for (const tool of tools) {
    const hints = tool.annotations;
    assert.ok(hints, `${tool.name} has no annotations`);
    for (const key of ['readOnlyHint', 'destructiveHint', 'idempotentHint', 'openWorldHint'] as const) {
      assert.equal(typeof hints[key], 'boolean', `${tool.name}.${key}`);
    }
    assert.deepEqual(
      { r: hints.readOnlyHint, d: hints.destructiveHint, i: hints.idempotentHint, o: hints.openWorldHint },
      { r: TOOL_ANNOTATIONS[tool.name]!.readOnlyHint, d: TOOL_ANNOTATIONS[tool.name]!.destructiveHint,
        i: TOOL_ANNOTATIONS[tool.name]!.idempotentHint, o: TOOL_ANNOTATIONS[tool.name]!.openWorldHint },
      tool.name,
    );
  }
});

test('a read-only tool never destroys, and the delete and cancel tools say so', async (t) => {
  const byName = new Map((await listTools(t)).map((tool) => [tool.name, tool.annotations!]));
  for (const [name, hints] of byName) {
    if (hints.readOnlyHint) assert.equal(hints.destructiveHint, false, name);
  }
  assert.equal(byName.get('vedika_conversation')!.destructiveHint, true);
  assert.equal(byName.get('vastu_job_cancel')!.destructiveHint, true);
  // vastu_operation can delete, so it is destructive; vastu_reference is billed, so it is not read-only.
  assert.equal(byName.get('vastu_operation')!.destructiveHint, true);
  assert.equal(byName.get('vastu_reference')!.readOnlyHint, false);
  for (const name of ['vedika_usage', 'vastu_job_status', 'vastu_job_results', 'vastu_job_artifact']) {
    assert.equal(byName.get(name)!.readOnlyHint, true, name);
  }
  // A charged call is never offered as read-only.
  assert.equal(byName.get('vedika_birth_chart')!.readOnlyHint, false);
  assert.equal(byName.get('vedika_ai_chat')!.idempotentHint, false);
});

test('registering a tool with no manifest entry fails at once', () => {
  const server = { tool: () => undefined, registerTool: () => undefined } as unknown as McpServer;
  annotateTools(server);
  assert.throws(() => (server as unknown as { tool: (n: string) => void }).tool('vedika_new_unlisted'), /no entry in TOOL_ANNOTATIONS/);
});

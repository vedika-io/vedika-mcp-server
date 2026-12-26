import assert from 'node:assert/strict';
import test from 'node:test';
import { z, type ZodRawShape } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { VedikaApiClient } from '../src/client.js';
import { registerConversationTool, registerConversationTools } from '../src/tools/conversation.js';

type Result = { content: Array<{ type: 'text'; text: string }>; isError?: boolean };

function capture(register: (server: McpServer, client: VedikaApiClient) => void) {
  const tools = new Map<string, (args: Record<string, unknown>) => Promise<Result>>();
  const calls: Array<{ path: string; body: unknown }> = [];
  const server = { tool: (name: string, _text: string, shape: ZodRawShape, run: (args: Record<string, unknown>) => Promise<Result>) => {
    tools.set(name, async (args) => run(z.object(shape).parse(args)));
  } } as unknown as McpServer;
  const client = { post: async (path: string, body: unknown) => {
    calls.push({ path, body });
    return { success: true, conversationId: 'conv_1' };
  } } as unknown as VedikaApiClient;
  register(server, client);
  return { calls, invoke: (name: string, args: Record<string, unknown>) => tools.get(name)!(args) };
}

test('a conversation is kept for the hours asked, or for 24', async () => {
  const one = capture(registerConversationTool);
  await one.invoke('vedika_conversation', { action: 'extend', conversationId: 'conv_1' });
  await one.invoke('vedika_conversation', { action: 'extend', conversationId: 'conv_1', hours: 720 });
  const split = capture(registerConversationTools);
  await split.invoke('vedika_conversation_extend', { conversationId: 'conv_1' });
  await split.invoke('vedika_conversation_extend', { conversationId: 'conv_1', hours: 720 });
  const path = '/api/v1/conversations/conv_1/extend';
  const sent = [{ path, body: { hours: 24 } }, { path, body: { hours: 720 } }];
  assert.deepEqual(one.calls, sent);
  assert.deepEqual(split.calls, sent);
});

test('hours outside 1 to 8760, or with another action, are refused before a call', async () => {
  const tool = capture(registerConversationTool);
  for (const hours of [0, 8761, 1.5, '24']) {
    await assert.rejects(tool.invoke('vedika_conversation', { action: 'extend', conversationId: 'conv_1', hours }));
  }
  const result = await tool.invoke('vedika_conversation', { action: 'compact', conversationId: 'conv_1', hours: 24 });
  assert.equal(result.isError, true);
  assert.deepEqual(tool.calls, []);
});

test('a conversation is compacted, and needs its id', async () => {
  const tool = capture(registerConversationTool);
  await tool.invoke('vedika_conversation', { action: 'compact', conversationId: 'conv_1' });
  assert.deepEqual(tool.calls, [{ path: '/api/v1/conversations/conv_1/compact', body: {} }]);
  const result = await tool.invoke('vedika_conversation', { action: 'compact' });
  assert.equal(result.isError, true);
  assert.equal(tool.calls.length, 1);
});

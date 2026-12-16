import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

import { VedikaApiClient } from '../src/client.js';
import { registerAllTools } from '../src/tools/index.js';

type Block = { type: string; text: string; data?: string; mimeType?: string; resource?: unknown };
type Result = { content: Block[]; isError?: true };
type Sent = { url: string; init: RequestInit };

/** A real server and client, so the SDK also checks that each reply is a valid tool result. */
async function tools(t: TestContext, reply: () => Response) {
  const sent: Sent[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string | URL | Request, init?: RequestInit) => {
    sent.push({ url: String(url), init: init ?? {} });
    return reply();
  });
  const server = new McpServer({ name: 'vedika-mcp-server', version: '0.0.0' });
  registerAllTools(server, new VedikaApiClient({ apiKey: 'test-key-not-real' }));
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'reports-voice-test', version: '0.0.0' });
  await Promise.all([server.connect(a), client.connect(b)]);
  t.after(async () => { await client.close(); });
  const call = async (name: string, args: Record<string, unknown>) =>
    (await client.callTool({ name, arguments: args })) as unknown as Result;
  return { sent, call };
}

const json = (body: unknown, status = 200) => () =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const birth = { datetime: '1990-06-15T14:30:00', latitude: 28.61, longitude: 77.2, timezone: '+05:30' };

test('a PDF report is handed over as a file and not as base64 text', async (t) => {
  const { sent, call } = await tools(t, json({ success: true, data: { reportType: 'janam-kundli', pdfBase64: 'JVBERi0x' } }));
  const result = await call('vedika_report', { reportType: 'janam-kundli', ...birth });
  assert.equal(sent[0]!.url, 'https://api.vedika.io/api/v1/reports/generate');
  const body = JSON.parse(String(sent[0]!.init.body));
  assert.equal(body.dateOfBirth, '1990-06-15');
  assert.equal(body.timeOfBirth, '14:30');
  assert.deepEqual(result.content[1], {
    type: 'resource',
    resource: { uri: 'vedika://reports/janam-kundli.pdf', mimeType: 'application/pdf', blob: 'JVBERi0x' },
  });
  assert.doesNotMatch(result.content[0]!.text, /JVBERi0x/);
});

test('a data report is returned as text', async (t) => {
  const { call } = await tools(t, json({ success: true, data: { summary: 'ok' } }));
  const result = await call('vedika_report', { reportType: 'career-report', ...birth });
  assert.equal(result.content.length, 1);
  assert.match(result.content[0]!.text, /"summary": "ok"/);
});

test('the voice tool uploads the recording and returns the spoken answer', async (t) => {
  const audio = new Uint8Array([82, 73, 70, 70, 1, 2, 3]);
  const { sent, call } = await tools(t, () => new Response(audio, {
    status: 200, headers: { 'content-type': 'audio/wav', 'x-vedika-voice-cost': '0.02' },
  }));
  const result = await call('vedika_voice_ask', {
    audioBase64: Buffer.from('hello').toString('base64'), mimeType: 'audio/wav', birthDetails: birth, language: 'hi',
  });
  assert.equal(sent[0]!.url, 'https://api.vedika.io/api/v1/voice');
  const form = sent[0]!.init.body as FormData;
  assert.equal(await (form.get('audio') as Blob).text(), 'hello');
  assert.equal(form.get('language'), 'hi');
  assert.equal(JSON.parse(String(form.get('birthDetails'))).timezone, '+05:30');
  // fetch must set the multipart boundary itself.
  assert.equal((sent[0]!.init.headers as Record<string, string>)['Content-Type'], undefined);
  assert.deepEqual(result.content[0], { type: 'audio', mimeType: 'audio/wav', data: Buffer.from(audio).toString('base64') });
  assert.match(result.content[1]!.text, /0\.02 USD/);
});

test('a voice refusal from the API reaches the agent as an error', async (t) => {
  const { sent, call } = await tools(t, json({ success: false, code: 'BIRTH_DETAILS_REQUIRED' }, 400));
  const result = await call('vedika_voice_ask', { audioBase64: 'aGVsbG8=', mimeType: 'audio/wav' });
  assert.equal(result.isError, true);
  assert.equal(sent.length, 1);
});

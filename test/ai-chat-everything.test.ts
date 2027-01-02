import assert from 'node:assert/strict';
import test from 'node:test';

import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { McpServer } from '@modelcontextprotocol/server';

import { VedikaApiClient } from '../src/client.js';
import { registerAllTools } from '../src/tools/index.js';

type Sent = { method: string; path: string; body?: Record<string, unknown>; headers: Record<string, string> };
type Content = Array<{ type: string; text?: string; resource?: { uri: string; mimeType: string; blob: string } }>;

async function connect(t: test.TestContext, status: number, reply: unknown) {
  const originalEnv = { ...process.env };
  process.env['VEDIKA_API_KEY'] = 'dummy-test-key';
  delete process.env['VEDIKA_BASE_URL'];
  t.after(() => { process.env = originalEnv; });
  const sent: Sent[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    const headers = init.headers as Record<string, string>;
    // Headers stay out of the deep comparisons below; a test reads them by name.
    sent.push(Object.defineProperty(
      { method: init.method!, path: new URL(url).pathname, body: init.body ? JSON.parse(String(init.body)) : undefined },
      'headers', { value: headers },
    ) as Sent);
    return new Response(JSON.stringify(reply), { status, headers: { 'content-type': 'application/json' } });
  });
  const server = new McpServer({ name: 'vedika-mcp-server', version: '0.0.0' });
  registerAllTools(server, new VedikaApiClient());
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'everything-test', version: '0.0.0' });
  await Promise.all([server.connect(a), client.connect(b)]);
  t.after(async () => { await client.close(); });
  const call = async (name: string, args: Record<string, unknown>) => {
    const result = await client.callTool({ name, arguments: args });
    return { isError: result.isError === true, content: result.content as Content };
  };
  return { call, sent };
}

const ask = { speed: 'pro-ultra' };

for (const question of [
  'What does this old reading say about my career?',
  'is purani reading me career ka kya likha h, btaiye',
  'इस पुरानी रीडिंग में करियर के बारे में क्या लिखा है?',
  'இந்த பழைய பலனில் தொழில் பற்றி என்ன உள்ளது?',
]) {
  test(`every setting reaches the API by its own name: ${question}`, async (t) => {
    const { call, sent } = await connect(t, 200, { success: true, response: 'read' });
    const settings = {
      webSearch: true, show: ['chart', 'card', 'file', 'questions'], memoryUserId: 'user:42@app', effort: 'high', model: 'pro-ultra', thinking: { type: 'disabled' }, detail: 'brief', maxTokens: 900,
      promptSystem: 'kp', systemPrompt: 'Answer as our astrologer.', responseFormat: 'json_schema',
      responseSchema: { type: 'object', additionalProperties: false, properties: { sign: { type: 'string' } } },
      vastuContext: { report: { note: 'रसोई दक्षिण-पूर्व में है' } },
    };
    const result = await call('vedika_ai_chat', {
      ...ask, ...settings, question,
      attachments: [
        { title: 'reading-2024.pdf', mediaType: 'application/pdf', data: 'JVBERi0xLjc=' },
        { mediaType: 'text/plain', data: 'शनि दशम भाव में' },
      ],
    });
    assert.equal(result.isError, false, JSON.stringify(result.content));
    assert.deepEqual(sent, [{
      method: 'POST', path: '/api/v1/astrology/query',
      body: {
        question, ...ask, ...settings,
        attachments: [
          { type: 'document', title: 'reading-2024.pdf', source: { type: 'base64', media_type: 'application/pdf', data: 'JVBERi0xLjc=' } },
          { type: 'document', source: { type: 'text', media_type: 'text/plain', data: 'शनि दशम भाव में' } },
        ],
      },
    }]);
  });
}

test('a long question, stop, a PDF by link and the caller\'s retry key go out', async (t) => {
  const { call, sent } = await connect(t, 200, { success: true, response: 'ok' });
  const question = 'क'.repeat(6000);
  const result = await call('vedika_ai_chat', {
    ...ask, question, stop: ['END'], idempotencyKey: 'caller-key-0000001',
    attachments: [{ title: 'report', mediaType: 'application/pdf', url: 'https://example.com/report.pdf' }],
  });
  assert.equal(result.isError, false, JSON.stringify(result.content));
  assert.deepEqual(sent[0]!.body, {
    question, ...ask, stop: ['END'],
    attachments: [{ type: 'document', title: 'report', source: { type: 'url', url: 'https://example.com/report.pdf' } }],
  });
  assert.equal(sent[0]!.headers['Idempotency-Key'], 'caller-key-0000001');
});

test('as many stops as the caller needs go out', async (t) => {
  const { call, sent } = await connect(t, 200, { success: true, response: 'ok' });
  const stop = ['END', '###', '\n\n', 'समाप्त', 'x'.repeat(65)];
  const result = await call('vedika_ai_chat', { question: 'btaiye meri dasha', stop });
  assert.equal(result.isError, false, JSON.stringify(result.content));
  assert.deepEqual(sent[0]!.body, { question: 'btaiye meri dasha', stop });
});

test('a setting that is left out is not sent', async (t) => {
  const { call, sent } = await connect(t, 200, { success: true, response: 'ok' });
  await call('vedika_ai_chat', { question: 'btaiye meri dasha' });
  assert.deepEqual(sent[0]!.body, { question: 'btaiye meri dasha' });
});

// test-change-ok: the limit moved to the model API's own
test('a PDF that is not base64 is refused before any request', async (t) => {
  const { call, sent } = await connect(t, 200, {});
  const file = { mediaType: 'application/pdf', data: '%PDF-1.7 raw' };
  const raw = await call('vedika_ai_chat', { ...ask, question: 'q', attachments: [file] });
  assert.equal(raw.isError, true);
  assert.match(raw.content[0]!.text!, /base64/);
  assert.equal(sent.length, 0);
});

test('a drawn chart comes back as a file and its words stay in the answer', async (t) => {
  const { call } = await connect(t, 200, {
    success: true, response: 'यह रही आपकी कुंडली।', cards: [{ tool: 'vedika_dasha', data: { current: 'शनि' } }],
    charts: [{ type: 'natal', title: 'Birth chart', alt: 'Saturn in house 10', mimeType: 'image/svg+xml', dataUrl: 'data:image/svg+xml;base64,PHN2Zy8+' }],
  });
  const { content } = await call('vedika_ai_chat', { ...ask, question: 'meri kundli dikhao', show: ['chart', 'card'] });
  const words = JSON.parse(content[0]!.text!);
  assert.equal(words.response, 'यह रही आपकी कुंडली।');
  assert.deepEqual(words.cards, [{ tool: 'vedika_dasha', data: { current: 'शनि' } }]);
  assert.deepEqual(words.charts, [{ type: 'natal', title: 'Birth chart', alt: 'Saturn in house 10', mimeType: 'image/svg+xml', file: 'vedika://charts/1.svg' }]);
  assert.deepEqual(content.slice(1), [{ type: 'resource', resource: { uri: 'vedika://charts/1.svg', mimeType: 'image/svg+xml', blob: 'PHN2Zy8+' } }]);
});

test('a reply with no pictures is handed over as it came', async (t) => {
  const reply = { success: true, response: 'ok', webSearch: { searches: 1, sources: [{ url: 'https://example.com', title: 'A page' }] } };
  const { call } = await connect(t, 200, reply);
  const { content } = await call('vedika_ai_chat', { ...ask, question: 'q', webSearch: true });
  assert.equal(content.length, 1);
  assert.deepEqual(JSON.parse(content[0]!.text!), reply);
});

test('memory is read, replaced and deleted on its own address', async (t) => {
  const { call, sent } = await connect(t, 200, { memoryUserId: 'user:42@app', text: 'छोटे जवाब पसंद हैं' });
  const memoryUserId = 'user:42@app';
  await call('vedika_memory_read', { memoryUserId });
  await call('vedika_memory_replace', { memoryUserId, text: 'छोटे जवाब पसंद हैं' });
  await call('vedika_memory_delete', { memoryUserId });
  const path = '/api/v1/memory/user%3A42%40app';
  assert.deepEqual(sent, [
    { method: 'GET', path, body: undefined },
    { method: 'PUT', path, body: { text: 'छोटे जवाब पसंद हैं' } },
    { method: 'DELETE', path, body: undefined },
  ]);
});

test('an id that is not an id never leaves the server', async (t) => {
  const { call, sent } = await connect(t, 200, {});
  for (const memoryUserId of ['', '.', '..', 'a/b', 'a b', 'x'.repeat(129)]) {
    assert.equal((await call('vedika_memory_delete', { memoryUserId })).isError, true, memoryUserId);
  }
  assert.equal(sent.length, 0);
});

for (const [status, code, says] of [
  // test-change-ok: the limit moved to the model API's own
  [400, 'ATTACHMENT_INPUT_UNREADABLE', /password/],
  [400, 'ATTACHMENT_INPUT_REJECTED', /600|passwords/],
  // test-change-ok: show also takes a file and next questions
  [400, 'INVALID_SHOW', /"card", "file" and "questions"/],
  [400, 'INVALID_MODEL', /"pro-ultra-max"/],
  [400, 'INVALID_THINKING', /"high" or lower/],
  [403, 'CROSS_CHAT_MEMORY_OFF', /dashboard/],
  [404, 'MEMORY_NOT_FOUND', /Nothing is saved/],
  [400, 'toString', /Check the tool input/],
] as const) {
  test(`${code} tells the agent what to do`, async (t) => {
    const { call } = await connect(t, status, { success: false, error: 'x', code });
    const result = status === 400
      ? await call('vedika_ai_chat', { ...ask, question: 'q' })
      : await call('vedika_memory_read', { memoryUserId: 'user_7' });
    assert.equal(result.isError, true);
    assert.match(result.content[0]!.text!, says);
  });
}

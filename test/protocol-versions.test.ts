// A chat app speaks one of two forms of the protocol: the 2025 one, which opens with `initialize`, or that of
// 2026-07-28, where every request says its version and who is asking. The same server has to serve both.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { CLIENT_CAPABILITIES_META_KEY, CLIENT_INFO_META_KEY, McpServer, PROTOCOL_VERSION_META_KEY } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';

import { VedikaApiClient } from '../src/client.js';
import { registerAllTools } from '../src/tools/index.js';
import { MCP_SERVER_VERSION } from '../src/version.js';

const FORMS = [
  { version: '2025-11-25', mode: 'legacy' as const },
  { version: '2026-07-28', mode: { pin: '2026-07-28' } },
];
const BUILT = fileURLToPath(new URL('../dist/index.js', import.meta.url));

for (const { version, mode } of FORMS) {
  test(`the built server, started as a chat app starts it, serves a ${version} client`, async (t) => {
    const client = new Client({ name: 'test-app', version: '3' }, { versionNegotiation: { mode } });
    t.after(() => client.close());
    await client.connect(new StdioClientTransport({
      command: process.execPath, args: [BUILT], env: { PATH: process.env['PATH'] ?? '', VEDIKA_API_KEY: 'dummy-test-key' },
    }));
    assert.equal(client.getNegotiatedProtocolVersion(), version);
    assert.deepEqual([client.getServerVersion()?.name, client.getServerVersion()?.version], ['vedika-mcp-server', MCP_SERVER_VERSION]);
    const { tools } = await client.listTools();
    assert.equal(tools.length, 54);
    for (const tool of tools) {
      assert.ok(tool.title && tool.description && tool.annotations, tool.name);
      assert.equal(tool.inputSchema.type, 'object', tool.name);
    }
    // Refused by the tool itself, so nothing is sent to the API.
    const refused = await client.callTool({ name: 'vedika_usage', arguments: { action: 'wallet', limit: 5 } });
    assert.equal(refused.isError, true);
    assert.match(JSON.stringify(refused.content), /limit is supported only for the history action/);
  });

  test(`a tool call of a ${version} client names the tool and the client to the API`, async (t) => {
    const originalEnv = { ...process.env };
    process.env['VEDIKA_API_KEY'] = 'dummy-test-key';
    delete process.env['VEDIKA_BASE_URL'];
    t.after(() => { process.env = originalEnv; });
    const seen: Headers[] = [];
    t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
      seen.push(new Headers(init.headers));
      return new Response('{"balance":100}', { status: 200 });
    });
    const api = new VedikaApiClient();
    const [ours, theirs] = InMemoryTransport.createLinkedPair();
    const served = serveStdio(() => {
      const server = new McpServer({ name: 'vedika-mcp-server', version: MCP_SERVER_VERSION });
      registerAllTools(server, api);
      return server;
    }, { transport: ours });
    t.after(() => served.close());
    const client = new Client({ name: 'test-app', version: '3' }, { versionNegotiation: { mode } });
    await client.connect(theirs);
    const answer = await client.callTool({ name: 'vedika_usage', arguments: {} });
    assert.ok(!answer.isError);
    await client.callTool({ name: 'vedika_usage', arguments: { action: 'history', limit: 5 } });
    assert.deepEqual(seen.map((h) => h.get('x-vedika-mcp-tool')), ['vedika_usage', 'vedika_usage']);
    assert.deepEqual(seen.map((h) => h.get('x-vedika-mcp-client')), ['test-app/3', 'test-app/3']);
    assert.equal(seen[0]!.get('x-vedika-mcp-session'), seen[1]!.get('x-vedika-mcp-session'));
  });
}

const ENV = { PATH: process.env['PATH'] ?? '', VEDIKA_API_KEY: 'dummy-test-key' };
const line = (message: object) => `${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`;
const CLIENT = { name: 'test-script', version: '1' };
const OPENING = line({ id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: CLIENT } })
  + line({ method: 'notifications/initialized' });
const WALLET = { name: 'vedika_usage', arguments: {} };
const PIPED = {
  '2025-11-25': OPENING + line({ id: 2, method: 'tools/call', params: WALLET }),
  '2026-07-28': line({ id: 2, method: 'tools/call', params: { ...WALLET, _meta: {
    [PROTOCOL_VERSION_META_KEY]: '2026-07-28', [CLIENT_INFO_META_KEY]: CLIENT, [CLIENT_CAPABILITIES_META_KEY]: {},
  } } }),
};

for (const [version, input] of Object.entries(PIPED)) {
  test(`a ${version} script that closes its end before the answer still gets the answer it pays for`, () => {
    // An API that answers only once the server's input has ended.
    const api = `const ended = () => process.stdin.readableEnded ? Promise.resolve() : new Promise((r) => process.stdin.once('end', r));
      globalThis.fetch = () => ended().then(() => new Promise((r) => setTimeout(r, 50))).then(() => new Response('{"balance":100}'));`;
    const { status, stdout, stderr } = spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(api)}`, BUILT],
      { input, env: ENV, encoding: 'utf8', timeout: 60_000 });
    const answers = stdout.split('\n').filter(Boolean).map((text) => JSON.parse(text));
    const answer = answers.find(({ id }) => id === 2);
    assert.match(JSON.stringify(answer?.result?.content ?? stderr), /balance/);
    assert.equal(status, 0);
  });
}

test('the server ends when nobody reads its answers, even with its input still open', { timeout: 60_000 }, async (t) => {
  const child = spawn(process.execPath, [BUILT], { env: ENV, stdio: ['pipe', 'pipe', 'ignore'] });
  t.after(() => child.kill('SIGKILL'));
  child.stdin.on('error', () => {});
  child.stdin.write(OPENING);
  await once(child.stdout, 'data');
  child.stdout.destroy();
  child.stdin.write(line({ id: 2, method: 'tools/list' }));
  await once(child, 'exit');
});

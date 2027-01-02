#!/usr/bin/env node

import { PassThrough } from 'node:stream';
import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport, serveStdio } from '@modelcontextprotocol/server/stdio';
import { VedikaApiClient } from './client.js';
import { registerAllTools } from './tools/index.js';
import { MCP_SERVER_VERSION } from './version.js';

function connectApi(): VedikaApiClient {
  try {
    return new VedikaApiClient();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[vedika-mcp-server] Startup error: ${message}`);
    process.exit(1);
  }
}

const api = connectApi();

// The library drops the calls still running when its input ends. Those are already sent and charged, so its input stays
// open past the end of ours: the answers are written, and the process ends when nothing is left to do.
const input = new PassThrough();
process.stdin.pipe(input, { end: false });
process.stdin.on('error', () => {}); // a failed read is an end like any other
process.stdout.on('error', () => process.stdin.destroy()); // nobody can read an answer any more

// Serves clients of the 2026-07-28 protocol and of the 2025 ones: the first message a client sends says which it speaks.
serveStdio(() => {
  const server = new McpServer({ name: 'vedika-mcp-server', version: MCP_SERVER_VERSION });
  registerAllTools(server, api);
  return server;
}, { transport: new StdioServerTransport(input, process.stdout) });

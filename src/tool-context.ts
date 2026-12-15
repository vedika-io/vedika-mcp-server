import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';

import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

type ClientInfo = { name?: string; version?: string };

/** One server: its session id and its MCP client. Never shared, because one process can serve many customers. */
interface ServerContext {
  session: () => string;
  client: () => ClientInfo | undefined;
}

const activeTool = new AsyncLocalStorage<{ tool: string; server: ServerContext }>();

/** `<name>/<version>` of the MCP client, only when it is a short plain label. */
function clientLabel(info: ClientInfo | undefined): string | undefined {
  if (!info?.name) return undefined;
  const label = info.version ? `${info.name}/${info.version}` : info.name;
  return /^[A-Za-z0-9._ \-/@]{1,64}$/.test(label) ? label : undefined;
}

/**
 * Headers that name the tool being served, the server's session and the MCP client. Sent with
 * every API request a tool makes, so per-tool usage can be measured; no tool arguments or
 * results are sent. Empty outside a tool.
 */
export function toolHeaders(): Record<string, string> {
  const active = activeTool.getStore();
  if (active === undefined) return {};
  const client = clientLabel(active.server.client());
  return {
    'x-vedika-mcp-tool': active.tool,
    'x-vedika-mcp-session': active.server.session(),
    ...(client === undefined ? {} : { 'x-vedika-mcp-client': client }),
  };
}

type Register = (name: string, ...rest: unknown[]) => unknown;

/** Run every tool handler `server` registers from now on with its tool name in scope. */
export function trackToolCalls(server: McpServer): void {
  const target = server as unknown as Record<'tool' | 'registerTool', Register> & {
    server?: { getClientVersion?: () => ClientInfo | undefined };
  };
  // Made at the first tool call, never while this file loads: Cloudflare refuses to start a Worker that makes a
  // random value before its first request, and the remote gateway Worker runs this same file.
  let session: string | undefined;
  const context: ServerContext = {
    session: () => (session ??= randomUUID()),
    client: () => target.server?.getClientVersion?.(),
  };
  for (const method of ['tool', 'registerTool'] as const) {
    const original = target[method];
    if (typeof original !== 'function') continue;
    target[method] = (name: string, ...rest: unknown[]) => {
      const handler = rest.at(-1);
      if (typeof handler === 'function') {
        rest[rest.length - 1] = (...args: unknown[]) => activeTool.run({ tool: name, server: context }, () => handler(...args));
      }
      return original.call(server, name, ...rest);
    };
  }
}

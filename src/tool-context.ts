import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';

import { CLIENT_INFO_META_KEY, type McpServer, type ServerContext } from '@modelcontextprotocol/server';

type ClientInfo = { name?: string; version?: string };

/** One tool call: its server's session id and its MCP client. Never shared, because one process can serve many customers. */
interface ActiveTool {
  tool: string;
  session: string;
  client: ClientInfo | undefined;
}

const activeTool = new AsyncLocalStorage<ActiveTool>();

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
  const client = clientLabel(active.client);
  return {
    'x-vedika-mcp-tool': active.tool,
    'x-vedika-mcp-session': active.session,
    ...(client === undefined ? {} : { 'x-vedika-mcp-client': client }),
  };
}

type ToolHandler = (...args: unknown[]) => unknown;
type Register = (name: string, config: object, handler: ToolHandler) => unknown;

/** Run every tool handler `server` registers from now on with its tool name in scope. */
export function trackToolCalls(server: McpServer): void {
  const target = server as unknown as { registerTool: Register };
  // Made at the first tool call, never while this file loads: Cloudflare refuses to start a Worker that makes a
  // random value before its first request, and the remote gateway Worker runs this same file.
  let session: string | undefined;
  const register = target.registerTool;
  target.registerTool = (name, config, handler) =>
    register.call(server, name, config, (...args) => {
      // From 2026-07-28 on a client names itself in every request; before that once, when it connects.
      const context = args.at(-1) as ServerContext | undefined;
      // The library's type for the envelope lists no keys, though its key names are public.
      const envelope = context?.mcpReq?.envelope as Partial<Record<typeof CLIENT_INFO_META_KEY, ClientInfo>> | undefined;
      const client = envelope?.[CLIENT_INFO_META_KEY] ?? server.server.getClientVersion();
      return activeTool.run({ tool: name, session: (session ??= randomUUID()), client }, () => handler(...args));
    });
}

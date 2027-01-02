import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import type { VedikaApiClient } from '../client.js';
import { safeTool } from '../tool-wrapper.js';

/** The caller's own id for one of their end users. "." and ".." are not ids: a URL would drop them. */
export const MemoryUserId = z.string().regex(/^(?!\.{1,2}$)[A-Za-z0-9._:@-]{1,128}$/);

const MAX_MEMORY_CHARS = 102_400;

/** What is saved across chats for one end user: one tool to read it, one to replace it, one to delete it. */
export function registerMemoryTools(server: McpServer, client: VedikaApiClient): void {
  const path = (id: string) => `/api/v1/memory/${encodeURIComponent(id)}`;
  const reply = (result: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] });
  const memoryUserId = MemoryUserId.describe('The memoryUserId you send with this end user\'s questions.');

  server.registerTool(
    'vedika_memory_read',
    {
      description: 'Read what is saved across chats for one end user. Free; changes nothing.',
      inputSchema: z.object({ memoryUserId }),
    },
    async (args) => safeTool(async () => reply(await client.get(path(args.memoryUserId))))
  );

  server.registerTool(
    'vedika_memory_replace',
    {
      description: 'Replace what is saved across chats for one end user, such as to correct it. The old text is gone. Needs cross-chat memory on for the key (dashboard, AI defaults). Free.',
      inputSchema: z.object({
        memoryUserId,
        text: z.string().min(1).max(MAX_MEMORY_CHARS).describe('The whole new text, up to 100 kB (102,400 bytes).'),
      }),
    },
    async (args) => safeTool(async () => reply(await client.put(path(args.memoryUserId), { text: args.text })))
  );

  server.registerTool(
    'vedika_memory_delete',
    {
      description: 'Delete what is saved across chats for one end user. Works with memory off too. Free.',
      inputSchema: z.object({ memoryUserId }),
    },
    async (args) => safeTool(async () => reply(await client.delete(path(args.memoryUserId))))
  );
}

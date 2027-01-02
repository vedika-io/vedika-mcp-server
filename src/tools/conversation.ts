import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import type { VedikaApiClient } from '../client.js';
import { safeTool } from '../tool-wrapper.js';

/** Hours to add before a conversation expires, as the API takes them. */
const ExtendHours = z.number().int().min(1).max(8760);

export function registerConversationTool(server: McpServer, client: VedikaApiClient): void {
  server.registerTool(
    'vedika_conversation',
    {
      description: 'Manage multi-turn AI conversations. List recent active conversations (default 10, maximum 100, ordered by last activity). Pass data.nextCursor to continue, even after an empty page; stop at null. data.paginationAvailable=false means continuation is unavailable. Activity can change between calls; this is not a snapshot. Get a specific conversation with stored messages, delete one, keep one for longer, or make the older messages of a long one into a summary. Conversations are created automatically when you use vedika_ai_chat and persist for context continuity. Free.',
      inputSchema: z.object({
        action: z.enum(['list', 'get', 'delete', 'extend', 'compact'])
          .describe('list=recent active conversations (bounded result). get=one by ID with messages. delete=remove. extend=keep it for more hours; an expired one is not reopened. compact=make its older messages into a summary now; the API also does this by itself when a chat needs it.'),
        limit: z.number().int().min(1).max(100).optional()
          .describe('Maximum conversations per list response. Default: 10. Maximum: 100.'),
        cursor: z.string().min(1).max(2048).optional()
          .describe('For list only: pass the prior data.nextCursor unchanged.'),
        conversationId: z.string().regex(/^[a-zA-Z0-9_-]+$/).optional()
          .describe('Required for get, delete, extend, compact actions.'),
        hours: ExtendHours.optional()
          .describe('For extend only: hours to add before the conversation expires, 1 to 8760. Default: 24.'),
      }),
    },
    async (args) => safeTool(async () => {
      if ((args.limit !== undefined || args.cursor !== undefined) && args.action !== 'list') {
        return { content: [{ type: 'text' as const, text: 'limit and cursor are supported only for the list action.' }], isError: true };
      }
      if (args.hours !== undefined && args.action !== 'extend') {
        return { content: [{ type: 'text' as const, text: 'hours is supported only for the extend action.' }], isError: true };
      }
      switch (args.action) {
        case 'list': {
          const params: Record<string, string> = {};
          if (args.limit !== undefined) params.limit = String(args.limit);
          if (args.cursor !== undefined) params.cursor = args.cursor;
          const result = await client.get('/api/v1/conversations', Object.keys(params).length ? params : undefined);
          return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
        }
        case 'get': {
          if (!args.conversationId) {
            return { content: [{ type: 'text' as const, text: 'conversationId is required for "get" action.' }], isError: true };
          }
          const result = await client.get(`/api/v1/conversations/${args.conversationId}`);
          return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
        }
        case 'delete': {
          if (!args.conversationId) {
            return { content: [{ type: 'text' as const, text: 'conversationId is required for "delete" action.' }], isError: true };
          }
          const result = await client.delete(`/api/v1/conversations/${args.conversationId}`);
          return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
        }
        case 'extend': {
          if (!args.conversationId) {
            return { content: [{ type: 'text' as const, text: 'conversationId is required for "extend" action.' }], isError: true };
          }
          const result = await client.post(`/api/v1/conversations/${args.conversationId}/extend`, { hours: args.hours ?? 24 });
          return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
        }
        case 'compact': {
          if (!args.conversationId) {
            return { content: [{ type: 'text' as const, text: 'conversationId is required for "compact" action.' }], isError: true };
          }
          const result = await client.post(`/api/v1/conversations/${args.conversationId}/compact`, {});
          return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
        }
      }
    })
  );
}

const ConversationId = z.string().regex(/^[a-zA-Z0-9_-]+$/);

/** The same calls as vedika_conversation, one tool for reading and one for each kind of write. */
export function registerConversationTools(server: McpServer, client: VedikaApiClient): void {
  const reply = (result: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] });
  const refuse = (text: string) => ({ content: [{ type: 'text' as const, text }], isError: true as const });

  server.registerTool(
    'vedika_conversation_history',
    {
      description: 'Read AI conversations. list returns recent active conversations (default 10, maximum 100, ordered by last activity); pass data.nextCursor to continue, even after an empty page, and stop at null. data.paginationAvailable=false means continuation is unavailable. get returns one conversation with its stored messages. Free; changes nothing.',
      inputSchema: z.object({
        action: z.enum(['list', 'get']).describe('list=recent active conversations. get=one by ID with messages.'),
        limit: z.number().int().min(1).max(100).optional().describe('For list only. Default: 10. Maximum: 100.'),
        cursor: z.string().min(1).max(2048).optional().describe('For list only: pass the prior data.nextCursor unchanged.'),
        conversationId: ConversationId.optional().describe('Required for get.'),
      }),
    },
    async (args) => safeTool(async () => {
      if (args.action === 'list') {
        const params: Record<string, string> = {};
        if (args.limit !== undefined) params.limit = String(args.limit);
        if (args.cursor !== undefined) params.cursor = args.cursor;
        return reply(await client.get('/api/v1/conversations', Object.keys(params).length ? params : undefined));
      }
      if (args.limit !== undefined || args.cursor !== undefined) return refuse('limit and cursor are supported only for the list action.');
      if (!args.conversationId) return refuse('conversationId is required for "get" action.');
      return reply(await client.get(`/api/v1/conversations/${args.conversationId}`));
    })
  );

  server.registerTool(
    'vedika_conversation_extend',
    {
      description: 'Keep one AI conversation for longer before it expires. Free.',
      inputSchema: z.object({
        conversationId: ConversationId.describe('The conversation to keep.'),
        hours: ExtendHours.optional().describe('Hours to add before it expires, 1 to 8760. Default: 24.'),
      }),
    },
    async (args) => safeTool(async () => reply(await client.post(`/api/v1/conversations/${args.conversationId}/extend`, { hours: args.hours ?? 24 })))
  );

  server.registerTool(
    'vedika_conversation_delete',
    {
      description: 'Delete one AI conversation and its stored messages. This cannot be undone. Free.',
      inputSchema: z.object({ conversationId: ConversationId.describe('The conversation to delete.') }),
    },
    async (args) => safeTool(async () => reply(await client.delete(`/api/v1/conversations/${args.conversationId}`)))
  );
}

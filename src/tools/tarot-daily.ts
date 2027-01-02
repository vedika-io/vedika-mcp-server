import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import type { VedikaApiClient } from '../client.js';
import { safeTool } from '../tool-wrapper.js';

export function registerTarotDailyTool(server: McpServer, client: VedikaApiClient): void {
  server.registerTool(
    'vedika_tarot_daily',
    {
      description: 'Get today\'s tarot card of the day (UTC, Rider-Waite deck). Returns a single card with its upright meaning, reversed meaning, keywords, element, suit, and daily guidance. Cached per day — repeated calls return the same card.',
      // The API gives today's card (UTC) from the Rider-Waite deck and reads neither a date nor a deck, so neither is offered.
      inputSchema: z.object({}),
    },
    async () => safeTool(async () => {
      const result = await client.get('/v2/tarot/card-of-the-day');
      return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
    })
  );
}

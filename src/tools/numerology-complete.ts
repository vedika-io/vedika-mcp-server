import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import type { VedikaApiClient } from '../client.js';
import { safeTool } from '../tool-wrapper.js';

export function registerNumerologyCompleteTool(server: McpServer, client: VedikaApiClient): void {
  server.registerTool(
    'vedika_numerology_complete',
    {
      description: 'Full numerology report combining all core numbers in a single call. Returns Life Path number (from birth date), Destiny/Expression number (from full name), Soul Urge/Heart Desire number (from vowels), Personality number (from consonants), Maturity number (Life Path + Destiny), Personal Year/Month/Day cycles, Pinnacle cycles (4 life phases), Challenge numbers, Karmic Debt numbers (13, 14, 16, 19), Karmic Lessons (missing digits in name), Hidden Passion (most frequent digit), and Lucky Day/Color. Counted with the Pythagorean letter table.',
      inputSchema: z.object({
        name: z.string().min(1)
          .describe('Full birth name (as on birth certificate) for letter-based calculations.'),
        birthDate: z.string()
          .describe('Birth date in YYYY-MM-DD format for date-based calculations.'),
      }),
    },
    async (args) => safeTool(async () => {
      const body: Record<string, unknown> = {
        name: args.name,
        birthDate: args.birthDate,
      };
      const result = await client.post('/v2/astrology/numerology/complete', body);
      return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
    })
  );
}

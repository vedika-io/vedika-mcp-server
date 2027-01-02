import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import type { VedikaApiClient } from '../client.js';
import { NumerologyPersonSchema } from '../schemas.js';
import { safeTool } from '../tool-wrapper.js';

const ENDPOINTS: Record<string, string> = {
  'life-path': '/v2/astrology/numerology/life-path',
  'destiny': '/v2/astrology/numerology/destiny',
  'personality': '/v2/astrology/numerology/personality',
  'soul-urge': '/v2/astrology/numerology/soul-urge',
  'personal-year': '/v2/astrology/numerology/personal-year',
  'complete': '/v2/astrology/numerology/complete',
  'compatibility': '/v2/astrology/numerology/compatibility',
  'chaldean-name': '/v2/astrology/numerology/chaldean/name',
  'chaldean-life-path': '/v2/astrology/numerology/chaldean/life-path',
};

export function registerNumerologyTool(server: McpServer, client: VedikaApiClient): void {
  server.registerTool(
    'vedika_numerology',
    {
      description: 'Numerology numbers, counted with the Pythagorean letter table; chaldean-name and chaldean-life-path are the Chaldean ones. Life Path (birth date) = life purpose. Destiny/Expression (full name) = talents. Personality (consonants) = how others see you. Soul Urge (vowels) = inner desires. Personal Year = current year theme. Complete = all core numbers + pinnacle cycles. Compatibility = two-person comparison.',
      inputSchema: z.object({
        type: z.enum(['life-path', 'destiny', 'personality', 'soul-urge', 'personal-year', 'complete', 'compatibility', 'chaldean-name', 'chaldean-life-path'])
          .describe('Calculation type.'),
        name: z.string().optional().describe('Full name. Required for destiny, personality, soul-urge, complete, chaldean-name.'),
        birthDate: z.string().optional().describe('Birth date YYYY-MM-DD. Required for life-path, personal-year, complete, chaldean-life-path.'),
        year: z.number().optional().describe('For personal-year only — which year. Defaults to current.'),
        person1: NumerologyPersonSchema.optional().describe('First person for compatibility.'),
        person2: NumerologyPersonSchema.optional().describe('Second person for compatibility.'),
      }),
    },
    async (args) => safeTool(async () => {
      const path = ENDPOINTS[args.type] ?? ENDPOINTS['complete'];
      const body: Record<string, unknown> = {};
      if (args.type === 'compatibility') {
        if (!args.person1 || !args.person2) {
          return { content: [{ type: 'text' as const, text: 'person1 and person2 required for compatibility.' }], isError: true };
        }
        body.person1 = args.person1;
        body.person2 = args.person2;
      } else {
        if (args.name) body.name = args.name;
        if (args.birthDate) body.birthDate = args.birthDate;
        if (args.year) body.year = args.year;
      }
      const result = await client.post(path, body);
      return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
    })
  );
}

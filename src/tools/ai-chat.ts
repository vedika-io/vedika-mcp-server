import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { VedikaApiClient } from '../client.js';
import { safeTool } from '../tool-wrapper.js';

const BirthDetailsInput = z.object({
  datetime: z.string().describe('Birth date+time ISO 8601, e.g. "1990-06-15T14:30:00"'),
  latitude: z.number().min(-90).max(90).describe('Birth latitude'),
  longitude: z.number().min(-180).max(180).describe('Birth longitude'),
  timezone: z.string().describe('UTC offset "+05:30" or IANA "Asia/Kolkata"'),
  name: z.string().optional().describe('Person name'),
  gender: z.enum(['male', 'female', 'other']).optional().describe('Gender'),
  location: z.string().optional().describe('Birth city/place name'),
}).optional().describe('Birth details. Required for personal questions (chart, dasha, dosha, compatibility, career, health).');

/** Same limits as the API: 5 images, 5 MB decoded (about 7.0 million base64 characters). */
const MAX_IMAGES = 5;
const MAX_IMAGE_TEXT_CHARS = 7_000_000;

export function registerAiChatTool(server: McpServer, client: VedikaApiClient): void {
  server.tool(
    'vedika_ai_chat',
    'Send natural-language astrology questions to the Vedika API, with birth details when the operation requires them. Select Vedic, Western or KP through the documented system field; use conversationId for follow-up questions. Operation and language availability depend on the route and account plan. Response time depends on request complexity, answer length and selected tier. Review current billing terms at https://vedika.io/pricing before production use. If the answer lists questions for the user, ask the user, then call again with the same conversationId and the answer as the question.',
    {
      question: z.string().min(1).max(5000)
        .describe('Your astrology question in natural language. Confirm language coverage for the selected operation and account plan.'),
      birthDetails: BirthDetailsInput,
      partnerBirthDetails: BirthDetailsInput
        .describe('Partner/second person birth details for compatibility questions.'),
      system: z.enum(['vedic', 'western', 'kp']).optional()
        .describe('Astrology system. vedic=sidereal with nakshatras/dashas/yogas (default). western=tropical with transits/aspects. kp=Krishnamurti sub-lord analysis.'),
      language: z.string().optional()
        .describe('Response language code, for example en, hi or ta. Availability depends on the operation and account plan. Default: en.'),
      conversationId: z.string().optional()
        .describe('ID from a previous response to continue a multi-turn conversation with context.'),
      speed: z.enum(['standard', 'fast', 'eco', 'pro-ultra']).optional()
        .describe('Delivery tier. standard=best quality (default). fast=quicker, costs more. eco=lower-cost engine; an eco call on a deploy without the Eco engine fails closed with a masked 503 ECO_UNAVAILABLE and is never charged. pro-ultra=the tier that reads photos (required when images is set).'),
      images: z.array(z.string().min(1).max(MAX_IMAGE_TEXT_CHARS)).max(MAX_IMAGES).optional()
        .describe('Up to 5 photos to read with the question, such as a photo of a kundli chart. Each is a data URL (data:image/jpeg;base64,...), bare base64, or a public https URL; JPEG, PNG, WebP or GIF, 5 MB or smaller once decoded. Needs speed "pro-ultra"; any other tier answers 400 IMAGE_INPUT_REQUIRES_PRO_ULTRA and is not charged. Other 400 codes: IMAGE_INPUT_TOO_MANY, IMAGE_INPUT_TOO_LARGE, IMAGE_INPUT_UNSUPPORTED_TYPE (HEIC: send JPEG or PNG), IMAGE_INPUT_INVALID, IMAGE_INPUT_INVALID_URL.'),
      includeRemedies: z.boolean().optional()
        .describe('Include BPHS-based remedies (gemstone, mantra, donation) for weak planets.'),
      category: z.enum(['kundali', 'dasha', 'transit', 'dosha', 'remedies', 'compatibility', 'career', 'health', 'general']).optional()
        .describe('Query category hint for better routing. Auto-detected if omitted.'),
      responseFormat: z.enum(['text', 'json', 'markdown']).optional()
        .describe('Response format. Default: text.'),
    },
    async (args) => safeTool(async () => {
      const body: Record<string, unknown> = { question: args.question };
      if (args.birthDetails) body.birthDetails = args.birthDetails;
      if (args.partnerBirthDetails) body.partnerBirthDetails = args.partnerBirthDetails;
      if (args.system) body.system = args.system;
      if (args.language) body.language = args.language;
      if (args.conversationId) body.conversationId = args.conversationId;
      if (args.speed) body.speed = args.speed;
      if (args.images?.length) body.images = args.images;
      if (args.includeRemedies !== undefined) body.includeRemedies = args.includeRemedies;
      if (args.category) body.category = args.category;
      if (args.responseFormat) body.responseFormat = args.responseFormat;

      const result = await client.post('/api/v1/astrology/query', body, 90_000);
      return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
    })
  );
}

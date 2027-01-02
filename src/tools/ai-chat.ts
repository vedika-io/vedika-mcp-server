import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import { AI_CHAT_TIMEOUT_MS, type VedikaApiClient } from '../client.js';
import { safeTool, SafeToolInputError, type McpContent } from '../tool-wrapper.js';
import { MemoryUserId } from './memory.js';

const BirthDetailsInput = z.object({
  datetime: z.string().describe('Birth date+time ISO 8601, e.g. "1990-06-15T14:30:00"'),
  latitude: z.number().min(-90).max(90).describe('Birth latitude'),
  longitude: z.number().min(-180).max(180).describe('Birth longitude'),
  timezone: z.string().describe('UTC offset "+05:30" or IANA "Asia/Kolkata"'),
  name: z.string().optional().describe('Person name'),
  gender: z.enum(['male', 'female', 'other']).optional().describe('Gender'),
  location: z.string().optional().describe('Birth city/place name'),
}).optional().describe('Birth details. Required for personal questions (chart, dasha, dosha, compatibility, career, health).');

const PDF = 'application/pdf';

const FileInput = z.object({
  title: z.string().max(120).optional().describe('Name of the file, e.g. "reading-2024.pdf"'),
  mediaType: z.enum([PDF, 'text/plain', 'text/csv', 'text/markdown', 'application/json']).describe('What kind of file it is.'),
  data: z.string().min(1).optional().describe('The file: base64 for a PDF, the text itself for a text file. Leave it out when url is set.'),
  url: z.string().optional().describe('A public https link to a PDF, for a file too large to send as data.'),
});

/** The file as the API takes it. */
function fileBlock(file: z.infer<typeof FileInput>): Record<string, unknown> {
  const title = file.title ? { title: file.title } : {};
  if (file.url) return { type: 'document', ...title, source: { type: 'url', url: file.url } };
  if (!file.data) throw new SafeToolInputError('A file needs data or a url.');
  const pdf = file.mediaType === PDF;
  const data = pdf ? file.data.replace(/^data:application\/pdf;base64,/, '') : file.data;
  if (pdf && !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) throw new SafeToolInputError('A PDF must be sent as base64.');
  return {
    type: 'document',
    ...title,
    source: { type: pdf ? 'base64' : 'text', media_type: file.mediaType, data },
  };
}

export function registerAiChatTool(server: McpServer, client: VedikaApiClient): void {
  server.registerTool(
    'vedika_ai_chat',
    {
      description: 'Send natural-language astrology questions to the Vedika API, with birth details when the operation requires them. Select Vedic, Western, KP or Vastu through the documented system field; use conversationId for follow-up questions. Operation and language availability depend on the route and account plan. Response time depends on request complexity, answer length and the model. It can also search the web, read photos, PDFs and text files, draw charts and use what is saved for an end user. Review current billing terms at https://vedika.io/pricing before production use. If the answer lists questions for the user, ask the user, then call again with the same conversationId and the answer as the question.',
      inputSchema: z.object({
        question: z.string().min(1).max(262144)
          .describe('Your astrology question in natural language. Confirm language coverage for the selected operation and account plan.'),
        birthDetails: BirthDetailsInput,
        partnerBirthDetails: BirthDetailsInput
          .describe('Partner/second person birth details for compatibility questions.'),
        system: z.enum(['vedic', 'western', 'kp', 'vastu']).optional()
          .describe('Astrology system. vedic=sidereal with nakshatras/dashas/yogas (default). western=tropical with transits/aspects. kp=Krishnamurti sub-lord analysis. vastu=homes and plots.'),
        language: z.string().optional()
          .describe('Response language code, for example en, hi or ta. Leave it out and the answer follows the language and script of the question. Availability depends on the operation and account plan.'),
        conversationId: z.string().optional()
          .describe('ID from a previous response to continue a multi-turn conversation with context.'),
        speed: z.enum(['standard', 'fast', 'eco', 'pro-ultra']).optional()
          .describe('Leave it out and choose with model. The levels it used to choose between are retired: standard, fast and eco are still accepted, and Vedika Pro Ultra answers them at its price.'),
        images: z.array(z.string().min(1)).optional()
          .describe('Up to 600 photos to read with the question, such as a photo of a kundli chart. Each is a data URL (data:image/jpeg;base64,...), bare base64, or a public https URL; JPEG, PNG, WebP or GIF, 10 MB or smaller each as base64, in a request of at most 25 MB (send more as links). A refused photo is not charged. The 400 codes: IMAGE_INPUT_TOO_MANY, IMAGE_INPUT_TOO_LARGE, IMAGE_INPUT_UNSUPPORTED_TYPE (HEIC: send JPEG or PNG), IMAGE_INPUT_INVALID, IMAGE_INPUT_INVALID_URL.'),
        attachments: z.array(FileInput).optional()
          .describe('Files to read with the question, such as an old reading as a PDF. No limit on files or pages beyond the 25 MB request body; send a larger PDF by url. A refused file is not charged.'),
        webSearch: z.boolean().optional()
          .describe('true lets the answer search the web and read pages, such as a link in the question. The reply then lists its sources: show them with the answer. Each search is charged; see https://vedika.io/pricing.'),
        show: z.array(z.enum(['chart', 'art', 'card', 'file', 'questions'])).max(5).optional()
          .describe('What the answer may bring beside its words. chart=a drawn birth, transit or dasha chart. art=a drawn planet or sign. Both come back as SVG files. card=the result of one calculation, as data. file=the content of a sheet or document the person asked for, in files. questions=up to three next questions to offer, in followUps.'),
        memoryUserId: MemoryUserId.optional()
          .describe('Your own id for the end user. With cross-chat memory on for the key, the answer can use what is saved for this id. Ignored when memory is off.'),
        effort: z.enum(['low', 'medium', 'high', 'xhigh', 'max']).optional()
          .describe('Reasoning depth. Left out, it is medium, or high when detail is detailed. xhigh and max can take much longer.'),
        model: z.enum(['pro-ultra', 'pro-ultra-max']).optional()
          .describe('Which model answers. Left out, it is pro-ultra. pro-ultra-max is the stronger model and costs more; see https://vedika.io/pricing.'),
        thinking: z.object({ type: z.enum(['adaptive', 'disabled']) }).strict().optional()
          .describe('Whether the model thinks before it answers. {"type": "disabled"} answers without thinking first; left out, it thinks. Off goes with effort high or lower, and pro-ultra-max always thinks.'),
        detail: z.enum(['brief', 'standard', 'detailed']).optional()
          .describe('How long the answer should be.'),
        maxTokens: z.number().int().min(1).optional()
          .describe('The most tokens the model may write, its thinking included: up to 128000. Left out, the written answer has 8192 and thinking has room of its own.'),
        promptSystem: z.enum(['vedic', 'kp', 'western', 'vastu', 'numerology', 'faith', 'general']).optional()
          .describe('Answer style. Leave it out and it follows the question. vedic, western, kp and vastu also pick the chart system when system is not set, and it is kept with the chat.'),
        systemPrompt: z.string().min(1).optional()
          .describe('Your own instructions for the assistant. Enterprise plan only.'),
        includeRemedies: z.boolean().optional()
          .describe('Include BPHS-based remedies (gemstone, mantra, donation) for weak planets.'),
        category: z.enum(['kundali', 'dasha', 'transit', 'dosha', 'remedies', 'compatibility', 'career', 'health', 'general']).optional()
          .describe('Query category hint for better routing. Auto-detected if omitted.'),
        responseFormat: z.enum(['text', 'json', 'markdown', 'json_schema', 'spoken']).optional()
          .describe('Response format. Default: text. json_schema writes the answer in the shape of responseSchema, and spoken writes it to be read aloud.'),
        responseSchema: z.record(z.string(), z.unknown()).optional()
          .describe('With responseFormat "json_schema": a JSON Schema of type object, every object with additionalProperties false.'),
        vastuContext: z.record(z.string(), z.unknown()).optional()
          .describe('A Vastu report the question is about: {"report": <the report JSON>}, or {"reportRef": {"type": "upload", "id": "<id of the uploaded PDF>"}}.'),
        stop: z.union([z.string(), z.array(z.string()).min(1)]).optional()
          .describe('Stop sequence: one string, or a list of as many as you need. The answer ends before the first one it writes.'),
        idempotencyKey: z.string().optional()
          .describe('Your own retry key, sent as the Idempotency-Key header. The same key with the same question within 6 hours gives back the first answer, free of charge. Use a new key for a new question.'),
      }),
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
      if (args.attachments?.length) body.attachments = args.attachments.map(fileBlock);
      if (args.webSearch !== undefined) body.webSearch = args.webSearch;
      if (args.show?.length) body.show = args.show;
      if (args.memoryUserId) body.memoryUserId = args.memoryUserId;
      if (args.effort) body.effort = args.effort;
      if (args.model) body.model = args.model;
      if (args.thinking) body.thinking = args.thinking;
      if (args.detail) body.detail = args.detail;
      if (args.maxTokens !== undefined) body.maxTokens = args.maxTokens;
      if (args.promptSystem) body.promptSystem = args.promptSystem;
      if (args.systemPrompt) body.systemPrompt = args.systemPrompt;
      if (args.includeRemedies !== undefined) body.includeRemedies = args.includeRemedies;
      if (args.category) body.category = args.category;
      if (args.responseFormat) body.responseFormat = args.responseFormat;
      if (args.responseSchema) body.responseSchema = args.responseSchema;
      if (args.vastuContext) body.vastuContext = args.vastuContext;
      if (args.stop !== undefined) body.stop = args.stop;

      const result = await client.post('/api/v1/astrology/query', body, AI_CHAT_TIMEOUT_MS, args.idempotencyKey);
      return { content: answerContent(result) };
    })
  );
}

/** Drawn charts come back as data URLs inside the JSON: hand each over as a file, not as text in the chat. */
function answerContent(result: unknown): McpContent[] {
  const reply = result as { charts?: unknown } | null;
  const files: McpContent[] = [];
  const charts = Array.isArray(reply?.charts) ? reply.charts.map((chart: Record<string, unknown>) => {
    const [, mimeType, blob] = /^data:([^;,]+);base64,(.+)$/s.exec(String(chart?.['dataUrl'] ?? '')) ?? [];
    if (!mimeType || !blob) return chart;
    const uri = `vedika://charts/${files.length + 1}.${mimeType === 'image/svg+xml' ? 'svg' : 'png'}`;
    files.push({ type: 'resource', resource: { uri, mimeType, blob } });
    return { ...chart, dataUrl: undefined, file: uri };
  }) : undefined;
  const words = charts === undefined ? result : { ...reply, charts };
  return [{ type: 'text', text: JSON.stringify(words, null, 2) }, ...files];
}

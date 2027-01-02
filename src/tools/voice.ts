import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import type { VedikaApiClient } from '../client.js';
import { safeTool, SafeToolInputError, type McpContent } from '../tool-wrapper.js';

const MIME_TYPES = ['audio/wav', 'audio/mpeg', 'audio/mp4', 'audio/webm', 'audio/ogg', 'audio/aac', 'audio/flac'] as const;
/** About 5 MB of audio once decoded. */
const MAX_AUDIO_TEXT_CHARS = 7_000_000;

export function registerVoiceTool(server: McpServer, client: VedikaApiClient): void {
  server.registerTool(
    'vedika_voice_ask',
    {
      description: 'Ask an astrology question as a recording and get a spoken answer back. Send the recording as base64 in audioBase64. Personal questions need birthDetails; set allowGeneral to true for a general answer without a chart. Charged to your Vedika wallet per call; see https://vedika.io/pricing.',
      inputSchema: z.object({
        audioBase64: z.string().min(1).max(MAX_AUDIO_TEXT_CHARS).describe('The recorded question, base64 (no data: prefix).'),
        mimeType: z.enum(MIME_TYPES).describe('Format of the recording.'),
        birthDetails: z.object({
          datetime: z.string().describe('Birth date+time ISO 8601'),
          latitude: z.number().min(-90).max(90),
          longitude: z.number().min(-180).max(180),
          timezone: z.string().describe('UTC offset "+05:30" or IANA "Asia/Kolkata"'),
        }).optional().describe('Birth details for personal questions.'),
        language: z.string().max(16).optional().describe('Language hint such as "hi" or "ta".'),
        allowGeneral: z.boolean().optional().describe('Answer without a birth chart.'),
      }),
    },
    async (args) => safeTool(async () => {
      let bytes: Uint8Array<ArrayBuffer>;
      try {
        bytes = Uint8Array.from(atob(args.audioBase64), (c) => c.charCodeAt(0));
      } catch {
        throw new SafeToolInputError('audioBase64 is not valid base64');
      }
      const form = new FormData();
      form.set('audio', new Blob([bytes], { type: args.mimeType }), `question.${args.mimeType.split('/')[1]}`);
      if (args.birthDetails) form.set('birthDetails', JSON.stringify(args.birthDetails));
      if (args.language) form.set('language', args.language);
      if (args.allowGeneral) form.set('allow_general', 'true');
      return { content: voiceContent(await client.postForm('/api/v1/voice', form, 90_000)) };
    })
  );
}

function voiceContent(reply: Awaited<ReturnType<VedikaApiClient['postForm']>>): McpContent[] {
  if (reply.kind === 'json') return [{ type: 'text', text: JSON.stringify(reply.data, null, 2) }];
  let binary = '';
  for (let i = 0; i < reply.bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...reply.bytes.subarray(i, i + 0x8000));
  }
  const content: McpContent[] = [{ type: 'audio', data: btoa(binary), mimeType: reply.mimeType }];
  if (reply.costUsd !== null) content.push({ type: 'text', text: `Charged: ${reply.costUsd} USD.` });
  return content;
}

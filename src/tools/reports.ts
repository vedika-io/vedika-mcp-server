import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import type { VedikaApiClient } from '../client.js';
import { safeTool, type McpContent } from '../tool-wrapper.js';

/** The `reportType` values POST /api/v1/reports/generate accepts. */
const REPORT_TYPES = [
  'janam-kundli', 'birth-chart-report', 'annual-forecast-report', 'compatibility-report', 'career-report',
  'health-report', 'child-birth-report', 'marriage-report', 'remedial-report', 'complete', 'house-report',
  'planet-report', 'rashi-report', 'nakshatra/daily-prediction', 'nakshatra/weekly-prediction',
  'nakshatra/monthly-prediction',
] as const;

const Person = z.object({
  datetime: z.string().describe('Birth date+time ISO 8601, e.g. "1990-06-15T14:30:00"'),
  latitude: z.number().min(-90).max(90).describe('Birth latitude'),
  longitude: z.number().min(-180).max(180).describe('Birth longitude'),
  timezone: z.string().describe('UTC offset "+05:30" or IANA "Asia/Kolkata"'),
});

export function registerReportTools(server: McpServer, client: VedikaApiClient): void {
  server.registerTool(
    'vedika_report_catalog',
    {
      description: 'List the report types the Vedika API can produce, including which one is a PDF. Free.',
      inputSchema: z.object({}),
    },
    async () => safeTool(async () => {
      const result = await client.get('/api/v1/reports/catalog');
      return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
    })
  );

  server.registerTool(
    'vedika_report',
    {
      description: 'Produce one astrology report. "janam-kundli" returns a PDF file; the other types return the report as data. Most types need datetime, latitude, longitude and timezone. "compatibility-report" needs male and female instead. The "nakshatra/..." predictions need nakshatra (and date, startDate, or month and year). Charged to your Vedika wallet per report; see https://vedika.io/pricing.',
      inputSchema: z.object({
        reportType: z.enum(REPORT_TYPES).describe('Which report to produce.'),
        datetime: z.string().optional().describe('Birth date+time ISO 8601, e.g. "1990-06-15T14:30:00"'),
        latitude: z.number().min(-90).max(90).optional().describe('Birth latitude'),
        longitude: z.number().min(-180).max(180).optional().describe('Birth longitude'),
        timezone: z.string().optional().describe('UTC offset "+05:30" or IANA "Asia/Kolkata"'),
        name: z.string().max(120).optional().describe('Person name, printed on the PDF.'),
        male: Person.optional().describe('For compatibility-report only.'),
        female: Person.optional().describe('For compatibility-report only.'),
        nakshatra: z.string().max(40).optional().describe('For the nakshatra predictions only.'),
        date: z.string().optional().describe('For nakshatra/daily-prediction: YYYY-MM-DD.'),
        startDate: z.string().optional().describe('For nakshatra/weekly-prediction: YYYY-MM-DD.'),
        month: z.number().int().min(1).max(12).optional().describe('For nakshatra/monthly-prediction.'),
        year: z.number().int().min(1900).max(2200).optional().describe('For nakshatra/monthly-prediction.'),
      }),
    },
    async (args) => safeTool(async () => {
      const body: Record<string, unknown> = Object.fromEntries(Object.entries(args).filter(([, v]) => v !== undefined));
      // Some report types read the birth moment as two fields.
      const [day, time] = (args.datetime ?? '').split('T');
      if (day && time) Object.assign(body, { dateOfBirth: day, timeOfBirth: time.slice(0, 5) });
      const result = await client.post('/api/v1/reports/generate', body, 90_000);
      return { content: reportContent(args.reportType, result) };
    })
  );
}

/** A PDF comes back as base64 inside the JSON: hand it over as a file, not as text in the chat. */
function reportContent(reportType: string, result: unknown): McpContent[] {
  const data = (result as { data?: Record<string, unknown> } | null)?.data;
  const pdf = data?.['pdfBase64'];
  if (typeof pdf !== 'string') return [{ type: 'text', text: JSON.stringify(result, null, 2) }];
  const rest = { ...(result as Record<string, unknown>), data: { ...data, pdfBase64: undefined } };
  return [
    { type: 'text', text: JSON.stringify(rest, null, 2) },
    {
      type: 'resource',
      resource: { uri: `vedika://reports/${reportType}.pdf`, mimeType: 'application/pdf', blob: pdf },
    },
  ];
}

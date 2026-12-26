import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

/** The four MCP behaviour hints every tool declares, so a client can decide what to ask first. */
export interface ToolHints {
  readOnlyHint: boolean;
  destructiveHint: boolean;
  idempotentHint: boolean;
  openWorldHint: boolean;
}

// openWorld means the tool reaches beyond the Vedika API: only the chat tool does, by searching the web
// or fetching an image link the caller gives it, and vastu_operation, which can run any Vastu route. The read-only hint is kept
// for calls that neither change stored data nor charge the wallet: clients may run those without asking. A
// call that charges is not read-only, so a client that asks before a write also asks before a charge.
const FREE_READ: ToolHints = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
/** Charged, same answer for the same input. */
const CHARGED: ToolHints = { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false };
/** Charged or stateful, and a repeat can give a different answer or a second record. */
const CHARGED_REPEATS: ToolHints = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };
/** Removes or stops something. */
const DESTRUCTIVE: ToolHints = { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false };

const CHARGED_TOOLS = [
  'vedika_ashtakavarga', 'vedika_birth_chart', 'vedika_calendar', 'vedika_chinese_bazi', 'vedika_chinese_zodiac',
  'vedika_compatibility', 'vedika_crystals_recommend', 'vedika_daily_bundle', 'vedika_dasha_ashtottari', 'vedika_dasha',
  'vedika_divisional_charts', 'vedika_doshas', 'vedika_health_ayurvedic', 'vedika_horoscope', 'vedika_human_design_chart',
  'vedika_lalkitab_remedies', 'vedika_matrimony_match', 'vedika_muhurta', 'vedika_numerology_complete', 'vedika_numerology',
  'vedika_panchang', 'vedika_spiritual_deity', 'vedika_spiritual_mantra', 'vedika_strength', 'vedika_varshaphal',
  'vedika_report', 'vedika_western_progressions', 'vedika_western_relationship', 'vedika_western_solar_return', 'vedika_western_transits',
  'vastu_audit_floor_plan', 'vastu_room_placement', 'vastu_mandala_project', 'vastu_declination', 'vastu_reference',
] as const;

/** One entry per tool. A tool with no entry fails at registration, so a new tool cannot ship unmarked. */
export const TOOL_ANNOTATIONS: Readonly<Record<string, ToolHints>> = {
  ...Object.fromEntries(CHARGED_TOOLS.map((name) => [name, CHARGED])),
  // Not stored, not charged.
  vedika_usage: FREE_READ,
  vastu_job_status: FREE_READ,
  vastu_job_results: FREE_READ,
  vastu_job_artifact: FREE_READ,
  vedika_report_catalog: FREE_READ,
  // A new answer or record each time.
  vedika_voice_ask: CHARGED_REPEATS,
  vedika_ai_chat: { ...CHARGED_REPEATS, openWorldHint: true },
  vedika_predictions: CHARGED_REPEATS,
  vedika_tarot_draw: CHARGED_REPEATS,
  vedika_tarot_daily: CHARGED_REPEATS,
  vedika_iching_cast: CHARGED_REPEATS,
  vastu_generate_plan: CHARGED_REPEATS,
  vastu_job_submit: CHARGED_REPEATS,
  // delete is one of its actions (conversation, operation); cancel stops unstarted items.
  vastu_operation: { ...DESTRUCTIVE, openWorldHint: true },
  vedika_conversation: DESTRUCTIVE,
  // The store profile lists these three in place of vedika_conversation.
  vedika_conversation_history: FREE_READ,
  vedika_conversation_extend: { ...FREE_READ, readOnlyHint: false },
  vedika_conversation_delete: DESTRUCTIVE,
  vastu_job_cancel: { ...DESTRUCTIVE, idempotentHint: true },
  // What is saved across chats for one end user. A replace loses the old text; either can be repeated.
  vedika_memory_read: FREE_READ,
  vedika_memory_replace: { ...DESTRUCTIVE, idempotentHint: true },
  vedika_memory_delete: { ...DESTRUCTIVE, idempotentHint: true },
};

/** The name a person sees. A tool with no title fails at registration, like one with no hints. */
export const TOOL_TITLES: Readonly<Record<string, string>> = {
  vedika_ai_chat: 'Ask an astrology question',
  vedika_conversation: 'Manage conversations',
  vedika_conversation_history: 'Read conversations',
  vedika_conversation_extend: 'Keep a conversation longer',
  vedika_conversation_delete: 'Delete a conversation',
  vedika_memory_read: 'Read saved memory',
  vedika_memory_replace: 'Replace saved memory',
  vedika_memory_delete: 'Delete saved memory',
  vedika_birth_chart: 'Birth chart',
  vedika_dasha: 'Vimshottari dasha',
  vedika_doshas: 'Doshas',
  vedika_compatibility: 'Kundli matching',
  vedika_panchang: 'Panchang',
  vedika_muhurta: 'Muhurta',
  vedika_divisional_charts: 'Divisional charts',
  vedika_predictions: 'Predictions',
  vedika_ashtakavarga: 'Ashtakavarga',
  vedika_western_transits: 'Western transits',
  vedika_western_progressions: 'Western progressions',
  vedika_western_solar_return: 'Solar return',
  vedika_western_relationship: 'Western relationship chart',
  vedika_horoscope: 'Horoscope',
  vedika_numerology: 'Numerology',
  vedika_varshaphal: 'Varshaphal (annual chart)',
  vedika_strength: 'Planetary strength',
  vedika_calendar: 'Hindu calendar',
  vedika_usage: 'Wallet balance and usage',
  vedika_report_catalog: 'Report types',
  vedika_report: 'Produce a report',
  vedika_voice_ask: 'Ask by voice',
  vedika_tarot_draw: 'Tarot draw',
  vedika_tarot_daily: 'Daily tarot card',
  vedika_iching_cast: 'I Ching cast',
  vedika_chinese_zodiac: 'Chinese zodiac',
  vedika_chinese_bazi: 'BaZi four pillars',
  vedika_human_design_chart: 'Human Design chart',
  vedika_crystals_recommend: 'Crystal suggestions',
  vedika_matrimony_match: 'Matrimony match',
  vedika_dasha_ashtottari: 'Ashtottari dasha',
  vedika_lalkitab_remedies: 'Lal Kitab remedies',
  vedika_spiritual_mantra: 'Mantra suggestion',
  vedika_spiritual_deity: 'Deity guidance',
  vedika_health_ayurvedic: 'Ayurvedic wellness profile',
  vedika_daily_bundle: 'Daily bundle',
  vedika_numerology_complete: 'Complete numerology',
  vastu_reference: 'Vastu reference tables',
  vastu_audit_floor_plan: 'Audit a floor plan',
  vastu_room_placement: 'Room placement',
  vastu_mandala_project: 'Project the Vastu mandala',
  vastu_generate_plan: 'Generate a floor plan',
  vastu_declination: 'Magnetic declination estimate',
  vastu_operation: 'Run a Vastu operation',
  vastu_job_submit: 'Submit a Vastu job',
  vastu_job_status: 'Vastu job status',
  vastu_job_results: 'Vastu job results',
  vastu_job_cancel: 'Cancel a Vastu job',
  vastu_job_artifact: 'Vastu job file',
};

type Register = (name: string, ...rest: unknown[]) => unknown;

/** Give every tool `server` registers from now on its title and hints. */
export function annotateTools(server: McpServer): void {
  const target = server as unknown as Record<'tool' | 'registerTool', Register>;
  for (const method of ['tool', 'registerTool'] as const) {
    const original = target[method];
    if (typeof original !== 'function') continue;
    target[method] = (name: string, ...rest: unknown[]) => {
      const hints = TOOL_ANNOTATIONS[name];
      if (hints === undefined) throw new Error(`tool ${name} has no entry in TOOL_ANNOTATIONS`);
      const title = TOOL_TITLES[name];
      if (title === undefined) throw new Error(`tool ${name} has no entry in TOOL_TITLES`);
      const registered = original.call(server, name, ...rest) as { title?: string; annotations?: Record<string, unknown> } | undefined;
      if (registered !== null && typeof registered === 'object') {
        registered.title = title;
        registered.annotations = { ...registered.annotations, ...hints, title };
      }
      return registered;
    };
  }
}

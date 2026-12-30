/** What an agent can do about a refused request, by the API's code. */
const INPUT_MESSAGES: Readonly<Record<string, string>> = {
  IMAGE_INPUT_REQUIRES_PRO_ULTRA: 'The photos were refused. Leave speed out, or remove the images. You were not charged.',
  IMAGE_INPUT_TOO_MANY: 'Send at most 600 images per request.',
  IMAGE_INPUT_TOO_LARGE: 'Each image must be 10 MB or smaller as base64.',
  IMAGE_INPUT_UNSUPPORTED_TYPE: 'Images must be JPEG, PNG, WebP or GIF. For a HEIC/HEIF photo, send a JPEG or PNG.',
  IMAGE_INPUT_INVALID: 'Each image must be valid base64 matching its data URL type (data:image/jpeg;base64,...).',
  IMAGE_INPUT_INVALID_URL: 'Image URLs must be public https URLs.',
  ATTACHMENT_INPUT_REQUIRES_PRO_ULTRA: 'The files were refused. Leave speed out, or remove the attachments. You were not charged.',
  ATTACHMENT_INPUT_TOO_LONG: 'The files are longer than one question can hold (1,000,000 tokens). Send fewer or shorter files.',
  ATTACHMENT_INPUT_UNSUPPORTED_TYPE: 'Files must be PDF, plain text, CSV, Markdown or JSON.',
  ATTACHMENT_INPUT_UNREADABLE: 'A PDF could not be read. It may be damaged, protected by a password or longer than 600 pages. Save it again as a PDF, or send its text.',
  ATTACHMENT_INPUT_INVALID: 'Each file needs its mediaType and data (base64 for a PDF, the text itself for a text file), or a url to a PDF.',
  ATTACHMENT_INPUT_INVALID_URL: 'A document link must be a public https URL.',
  ATTACHMENT_INPUT_REJECTED: 'The model did not accept a picture or file of this request. Check picture size, PDF pages and passwords, and that links open for anyone. You were not charged.',
  INVALID_SHOW: 'show takes only "chart", "art", "card", "file" and "questions".',
  INVALID_EFFORT: 'effort takes only "low", "medium", "high", "xhigh" or "max".',
  INVALID_MODEL: 'model takes "pro-ultra" or "pro-ultra-max". You were not charged.',
  INVALID_THINKING: 'thinking takes {"type": "adaptive"} or {"type": "disabled"}, and it can be off only on "pro-ultra" with effort "high" or lower. You were not charged.',
  CONTROL_UNSUPPORTED_FOR_TIER: 'The model does not take that setting. Remove it and ask again. You were not charged.',
};

export class VedikaApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: unknown,
  ) {
    super(VedikaApiError.buildMessage(status, body));
    this.name = 'VedikaApiError';
  }

  // Upstream text can contain credentials or internal paths. Only a fixed set
  // of error codes and bounded numeric hints are ever turned into text for a
  // model; nothing else from the response body is echoed.
  private static fields(body: unknown): Record<string, unknown> {
    return typeof body === 'object' && body !== null && !Array.isArray(body)
      ? body as Record<string, unknown> : {};
  }

  private static usd(value: unknown): string | undefined {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1e9
      ? `$${Number(value.toFixed(4))}` : undefined;
  }

  private static seconds(value: unknown): number | undefined {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 86400
      ? value : undefined;
  }

  private static walletHint(fields: Record<string, unknown>): string {
    const wallet = VedikaApiError.fields(fields.wallet);
    const required = VedikaApiError.usd(wallet.required);
    const available = VedikaApiError.usd(wallet.available);
    const deficit = VedikaApiError.usd(wallet.deficit);
    const parts = [
      required && `required ${required}`,
      available && `available ${available}`,
      deficit && `deficit ${deficit}`,
    ].filter(Boolean);
    return parts.length > 0 ? ` (${parts.join(', ')})` : '';
  }

  private static buildMessage(status: number, body: unknown): string {
    const fields = VedikaApiError.fields(body);
    const code = fields.code;
    switch (status) {
      case 400: {
        // Fixed text per known code; nothing from the response body is echoed.
        const known = typeof code === 'string' && Object.hasOwn(INPUT_MESSAGES, code) ? INPUT_MESSAGES[code] : undefined;
        return known === undefined
          ? 'Invalid request. Check the tool input against its schema.'
          : `${code}: ${known}`;
      }
      case 422:
        return 'Invalid request. Check the tool input against its schema.';
      case 401:
        return 'Invalid API key. Check your Vedika API key configuration.';
      case 402:
        if (code === 'SUBSCRIPTION_EXPIRED') {
          return 'Subscription expired. Renew at https://vedika.io/dashboard';
        }
        if (typeof code === 'string' && code.startsWith('INSUFFICIENT_BALANCE')) {
          return `Insufficient wallet balance${VedikaApiError.walletHint(fields)}. Add funds at https://vedika.io/dashboard. Do not retry until the wallet is topped up.`;
        }
        return 'Payment required. Check your wallet and subscription at https://vedika.io/dashboard';
      case 403:
        if (code === 'CROSS_CHAT_MEMORY_OFF') {
          return 'Cross-chat memory is off for this key. Turn it on in the dashboard, under AI defaults: https://vedika.io/dashboard';
        }
        return 'Access denied. Check your subscription and endpoint access.';
      case 404:
        if (code === 'MEMORY_NOT_FOUND') return 'Nothing is saved for this memoryUserId.';
        return 'Endpoint not found. Check the tool and API configuration.';
      case 429: {
        // The body `code` says which limiter refused. The rate-limit headers
        // describe only the per-minute limiter, so they are never consulted.
        const seconds = VedikaApiError.seconds(fields.retryAfter);
        const hint = seconds === undefined ? '' : ` Retry after ${seconds}s.`;
        if (code === 'DAILY_LIMIT_EXCEEDED') {
          return 'Daily call limit reached. Do not retry until the limit resets; upgrade at https://vedika.io/pricing for a higher limit.';
        }
        return `Rate limited.${hint}`;
      }
      case 503:
        if (code === 'ATTACHMENT_INPUT_READER_BUSY' || code === 'ATTACHMENT_INPUT_UNAVAILABLE') {
          return 'The file reader is busy. You were not charged. Send the same request again in a moment.';
        }
        return 'Vedika API error (503). Try again later.';
      default:
        return Number.isInteger(status) && status >= 100 && status <= 599
          ? `Vedika API error (${status}). Try again later.`
          : 'Vedika API request failed. Try again later.';
    }
  }

  toMcpError(): { content: Array<{ type: 'text'; text: string }>; isError: true } {
    return {
      content: [{ type: 'text' as const, text: this.message }],
      isError: true,
    };
  }
}

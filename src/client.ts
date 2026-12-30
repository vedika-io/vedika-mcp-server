import { randomUUID } from 'node:crypto';
import { VedikaApiError } from './errors.js';
import { SafeToolInputError } from './tool-wrapper.js';
import { toolHeaders } from './tool-context.js';
import { MCP_SERVER_USER_AGENT } from './version.js';

const PUBLIC_API_ORIGIN = 'https://api.vedika.io';
// The sandbox is served from the same origin under /sandbox, so credentials
// still only ever go to the canonical API host.
const SANDBOX_API_BASE = `${PUBLIC_API_ORIGIN}/sandbox`;

export function resolveVedikaBaseUrl(configured: string | undefined): string {
  const raw = configured?.trim() || PUBLIC_API_ORIGIN;
  const failure = () => new Error(
    `VEDIKA_BASE_URL must be exactly ${PUBLIC_API_ORIGIN} (or ${SANDBOX_API_BASE} for the sandbox)`,
  );
  let url: URL;

  try {
    url = new URL(raw);
  } catch {
    throw failure();
  }

  if (
    url.origin !== PUBLIC_API_ORIGIN
    || url.search !== ''
    || url.hash !== ''
    || url.username !== ''
    || url.password !== ''
  ) {
    throw failure();
  }

  if (url.pathname === '/') return PUBLIC_API_ORIGIN;
  if (url.pathname === '/sandbox' || url.pathname === '/sandbox/') return SANDBOX_API_BASE;
  throw failure();
}

/** How long a caller waits for one unstreamed answer of the AI chat: the API may take 110 s. */
export const AI_CHAT_TIMEOUT_MS = 120_000;

// Vastu scan operations carry their identity in the body and refuse any retry header.
const VASTU_SCAN_PATH = /^\/v2\/(astrology\/)?vastu\/scans\/(save|retrieve|list|delete|timelapse)$/;

/**
 * The Idempotency-Key for one call. Its own retries repeat it, so a paid call is charged once.
 * A key already in the body is repeated in the header, because the two must not differ.
 */
function retryKeyFor(path: string, body?: Record<string, unknown>): string | undefined {
  if (VASTU_SCAN_PATH.test(path.split('?')[0]!)) return undefined;
  const own = body?.['idempotencyKey'] ?? body?.['idempotency_key'];
  if (typeof own === 'string' && own.trim()) return /^[\x20-\x7e]+$/.test(own) ? own : undefined;
  return randomUUID();
}

type ApiFetch = (url: string, init: RequestInit) => Promise<Response>;

export class VedikaApiClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  /** How a call leaves: the global fetch, or the host's own way to the API. */
  private readonly send: ApiFetch;

  /**
   * With no argument the key and base URL come from the environment (stdio server).
   * A host that serves many callers (the remote gateway Worker) passes the caller's own
   * key here, so no process-wide state is read or shared. The base URL is still only the
   * canonical API origin: `resolveVedikaBaseUrl` runs on whatever is given.
   */
  constructor(options?: { apiKey: string; baseUrl?: string; fetch?: ApiFetch }) {
    const apiKey = options ? options.apiKey : process.env['VEDIKA_API_KEY'];
    if (!apiKey) {
      throw new Error(
        'VEDIKA_API_KEY environment variable is required.\n' +
        'Get your API key at https://vedika.io/pricing\n' +
        'Then set it: export VEDIKA_API_KEY=vk_live_your_key_here'
      );
    }
    this.apiKey = apiKey;
    this.send = options?.fetch ?? ((url, init) => fetch(url, init));
    this.baseUrl = resolveVedikaBaseUrl(options ? options.baseUrl : process.env['VEDIKA_BASE_URL']);
  }

  async post<T = unknown>(path: string, body: Record<string, unknown>, timeoutMs = 30_000, idempotencyKey?: string): Promise<T> {
    const needsKey = /^\/v2\/(astrology\/)?vastu\/(assessments\/batch|plan\/instant-report)$/.test(path);
    if ((needsKey || idempotencyKey !== undefined) &&
        (!idempotencyKey || idempotencyKey !== idempotencyKey.trim() || !/^[\x20-\x7e]{1,200}$/.test(idempotencyKey))) {
      throw new SafeToolInputError('Send an Idempotency-Key of 1 to 200 printable ASCII characters without surrounding spaces and retain it for retries');
    }
    return this.requestWithRetry<T>('POST', path, { body, timeoutMs, idempotencyKey });
  }

  async put<T = unknown>(path: string, body: Record<string, unknown>, timeoutMs = 15_000): Promise<T> {
    return this.requestWithRetry<T>('PUT', path, { body, timeoutMs });
  }

  async get<T = unknown>(path: string, params?: Record<string, string>, timeoutMs = 15_000): Promise<T> {
    return this.requestWithRetry<T>('GET', path, { params, timeoutMs });
  }

  /**
   * A multipart upload whose reply is either audio or JSON. It is sent once.
   */
  async postForm(path: string, form: FormData, timeoutMs = 90_000): Promise<
    | { kind: 'audio'; bytes: Uint8Array; mimeType: string; costUsd: string | null }
    | { kind: 'json'; data: unknown }
  > {
    // fetch writes the multipart Content-Type (with its boundary) itself.
    const { 'Content-Type': _json, ...headers } = this.headers(undefined);
    const res = await this.send(`${this.baseUrl}${path}`, {
      method: 'POST', headers: { ...headers, 'Idempotency-Key': randomUUID() }, body: form,
      redirect: 'manual', signal: AbortSignal.timeout(timeoutMs),
    });
    const mimeType = (res.headers.get('content-type') ?? '').split(';')[0]!.trim();
    if (res.ok && mimeType.startsWith('audio/')) {
      return {
        kind: 'audio', mimeType, bytes: new Uint8Array(await res.arrayBuffer()),
        costUsd: res.headers.get('x-vedika-voice-cost'),
      };
    }
    let data: unknown;
    try {
      data = await res.json();
    } catch {
      if (!res.ok) throw new VedikaApiError(res.status, {});
      throw new Error(`Vedika API returned a response that is not JSON (HTTP ${res.status}). Try again later.`);
    }
    if (!res.ok) throw new VedikaApiError(res.status, data);
    return { kind: 'json', data };
  }

  async delete<T = unknown>(path: string, timeoutMs = 15_000): Promise<T> {
    return this.requestWithRetry<T>('DELETE', path, { timeoutMs });
  }

  private async requestWithRetry<T>(
    method: string,
    path: string,
    opts: { body?: Record<string, unknown>; params?: Record<string, string>; timeoutMs: number; idempotencyKey?: string },
  ): Promise<T> {
    // Every method is retried once: the retry carries the same Idempotency-Key.
    const maxRetries = 1;
    const retryKey = opts.idempotencyKey ?? retryKeyFor(path, opts.body);
    let lastError: unknown;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await this.doRequest<T>(method, path, opts, retryKey);
      } catch (err) {
        lastError = err;
        if (err instanceof VedikaApiError) {
          // Only retry on 5xx server errors, not 4xx client errors
          if (err.status < 500) throw err;
        }
        if (err instanceof Error && err.name === 'AbortError') {
          // Don't retry timeouts on AI chat (already long)
          if (opts.timeoutMs >= 60_000) throw err;
        }
        if (attempt < maxRetries) {
          await new Promise(r => setTimeout(r, 1000 * (attempt + 1)));
        }
      }
    }
    throw lastError;
  }

  private async doRequest<T>(
    method: string,
    path: string,
    opts: { body?: Record<string, unknown>; params?: Record<string, string>; timeoutMs: number; idempotencyKey?: string },
    retryKey: string | undefined,
  ): Promise<T> {
    let url: string;
    if (method === 'GET' && opts.params) {
      const u = new URL(`${this.baseUrl}${path}`);
      for (const [k, v] of Object.entries(opts.params)) {
        if (v !== undefined && v !== '') u.searchParams.set(k, v);
      }
      url = u.toString();
    } else {
      url = `${this.baseUrl}${path}`;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts.timeoutMs);

    try {
      const fetchOpts: RequestInit = {
        method,
        // x-request-id repeats only the caller's own key.
        headers: { ...this.headers(opts.idempotencyKey), ...(retryKey === undefined ? {} : { 'Idempotency-Key': retryKey }) },
        redirect: 'manual',
        signal: controller.signal,
      };
      if (opts.body) fetchOpts.body = JSON.stringify(opts.body);

      const res = await this.send(url, fetchOpts);
      // An empty body (204, a bodiless DELETE) is an empty result. A body that is
      // there but is not JSON is a failure on a 2xx: a proxy or CDN error page must
      // never reach the model as an empty success. The upstream text is not echoed.
      let text = '';
      try {
        text = await res.text();
      } catch (readErr) {
        if (res.ok) throw readErr;
      }
      let data: unknown = {};
      let parsed = true;
      if (text.trim() !== '') {
        try {
          data = JSON.parse(text);
        } catch {
          parsed = false;
        }
      }
      if (!res.ok) throw new VedikaApiError(res.status, parsed ? data : {});
      if (!parsed) {
        throw new Error(`Vedika API returned a response that is not JSON (HTTP ${res.status}). Try again later.`);
      }
      return data as T;
    } catch (err) {
      if (err instanceof VedikaApiError) throw err;
      if (err instanceof Error && err.name === 'AbortError') {
        const timeoutError = new Error(`Request timed out after ${opts.timeoutMs / 1000}s — ${path}`);
        timeoutError.name = 'AbortError';
        throw timeoutError;
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  private headers(requestId: string | undefined): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.apiKey}`,
      ...(requestId === undefined ? {} : { 'x-request-id': requestId }),
      'User-Agent': MCP_SERVER_USER_AGENT,
      ...toolHeaders(),
    };
  }
}

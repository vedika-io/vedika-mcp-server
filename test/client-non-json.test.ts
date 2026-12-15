import assert from 'node:assert/strict';
import test from 'node:test';

import { VedikaApiClient } from '../src/client.js';
import { VedikaApiError } from '../src/errors.js';

// NEW-AUDIT-D1-21-1: doRequest turned any unreadable body into {}, so a 200 that
// carried an HTML error page (a proxy, a CDN, a captive portal) reached the model as
// an empty successful result.

const HTML = '<html><body>Bad gateway secret-internal-host.example</body></html>';

function clientReplying(t: test.TestContext, respond: () => Response): { client: VedikaApiClient; calls: () => number } {
  const originalEnv = { ...process.env };
  process.env['VEDIKA_API_KEY'] = 'dummy-test-key';
  delete process.env['VEDIKA_BASE_URL'];
  t.after(() => { process.env = originalEnv; });
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => { calls += 1; return respond(); });
  return { client: new VedikaApiClient(), calls: () => calls };
}

test('a 200 whose body is HTML throws instead of returning {}', async (t) => {
  const { client } = clientReplying(t, () => new Response(HTML, { status: 200, headers: { 'content-type': 'text/html' } }));
  await assert.rejects(client.get('/v2/astrology/panchang'), (err: unknown) => {
    assert.ok(err instanceof Error);
    assert.ok(!(err instanceof VedikaApiError) || err.status === 200);
    assert.ok(!err.message.includes('secret-internal-host'), 'the upstream body must not be echoed');
    assert.match(err.message, /not JSON/i);
    return true;
  });
});

test('a 200 whose JSON is cut short throws', async (t) => {
  const { client } = clientReplying(t, () => new Response('{"data": {"a":', { status: 200 }));
  await assert.rejects(client.post('/v2/astrology/kundli', {}), /not JSON/i);
});

test('a billed POST with no key is attempted once when the 200 is not JSON', async (t) => {
  const { client, calls } = clientReplying(t, () => new Response(HTML, { status: 200 }));
  await assert.rejects(client.post('/v2/astrology/kundli', {}));
  assert.equal(calls(), 1, 'a retry could charge twice');
});

test('an empty 200 and a 204 still resolve to an empty object', async (t) => {
  const empty = clientReplying(t, () => new Response('', { status: 200 }));
  assert.deepEqual(await empty.client.get('/v2/ping'), {});
  const none = clientReplying(t, () => new Response(null, { status: 204 }));
  assert.deepEqual(await none.client.delete('/v2/vastu/jobs/abc'), {});
});

test('a JSON 200 is returned unchanged', async (t) => {
  const { client } = clientReplying(t, () => new Response('{"ok":true,"n":[1,2]}', { status: 200 }));
  assert.deepEqual(await client.get('/v2/ping'), { ok: true, n: [1, 2] });
});

test('a non-JSON error status is still a VedikaApiError with that status', async (t) => {
  const { client } = clientReplying(t, () => new Response(HTML, { status: 502 }));
  await assert.rejects(client.post('/v2/astrology/kundli', {}), (err: unknown) => {
    assert.ok(err instanceof VedikaApiError);
    assert.equal(err.status, 502);
    return true;
  });
});

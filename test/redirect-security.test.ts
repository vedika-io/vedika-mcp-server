import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

import { VedikaApiClient } from '../src/client.js';
import { VedikaApiError } from '../src/errors.js';

test('no call of the client follows a redirect with the key, the voice upload included', async () => {
  const received: string[] = [];
  const destination = createServer((req, res) => {
    received.push(`${req.method} ${String(req.headers['x-api-key'])}`);
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end('{}');
  });
  await new Promise<void>(resolve => destination.listen(0, '127.0.0.1', resolve));
  const asked: string[] = [];
  const origin = createServer((req, res) => {
    asked.push(String(req.method));
    req.resume();
    res.writeHead(307, { location: `http://127.0.0.1:${(destination.address() as AddressInfo).port}/taken` });
    res.end();
  });
  await new Promise<void>(resolve => origin.listen(0, '127.0.0.1', resolve));
  const client = new VedikaApiClient({
    apiKey: 'dummy-test-key',
    fetch: (url, init) => fetch(url.replace('https://api.vedika.io', `http://127.0.0.1:${(origin.address() as AddressInfo).port}`), init),
  });
  const upload = new FormData();
  upload.append('audio', new Blob([new Uint8Array(4)], { type: 'audio/wav' }), 'a.wav');
  try {
    for (const call of [
      () => client.get('/v2/astrology/panchang'),
      () => client.post('/v2/astrology/kundli', {}),
      () => client.put('/v2/astrology/kundli', {}),
      () => client.delete('/v2/vastu/jobs/abc'),
      () => client.postForm('/v1/voice/turn', upload),
    ]) {
      await assert.rejects(call(), (error: unknown) => error instanceof VedikaApiError && error.status === 307);
    }
    assert.deepEqual(asked, ['GET', 'POST', 'PUT', 'DELETE', 'POST']);
    assert.deepEqual(received, [], 'a redirect took the key to another address');
  } finally {
    origin.closeAllConnections();
    destination.closeAllConnections();
    await Promise.all([origin, destination].map(server => new Promise<void>(resolve => server.close(() => resolve()))));
  }
});

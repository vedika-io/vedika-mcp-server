// The remote gateway Worker runs these same tools. Cloudflare refuses a Worker that makes a random value while its
// files load (code 10021), and only a real upload says so: on 9 Dec 2026 a randomUUID() at the top of tool-context.ts
// made the gateway impossible to deploy while every test was green.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { syncBuiltinESMExports } from 'node:module';
import test from 'node:test';

test('loading the tools makes no random value', async (t) => {
  const calls: string[] = [];
  const watch = (target: object, name: string) => {
    const real = Reflect.get(target, name) as (...args: unknown[]) => unknown;
    t.mock.method(target as Record<string, (...args: unknown[]) => unknown>, name, function (this: unknown, ...args: unknown[]) {
      calls.push(name);
      return real.apply(this, args);
    });
  };
  for (const name of ['randomUUID', 'randomBytes', 'randomInt', 'randomFillSync']) watch(crypto, name);
  watch(globalThis.crypto, 'randomUUID');
  watch(globalThis.crypto, 'getRandomValues');
  syncBuiltinESMExports(); // so `import { randomUUID } from 'node:crypto'` gets the watched one too
  t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports(); });

  await import('../src/tools/index.js');
  assert.deepEqual(calls, []);

  const { randomUUID } = await import('node:crypto');
  randomUUID();
  assert.deepEqual(calls, ['randomUUID'], 'the watch sees a named import');
});

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { MCP_SERVER_VERSION } from '../src/version.js';

const readJson = (name: string) => JSON.parse(readFileSync(new URL(`../${name}`, import.meta.url), 'utf8'));

test('registry discovery identifies the exact published package and runtime version', () => {
  const manifest = readJson('package.json');
  const lock = readJson('package-lock.json');
  const server = readJson('server.json');
  assert.equal(server.$schema, 'https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json');
  assert.equal(server.name, 'io.vedika/vedika-mcp-server');
  assert.equal(manifest.mcpName, server.name);
  assert.equal(server.version, manifest.version);
  assert.equal(MCP_SERVER_VERSION, manifest.version);
  assert.equal(lock.version, manifest.version);
  assert.equal(lock.packages[''].version, manifest.version);
  assert.ok(manifest.files.includes('server.json'));
  assert.equal(server.packages.length, 1);
  assert.equal(server.packages[0].registryType, 'npm');
  assert.equal(server.packages[0].identifier, manifest.name);
  assert.equal(server.packages[0].version, manifest.version);
  assert.deepEqual(server.packages[0].transport, { type: 'stdio' });
  assert.deepEqual(server.repository, {
    url: 'https://github.com/vedika-io/vedika-mcp-server', source: 'github',
  });
});

test('discovery requests credentials privately without embedding a value or changing the API origin', () => {
  const server = readJson('server.json');
  const variables = server.packages[0].environmentVariables;
  assert.equal(variables.length, 1);
  assert.equal(variables[0].name, 'VEDIKA_API_KEY');
  assert.equal(variables[0].isRequired, true);
  assert.equal(variables[0].isSecret, true);
  assert.equal(variables[0].value, undefined);
  assert.equal(variables[0].default, undefined);
  assert.equal(variables[0].placeholder, undefined);
  assert.deepEqual(server.remotes, [{ type: 'streamable-http', url: 'https://mcp.vedika.io/mcp/apps' }]);
  assert.equal(server.packages[0].packageArguments, undefined);
});


test('AI tool guidance does not advertise a fixed numerical response-time range', () => {
  const source = readFileSync(new URL('../src/tools/ai-chat.ts', import.meta.url), 'utf8');
  const latencyRange = /\b\d+(?:\.\d+)?\s*[-–]\s*\d+(?:\.\d+)?\s*(?:s\b|seconds?\b)/i;
  assert.equal(latencyRange.test(source), false);
  assert.equal(latencyRange.test('Responses take 5-90 seconds'), true);
  assert.equal(latencyRange.test('Response time depends on the selected tier'), false);
});


test('AI discovery copy states conditional coverage and directs users to current billing terms', () => {
  const source = readFileSync(new URL('../src/tools/ai-chat.ts', import.meta.url), 'utf8');
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const unsupported = /precision-validated|anti-hallucination validated|30 (?:supported )?languages|\$0\.008-0\.05/i;
  assert.equal(unsupported.test(source), false);
  const toolRow = readme.split('\n').find(line => line.startsWith('| `vedika_ai_chat` |'));
  assert.ok(toolRow);
  assert.equal(unsupported.test(toolRow), false);
  assert.ok(source.includes('https://vedika.io/pricing'));
  assert.ok(toolRow.includes('https://vedika.io/pricing'));
  assert.equal(unsupported.test('precision-validated chart computation (30 languages)'), true);
});

// The newest version on npm. Change it together with the README when npm has a newer one.
const NPM_VERSION = '2.2.1';
test('README install examples pin a version npm has', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const pins = [...readme.matchAll(/@vedika-io\/mcp-server@(\d+\.\d+\.\d+)/g)].map((m) => m[1]);
  assert.ok(pins.length >= 4, 'expected the install examples to pin a version');
  assert.deepEqual([...new Set(pins)], [NPM_VERSION]);
  assert.ok(readme.includes(`pin \`@${NPM_VERSION}\``));
  assert.ok(readme.includes(`newest version is ${NPM_VERSION}.`));
});

// The public copy of this folder has no website beside it, so the check is skipped there.
const website = new URL('../../../web/vedika-public/', import.meta.url);
test('README plan table shows the rate limit each plan has', { skip: !existsSync(website) }, () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const { plans } = JSON.parse(readFileSync(new URL('js/catalog/plan-perks.json', website), 'utf8')) as { plans: { id: string; displayFeatures: string[] }[] };
  for (const id of ['starter', 'professional', 'business', 'enterprise']) {
    const limit = plans.find((plan) => plan.id === id)!.displayFeatures.map((line) => /^([\d,]+) requests\/minute$/.exec(line)?.[1]).find(Boolean);
    const row = readme.split('\n').find((line) => line.toLowerCase().startsWith(`| ${id} |`));
    assert.ok(limit && row, `${id} is in the plan list and in the table`);
    assert.ok(row.endsWith(`| ${limit} requests a minute |`), `${id}: the table says "${row}", the plan has ${limit}`);
  }
});

test('CHANGELOG is one list, newest first, and starts at the package version', () => {
  const manifest = readJson('package.json');
  const log = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
  assert.equal(/^# \d/m.test(log), false, 'old "# 2.0.x" style headings must not return');
  const versions = [...log.matchAll(/^## \[(\d+)\.(\d+)\.(\d+)\]/gm)].map((m) => [Number(m[1]), Number(m[2]), Number(m[3])]);
  assert.equal(versions[0]!.join('.'), manifest.version);
  for (let i = 1; i < versions.length; i++) {
    const [a, b] = [versions[i - 1]!, versions[i]!];
    assert.ok(a[0]! > b[0]! || (a[0] === b[0] && (a[1]! > b[1]! || (a[1] === b[1] && a[2]! > b[2]!))), `${a.join('.')} must be above ${b.join('.')}`);
  }
});

test('the AI chat tool tells an agent to ask the user and call again on the same conversation', () => {
  const source = readFileSync(new URL('../src/tools/ai-chat.ts', import.meta.url), 'utf8');
  assert.ok(source.includes('If the answer lists questions for the user, ask the user, then call again with the same conversationId'));
});

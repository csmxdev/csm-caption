import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { test } from 'node:test';
import worker from './worker.js';

const project = 'caption-test';
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'caption-test-key', alg: 'RS256', use: 'sig' };
function token() {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const head = encode({ alg: 'RS256', kid: jwk.kid });
  const claim = encode({
    aud: project, iss: `https://securetoken.google.com/${project}`, sub: 'user-1',
    email: 'user@example.com', email_verified: true, exp: now + 300, iat: now,
    firebase: { sign_in_provider: 'google.com' },
  });
  return `${head}.${claim}.${sign('RSA-SHA256', Buffer.from(`${head}.${claim}`), privateKey).toString('base64url')}`;
}

function makeEnv(onGemini, onAi = async () => ({ segments: [] })) {
  const users = {};
  const calls = { gemini: [], ai: [] };
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.includes('/service_accounts/v1/jwk/')) return Response.json({ keys: [jwk] });
    if (url.startsWith('https://db.example/')) {
      const path = new URL(url).pathname.replace(/^\/|\.json$/g, '');
      const current = users[path];
      if ((init.method || 'GET') === 'GET') return new Response(JSON.stringify(current ?? null), { headers: { etag: '"v1"' } });
      if (init.method === 'PUT') {
        users[path] = JSON.parse(init.body);
        return Response.json({ ok: true });
      }
    }
    if (url.includes('generativelanguage.googleapis.com')) {
      const key = new Headers(init.headers).get('x-goog-api-key');
      const body = JSON.parse(init.body);
      calls.gemini.push({ key, model: body.model });
      return Response.json(onGemini(body));
    }
    throw new Error(`Unexpected fetch: ${url}`);
  };
  return {
    calls,
    users,
    env: {
      FIREBASE_PROJECT_ID: project,
      DB_URL: 'https://db.example',
      DB_SECRET: 'test-secret',
      GEMINI_KEYS: 'key-one\nkey-two',
      AI: { run: async (...args) => { calls.ai.push(args); return onAi(...args); } },
    },
  };
}

async function request(env, engine, server = '2') {
  return worker.fetch(new Request('https://caption.example/api/transcribe', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token()}`,
      'content-type': 'application/octet-stream',
      'x-engine': engine,
      ...(server ? { 'x-server': server } : {}),
      'x-lang': 'en',
    },
    body: new Uint8Array([1, 2, 3]),
  }), env);
}

test('selected Gemini server exclusively uses its configured API key', async () => {
  const { env, calls } = makeEnv((body) => ({
    steps: [{ type: 'model_output', content: body.model.includes('transcribe')
      ? [{ text: '', annotations: [{ type: 'word_info', text: 'hello', start_offset: '0', end_offset: '0.5' }] }]
      : [{ text: '["hello"]' }] }],
  }));
  const response = await request(env, 'gemini');
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.server, 2);
  assert.equal(data.engine, 'Gemini');
  assert.deepEqual(calls.gemini.map((call) => call.key), ['key-two', 'key-two']);
  assert.ok(data.log.some((line) => line.includes('Gemini Server 2')));
});

test('unconfigured Gemini server is rejected without charging a credit', async () => {
  const { env, calls, users } = makeEnv(() => ({ steps: [] }));
  const response = await request(env, 'gemini', '3');

  assert.equal(response.status, 400);
  assert.equal(calls.gemini.length, 0);
  assert.equal(users['users/user-1'].credits, 20);
});

test('selected Worker server is echoed and used without invoking Gemini', async () => {
  const { env, calls } = makeEnv(() => ({ steps: [] }), async () => ({
    segments: [{ words: [{ word: 'hello', start: 0, end: 0.5 }] }],
  }));
  const response = await request(env, 'worker');
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.server, 2);
  assert.equal(data.engine, 'Worker AI');
  assert.equal(calls.gemini.length, 0);
  assert.ok(calls.ai.some(([model]) => model.includes('whisper-large-v3-turbo')));
});

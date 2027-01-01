import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { deflateRawSync } from 'node:zlib';
import worker from './worker.js';

const project = 'caption-test';
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'caption-test-key', alg: 'RS256', use: 'sig' };
const csmCode = await readFile(new URL('../www/csm-template.js', import.meta.url), 'utf8');
const presetCode = await readFile(new URL('../www/templates.js', import.meta.url), 'utf8');
const csmContext = {};
runInNewContext(`${csmCode}\nglobalThis.csmTest = { csmCreateZip, csmPackageFiles, csmReadZip, csmRenderMarkup, csmRenderDocument, csmSafeCss, zipCrc32 };`, Object.assign(csmContext, {
  ArrayBuffer, Blob, DecompressionStream, Response, TextDecoder, TextEncoder, Uint8Array, atob, btoa,
}));
const csm = csmContext.csmTest;
const presetContext = {};
runInNewContext(`${presetCode}\nglobalThis.premiumTemplates = STARTER_TEMPLATES.filter((template) => template.category === 'premium');`, presetContext);
function deflatedZip(files) {
  const local = [], central = [];
  let offset = 0;
  for (const [name, value] of Object.entries(files)) {
    const filename = Buffer.from(name), content = Buffer.from(value);
    const compressed = deflateRawSync(content), crc = csm.zipCrc32(new Uint8Array(content));
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); localHeader.writeUInt16LE(20, 4); localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(8, 8); localHeader.writeUInt32LE(crc, 14); localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(content.length, 22); localHeader.writeUInt16LE(filename.length, 26);
    local.push(localHeader, filename, compressed);
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); centralHeader.writeUInt16LE(20, 4); centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8); centralHeader.writeUInt16LE(8, 10); centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20); centralHeader.writeUInt32LE(content.length, 24);
    centralHeader.writeUInt16LE(filename.length, 28); centralHeader.writeUInt32LE(offset, 42);
    central.push(centralHeader, filename);
    offset += localHeader.length + filename.length + compressed.length;
  }
  const centralDirectory = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(centralDirectory.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, centralDirectory, end]);
}
function token(email = 'user@example.com', sub = 'user-1') {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const head = encode({ alg: 'RS256', kid: jwk.kid });
  const claim = encode({
    aud: project, iss: `https://securetoken.google.com/${project}`, sub,
    email, email_verified: true, exp: now + 300, iat: now,
    firebase: { sign_in_provider: 'google.com' },
  });
  return `${head}.${claim}.${sign('RSA-SHA256', Buffer.from(`${head}.${claim}`), privateKey).toString('base64url')}`;
}

function makeEnv(onGemini, onAi = async () => ({ segments: [] })) {
  const users = {};
  const calls = { gemini: [], ai: [], cloudinary: [] };
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.includes('/service_accounts/v1/jwk/')) return Response.json({ keys: [jwk] });
    if (url.includes('api.cloudinary.com')) {
      calls.cloudinary.push({ url, method: init.method || 'GET', body: init.body });
      if (url.includes('/resources/')) {
        const publicId = new URL(url).pathname.split('/resources/')[1].split('/').slice(3).join('/');
        return Response.json({ bytes: 100, secure_url: `https://media.example/${publicId}` });
      }
      return Response.json({ result: 'ok' });
    }
    if (url.startsWith('https://db.example/')) {
      const path = new URL(url).pathname.replace(/^\/|\.json$/g, '');
      const method = init.method || 'GET';
      const current = Object.hasOwn(users, path) ? users[path] : (() => {
        const prefix = `${path}/`, children = Object.entries(users).filter(([key]) => key.startsWith(prefix));
        if (!children.length) return null;
        const node = {};
        for (const [key, value] of children) {
          const rest = key.slice(prefix.length).split('/');
          let cursor = node;
          while (rest.length > 1) cursor = cursor[rest.shift()] ||= {};
          cursor[rest[0]] = value;
        }
        return node;
      })();
      if (method === 'GET') return new Response(JSON.stringify(current), { headers: { etag: '"v1"' } });
      if (init.method === 'PUT') {
        users[path] = JSON.parse(init.body);
        return Response.json({ ok: true });
      }
      if (method === 'PATCH') {
        users[path] = { ...(users[path] || {}), ...JSON.parse(init.body) };
        return Response.json({ ok: true });
      }
      if (method === 'DELETE') {
        delete users[path];
        for (const key of Object.keys(users)) if (key.startsWith(`${path}/`)) delete users[key];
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
      TEMPLATE_PUBLISH_LIMIT: { limit: async () => ({ success: true }) },
      TEMPLATE_REPORT_LIMIT: { limit: async () => ({ success: true }) },
      BUG_REPORT_LIMIT: { limit: async () => ({ success: true }) },
    },
  };
}

test('premium caption pack includes 20 distinct built-in presets', () => {
  const templates = presetContext.premiumTemplates;
  assert.equal(templates.length, 20);
  assert.equal(new Set(templates.map((template) => template.id)).size, 20);
  assert.ok(templates.every((template) => template.name && template.description && template.style?.template));
});

async function request(env, path, { engine, server = '2', email, sub, lang = 'en', method = 'POST', body } = {}) {
  const headers = {
      authorization: `Bearer ${token(email, sub)}`,
      'content-type': path === '/api/transcribe' ? 'application/octet-stream' : 'application/json',
      ...(engine ? { 'x-engine': engine } : {}),
      ...(server ? { 'x-server': server } : {}),
      'x-lang': lang,
  };
  const init = { method, headers };
  if (method !== 'GET') init.body = body || new Uint8Array([1, 2, 3]);
  return worker.fetch(new Request(`https://caption.example${path}`, init), env);
}

test('selected Gemini server exclusively uses its configured API key', async () => {
  const { env, calls } = makeEnv((body) => ({
    steps: [{ type: 'model_output', content: body.model.includes('transcribe')
      ? [{ text: '', annotations: [{ type: 'word_info', text: 'hello', start_offset: '0', end_offset: '0.5' }] }]
      : [{ text: '["hello"]' }] }],
  }));
  const response = await request(env, '/api/transcribe', { engine: 'gemini' });
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.server, 2);
  assert.equal(data.engine, 'Gemini');
  assert.deepEqual(calls.gemini.map((call) => call.key), ['key-two', 'key-two']);
  assert.ok(data.log.some((line) => line.includes('Gemini Server 2')));
});

test('unconfigured Gemini server is rejected without charging a credit', async () => {
  const { env, calls, users } = makeEnv(() => ({ steps: [] }));
  const response = await request(env, '/api/transcribe', { engine: 'gemini', server: '3' });

  assert.equal(response.status, 400);
  assert.equal(calls.gemini.length, 0);
  assert.equal(users['users/user-1'].credits, 20);
});

test('selected Worker server is echoed and used without invoking Gemini', async () => {
  const { env, calls } = makeEnv(() => ({ steps: [] }), async () => ({
    segments: [{ words: [{ word: 'hello', start: 0, end: 0.5 }] }],
  }));
  const response = await request(env, '/api/transcribe', { engine: 'worker' });
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.server, 2);
  assert.equal(data.engine, 'Worker AI');
  assert.equal(calls.gemini.length, 0);
  assert.ok(calls.ai.some(([model]) => model.includes('whisper-large-v3-turbo')));
});

test('account endpoint creates a new-user notification marker and returns credits', async () => {
  const { env, users } = makeEnv(() => ({ steps: [] }));
  const response = await request(env, '/api/account', { method: 'GET', body: undefined });
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.credits, 20);
  assert.equal(users['users/user-1'].newUser, true);
  assert.ok(users['users/user-1'].createdAt);
});

test('bug reports accept optional verified screenshots and are admin-only to review', async () => {
  const { env, users } = makeEnv(() => ({ steps: [] }));
  const submitted = await request(env, '/api/bug-report', {
    body: JSON.stringify({ description: 'Export আটকে যায়', screenshot: 'data:image/jpeg;base64,/9j/2Q==' }),
  });
  assert.equal(submitted.status, 200);
  const { id } = await submitted.json();
  assert.match(id, /^[a-f0-9]{32}$/);
  assert.equal(users[`bugReports/${id}`].email, 'user@example.com');
  assert.equal(users[`bugReports/${id}`].screenshot, 'data:image/jpeg;base64,/9j/2Q==');

  const invalidScreenshot = await request(env, '/api/bug-report', {
    body: JSON.stringify({ description: 'Export আটকে যায়', screenshot: 'data:image/jpeg;base64,SGVsbG8=' }),
  });
  assert.equal(invalidScreenshot.status, 400);

  const forbidden = await request(env, '/api/admin', {
    body: JSON.stringify({ op: 'bug-reports' }),
  });
  assert.equal(forbidden.status, 403);
  const reports = await request(env, '/api/admin', {
    body: JSON.stringify({ op: 'bug-reports' }), email: 'csm.mohasin@gmail.com', sub: 'admin-user',
  });
  assert.equal((await reports.json()).reports[0].id, id);
  const deleted = await request(env, '/api/admin', {
    body: JSON.stringify({ op: 'delete-bug-report', id }), email: 'csm.mohasin@gmail.com', sub: 'admin-user',
  });
  assert.equal(deleted.status, 200);
  assert.equal(users[`bugReports/${id}`], undefined);

  env.BUG_REPORT_LIMIT = { limit: async () => ({ success: false }) };
  const limited = await request(env, '/api/bug-report', { body: JSON.stringify({ description: 'Another issue here' }) });
  assert.equal(limited.status, 429);
});

test('font upload signatures are scoped to private user storage unless admin shares them', async () => {
  const { env } = makeEnv(() => ({ steps: [] }));
  Object.assign(env, { CL_CLOUD: 'test-cloud', CL_KEY: 'test-key', CL_SECRET: 'test-secret' });
  const body = JSON.stringify({ op: 'sign', id: 'a'.repeat(32), name: 'Bangla.ttf', bytes: 1024, shared: true });

  const userResponse = await request(env, '/api/fonts', { body });
  const userData = await userResponse.json();
  assert.equal(userResponse.status, 200);
  assert.equal(userData.shared, false);
  assert.equal(userData.owner, 'user-1');

  const adminResponse = await request(env, '/api/fonts', {
    body, email: 'csm.mohasin@gmail.com', sub: 'admin-user',
  });
  const adminData = await adminResponse.json();
  assert.equal(adminResponse.status, 200);
  assert.equal(adminData.shared, true);
  assert.equal(adminData.owner, 'public');
});

test('cloud backup signs separate video assets for every clip', async () => {
  const { env } = makeEnv(() => ({ steps: [] }));
  Object.assign(env, { CL_CLOUD: 'test-cloud', CL_KEY: 'test-key', CL_SECRET: 'test-secret' });
  const clips = ['a'.repeat(32), 'b'.repeat(32)];
  const response = await request(env, '/api/backup', {
    body: JSON.stringify({ op: 'sign', job: 'c'.repeat(32), bytes: 4096, clipIds: clips }),
  });
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.cloud, 'test-cloud');
  assert.deepEqual(Object.keys(data.videos), clips);
  assert.deepEqual(clips.map((id) => data.videos[id].public_id), clips.map((id) => `csm/user-1/${'c'.repeat(32)}/${id}`));
  assert.ok(data.videos[clips[0]].signature);
  assert.ok(data.raw.signature);
});

test('legacy single-video cloud backups keep their existing asset paths', async () => {
  const { env } = makeEnv(() => ({ steps: [] }));
  Object.assign(env, { CL_CLOUD: 'test-cloud', CL_KEY: 'test-key', CL_SECRET: 'test-secret' });
  const response = await request(env, '/api/backup', {
    body: JSON.stringify({ op: 'sign', job: 'c'.repeat(32), bytes: 1024 }),
  });
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.video.public_id, `csm/user-1/${'c'.repeat(32)}`);
  assert.equal(data.videos, undefined);
  assert.ok(data.raw.signature);
});

test('cloud backup rejects invalid or duplicate clip identifiers', async () => {
  const { env } = makeEnv(() => ({ steps: [] }));
  Object.assign(env, { CL_CLOUD: 'test-cloud', CL_KEY: 'test-key', CL_SECRET: 'test-secret' });
  const response = await request(env, '/api/backup', {
    body: JSON.stringify({ op: 'sign', job: 'c'.repeat(32), bytes: 4096, clipIds: ['a'.repeat(32), 'a'.repeat(32)] }),
  });

  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /clip list/);
});

test('cloud backup commits and deletes every uploaded video clip', async () => {
  const { env, users, calls } = makeEnv(() => ({ steps: [] }));
  Object.assign(env, { CL_CLOUD: 'test-cloud', CL_KEY: 'test-key', CL_SECRET: 'test-secret' });
  const job = 'c'.repeat(32), clips = ['a'.repeat(32), 'b'.repeat(32)];
  const response = await request(env, '/api/backup', {
    body: JSON.stringify({ op: 'commit', job, name: 'multi clip', duration: 4, clipIds: clips }),
  });

  assert.equal(response.status, 200);
  const saved = users[`backups/user-1/${job}`];
  assert.deepEqual(saved.clipIds, clips);
  assert.deepEqual(Object.keys(saved.videos), clips);
  assert.equal(saved.bytes, 300);

  const deleted = await request(env, '/api/backup', { body: JSON.stringify({ op: 'delete', job }) });
  assert.equal(deleted.status, 200);
  assert.equal(users[`backups/user-1/${job}`], undefined);
  assert.equal(calls.cloudinary.filter(({ method }) => method === 'POST').length, clips.length + 1);
});

test('cloud backup removes clip assets that are no longer in the saved project', async () => {
  const { env, users, calls } = makeEnv(() => ({ steps: [] }));
  Object.assign(env, { CL_CLOUD: 'test-cloud', CL_KEY: 'test-key', CL_SECRET: 'test-secret' });
  const job = 'c'.repeat(32), retained = 'a'.repeat(32), removed = 'b'.repeat(32);
  users[`backups/user-1/${job}`] = {
    bytes: 300, clipIds: [retained, removed], videos: { [retained]: 'old-a', [removed]: 'old-b' },
  };
  const response = await request(env, '/api/backup', {
    body: JSON.stringify({ op: 'commit', job, name: 'edited project', clipIds: [retained] }),
  });

  assert.equal(response.status, 200);
  const destroys = calls.cloudinary.filter(({ method, url }) => method === 'POST' && url.endsWith('/video/destroy'));
  assert.equal(destroys.length, 1);
  assert.equal(new URLSearchParams(destroys[0].body).get('public_id'), `csm/user-1/${job}/${removed}`);
});

test('Worker caption polish fixes punctuation without changing word timing', async () => {
  const { env, users } = makeEnv(() => ({ steps: [] }), async (model) => model.includes('whisper')
    ? { segments: [{ words: [{ word: 'হ্যালো', start: 0.1, end: 0.6 }] }] }
    : { response: '["হ্যালো।"]' });
  const response = await request(env, '/api/transcribe', { engine: 'worker', lang: 'bn' });
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(data.words, [{ w: 'হ্যালো।', s: 0.1, e: 0.6 }]);
  assert.ok(data.log.some((line) => line.includes('timing অপরিবর্তিত')));
  assert.equal(users['users/user-1'].credits, 19);
});

const customTemplate = {
  name: 'My Reel', description: 'Bold captions', category: 'short',
  style: { template: 'hormozi', font: 'CsmAnek', color: ['#ffffff', '#b9c6d8', '#56657c'], highlight: ['#ffffff', '#ffee00'], anim: 'pop', size: 10, x: 0.5, y: 0.75, per: 3, letter: 0, word: 0.3, lineGap: 1.4, stroke: 0.2, strokeColor: '#000000', shadow: null, shadowColor: '', panel: 'glass', mode: 'word', glow: '#22e7ff', wordBox: ['#7c3aed', '#ec4899'], entryDir: 'up', entryMotion: 'fall', entryStagger: 'word', entrySpeed: 1.5 },
  edit: { ratio: '9:16', intro: 'zoom', outro: 'black' },
};

test('CSM package ZIP export/import round-trips the manifest, HTML, CSS, and bundled assets', async () => {
  const template = {
    name: 'Glass Reel', description: 'Editable caption', category: 'short',
    html: '<div class="caption"><img src="assets/logo.png">{{words}}</div>',
    css: '.caption{font-size:8vmin;color:#fff;background-image:url(assets/logo.png)}',
    assets: { 'assets/logo.png': 'data:image/png;base64,AQIDBA==' },
  };
  assert.doesNotThrow(() => csm.csmSafeCss(template.css, template.assets));
  assert.throws(() => csm.csmSafeCss('.caption{background:u\\72l(assets/logo.png)}', template.assets), /external URL/);
  assert.throws(() => csm.csmSafeCss('.caption{background:url(assets/missing.png)}', template.assets), /asset invalid/);
  const packageFiles = csm.csmPackageFiles(template);
  const archive = csm.csmCreateZip(packageFiles);
  const files = await csm.csmReadZip(archive.buffer);
  const compressedArchive = deflatedZip(packageFiles);
  const compressedFiles = await csm.csmReadZip(Uint8Array.from(compressedArchive).buffer);
  assert.deepEqual([...files.keys()].sort(), ['caption.html', 'manifest.json', 'style.css', 'assets/logo.png'].sort());
  assert.match(new TextDecoder().decode(files.get('manifest.json')), /"format": "csm-caption-template"/);
  assert.equal(new TextDecoder().decode(files.get('caption.html')), template.html);
  assert.equal(new TextDecoder().decode(files.get('style.css')), template.css);
  assert.deepEqual([...files.get('assets/logo.png')], [1, 2, 3, 4]);
  assert.deepEqual([...compressedFiles.get('assets/logo.png')], [1, 2, 3, 4]);
  const frame = csm.csmRenderMarkup(template, [{ w: 'hello<', s: 0, e: 1 }], 0.5, 720, 1280);
  assert.match(frame.html, /hello&lt;/);
  assert.match(frame.html, /src="data:image\/png;base64,AQIDBA=="/);
  assert.match(frame.css, /url\("data:image\/png;base64,AQIDBA=="\)/);
  assert.match(frame.css, /font-size:8vmin/);
  assert.match(frame.html, /--csm-vmin:7\.2px/);
  assert.match(csm.csmRenderDocument(template, [{ w: 'hello', s: 0, e: 1 }], 0.5, 720, 1280), /script-src 'none'/);
  const corrupted = archive.slice();
  corrupted[30 + Buffer.byteLength('manifest.json')] ^= 1;
  await assert.rejects(() => csm.csmReadZip(corrupted.buffer), /checksum\/size mismatch/);
  const traversal = deflatedZip({ '../escape.txt': 'unsafe' });
  await assert.rejects(() => csm.csmReadZip(Uint8Array.from(traversal).buffer), /name\/size\/safety invalid/);
});

test('custom templates sync privately and publish immediately to the community gallery', async () => {
  const { env } = makeEnv(() => ({ steps: [] }));
  const id = 'a'.repeat(32);
  const privateResponse = await request(env, '/api/templates', { body: JSON.stringify({ op: 'save', id, template: customTemplate }) });
  assert.equal(privateResponse.status, 200);
  const privateList = await request(env, '/api/templates', { method: 'GET', body: undefined });
  const privateTemplate = (await privateList.json()).mine[0];
  assert.equal(privateTemplate.name, 'My Reel');
  assert.deepEqual(privateTemplate.style.color, ['#ffffff', '#b9c6d8', '#56657c']);
  assert.deepEqual(privateTemplate.style.highlight, ['#ffffff', '#ffee00']);
  assert.deepEqual(privateTemplate.style.wordBox, ['#7c3aed', '#ec4899']);
  assert.equal(privateTemplate.style.entryMotion, 'fall');
  assert.equal(privateTemplate.style.entrySpeed, 1.5);
  assert.equal((await (await request(env, '/api/templates', { method: 'GET', body: undefined })).json()).community.length, 0);

  const publicResponse = await request(env, '/api/templates', { body: JSON.stringify({ op: 'save', id, template: customTemplate, publish: true }) });
  assert.equal(publicResponse.status, 200);
  const publicList = await request(env, '/api/templates', { method: 'GET', body: undefined });
  const sharedTemplate = (await publicList.json()).community[0];
  assert.equal(sharedTemplate.name, 'My Reel');
  assert.equal(Object.hasOwn(sharedTemplate, 'owner'), false);
});

test('CSM HTML/CSS templates sync without serving executable code', async () => {
  const { env } = makeEnv(() => ({ steps: [] }));
  const id = '7'.repeat(32);
  const csm = {
    runtime: 'html-css', name: 'Glass Bangla', description: 'Custom caption markup',
    category: 'short',
    html: '<div class="caption"><img src="assets/logo.png">{{words}}</div>',
    css: '.caption{color:#fff}.caption img{width:20px}',
    assets: { 'assets/logo.png': 'data:image/png;base64,aGVsbG8=' },
  };
  const saved = await request(env, '/api/templates', { body: JSON.stringify({ op: 'save', id, template: csm }) });
  assert.equal(saved.status, 200, await saved.clone().text());
  const list = await request(env, '/api/templates', { method: 'GET', body: undefined });
  const summary = (await list.json()).mine[0];
  assert.equal(summary.runtime, 'html-css');
  assert.equal(Object.hasOwn(summary, 'html'), false);
  const detail = await request(env, `/api/templates?id=${id}`, { method: 'GET', body: undefined });
  const loaded = await detail.json();
  assert.equal(loaded.template.html, csm.html);
  assert.deepEqual(loaded.template.assets, csm.assets);

  for (const [id, html] of [
    ['8', '<script>alert(1)</script>{{text}}'],
    ['9', '<img src="https://example.com/image.png">{{text}}'],
    ['a', '<div onclick="alert(1)">{{text}}</div>'],
  ]) {
    const unsafe = await request(env, '/api/templates', {
      body: JSON.stringify({ op: 'save', id: id.repeat(32), template: { ...csm, html } }),
    });
    assert.equal(unsafe.status, 400);
  }
  for (const [id, css] of [
    ['b', '.caption{background-image:url(https://example.com/image.png)}'],
    ['c', '.caption{background-image:u\\72l(assets/logo.png)}'],
    ['d', '</style><script>alert(1)</script>'],
  ]) {
    const unsafe = await request(env, '/api/templates', {
      body: JSON.stringify({ op: 'save', id: id.repeat(32), template: { ...csm, css } }),
    });
    assert.equal(unsafe.status, 400);
  }
});

test('CSM templates publish explicitly and are reportable from the community gallery', async () => {
  const { env } = makeEnv(() => ({ steps: [] }));
  const id = '6'.repeat(32);
  const csm = {
    runtime: 'html-css', name: 'Public CSM', description: 'Shared caption',
    category: 'short', html: '<div class="caption">{{words}}</div>',
    css: '.caption{color:#fff}', assets: {},
  };
  const privateSave = await request(env, '/api/templates', { body: JSON.stringify({ op: 'save', id, template: csm }) });
  assert.equal(privateSave.status, 200);
  const privateDetail = await request(env, `/api/templates?id=${id}`, {
    method: 'GET', body: undefined, email: 'csm-outsider@example.com', sub: 'csm-outsider',
  });
  assert.equal(privateDetail.status, 404);

  env.TEMPLATE_PUBLISH_LIMIT = { limit: async () => ({ success: false }) };
  const limited = await request(env, '/api/templates', { body: JSON.stringify({ op: 'save', id, template: csm, publish: true }) });
  assert.equal(limited.status, 429);
  env.TEMPLATE_PUBLISH_LIMIT = { limit: async () => ({ success: true }) };

  const published = await request(env, '/api/templates', { body: JSON.stringify({ op: 'save', id, template: csm, publish: true }) });
  assert.equal(published.status, 200);
  const ownerList = await request(env, '/api/templates', { method: 'GET', body: undefined });
  const ownerData = await ownerList.json();
  assert.equal(ownerData.mine[0].published, true);
  assert.equal(ownerData.community[0].ownedByMe, true);
  assert.equal(Object.hasOwn(ownerData.community[0], 'html'), false);
  const outsiderDetail = await request(env, `/api/templates?id=${id}`, {
    method: 'GET', body: undefined, email: 'csm-outsider@example.com', sub: 'csm-outsider',
  });
  assert.equal(outsiderDetail.status, 200);
  assert.equal((await outsiderDetail.json()).template.html, csm.html);
  const outsiderList = await request(env, '/api/templates', {
    method: 'GET', body: undefined, email: 'csm-outsider@example.com', sub: 'csm-outsider',
  });
  assert.equal((await outsiderList.json()).community[0].ownedByMe, undefined);

  const privateAgain = await request(env, '/api/templates', { body: JSON.stringify({ op: 'save', id, template: csm, publish: false }) });
  assert.equal(privateAgain.status, 200);
  const hiddenFromOthers = await request(env, `/api/templates?id=${id}`, {
    method: 'GET', body: undefined, email: 'csm-outsider@example.com', sub: 'csm-outsider',
  });
  assert.equal(hiddenFromOthers.status, 404);
  const republished = await request(env, '/api/templates', { body: JSON.stringify({ op: 'save', id, template: csm, publish: true }) });
  assert.equal(republished.status, 200);

  for (let index = 0; index < 5; index++) {
    const report = await request(env, '/api/templates', {
      body: JSON.stringify({ op: 'report', id }),
      email: `csm-reporter-${index}@example.com`, sub: `csm-reporter-${index}`,
    });
    assert.equal(report.status, 200);
  }
  const hidden = await request(env, `/api/templates?id=${id}`, {
    method: 'GET', body: undefined, email: 'csm-outsider@example.com', sub: 'csm-outsider',
  });
  assert.equal(hidden.status, 404);
});

test('community report hides a template after five unique accounts report it', async () => {
  const { env } = makeEnv(() => ({ steps: [] }));
  const id = 'b'.repeat(32);
  await request(env, '/api/templates', { body: JSON.stringify({ op: 'save', id, template: customTemplate, publish: true }) });
  for (let i = 0; i < 5; i++) {
    const response = await request(env, '/api/templates', {
      body: JSON.stringify({ op: 'report', id }), email: `reporter${i}@example.com`, sub: `reporter-${i}`,
    });
    assert.equal(response.status, 200);
    if (i === 4) assert.equal((await response.json()).hidden, true);
  }
  const list = await request(env, '/api/templates', { method: 'GET', body: undefined });
  assert.equal((await list.json()).community.length, 0);
});

test('publishing enforces rate limits and prevents overwriting another user template', async () => {
  const { env } = makeEnv(() => ({ steps: [] }));
  env.TEMPLATE_PUBLISH_LIMIT = { limit: async () => ({ success: false }) };
  const limited = await request(env, '/api/templates', { body: JSON.stringify({ op: 'save', id: 'c'.repeat(32), template: customTemplate, publish: true }) });
  assert.equal(limited.status, 429);

  env.TEMPLATE_PUBLISH_LIMIT = { limit: async () => ({ success: true }) };
  await request(env, '/api/templates', { body: JSON.stringify({ op: 'save', id: 'd'.repeat(32), template: customTemplate, publish: true }) });
  const collision = await request(env, '/api/templates', {
    body: JSON.stringify({ op: 'save', id: 'd'.repeat(32), template: customTemplate, publish: true }),
    email: 'other@example.com', sub: 'other-user',
  });
  assert.equal(collision.status, 409);
});

test('template validation rejects unsafe colors and publishing private fonts', async () => {
  const { env, users } = makeEnv(() => ({ steps: [] }));
  const invalidColor = {
    ...customTemplate, style: { ...customTemplate.style, color: 'url(javascript:alert(1))' },
  };
  const invalid = await request(env, '/api/templates', {
    body: JSON.stringify({ op: 'save', id: 'e'.repeat(32), template: invalidColor }),
  });
  assert.equal(invalid.status, 400);

  const fontId = 'f'.repeat(32);
  users[`fonts/users/user-1/${fontId}`] = { family: `CsmUploaded${fontId}` };
  const privateFont = {
    ...customTemplate, style: { ...customTemplate.style, font: `CsmUploaded${fontId}` },
  };
  const unpublished = await request(env, '/api/templates', {
    body: JSON.stringify({ op: 'save', id: '9'.repeat(32), template: privateFont, publish: true }),
  });
  assert.equal(unpublished.status, 400);
});

test('design endpoint returns the JSON object from the AI reply', async () => {
  const { env } = makeEnv(() => ({ steps: [] }));
  env.AI = { run: async () => ({ response: '```json\n{"mode":"auto","slots":[{}]}\n```' }) };
  const res = await request(env, '/api/design', { body: JSON.stringify({ prompt: 'neon' }) });
  assert.equal(res.status, 200);
  assert.equal(JSON.parse((await res.json()).json).mode, 'auto');
});

test('motion endpoint returns three variants from one prompt', async () => {
  const { env } = makeEnv(() => ({ steps: [] }));
  env.GEMINI_KEYS = '';
  env.GEMINI_KEY = '';
  env.AI = { run: async () => ({ response: '{"keyframes":[{"at":0,"y":-1}]}' }) };
  const res = await request(env, '/api/motion', { body: JSON.stringify({ prompt: 'drop' }) });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).variants.length, 3);
});

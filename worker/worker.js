// Firebase ID token যাচাই করে; FIREBASE_PROJECT_ID আসে workflow থেকে
// Workers AI "AI" binding wrangler.toml-এ করা আছে, তাই আলাদা CF token/account id লাগে না।
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type,authorization,x-lang,x-engine,x-server', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };
const json = (o, status = 200) => Response.json(o, { status, headers: CORS });

const JWKS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const b64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const part = (s) => JSON.parse(new TextDecoder().decode(b64(s)));

async function signedIn(req, project) {
  try {
    const [h, p, sig] = (req.headers.get('authorization') || '').replace(/^Bearer /, '').split('.');
    const head = part(h), claim = part(p), now = Date.now() / 1000;
    if (!project || head.alg !== 'RS256' || claim.aud !== project || claim.iss !== `https://securetoken.google.com/${project}`) return false;
    if (!claim.sub || !(claim.exp > now) || !(claim.iat <= now + 300) || claim.firebase?.sign_in_provider !== 'google.com') return false;
    const { keys } = await (await fetch(JWKS, { cf: { cacheTtl: 3600, cacheEverything: true } })).json();
    const jwk = keys.find((k) => k.kid === head.kid);
    if (!jwk) return false;
    const alg = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
    const key = await crypto.subtle.importKey('jwk', jwk, alg, false, ['verify']);
    return (await crypto.subtle.verify(alg, key, b64(sig), new TextEncoder().encode(`${h}.${p}`))) && claim;
  } catch {
    return false;
  }
}

// দেবনাগরী -> Hinglish (উচ্চারণ হিন্দি, অক্ষর ইংরেজি)
const table = (s) => Object.fromEntries(s.split(' ').map((p) => p.split(':')));
const VOW = table('अ:a आ:aa इ:i ई:ee उ:u ऊ:oo ऋ:ri ए:e ऐ:ai ओ:o औ:au ऑ:o ऍ:e');
const SIGN = table('ा:a ि:i ी:i ु:u ू:u ृ:ri े:e ै:ai ो:o ौ:au ॉ:o ॅ:e');
const CONS = table('क:k ख:kh ग:g घ:gh ङ:n च:ch छ:chh ज:j झ:jh ञ:n ट:t ठ:th ड:d ढ:dh ण:n त:t थ:th द:d ध:dh न:n प:p फ:ph ब:b भ:bh म:m य:y र:r ल:l व:v श:sh ष:sh स:s ह:h ळ:l');
const NUKTA = table('क:q ख:kh ग:gh ज:z ड:r ढ:rh फ:f');
const FIX = table('हमनवा:humnava साँसें:saansein साँसे:saanse में:mein मैं:main हूँ:hoon हूं:hoon नहीं:nahi यह:yeh वह:woh ये:ye वो:wo');

function roman(word) {
  return word.normalize('NFD').replace(/[\u0900-\u097f]+/g, (dev) => {
    if (FIX[dev.normalize('NFC')]) return FIX[dev.normalize('NFC')];
    const units = []; // [ব্যঞ্জন, স্বর, উহ্য 'a' কিনা]
    const c = [...dev];
    for (let i = 0; i < c.length; i++) {
      const ch = c[i];
      if (CONS[ch]) {
        let k = CONS[ch];
        if (c[i + 1] === '\u093c') { k = NUKTA[ch] || k; i++; }
        units.push([k, 'a', true]);
      } else if (VOW[ch]) units.push(['', VOW[ch], false]);
      else if (SIGN[ch] && units.length) Object.assign(units[units.length - 1], { 1: SIGN[ch], 2: false });
      else if (ch === '\u094d' && units.length) Object.assign(units[units.length - 1], { 1: '', 2: false });
      else if ((ch === 'ं' || ch === 'ँ') && units.length) units[units.length - 1][1] += /^[pbm]/.test(CONS[c[i + 1]] || '') ? 'm' : 'n';
      else if (ch === 'ः') units.push(['h', '', false]);
    }
    // হিন্দিতে শেষের আর মাঝের কিছু 'a' উচ্চারণ হয় না (हमनवा -> humnava)
    const last = units.length - 1;
    if (last > 0 && units[last][2]) units[last][1] = '';
    for (let i = last - 1; i > 0; i--) {
      const [prev, u, next] = [units[i - 1], units[i], units[i + 1]];
      if (u[2] && u[1] === 'a' && prev[1] && !/[mn]$/.test(prev[1]) && next[0] && next[1]) u[1] = '';
    }
    return units.map((u) => u[0] + u[1]).join('');
  }).replace(/।/g, '.').normalize('NFC');
}

const ADMIN = 'csm.mohasin@gmail.com', FREE = 20; // ১ credit = ৩০ সেকেন্ড অডিও
const db = (env, path, init) => fetch(`${env.DB_URL.replace(/\/$/, '')}/${path}.json?auth=${env.DB_SECRET}`, init);
// ETag দিয়ে লেখা, যাতে একসাথে অনেক request-এও credit ভুল না হয়
async function change(env, uid, fn) {
  for (let i = 0; i < 5; i++) {
    const r = await db(env, `users/${uid}`, { headers: { 'X-Firebase-ETag': 'true' } });
    if (!r.ok) throw new Error('database সমস্যা');
    const next = fn(await r.json());
    const w = await db(env, `users/${uid}`, { method: 'PUT', headers: { 'if-match': r.headers.get('etag') }, body: JSON.stringify(next) });
    if (w.ok) return next;
  }
  throw new Error('আবার চেষ্টা করুন');
}
const PROMPTS = { bn: 'নিচে শুদ্ধ বাংলা বানানে কথাগুলো লেখা হলো। যেমন: আপনি কেমন আছেন? আজকের ভিডিওতে আমরা দেখব।', en: 'Clear English with correct spelling and punctuation.' };
const FIXER = 'You proofread speech-to-text captions. Fix only spelling mistakes and obviously misheard words, using the context. Never translate, add, remove, merge or split words. Input is a JSON array of words. Reply with only a JSON array of exactly the same length.';
async function polish(env, words) {
  try {
    const r = await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', { messages: [{ role: 'system', content: FIXER }, { role: 'user', content: JSON.stringify(words.map((x) => x.w)) }], max_tokens: 2048, temperature: 0 });
    const out = Array.isArray(r.response) ? r.response : JSON.parse(r.response.match(/\[[\s\S]*\]/)[0]);
    if (out.length === words.length) words.forEach((x, i) => { if (typeof out[i] === 'string' && out[i].trim()) x.w = out[i].trim(); });
  } catch {} // ঠিক করা না গেলে Whisper-এর লেখাই থাকবে
}

const GB = 1024 ** 3;
const sha1 = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
async function signed(env, public_id) {
  const timestamp = Math.floor(Date.now() / 1000);
  return { public_id, timestamp, api_key: env.CL_KEY, signature: await sha1(`public_id=${public_id}&timestamp=${timestamp}${env.CL_SECRET}`) };
}
const ids = (uid, job) => ({ video: `csm/${uid}/${job}`, raw: `csm/${uid}/${job}.json` });
async function destroy(env, uid, job) {
  for (const [type, id] of Object.entries(ids(uid, job)))
    await fetch(`https://api.cloudinary.com/v1_1/${env.CL_CLOUD}/${type}/destroy`, { method: 'POST', body: new URLSearchParams(await signed(env, id)) });
}
async function backup(env, uid, b) {
  const items = (await (await db(env, `backups/${uid}`)).json()) || {};
  const used = Object.entries(items).reduce((n, [k, v]) => n + (k === b.job ? 0 : v.bytes), 0);
  if (b.op === 'list') return json({ items, used: Object.values(items).reduce((n, v) => n + v.bytes, 0) });
  if (!/^[a-f0-9]{32}$/.test(b.job || '')) return json({ error: 'ভুল project' }, 400);
  const full = () => json({ error: '১GB জায়গা শেষ, পুরনো backup মুছুন' }, 400);
  if (b.op === 'sign') {
    if (used + b.bytes > GB) return full();
    const id = ids(uid, b.job);
    return json({ cloud: env.CL_CLOUD, video: await signed(env, id.video), raw: await signed(env, id.raw) });
  }
  if (b.op === 'delete') { await destroy(env, uid, b.job); await db(env, `backups/${uid}/${b.job}`, { method: 'DELETE' }); return json({ ok: true }); }
  if (b.op !== 'commit') return json({ error: 'not found' }, 404);
  // আসল সাইজ Cloudinary থেকেই নেওয়া, app-এর কথায় ভরসা নয়
  const [v, r] = await Promise.all(Object.entries(ids(uid, b.job)).map(async ([type, id]) =>
    (await fetch(`https://api.cloudinary.com/v1_1/${env.CL_CLOUD}/resources/${type}/upload/${id}`, { headers: { authorization: `Basic ${btoa(`${env.CL_KEY}:${env.CL_SECRET}`)}` } })).json()));
  if (!v.bytes || !r.bytes) return json({ error: 'Upload পাওয়া যায়নি' }, 400);
  if (used + v.bytes + r.bytes > GB) { await destroy(env, uid, b.job); return full(); }
  await db(env, `backups/${uid}/${b.job}`, { method: 'PUT', body: JSON.stringify({ name: String(b.name || '').slice(0, 80), thumb: b.thumb || '', duration: b.duration || 0, at: Date.now(), bytes: v.bytes + r.bytes, video: v.secure_url, data: r.secure_url }) });
  return json({ ok: true });
}

// Gemini: আলাদা speech model দিয়ে শব্দ ও সময়, তারপর অডিও শুনে বানান ঠিক করা
// একাধিক API key (নতুন লাইনে আলাদা) রাখা যায়; একটা key fail (rate limit/quota) করলে পরেরটা try হয়
async function gemini(env, model, input, generation_config, server) {
  const keys = (env.GEMINI_KEYS || env.GEMINI_KEY || '').split('\n').map((s) => s.trim()).filter(Boolean);
  if (!keys.length) throw new Error('GEMINI_KEYS server-এ নেই');
  if (server != null && (!Number.isInteger(server) || server < 1 || server > keys.length)) throw new Error(`Gemini Server ${server} configured নেই`);
  let lastErr;
  const selected = server == null ? keys : [keys[server - 1]];
  for (const key of selected) {
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST', signal: AbortSignal.timeout(25000), headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
        body: JSON.stringify({ model: `models/${model}`, input, generation_config, store: false }),
      });
      if (!r.ok) {
        const msg = `Gemini ${r.status}: ${(await r.text()).slice(0, 200)}`;
        if (r.status === 429 || r.status === 403 || r.status >= 500) { lastErr = new Error(msg); continue; } // এই key-তে সমস্যা, পরের key try করা হবে
        throw new Error(msg); // অন্য ধরনের error হলে সাথে সাথে থামা (key বদলে লাভ নেই)
      }
      const content = ((await r.json()).steps || []).filter((s) => s.type === 'model_output').flatMap((s) => s.content || []);
      return { text: content.map((c) => c.text || '').join(''), words: content.flatMap((c) => c.annotations || []).filter((a) => a.type === 'word_info') };
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}
const CODES = { bn: ['bn-BD'], en: ['en-US'], hinglish: ['hi-IN'] };
const EDITOR = 'You are a careful caption editor. Listen to the audio and correct the draft words. Use the meaning of the whole sentence so every line reads as natural, correctly spelled text in the spoken language (standard Bangla Academy spelling for Bangla). Fix misheard words. Never translate or invent speech that is not in the audio. Keep exactly the same number of items in the same order, one word per item. Reply with only a JSON array of strings.';
async function hear(env, audio, lang, log, server) {
  const clip = { type: 'audio', data: audio, mime_type: 'audio/m4a' };
  log.push(`Gemini Server ${server}: transcription শুরু`);
  const t = await gemini(env, 'gemini-transcribe-1', [clip], { transcription_config: { language_codes: CODES[lang] || [], mode: { type: 'verbatim', timestamp_granularities: ['word'] } } }, server);
  const words = t.words.map((w) => ({ w: w.text.trim(), s: parseFloat(w.start_offset) || 0, e: parseFloat(w.end_offset) || 0 })).filter((w) => w.w);
  if (!words.length) return words;
  try {
    log.push(`Gemini Server ${server}: বানান ঠিক করা শুরু`);
    const fix = await gemini(env, 'gemini-3.8-flash', [{ type: 'text', text: `${EDITOR}\nDraft: ${JSON.stringify(words.map((w) => w.w))}` }, clip], undefined, server);
    const out = JSON.parse(fix.text.match(/\[[\s\S]*\]/)[0]);
    if (out.length === words.length) words.forEach((x, i) => { if (typeof out[i] === 'string' && out[i].trim()) x.w = out[i].trim(); });
  } catch (e) { log.push(`Gemini বানান ধাপ ব্যর্থ: ${e.message}`); }
  return words;
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const user = await signedIn(req, env.FIREBASE_PROJECT_ID);
    if (!user) return json({ error: 'আবার sign in করুন' }, 401);
    const u = new URL(req.url);
    try {
      const uid = user.sub, admin = user.email === ADMIN && user.email_verified === true;
      if (u.pathname === '/api/admin' && req.method === 'POST') {
        if (!admin) return json({ error: 'অনুমতি নেই' }, 403);
        const b = await req.json();
        if (/^[\w-]+$/.test(b.uid || '')) await change(env, b.uid, (x) => ({ ...x, credits: Math.max(0, (x?.credits || 0) + (Math.trunc(b.add) || 0)), disabled: b.disabled ?? x?.disabled ?? false }));
        return json({ users: await (await db(env, 'users')).json() });
      }
      const me = await change(env, uid, (x) => x || { email: user.email, credits: FREE, disabled: false });
      if (me.disabled && !admin) return json({ error: 'আপনার account বন্ধ আছে' }, 403);
      if (u.pathname === '/api/backup' && req.method === 'POST') return await backup(env, uid, await req.json());
      if (u.pathname === '/api/unlock' && req.method === 'POST') {
        // বারবার আন্দাজ ঠেকাতে: প্রতি account মিনিটে ৫ বার
        if (!(await env.PIN_LIMIT.limit({ key: uid })).success) return json({ error: 'অনেকবার চেষ্টা, ১ মিনিট পরে দিন' }, 429);
        const { pin } = await req.json();
        return env.WM_PIN && pin === env.WM_PIN ? json({ ok: true }) : json({ error: 'PIN ভুল' }, 403);
      }
      if (u.pathname !== '/api/transcribe' || req.method !== 'POST') return json({ error: 'not found' }, 404);

      const lang = req.headers.get('x-lang') || 'auto';
      const engine = req.headers.get('x-engine') || 'auto';
      const serverHeader = req.headers.get('x-server');
      const server = serverHeader == null ? null : Number(serverHeader);
      if (!['auto', 'gemini', 'worker'].includes(engine)) return json({ error: 'Caption engine ভুল' }, 400);
      if (serverHeader != null && (!/^[1-9]\d*$/.test(serverHeader) || !Number.isSafeInteger(server))) return json({ error: 'Server নম্বর ভুল' }, 400);
      if (engine === 'gemini') {
        const keyCount = (env.GEMINI_KEYS || env.GEMINI_KEY || '').split('\n').map((s) => s.trim()).filter(Boolean).length;
        if (server == null || server > keyCount) return json({ error: `Gemini Server ${server || ''} configured নেই` }, 400);
      }
      if (engine === 'worker' && server == null) return json({ error: 'Worker server বাছাই করা হয়নি' }, 400);
      const buf = await req.arrayBuffer();
      if (!buf.byteLength) return json({ error: 'অডিও খালি' }, 400);
      if (buf.byteLength > 20 * 1024 * 1024) return json({ error: 'এই অংশটা বড়, আবার চেষ্টা করুন' }, 400);

      if (!admin) {
        let ok = false;
        await change(env, uid, (x) => { ok = x.credits > 0; return ok ? { ...x, credits: x.credits - 1 } : x; });
        if (!ok) return json({ error: 'Credit শেষ। Admin-এর সাথে যোগাযোগ করুন' }, 429);
      }
      const bytes = new Uint8Array(buf);
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      // vad_filter গানের কথা বাদ দিয়ে দেয়, তাই বন্ধ
      const body = { audio: btoa(bin), vad_filter: false, condition_on_previous_text: false };
      if (lang === 'bn' || lang === 'en') body.language = lang;

      if (lang === 'hinglish') body.language = 'hi';

      const log = [];
      if (engine !== 'worker') {
        try {
          if (!env.GEMINI_KEYS && !env.GEMINI_KEY) throw new Error('GEMINI_KEYS server-এ নেই');
          const found = await hear(env, body.audio, lang, log, server);
          if (!found.length) throw new Error('Gemini কোনো শব্দ দেয়নি');
          if (lang === 'hinglish') for (const x of found) x.w = roman(x.w);
          log.push(`Gemini Server ${server || 1}: ${found.length}টি শব্দ তৈরি`);
          return json({ words: found, engine: 'Gemini', server: server || 1, log });
        } catch (e) {
          log.push(`Gemini Server ${server || 1} ব্যর্থ: ${e.message}`);
          if (engine === 'gemini') return json({ error: e.message, log }, 502);
        }
      }
      log.push(`Worker AI transcription শুরু${server ? ` · Server ${server}` : ''}`);
      const limit = (p, sec) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(`Worker AI ${sec}s-এ উত্তর দেয়নি`)), sec * 1000))]);

      const r = await limit(env.AI.run('@cf/openai/whisper-large-v3-turbo', body), 40);

      const words = [];
      for (const s of r.segments || []) {
        const ws = s.words;
        if (ws && ws.length) {
          for (const w of ws) {
            const t = String(w.word || '').trim();
            if (t) words.push({ w: t, s: +Number(w.start).toFixed(2), e: +Number(w.end).toFixed(2) });
          }
        } else {
          const t = String(s.text || '').trim().split(/\s+/).filter(Boolean);
          const step = (s.end - s.start) / (t.length || 1);
          t.forEach((w, i) => words.push({ w, s: +(s.start + i * step).toFixed(2), e: +(s.start + (i + 1) * step).toFixed(2) }));
        }
      }
      if (lang !== 'hinglish' && words.length) await limit(polish(env, words), 15).catch((e) => log.push(e.message));
      if (lang === 'hinglish') for (const x of words) x.w = roman(x.w);
      log.push(`Worker AI সম্পন্ন · ${words.length}টি শব্দ`);
      return json({ words, engine: 'Worker AI', server, log });
    } catch (e) {
      return json({ error: e.message || 'AI ব্যর্থ হয়েছে' }, 500);
    }
  },
};

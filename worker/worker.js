// Firebase ID token যাচাই করে; FIREBASE_PROJECT_ID আসে workflow থেকে
// Workers AI "AI" binding wrangler.toml-এ করা আছে, তাই আলাদা CF token/account id লাগে না।
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type,authorization,x-lang', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };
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
    return await crypto.subtle.verify(alg, key, b64(sig), new TextEncoder().encode(`${h}.${p}`));
  } catch {
    return false;
  }
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (!(await signedIn(req, env.FIREBASE_PROJECT_ID))) return json({ error: 'আবার sign in করুন' }, 401);
    const u = new URL(req.url);
    try {
      if (u.pathname !== '/api/transcribe' || req.method !== 'POST') return json({ error: 'not found' }, 404);

      const lang = req.headers.get('x-lang') || 'auto';
      const buf = await req.arrayBuffer();
      if (!buf.byteLength) return json({ error: 'অডিও খালি' }, 400);
      if (buf.byteLength > 20 * 1024 * 1024) return json({ error: 'এই অংশটা বড়, আবার চেষ্টা করুন' }, 400);

      const bytes = new Uint8Array(buf);
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      const body = { audio: btoa(bin), vad_filter: true };
      if (lang === 'bn' || lang === 'en') body.language = lang;

      const r = await env.AI.run('@cf/openai/whisper-large-v3-turbo', body);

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
      return json({ words });
    } catch (e) {
      return json({ error: e.message || 'AI ব্যর্থ হয়েছে' }, 500);
    }
  },
};

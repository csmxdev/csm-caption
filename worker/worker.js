// Secrets দরকার: শুধু APP_KEY
// Workers AI "AI" binding wrangler.toml-এ করা আছে, তাই আলাদা CF token/account id লাগে না।
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type,x-app-key,x-lang', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };
const json = (o, status = 200) => Response.json(o, { status, headers: CORS });

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (!env.APP_KEY || req.headers.get('x-app-key') !== env.APP_KEY) return json({ error: 'App key ভুল' }, 401);
    const u = new URL(req.url);
    try {
      if (u.pathname === '/api/ping') return json({ ok: true });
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

// Secrets: APP_KEY, GH_TOKEN, GH_REPO (user/repo), CLOUDINARY_CLOUD, CLOUDINARY_KEY, CLOUDINARY_SECRET
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type,x-app-key', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };
const json = (o, status = 200) => Response.json(o, { status, headers: CORS });
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const hash = async (alg, s) => hex(await crypto.subtle.digest(alg, new TextEncoder().encode(s)));
const isId = (s) => /^[a-f0-9]{32}$/.test(s || '');
const now = () => Math.floor(Date.now() / 1000);

async function signed(env, params) {
  const p = { ...params, timestamp: now() };
  const base = Object.keys(p).sort().map((k) => `${k}=${p[k]}`).join('&');
  return { ...p, signature: await hash('SHA-1', base + env.CLOUDINARY_SECRET), api_key: env.CLOUDINARY_KEY };
}
const api = (env, kind, action) => `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD}/${kind}/${action}`;
const cdn = (env, kind, pid, flag = '') => `https://res.cloudinary.com/${env.CLOUDINARY_CLOUD}/${kind}/upload/${flag}v${now()}/${pid}`;
const form = (o) => { const f = new FormData(); for (const k in o) f.append(k, o[k]); return f; };

async function dispatch(env, inputs) {
  const r = await fetch(`https://api.github.com/repos/${env.GH_REPO}/actions/workflows/job.yml/dispatches`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.GH_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'caption-worker' },
    body: JSON.stringify({ ref: 'main', inputs }),
  });
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (!env.APP_KEY || req.headers.get('x-app-key') !== env.APP_KEY) return json({ error: 'App key ভুল' }, 401);
    try {
      const u = new URL(req.url);
      const body = req.method === 'POST' ? await req.json() : Object.fromEntries(u.searchParams);
      if (u.pathname === '/api/ping') return json({ ok: true });
      const { job, rid } = body;
      if (!isId(job) || (rid && !isId(rid)) || (body.asset && !isId(body.asset))) return json({ error: 'bad id' }, 400);
      const dir = 'capjobs/' + (await hash('SHA-256', job + env.CLOUDINARY_SECRET)).slice(0, 32);

      switch (u.pathname) {
        case '/api/sign': {
          // asset = নিজের font বা logo
          // bin এক্সটেনশন Cloudinary-র restricted-type তালিকায় থাকায় unsigned delivery-তে 401 দেয়,
          // তাই font/logo-কে পরিচিত নিরাপদ এক্সটেনশন (ttf/png) দিয়েই রাখা হচ্ছে
          const ext = { ttf: 1, png: 1 }[body.ext] ? body.ext : 'bin';
          const [kind, name] = body.asset ? ['raw', `asset-${body.asset}.${ext}`] : ['video', 'in'];
          const extra = body.asset ? { access_mode: 'public' } : {};
          return json({ url: api(env, kind, 'upload'), fields: await signed(env, { public_id: `${dir}/${name}`, ...extra }) });
        }
        case '/api/transcribe':
          await dispatch(env, { mode: 'transcribe', job, lang: ['bn', 'en'].includes(body.lang) ? body.lang : 'auto' });
          return json({ ok: true });
        case '/api/render': {
          if (!rid || !body.conf) return json({ error: 'bad request' }, 400);
          const fields = await signed(env, { public_id: `${dir}/conf-${rid}.json` });
          const file = new Blob([JSON.stringify(body.conf)], { type: 'application/json' });
          const up = await fetch(api(env, 'raw', 'upload'), { method: 'POST', body: form({ ...fields, file }) });
          if (!up.ok) throw new Error(`Cloudinary ${up.status}`);
          await dispatch(env, { mode: 'render', job, rid });
          return json({ ok: true });
        }
        case '/api/words':
        case '/api/status': {
          const name = u.pathname === '/api/words' ? 'words' : `done-${rid}`;
          const r = await fetch(cdn(env, 'raw', `${dir}/${name}.json`));
          if (r.status === 404) return json({ pending: true });
          if (!r.ok) throw new Error(`Cloudinary ${r.status}`);
          const data = await r.json();
          if (data.ok) data.url = cdn(env, 'video', `${dir}/out-${rid}.mp4`, 'fl_attachment/');
          return json(data);
        }
        case '/api/delete': {
          const items = [['video', `${dir}/in`], ['raw', `${dir}/words.json`]];
          for (const r of body.rids || []) if (isId(r)) items.push(['video', `${dir}/out-${r}`], ['raw', `${dir}/conf-${r}.json`], ['raw', `${dir}/done-${r}.json`]);
          for (const a of body.assets || []) if (isId(a)) items.push(['raw', `${dir}/asset-${a}.ttf`], ['raw', `${dir}/asset-${a}.png`], ['raw', `${dir}/asset-${a}.bin`]);
          for (const [kind, pid] of items) {
            const res = await fetch(api(env, kind, 'destroy'), { method: 'POST', body: form(await signed(env, { public_id: pid, invalidate: 'true' })) });
            if (!res.ok) throw new Error(`Cloudinary ${res.status}`);
          }
          return json({ ok: true });
        }
        default:
          return json({ error: 'not found' }, 404);
      }
    } catch (e) {
      return json({ error: e.message }, 500);
    }
  },
};

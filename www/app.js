const $ = (id) => document.getElementById(id);
const store = { get: (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
for (const id of ['api', 'key']) { $(id).value = store.get(id) || (id === 'api' ? window.API_URL || '' : ''); $(id).onchange = () => store.set(id, $(id).value.trim()); }
$('setup').open = !store.get('key');

const newId = () => crypto.randomUUID().replace(/-/g, '');
const say = (t) => ($('msg').textContent = t);
let job = '', words = [], lines = [], rids = [];

async function call(path, body) {
  const base = $('api').value.trim().replace(/\/$/, '');
  if (!base) throw new Error('সেটিংসে Worker URL দিন');
  const get = path === 'words' || path === 'status';
  const r = await fetch(`${base}/api/${path}${get ? '?' + new URLSearchParams(body) : ''}`, {
    method: get ? 'GET' : 'POST',
    headers: { 'x-app-key': $('key').value.trim(), 'content-type': 'application/json' },
    body: get ? undefined : JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({ error: `Error ${r.status}` }));
  if (data.error) throw new Error(data.error);
  return data;
}

async function poll(path, body, label) {
  const start = Date.now();
  while (Date.now() - start < 25 * 60000) {
    await new Promise((ok) => setTimeout(ok, 8000));
    const d = await call(path, body);
    if (!d.pending) return d;
    say(`${label}… ${Math.round((Date.now() - start) / 1000)}s`);
  }
  throw new Error('সময় শেষ, GitHub Actions log দেখুন');
}

async function guard(btn, fn) {
  btn.disabled = true;
  try { await fn(); } catch (e) { say('❌ ' + e.message); }
  btn.disabled = false;
}

$('go').onclick = () => guard($('go'), async () => {
  const file = $('file').files[0];
  if (!file) throw new Error('ভিডিও বাছাই করুন');
  if (file.size > 100e6) throw new Error('ফাইল ১০০MB-এর বেশি');
  job = newId(); rids = []; $('editor').hidden = true; $('dl').hidden = true;
  say('আপলোড হচ্ছে…');
  const sign = await call('sign', { job });
  const fd = new FormData();
  for (const k in sign.fields) fd.append(k, sign.fields[k]);
  fd.append('file', file);
  const up = await fetch(sign.url, { method: 'POST', body: fd });
  if (!up.ok) throw new Error('আপলোড ব্যর্থ');
  await call('transcribe', { job, lang: $('lang').value });
  words = (await poll('words', { job }, 'Caption তৈরি হচ্ছে')).words;
  $('vid').src = URL.createObjectURL(file);
  $('editor').hidden = false;
  group();
  say('✅ লেখা দেখে নিন, তারপর Render করুন');
});

function group() {
  const per = Math.max(1, +$('per').value || 4);
  lines = [];
  let cur = [];
  for (const w of words) {
    if (cur.length && (cur.length >= per || w.s - cur[cur.length - 1].e > 0.7)) { lines.push(cur); cur = []; }
    cur.push(w);
  }
  if (cur.length) lines.push(cur);
  $('lines').replaceChildren(...lines.map((line, i) => {
    const input = document.createElement('input');
    input.value = line.map((w) => w.w).join(' ');
    input.style.marginBottom = '6px';
    input.onchange = () => edit(i, input.value);
    input.onfocus = () => ($('vid').currentTime = line[0]?.s || 0);
    return input;
  }));
}

function edit(i, text) {
  const old = lines[i], t = text.trim().split(/\s+/).filter(Boolean);
  const from = old[0].s, to = old[old.length - 1].e, step = (to - from) / (t.length || 1);
  const next = t.map((w, j) => t.length === old.length ? { ...old[j], w } : { w, s: from + j * step, e: from + (j + 1) * step });
  // শব্দ মুছে গেলেও সময় হারাবে না
  words.splice(words.indexOf(old[0]), old.length, ...(next.length ? next : [{ w: '', s: from, e: to }]));
  lines[i] = next.length ? next : [{ w: '', s: from, e: to }];
}
$('per').onchange = () => { words = words.filter((w) => w.w); group(); };

const style = () => Object.fromEntries(['template', 'font', 'position', 'color', 'highlight', 'size'].map((k) => [k, $(k).value]));

// ভিডিওর আকার অনুযায়ী preview বক্স
$('vid').onloadedmetadata = () => ($('stage').style.aspectRatio = `${$('vid').videoWidth}/${$('vid').videoHeight}`);

function preview() {
  requestAnimationFrame(preview);
  const t = $('vid').currentTime, s = style(), cap = $('cap');
  const line = lines.find((l) => t >= l[0].s && t <= l[l.length - 1].e);
  cap.replaceChildren();
  if (!line) return;
  cap.style.cssText = `font-family:'${s.font}',sans-serif;color:${s.color};font-size:${s.size}cqmin;` +
    (s.position === 'top' ? 'top:10%' : s.position === 'middle' ? 'top:45%' : 'bottom:10%');
  let i = 0;
  line.forEach((w, j) => { if (t >= w.s) i = j; });
  (s.template === 'pop' ? [line[i]] : line).forEach((w) => {
    const span = document.createElement('span');
    span.textContent = w.w + ' ';
    if (w === line[i] && s.template !== 'minimal') {
      if (s.template === 'box') span.style.cssText = `color:#000;text-shadow:none;-webkit-text-stroke:6px ${s.highlight};paint-order:stroke`;
      else span.style.color = s.highlight;
    }
    cap.append(span);
  });
}
preview();

$('render').onclick = () => guard($('render'), async () => {
  const rid = newId(); rids.push(rid); $('dl').hidden = true;
  say('Render শুরু হচ্ছে…');
  await call('render', { job, rid, conf: { style: style(), lines } });
  const d = await poll('status', { job, rid }, 'Render হচ্ছে');
  $('dl').href = d.url; $('dl').hidden = false;
  say('✅ ভিডিও তৈরি');
});

$('del').onclick = () => guard($('del'), async () => {
  await call('delete', { job, rids });
  $('dl').hidden = true; $('editor').hidden = true;
  say('✅ মুছে ফেলা হয়েছে');
});

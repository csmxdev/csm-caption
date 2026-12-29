// draft save, undo/redo, export option, admin panel
const dbp = new Promise((ok, no) => { const r = indexedDB.open('csm', 1); r.onupgradeneeded = () => r.result.createObjectStore('d', { keyPath: 'job' }); r.onsuccess = () => ok(r.result); r.onerror = no; });
const tx = async (mode, fn) => { const db = await dbp; return new Promise((ok, no) => { const t = db.transaction('d', mode), r = fn(t.objectStore('d')); t.oncomplete = () => ok(r.result); t.onerror = no; }); };
const state = () => ({ lines: P.lines, edit: P.edit, style, layers: P.layers.map(({ img, ...l }) => (img ? { ...l, src: img.src } : l)) });
const layersFrom = (list) => Promise.all(list.map(async ({ src, ...l }) => { if (src) { l.img = new Image(); l.img.src = src; await l.img.decode(); } return l; }));

let undo = [], redos = [], seen = '', last = '', job_ = '', saved = '';
function save(force) {
  if (!P || !P.uri || P.loading) return;
  const key = JSON.stringify([state(), P.music && [P.music.name, P.music.volume, P.music.duck], P.voices.map((v) => [v.t, v.volume]), P.fontId]);
  if (key === saved && force !== true) return;
  saved = key;
  tx('readwrite', (s) => s.put({ job: P.job, at: Date.now(), uri: P.uri, local: P.local, name: P.name, thumb: P.thumb, duration: P.duration, wm: P.wm, pos: vid.currentTime, ...JSON.parse(JSON.stringify(state())),
    music: P.music && { blob: P.music.blob, name: P.music.name, volume: P.music.volume, duck: P.music.duck },
    voices: P.voices.map(({ t, volume, blob }) => ({ t, volume, blob })), font: P.fontBlob && { blob: P.fontBlob, id: P.fontId, name: P.fontName } })).catch(() => { saved = ''; toast('Draft save হয়নি'); });
}
function tick() {
  if (!P || P.loading || task || grab || !vid.paused || screen !== 'editor') return;
  if (P.job !== job_) { job_ = P.job; undo = []; redos = []; last = seen = JSON.stringify(state()); }
  const now = JSON.stringify(state());
  if (now !== last && now === seen) { undo.push(last); if (undo.length > 20) undo.shift(); redos = []; last = now; }
  seen = now; save();
}
setInterval(tick, 700);
document.addEventListener('visibilitychange', () => document.hidden && save(true));

async function travel(from, to) {
  tick();
  const now = JSON.stringify(state());
  if (now !== last) { undo.push(last); redos = []; last = now; }
  if (!from().length) return;
  to().push(last); last = seen = from().pop();
  const s = JSON.parse(last);
  P.lines = s.lines; P.edit = s.edit; Object.assign(style, s.style); P.layers = await layersFrom(s.layers); P.sel = P.pick = -1;
  applyLook(); fit(); drawTimeline(); if (panel) openPanel(panel);
}
$('export').before(el('button', { className: 'mini', textContent: '↶', onclick: () => travel(() => undo, () => redos) }), el('button', { className: 'mini', textContent: '↷', onclick: () => travel(() => redos, () => undo) }));
const select = (id, opts, def) => { const n = el('select', { id }, ...opts.map(([v, t]) => el('option', { value: v, textContent: t }))); n.value = store.get(id) || def; n.onchange = () => store.set(id, n.value); return n; };
$('export').before(select('res', [240, 360, 720, 1080].map((v) => [v, v + 'p']), 720), select('fps', [25, 60, 120].map((v) => [v, v + 'fps']), 60));
$('export').parentElement.style.flexWrap = 'wrap';

const drafts = el('div', { id: 'drafts' }); $('newProject').after(drafts);
async function listDrafts() {
  const all = (await tx('readonly', (s) => s.getAll())).sort((a, b) => b.at - a.at);
  const card = (d, open, ...btns) => el('div', { className: 'proj' }, el('button', { onclick: open }, el('img', { src: d.thumb || 'icon.png', alt: '', onerror: (e) => { e.target.onerror = null; e.target.src = 'icon.png'; } }), el('span', { textContent: clock(d.duration || 0) })),
    el('b', { textContent: d.name || 'Draft' }), el('small', { textContent: new Date(d.at).toLocaleDateString('bn-BD') }), el('div', {}, ...btns));
  const btn = (textContent, onclick) => el('button', { className: 'mini', textContent, onclick });
  drafts.replaceChildren(...all.map((d) => card(d, () => openDraft(d), btn('☁↑', () => upload(d)),
    btn('✕', async () => { if (confirm('Draft মুছবেন?')) { await tx('readwrite', (s) => s.delete(d.job)); listDrafts(); } }))));
  try {
    const { items, used } = await cloud({ op: 'list' });
    cloudBox.replaceChildren(el('b', { textContent: `Cloud backup · ${(used / 1048576).toFixed(0)} / 1024 MB` }), ...Object.entries(items).map(([job, d]) => card(d, () => download(job, d),
      btn('✕', async () => { if (confirm('Cloud থেকে মুছবেন?')) { try { await cloud({ op: 'delete', job }); } catch (e) { toast(e.message); } listDrafts(); } }))));
  } catch (e) { cloudBox.textContent = e.message; }
}

const cloudBox = el('div', { id: 'cloud' }); drafts.after(cloudBox);
const cloud = async (body) => {
  const r = await fetch(`${apiBase()}/api/backup`, { method: 'POST', headers: { authorization: `Bearer ${await token()}` }, body: JSON.stringify(body) });
  const d = await r.json(); if (d.error) throw new Error(d.error); return d;
};
const dataUrl = async (blob) => `data:${blob.type || 'application/octet-stream'};base64,${await base64Of(blob)}`;
const blobOf = async (url) => (await fetch(url)).blob();
async function pack(o, fn) {
  const c = { ...o };
  if (c.music) c.music = { ...c.music, blob: await fn(c.music.blob) };
  if (c.font) c.font = { ...c.font, blob: await fn(c.font.blob) };
  c.voices = await Promise.all(c.voices.map(async (v) => ({ ...v, blob: await fn(v.blob) })));
  return c;
}
let busy = false;
async function upload(d) {
  if (busy) return; busy = true;
  try {
    toast('Upload হচ্ছে, app বন্ধ করবেন না…');
    const path = d.local || (await Media.open({ uri: d.uri, slot: 'video' })).path;
    const video = await blobOf(Cap.convertFileSrc(path));
    const data = new Blob([JSON.stringify(await pack({ ...d, local: '' }, dataUrl))]);
    if (data.size > 10e6) throw new Error('গান/voice মিলে ১০MB-এর বেশি, backup হবে না');
    const sign = await cloud({ op: 'sign', job: d.job, bytes: video.size + data.size });
    for (const [type, file] of [['video', video], ['raw', data]]) {
      const f = new FormData(); Object.entries(sign[type]).forEach(([k, v]) => f.append(k, v)); f.append('file', file);
      const r = await fetch(`https://api.cloudinary.com/v1_1/${sign.cloud}/${type}/upload`, { method: 'POST', body: f });
      if (!r.ok) throw new Error((await r.json()).error?.message || 'Upload ব্যর্থ');
    }
    await cloud({ op: 'commit', job: d.job, name: d.name, thumb: d.thumb, duration: d.duration });
    toast('Backup হয়েছে ✅'); listDrafts();
  } catch (e) { toast('❌ ' + e.message); }
  busy = false;
}
async function download(job, item) {
  if (busy || !confirm('এই project ফোনে নামাবেন?')) return; busy = true;
  try {
    toast('Download হচ্ছে…');
    const d = await pack(JSON.parse(await (await blobOf(item.data)).text()), blobOf);
    const video = await blobOf(item.video), dir = `restore-${job}`;
    await Media.ensureDir({ name: dir });
    let out;
    for (let i = 0; i < video.size; i += 1 << 19) out = await Media.writeBytes({ dir, name: 'video.mp4', base64: await base64Of(video.slice(i, i + (1 << 19))), append: i > 0 });
    await tx('readwrite', (s) => s.put({ ...d, local: out.path, at: Date.now() }));
    toast('নামানো হয়েছে ✅'); listDrafts();
  } catch (e) { toast('❌ ' + e.message); }
  busy = false;
}

async function openDraft(d) {
  try {
    const path = d.local || (await Media.open({ uri: d.uri, slot: 'video' })).path;
    const layers = await layersFrom(d.layers);
    P = { ...d, path, src: Cap.convertFileSrc(path), layers, sel: -1, pick: -1, hasAudio: true, music: null, voices: [], fontId: null, restored: true, loading: true };
    Object.assign(style, d.style); $('music').removeAttribute('src');
    if (d.music) { P.music = { ...d.music, buffer: await decodeAudio(await d.music.blob.arrayBuffer()) }; $('music').src = URL.createObjectURL(d.music.blob); }
    for (const v of d.voices) P.voices.push({ ...v, buffer: await decodeAudio(await v.blob.arrayBuffer()), audio: new Audio(URL.createObjectURL(v.blob)) });
    if (d.font) { const f = new FontFace('CsmCustom', await d.font.blob.arrayBuffer()); document.fonts.add(await f.load()); Object.assign(P, { fontId: d.font.id, fontName: d.font.name, fontBlob: d.font.blob }); }
    vid.src = P.src; vid.addEventListener('loadeddata', () => { vid.currentTime = d.pos; P.loading = false; }, { once: true });
    $('film').replaceChildren(); show('editor'); drawTimeline(); applyLook();
  } catch { toast('Draft খোলা গেল না। মূল ভিডিওটা ফোনে আছে কিনা দেখুন'); }
}

const admin = async (body) => {
  const r = await fetch(`${apiBase()}/api/admin`, { method: 'POST', headers: { authorization: `Bearer ${await token()}` }, body: JSON.stringify(body) });
  const d = await r.json(); if (d.error) throw new Error(d.error); return d;
};
const panelCard = el('div', { className: 'card' }); $('settings').append(panelCard);
async function adminPanel() {
  panelCard.hidden = session?.email !== 'csm.mohasin@gmail.com';
  if (panelCard.hidden) return;
  try {
    const { users } = await admin({});
    const act = (b) => async () => { try { await admin(b()); adminPanel(); } catch (e) { toast(e.message); } };
    panelCard.replaceChildren(el('b', { textContent: 'Admin panel' }), ...Object.entries(users || {}).map(([uid, u]) => {
      const n = el('input', { type: 'number', value: 20, style: 'width:5em' });
      return el('div', {}, el('p', { textContent: `${u.email} · ${u.credits} credit${u.disabled ? ' · বন্ধ' : ''}` }), n,
        ghost('Credit দিন', act(() => ({ uid, add: +n.value }))), ghost(u.disabled ? 'চালু করুন' : 'Disable', act(() => ({ uid, disabled: !u.disabled }))));
    }));
  } catch (e) { panelCard.textContent = e.message; }
}
$('openSettings').addEventListener('click', adminPanel);
const show_ = show; show = (n, p) => { if (screen === 'editor') save(true); show_(n, p); if (n === 'home') listDrafts(); };
if (screen === 'home') listDrafts();

// Bug log
let logs = [];
try { logs = JSON.parse(store.get('logs') || '[]'); } catch {}
const logBox = el('pre', { style: 'white-space:pre-wrap;word-break:break-word;font-size:11px;max-height:45vh;overflow:auto;user-select:text' });
let captionRunActive = false;
const captionRunLog = $('captionRunLog');
function dlog(text) {
  const entry = `${new Date().toLocaleTimeString()} ${text}`;
  logs.push(entry); logs = logs.slice(-200);
  store.set('logs', JSON.stringify(logs)); logBox.textContent = logs.join('\n');
  if (captionRunActive) {
    captionRunLog.textContent += `${entry}\n`;
    captionRunLog.scrollTop = captionRunLog.scrollHeight;
  }
}
function beginCaptionRun(label) {
  captionRunActive = true;
  captionRunLog.textContent = '';
  dlog(`নতুন run · ${label}`);
}
function endCaptionRun() { captionRunActive = false; }
logBox.textContent = logs.join('\n');
window.addEventListener('error', (e) => dlog(`JS error: ${e.message} (${e.filename.split('/').pop()}:${e.lineno})`));
window.addEventListener('unhandledrejection', (e) => dlog(`Promise error: ${e.reason?.message || e.reason}`));
const toast_ = toast; toast = (t) => { if (t.startsWith('❌')) dlog(t); toast_(t); };
$('settings').append(el('div', { className: 'card' }, el('b', { textContent: 'Caption engine' }),
  el('p', { className: 'dim', textContent: 'Caption তৈরি করার সময় ভাষা, engine এবং server বেছে নিন।' }),
  el('b', { textContent: 'Bug log' }), logBox,
  ghost('Log copy করুন', () => navigator.clipboard.writeText(logs.join('\n')).then(() => toast('Copy হয়েছে'), () => toast('চেপে ধরে copy করুন'))),
  ghost('Log মুছুন', () => { logs = []; store.set('logs', ''); logBox.textContent = ''; })));

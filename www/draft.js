// draft save, undo/redo, export option, admin panel
const dbp = new Promise((ok, no) => { const r = indexedDB.open('csm', 1); r.onupgradeneeded = () => r.result.createObjectStore('d', { keyPath: 'job' }); r.onsuccess = () => ok(r.result); r.onerror = no; });
const tx = async (mode, fn) => { const db = await dbp; return new Promise((ok, no) => { const t = db.transaction('d', mode), r = fn(t.objectStore('d')); t.oncomplete = () => ok(r.result); t.onerror = no; }); };
const state = () => ({ lines: P.lines, edit: P.edit, style, layers: P.layers.map(({ img, ...l }) => (img ? { ...l, src: img.src } : l)) });
const layersFrom = (list) => Promise.all(list.map(async ({ src, ...l }) => { if (src) { l.img = new Image(); l.img.src = src; await l.img.decode(); } return l; }));

let undo = [], redos = [], seen = '', last = '', job_ = '', saved = '';
function save() {
  if (!P || !P.uri || P.loading) return;
  const key = JSON.stringify([state(), vid.currentTime.toFixed(1), P.music && [P.music.name, P.music.volume, P.music.duck], P.voices.map((v) => [v.t, v.volume]), P.fontId]);
  if (key === saved) return;
  saved = key;
  tx('readwrite', (s) => s.put({ job: P.job, at: Date.now(), uri: P.uri, name: P.name, thumb: P.thumb, duration: P.duration, wm: P.wm, pos: vid.currentTime, ...JSON.parse(JSON.stringify(state())),
    music: P.music && { blob: P.music.blob, name: P.music.name, volume: P.music.volume, duck: P.music.duck },
    voices: P.voices.map(({ t, volume, blob }) => ({ t, volume, blob })), font: P.fontBlob && { blob: P.fontBlob, id: P.fontId, name: P.fontName } })).catch(() => { saved = ''; toast('Draft save হয়নি'); });
}
function tick() {
  if (!P || P.loading || task || grab) return;
  if (P.job !== job_) { job_ = P.job; undo = []; redos = []; last = seen = JSON.stringify(state()); }
  const now = JSON.stringify(state());
  if (now !== last && now === seen) { undo.push(last); if (undo.length > 20) undo.shift(); redos = []; last = now; }
  seen = now; save();
}
setInterval(tick, 700);
document.addEventListener('visibilitychange', () => document.hidden && save());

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
  drafts.replaceChildren(...all.map((d) => el('div', { className: 'row' }, ghost(`${d.name || 'Draft'} · ${new Date(d.at).toLocaleString('bn-BD')}`, () => openDraft(d)),
    el('button', { className: 'mini', textContent: '✕', onclick: async () => { if (confirm('Draft মুছবেন?')) { await tx('readwrite', (s) => s.delete(d.job)); listDrafts(); } } }))));
}
async function openDraft(d) {
  try {
    const { path } = await Media.open({ uri: d.uri, slot: 'video' });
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
$('home').querySelector('header').addEventListener('click', listDrafts);
const show_ = show; show = (n, p) => { if (screen === 'editor') save(); show_(n, p); if (n === 'home') listDrafts(); };
if (screen === 'home') listDrafts();

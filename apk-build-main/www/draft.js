// draft save, undo/redo, export option, admin panel
const dbp = new Promise((ok, no) => { const r = indexedDB.open('csm', 1); r.onupgradeneeded = () => r.result.createObjectStore('d', { keyPath: 'job' }); r.onsuccess = () => ok(r.result); r.onerror = no; });
const tx = async (mode, fn) => { const db = await dbp; return new Promise((ok, no) => { const t = db.transaction('d', mode), r = fn(t.objectStore('d')); t.oncomplete = () => ok(r.result); t.onerror = no; }); };
let historyAssets = new Map(), historyAssetIds = new WeakMap();
function historyAsset(blob, buffer) {
  if (!blob) return '';
  let id = historyAssetIds.get(blob);
  if (!id) { id = newId(); historyAssetIds.set(blob, id); }
  historyAssets.set(id, { blob, buffer });
  return id;
}
const state = () => ({
  lines: P.lines, edit: P.edit, style, design: P.design || null, tracks: P.tracks || {},
  clips: P.clips?.map(({ frames, ...clip }) => ({ ...clip, local: clip.path })) || [],
  selectedClipId: P.selectedClipId, activeClipIndex: P.activeClipIndex,
  name: P.name, wm: P.wm,
  music: P.music && { assetId: historyAsset(P.music.blob, P.music.buffer), name: P.music.name, volume: P.music.volume, duck: P.music.duck },
  voices: P.voices.map(({ blob, buffer, t, volume, muted, name, trimStart, trimEnd, fadeIn, fadeOut }) => ({
    assetId: historyAsset(blob, buffer), t, volume, name, trimStart, trimEnd,
    muted: !!muted, fadeIn: fadeIn || 0, fadeOut: fadeOut || 0,
  })),
  font: P.fontBlob && { assetId: historyAsset(P.fontBlob), id: P.fontId, name: P.fontName },
  layers: P.layers.map(({ img, ...l }) => (img ? { ...l, src: img.src } : l)),
});
const layersFrom = (list) => Promise.all(list.map(async ({ src, ...l }) => { if (src) { l.img = new Image(); l.img.src = src; await l.img.decode(); } return l; }));

let undo = [], redos = [], seen = '', last = '', job_ = '', saved = '';
function save(force) {
  if (!P || !P.uri || P.loading) return;
  const key = JSON.stringify([state(), P.music && [P.music.name, P.music.volume, P.music.duck], P.voices.map((v) => [v.t, v.volume]), P.fontId]);
  if (key === saved && force !== true) return;
  saved = key;
  tx('readwrite', (s) => s.put({ job: P.job, at: Date.now(), uri: P.uri, local: P.local, name: P.name, thumb: P.thumb, duration: P.duration, wm: P.wm, pos: projectTime(), templateId: P.templateId || '', templateName: P.templateName || '', ...JSON.parse(JSON.stringify(state())),
    music: P.music && { blob: P.music.blob, name: P.music.name, volume: P.music.volume, duck: P.music.duck },
    voices: P.voices.map(({ t, volume, muted, blob, name, trimStart, trimEnd, fadeIn, fadeOut }) => ({
      t, volume, muted: !!muted, blob, name, trimStart, trimEnd, fadeIn: fadeIn || 0, fadeOut: fadeOut || 0,
    })), font: P.fontBlob && { blob: P.fontBlob, id: P.fontId, name: P.fontName } })).catch(() => { saved = ''; toast('Draft save হয়নি'); });
}
function tick() {
  if (!P || P.loading || task || grab || !vid.paused || screen !== 'editor') return;
  if (P.job !== job_) {
    job_ = P.job; undo = []; redos = []; saved = '';
    historyAssets = new Map(); historyAssetIds = new WeakMap();
    last = seen = JSON.stringify(state());
  }
  const now = JSON.stringify(state());
  if (now !== last && now === seen) { undo.push(last); if (undo.length > 50) undo.shift(); redos = []; last = now; }
  seen = now; save();
}
setInterval(tick, 700);
document.addEventListener('visibilitychange', () => document.hidden && save(true));

async function travel(from, to) {
  tick();
  const now = JSON.stringify(state());
  if (now !== last) { undo.push(last); redos = []; last = now; }
  if (!from().length) return;
  const s = JSON.parse(from().at(-1));
  const musicAsset = s.music && historyAssets.get(s.music.assetId);
  const voiceAssets = s.voices.map((voice) => historyAssets.get(voice.assetId));
  const fontBlob = s.font ? historyAssets.get(s.font.assetId)?.blob : null;
  if (s.music && !musicAsset?.blob) return toast('Undo history-এর audio আর পাওয়া যাচ্ছে না');
  if (voiceAssets.some((asset) => !asset?.blob || !asset.buffer)) return toast('Undo history-এর voice recording আর পাওয়া যাচ্ছে না');
  if (s.font && !fontBlob) return toast('Undo history-এর font আর পাওয়া যাচ্ছে না');
  to().push(last); last = seen = from().pop();
  const playhead = projectTime();
  $('music').pause();
  const oldMusicUrl = $('music').src;
  if (oldMusicUrl.startsWith('blob:')) URL.revokeObjectURL(oldMusicUrl);
  for (const voice of P.voices) {
    voice.audio.pause();
    if (voice.audio.src.startsWith('blob:')) URL.revokeObjectURL(voice.audio.src);
  }
  P.lines = s.lines; P.design = s.design; P.tracks = s.tracks; P.name = s.name; P.wm = s.wm;
  designText = ''; P.edit = s.edit; style = { ...s.style }; P.layers = await layersFrom(s.layers); P.sel = P.pick = -1;
  P.music = s.music ? { ...s.music, ...musicAsset } : null;
  if (P.music) $('music').src = URL.createObjectURL(P.music.blob);
  else $('music').removeAttribute('src');
  P.voices = s.voices.map((voice, index) => {
    const asset = voiceAssets[index];
    return { ...voice, ...asset, audio: new Audio(URL.createObjectURL(asset.blob)) };
  });
  P.fontBlob = fontBlob;
  P.fontId = s.font?.id || null;
  P.fontName = s.font?.name || '';
  $('editorProjectName').textContent = P.name || 'New project';
  if (s.clips?.length) {
    P.clips = s.clips;
    P.selectedClipId = s.selectedClipId || P.clips[0].id;
    P.activeClipIndex = Math.max(0, Math.min(s.activeClipIndex || 0, P.clips.length - 1));
    captureClipOwnership();
    syncClipTimeline();
    const time = Math.min(playhead, P.duration - 0.01);
    seekProjectTime(time, false);
  }
  applyLook(); fit(); drawTimeline(); if (panel) openPanel(panel);
}
const select = (id, opts, def) => {
  const n = el('select', { id }, ...opts.map(([v, t]) => el('option', { value: v, textContent: t })));
  const saved = store.get(id);
  n.value = opts.some(([value]) => String(value) === saved) ? saved : def;
  n.onchange = () => store.set(id, n.value);
  return n;
};
$('exportResolution').append(select('res', [240, 360, 480, 720, 1080].map((v) => [v, v + 'p']), 720));
$('exportFps').append(select('fps', [24, 25, 30, 50, 60].map((v) => [v, v + ' fps']), 30));

const drafts = el('div', { id: 'drafts' }); $('home').querySelector('.home-section').after(drafts);
let draftFilter = 'recent';
const draftTabs = el('div', { className: 'draft-tabs' },
  ...[['recent', 'Recent'], ['all', 'All drafts']].map(([value, label]) => el('button', {
    className: value === draftFilter ? 'active' : '', textContent: label, onclick: () => { draftFilter = value; listDrafts(); },
  })));
drafts.before(draftTabs);
async function listDrafts() {
  const all = (await tx('readonly', (s) => s.getAll())).sort((a, b) => b.at - a.at);
  const visible = draftFilter === 'recent' ? all.slice(0, 4) : all;
  const card = (d, open, ...btns) => el('div', { className: 'proj' }, el('button', { className: 'project-preview', onclick: open, 'aria-label': `Open ${d.name || 'draft'}` }, el('img', { src: d.thumb || 'icon.png', alt: '', onerror: (e) => { e.target.onerror = null; e.target.src = 'icon.png'; } }), el('span', { textContent: clock(d.duration || 0) })),
    el('b', { textContent: d.name || 'Draft' }), el('small', { textContent: `Edited ${new Date(d.at).toLocaleDateString('bn-BD')}` }), el('div', { className: 'project-actions' }, ...btns));
  const btn = (textContent, title, onclick) => el('button', { className: 'mini', textContent, title, onclick });
  drafts.replaceChildren(...visible.map((d) => card(d, () => openDraft(d), btn('↑', 'Upload to cloud', () => upload(d)),
    btn('✎', 'Rename draft', async () => {
      const name = prompt('Draft-এর নতুন নাম দিন', d.name || 'Draft');
      if (name?.trim()) { d.name = name.trim().slice(0, 80); d.at = Date.now(); await tx('readwrite', (s) => s.put(d)); listDrafts(); }
    }),
    btn('⧉', 'Duplicate draft', async () => {
      const copy = structuredClone(d); copy.job = newId(); copy.name = `${d.name || 'Draft'} copy`; copy.at = Date.now();
      await tx('readwrite', (s) => s.put(copy)); listDrafts();
    }),
    btn('×', 'Delete draft', async () => { if (confirm('এই draft মুছবেন?')) { await tx('readwrite', (s) => s.delete(d.job)); listDrafts(); } }))));
  if (!all.length) drafts.replaceChildren(el('div', { className: 'empty-state' }, el('span', { textContent: '✦' }), el('b', { textContent: 'এখনও কোনো draft নেই' }), el('small', { textContent: 'নতুন project শুরু করলে আপনার edit এখানে auto-save হবে।' })));
  try {
    const { items, used } = await cloud({ op: 'list' });
    const percent = Math.min(100, used / 1024 ** 3 * 100);
    storageMeterFill.style.width = `${percent}%`;
    storageSummary.textContent = `${(used / 1048576).toFixed(1)} MB / 1 GB used · ${percent.toFixed(1)}%`;
    const cards = Object.entries(items).map(([job, d]) => card(d, () => download(job, d),
      btn('↓', 'Download backup', () => download(job, d)),
      btn('×', 'Delete cloud backup', async () => { if (confirm('Cloud থেকে মুছবেন?')) { try { await cloud({ op: 'delete', job }); } catch (e) { toast(e.message); } listDrafts(); } })));
    cloudList.replaceChildren(...cards);
    if (!cards.length) cloudList.append(el('div', { className: 'empty-state' }, el('span', { textContent: '☁' }), el('b', { textContent: 'Cloud backup এখন খালি' }), el('small', { textContent: 'যে কোনো draft-এর ↑ button দিয়ে backup নিন।' })));
  } catch (e) { cloudList.textContent = e.message; }
}

const cloudBox = el('div', { id: 'cloud', className: 'card' }); $('home').querySelector('.cloud-section').after(cloudBox);
const storageMeterFill = el('i');
const storageSummary = el('p', { className: 'dim' });
const cloudList = el('div', { className: 'cloud-projects' });
cloudBox.append(el('div', { className: 'storage-meter' }, storageMeterFill), storageSummary, cloudList);
const transferStatus = el('div', { className: 'transfer-status', hidden: true },
  el('span', { id: 'transferLabel' }), el('b', { id: 'transferPercent', textContent: '0%' }),
  el('progress', { id: 'transferProgress', max: 100, value: 0 }));
cloudBox.after(transferStatus);
const setTransfer = (label, percent = null) => {
  transferStatus.hidden = false; $('transferLabel').textContent = label;
  $('transferPercent').textContent = percent == null ? '…' : `${Math.round(percent)}%`;
  if (percent != null) $('transferProgress').value = percent;
};
const cloud = async (body) => {
  return apiFetch('/api/backup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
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
    if (d.clips?.length > 1) throw new Error('Cloud backup এখন single-video draft-এর জন্য। Multi-clip project ফোনে auto-save হচ্ছে।');
    setTransfer(`Preparing ${d.name || 'project'} upload`, 0);
    const path = d.local || (await Media.open({ uri: d.uri, slot: 'video' })).path;
    const video = await blobOf(Cap.convertFileSrc(path));
    const portable = {
      ...d, local: '',
      clips: d.clips?.map(({ path: _path, local: _local, src: _src, ...clip }) => clip),
    };
    const data = new Blob([JSON.stringify(await pack(portable, dataUrl))]);
    if (data.size > 10e6) throw new Error('গান/voice মিলে ১০MB-এর বেশি, backup হবে না');
    const sign = await cloud({ op: 'sign', job: d.job, bytes: video.size + data.size });
    const uploads = [['video', video], ['raw', data]];
    for (let index = 0; index < uploads.length; index++) {
      const [type, file] = uploads[index];
      const f = new FormData(); Object.entries(sign[type]).forEach(([k, v]) => f.append(k, v)); f.append('file', file);
      setTransfer(`Uploading ${type === 'video' ? 'video' : 'project data'} · ${index + 1}/${uploads.length}`, 0);
      await new Promise((resolve, reject) => {
        const request = new XMLHttpRequest();
        request.open('POST', `https://api.cloudinary.com/v1_1/${sign.cloud}/${type}/upload`);
        request.upload.onprogress = (event) => {
          if (!event.lengthComputable) return;
          const progress = ((index + event.loaded / event.total) / uploads.length) * 100;
          setTransfer(`Uploading ${type === 'video' ? 'video' : 'project data'} · ${index + 1}/${uploads.length}`, progress);
        };
        request.onerror = () => reject(new Error('Cloudinary-তে পৌঁছানো যায়নি'));
        request.onload = () => {
          const result = JSON.parse(request.responseText || '{}');
          if (request.status < 200 || request.status >= 300) return reject(new Error(result.error?.message || `Upload error ${request.status}`));
          resolve();
        };
        request.send(f);
      });
    }
    await cloud({ op: 'commit', job: d.job, name: d.name, thumb: d.thumb, duration: d.duration });
    setTransfer('Cloud backup complete', 100); toast('Backup হয়েছে ✅'); listDrafts();
  } catch (e) { setTransfer(`Upload failed · ${e.message}`); toast('❌ ' + e.message); }
  finally { busy = false; setTimeout(() => (transferStatus.hidden = true), 3500); }
}
async function downloadWithProgress(url, label) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Download error ${response.status}`);
  const total = Number(response.headers.get('content-length')) || 0;
  if (!response.body) return response.blob();
  const reader = response.body.getReader(), chunks = [];
  let loaded = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); loaded += value.length;
    setTransfer(label, total ? loaded / total * 100 : null);
  }
  return new Blob(chunks, { type: response.headers.get('content-type') || 'application/octet-stream' });
}
async function download(job, item) {
  if (busy || !confirm('এই project ফোনে নামাবেন?')) return; busy = true;
  try {
    setTransfer('Downloading project settings', 0);
    const raw = await downloadWithProgress(item.data, 'Downloading project settings');
    const d = await pack(JSON.parse(await raw.text()), blobOf);
    const video = await downloadWithProgress(item.video, 'Downloading video'), dir = `restore-${job}`;
    await Media.ensureDir({ name: dir, persistent: true });
    let out;
    for (let i = 0; i < video.size; i += 1 << 19) out = await Media.writeBytes({ dir, name: 'video.mp4', persistent: true, base64: await base64Of(video.slice(i, i + (1 << 19))), append: i > 0 });
    const restoredClips = d.clips?.map((clip, index) => ({
      ...clip, local: index === 0 ? out.path : clip.local, path: index === 0 ? out.path : clip.path,
    }));
    await tx('readwrite', (s) => s.put({ ...d, clips: restoredClips, local: out.path, at: Date.now() }));
    setTransfer('Download complete', 100); toast('নামানো হয়েছে ✅'); listDrafts();
  } catch (e) { setTransfer(`Download failed · ${e.message}`); toast('❌ ' + e.message); }
  finally { busy = false; setTimeout(() => (transferStatus.hidden = true), 3500); }
}

async function openDraft(d) {
  try {
    const clips = d.clips?.length ? await Promise.all(d.clips.map(async (clip, index) => {
      const path = (await Media.open({
        uri: clip.uri || d.uri, path: clip.local || clip.path || (index === 0 && d.local) || '', slot: 'video',
      })).path;
      return { ...clip, path, src: Cap.convertFileSrc(path), sourceDuration: clip.sourceDuration || clip.out };
    })) : (() => null)();
    const legacyPath = clips ? null : (await Media.open({ uri: d.uri, path: d.local || '', slot: 'video' })).path;
    const restoredClips = clips || [{
      id: newId(), uri: d.uri, path: legacyPath, src: Cap.convertFileSrc(legacyPath), name: d.name,
      sourceDuration: d.duration, in: 0, out: d.duration,
    }];
    const activeClipIndex = Math.max(0, Math.min(d.activeClipIndex || 0, restoredClips.length - 1));
    const activeClip = restoredClips[activeClipIndex];
    const layers = await layersFrom(d.layers || []);
    const music = d.music
      ? { ...d.music, buffer: await decodeAudio(await d.music.blob.arrayBuffer()) }
      : null;
    const voices = await Promise.all((d.voices || []).map(async (voice) => {
      const buffer = await decodeAudio(await voice.blob.arrayBuffer());
      const minimum = Math.min(0.1, buffer.duration);
      const trimStart = clamp(Number(voice.trimStart) || 0, 0, Math.max(0, buffer.duration - minimum));
      const trimEnd = clamp(
        Number.isFinite(voice.trimEnd) ? voice.trimEnd : buffer.duration,
        trimStart + minimum,
        buffer.duration,
      );
      const fadeMax = (trimEnd - trimStart) / 2;
      return {
        ...voice, buffer, trimStart, trimEnd,
        muted: !!voice.muted,
        fadeIn: clamp(Number(voice.fadeIn) || 0, 0, fadeMax),
        fadeOut: clamp(Number(voice.fadeOut) || 0, 0, fadeMax),
      };
    }));
    let fontFace = null;
    if (d.font) {
      const family = d.font.id ? `CsmUploaded${d.font.id}` : 'CsmCustom';
      fontFace = await new FontFace(family, await d.font.blob.arrayBuffer()).load();
    }
    const projectStyle = { ...DEFAULT_STYLE, ...(d.style || {}) };
    if (fontFace && d.style?.font === 'CsmCustom') projectStyle.font = fontFace.family;
    $('music').pause();
    if ($('music').src.startsWith('blob:')) URL.revokeObjectURL($('music').src);
    for (const voice of P?.voices || []) {
      voice.audio.pause();
      if (voice.audio.src.startsWith('blob:')) URL.revokeObjectURL(voice.audio.src);
    }
    P = {
      ...d, clips: restoredClips, activeClipIndex, selectedClipId: d.selectedClipId || activeClip.id,
      path: activeClip.path, src: activeClip.src, loadedClipId: activeClip.id,
      duration: restoredClips.reduce((sum, clip) => sum + clip.out - clip.in, 0),
      edit: d.edit || newEdit(d.duration), layers, sel: -1, pick: -1,
      hasAudio: restoredClips.some((clip) => clip.hasAudio !== false),
      music, voices: voices.map((voice) => ({ ...voice, audio: new Audio(URL.createObjectURL(voice.blob)) })),
      fontId: d.font?.id || null, fontName: d.font?.name || '', fontBlob: d.font?.blob || null,
      restored: true, loading: true,
    };
    style = projectStyle;
    if (fontFace) document.fonts.add(fontFace);
    captureClipOwnership();
    syncClipTimeline();
    $('music').removeAttribute('src');
    if (P.music) $('music').src = URL.createObjectURL(P.music.blob);
    vid.addEventListener('loadeddata', () => {
      P.loading = false;
      seekProjectTime(Math.min(d.pos || 0, P.duration - 0.01), false);
    }, { once: true });
    vid.src = P.src;
    $('film').replaceChildren(); show('editor'); drawTimeline(); applyLook();
  } catch (error) { toast(`❌ Draft খোলা যায়নি: ${error?.message || 'মূল ভিডিও বা project asset পাওয়া যায়নি'}`); }
}

const admin = (body) => apiFetch('/api/admin', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const panelCard = el('div', { className: 'card' }); $('settings').append(panelCard);
async function adminPanel() {
  panelCard.hidden = session?.email !== 'csm.mohasin@gmail.com';
  if (panelCard.hidden) return;
  try {
    const { users, notifications } = await admin({ op: 'notifications' });
    const search = el('input', { type: 'search', placeholder: 'Email দিয়ে user খুঁজুন…' });
    const userList = el('div', { className: 'admin-user-list' });
    const renderUsers = () => {
      const query = search.value.trim().toLowerCase();
      const rows = Object.entries(users || {}).filter(([, u]) => (u.email || '').toLowerCase().includes(query));
      userList.replaceChildren(...rows.map(([uid, u]) => {
        const amount = el('input', { type: 'number', min: 1, step: 1, value: 20, 'aria-label': 'Credit amount' });
        const add = ghost('+ Add credits', async () => { try { await admin({ uid, add: +amount.value }); adminPanel(); } catch (e) { toast(e.message); } });
        const toggle = ghost(u.disabled ? 'Enable account' : 'Disable account', async () => { try { await admin({ uid, disabled: !u.disabled }); adminPanel(); } catch (e) { toast(e.message); } });
        return el('article', { className: 'admin-user' }, el('div', { className: 'admin-user-heading' },
          el('b', { textContent: u.email || uid }), el('span', { className: `status-badge${u.disabled ? ' disabled' : ''}`, textContent: u.disabled ? 'Disabled' : `${u.credits} credits` })),
          el('div', { className: 'admin-user-actions' }, amount, add, toggle));
      }));
      if (!rows.length) userList.append(el('p', { className: 'dim', textContent: 'কোনো user পাওয়া যায়নি।' }));
    };
    search.oninput = renderUsers; renderUsers();
    const noticeList = el('div', { className: 'notification-list' }, ...(notifications || []).map((n) => el('article', { className: 'notification-item' },
      el('div', {}, el('b', { textContent: 'নতুন user' }), el('small', { textContent: `${n.email || n.id} · ${new Date(n.at || Date.now()).toLocaleString('bn-BD')}` })),
      ghost('দেখা হয়েছে', async () => { try { await admin({ op: 'mark-read', uid: n.id }); adminPanel(); refreshAdminNotifications(); } catch (e) { toast(e.message); } }))));
    panelCard.replaceChildren(el('div', { className: 'settings-heading' }, el('span', { className: 'settings-icon', textContent: '⚙' }), el('div', {}, el('b', { textContent: 'Admin dashboard' }), el('small', { textContent: `${Object.keys(users || {}).length} registered users` }))),
      ...(notifications?.length ? [el('h3', { textContent: 'New user notifications' }), noticeList] : []),
      el('h3', { textContent: 'User management' }), search, userList);
  } catch (e) { panelCard.textContent = e.message; }
}
async function refreshAdminNotifications() {
  const button = $('adminNotifications');
  if (session?.email !== 'csm.mohasin@gmail.com') { button.hidden = true; return; }
  button.hidden = false;
  try {
    const { notifications } = await admin({ op: 'notifications' });
    $('notificationDot').hidden = !notifications?.length;
    button.title = notifications?.length ? `${notifications.length} new user notification(s)` : 'No new notifications';
  } catch (error) { dlog(`Admin notification fetch failed: ${error.message}`); }
}
$('adminNotifications').onclick = () => { show('settings'); adminPanel(); };
setInterval(() => { if (screen === 'home') refreshAdminNotifications(); }, 60000);
$('openSettings').addEventListener('click', adminPanel);
const show_ = show; show = (n, p) => { if (screen === 'editor') save(true); show_(n, p); if (n === 'home') { listDrafts(); refreshAdminNotifications(); } };
if (screen === 'home') { listDrafts(); refreshAdminNotifications(); }

// Bug log
let logs = [];
try { logs = JSON.parse(store.get('logs') || '[]'); } catch {}
const logBox = el('pre', { style: 'white-space:pre-wrap;word-break:break-word;font-size:11px;max-height:45vh;overflow:auto;user-select:text' });
const logSearch = el('input', { type: 'search', placeholder: 'Log-এ খুঁজুন…' });
const logKind = el('select', {}, ...[['all', 'সব log'], ['error', 'শুধু error'], ['server', 'শুধু server']].map(([value, label]) => el('option', { value, textContent: label })));
function renderLogs() {
  const query = logSearch.value.trim().toLowerCase(), kind = logKind.value;
  const visible = logs.filter((line) => (!query || line.toLowerCase().includes(query))
    && (kind === 'all' || (kind === 'error' ? /error|ব্যর্থ|fail/i.test(line) : /server|engine/i.test(line))));
  logBox.textContent = visible.join('\n');
}
let captionRunActive = false;
const captionRunLog = $('captionRunLog');
function dlog(text) {
  const entry = `${new Date().toLocaleTimeString()} ${text}`;
  logs.push(entry); logs = logs.slice(-200);
  store.set('logs', JSON.stringify(logs)); renderLogs();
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
logSearch.oninput = renderLogs; logKind.onchange = renderLogs; renderLogs();
window.addEventListener('error', (e) => dlog(`JS error: ${e.message} (${e.filename.split('/').pop()}:${e.lineno})`));
window.addEventListener('unhandledrejection', (e) => dlog(`Promise error: ${e.reason?.message || e.reason}`));
const toast_ = toast; toast = (t) => { if (t.startsWith('❌')) dlog(t); toast_(t); };
$('settings').append(el('div', { className: 'card settings-section' }, el('div', { className: 'settings-heading' }, el('span', { className: 'settings-icon', textContent: 'AI' }), el('div', {}, el('b', { textContent: 'Caption setup' }), el('small', { textContent: 'প্রতিবার caption বানানোর সময় language ও server বাছুন' }))),
  el('p', { className: 'dim', textContent: 'Caption তৈরি করার সময় ভাষা, engine এবং server বেছে নিন।' }),
  el('div', { className: 'settings-heading' }, el('span', { className: 'settings-icon', textContent: '↯' }), el('div', {}, el('b', { textContent: 'Bug log' }), el('small', { textContent: 'Caption run ও server-এর history' }))),
  el('div', { className: 'log-filters' }, logSearch, logKind), logBox,
  el('div', { className: 'log-actions' }, ghost('Copy', () => navigator.clipboard.writeText(logBox.textContent).then(() => toast('Copy হয়েছে'), () => toast('চেপে ধরে copy করুন'))),
    ghost('Share', () => navigator.share ? navigator.share({ title: 'CSM Caption logs', text: logBox.textContent }).catch((e) => { if (e.name !== 'AbortError') toast(e.message); }) : navigator.clipboard.writeText(logBox.textContent).then(() => toast('Copy হয়েছে'))),
    ghost('Clear', () => { logs = []; store.set('logs', ''); renderLogs(); }))));

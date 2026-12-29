const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const store = { get: (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const newId = () => crypto.randomUUID().replace(/-/g, '');
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const Cap = window.Capacitor;
const Media = Cap?.Plugins?.CsmMedia;
const PPS = 60; // timeline: প্রতি সেকেন্ডে কত px

const ICONS = {
  back: 'M15 5l-7 7 7 7', gear: 'M12 9a3 3 0 100 6 3 3 0 000-6zM19 12l2-1-2-4-2 1-2-1-.5-2h-5L9 7 7 8 5 7l-2 4 2 1v1l-2 1 2 4 2-1 2 1 .5 2h5l.5-2 2-1 2 1 2-4-2-1z',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z', play: 'M8 5l11 7-11 7z', pause: 'M8 5v14M16 5v14', close: 'M6 6l12 12M18 6L6 18',
  sound: 'M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 010 6', mute: 'M4 9v6h4l5 4V5L8 9zM16 9l6 6M22 9l-6 6',
  ai: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 16v5M16.5 18.5h5', text: 'M5 6h14M12 6v13M9 19h6', style: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  font: 'M4 19L10 5l6 14M6 15h8M18 11v8M15 15h6', trim: 'M6 6a2 2 0 100 .1M6 18a2 2 0 100 .1M8 8l12 9M8 16L20 7', speed: 'M4 18a9 9 0 1116 0M12 15l4-5',
  crop: 'M7 2v15h15M2 7h15v15', filter: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 3v18M12 8h8M12 13h9', logo: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01',
};
const icon = (n) => `<svg class="i" viewBox="0 0 24 24"><path d="${ICONS[n]}"/></svg>`;

const DEFAULT_STYLE = { template: 'karaoke', font: 'Noto Sans Bengali', color: '#ffffff', highlight: '#ffe000', size: 8, x: 0.5, y: 0.82, per: 4 };
const DEFAULT_EDIT = { start: 0, end: 0, speed: 1, volume: 1, ratio: 'original', filter: 'none', logo: null };
let P = null; // চলমান project
let style = { ...DEFAULT_STYLE };
try { Object.assign(style, JSON.parse(store.get('style') || '{}')); } catch {}
style.font = DEFAULT_STYLE.font;

/* ---------- navigation ---------- */
const SCREENS = ['lock', 'home', 'settings', 'picker', 'editor', 'done'];
let screen = 'lock';
function show(name, push = true) {
  if (push && name !== screen) history.pushState({ name }, '');
  screen = name;
  SCREENS.forEach((s) => ($(s).hidden = s !== name));
  if (name !== 'editor') $('vid').pause();
  if (name === 'editor') fit();
}
window.onpopstate = (e) => {
  if (screen === 'lock') return;
  if (screen === 'editor' && !$('panel').hidden) { closePanel(); history.pushState({ name: screen }, ''); return; }
  show(e.state?.name && e.state.name !== 'lock' ? e.state.name : 'home', false);
};
document.querySelectorAll('[data-back]').forEach((b) => { b.innerHTML = icon('back'); b.onclick = () => history.back(); });
document.querySelectorAll('.eye').forEach((b) => { b.innerHTML = icon('eye'); b.onclick = () => ($(b.dataset.for).type = $(b.dataset.for).type === 'password' ? 'text' : 'password'); });
$('openSettings').innerHTML = icon('gear');
$('closePanel').innerHTML = icon('close');
let toastTimer;
function toast(t) { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => ($('toast').hidden = true), 3500); }

/* ---------- server: এখন শুধু caption (Whisper) এর জন্য ব্যবহার হয় ---------- */
const apiBase = () => (store.get('api') || window.API_URL || '').replace(/\/$/, '');
async function call(path, body = {}, key = store.get('key'), base = apiBase()) {
  const r = await fetch(`${base}/api/${path}?${new URLSearchParams(body)}`, {
    method: 'GET',
    headers: { 'x-app-key': key },
  });
  const data = await r.json().catch(() => ({ error: `Error ${r.status}` }));
  if (data.error) throw new Error(data.error);
  return data;
}
async function transcribeChunk(blob, lang) {
  const r = await fetch(`${apiBase()}/api/transcribe`, {
    method: 'POST',
    headers: { 'x-app-key': store.get('key'), 'x-lang': lang, 'content-type': 'application/octet-stream' },
    body: blob,
  });
  const data = await r.json().catch(() => ({ error: `Error ${r.status}` }));
  if (data.error) throw new Error(data.error);
  return data;
}

/* ---------- lock ও settings ---------- */
$('unlock').onclick = async () => {
  const key = $('lockPass').value.trim();
  const base = ($('lockApi').value.trim() || apiBase()).replace(/\/$/, '');
  if (!base) { $('lockApi').hidden = false; return ($('lockMsg').textContent = 'Worker URL দিন'); }
  $('unlock').disabled = true; $('lockMsg').textContent = '';
  try {
    await call('ping', {}, key, base);
    store.set('key', key); store.set('api', base); store.set('open', '1'); $('lockPass').value = '';
    show('home');
  } catch (e) {
    $('lockMsg').textContent = e.message === 'Failed to fetch' ? 'ইন্টারনেট বা Worker URL দেখুন' : e.message;
    if (e.message === 'Failed to fetch') $('lockApi').hidden = false;
  }
  $('unlock').disabled = false;
};
$('openSettings').onclick = () => { $('setPass').value = store.get('key'); $('setPass').type = 'password'; $('setApi').value = apiBase(); show('settings'); };
$('saveSettings').onclick = async () => {
  try {
    const key = $('setPass').value.trim(), base = $('setApi').value.trim().replace(/\/$/, '');
    await call('ping', {}, key, base);
    store.set('key', key); store.set('api', base); toast('সেভ হয়েছে ✅');
  } catch (e) { toast('❌ ' + e.message); }
};
$('logout').onclick = () => { store.set('open', ''); store.set('key', ''); show('lock'); };

/* ---------- নিজস্ব picker ---------- */
let pickType = 'video', offset = 0, onPick = null, pickRun = 0;
function openPicker(type, done) {
  pickType = type; onPick = done; offset = 0; pickRun++;
  $('pickTitle').textContent = type === 'video' ? 'ভিডিও বাছুন' : 'ছবি বাছুন';
  $('grid').replaceChildren();
  show('picker'); loadMore();
}
async function loadMore() {
  const run = pickRun;
  $('pickMsg').textContent = 'লোড হচ্ছে…'; $('more').hidden = true;
  try {
    if (!Media) throw new Error('এটা শুধু APK-তে কাজ করে');
    const { items, more } = await Media.list({ type: pickType, offset, limit: 30 });
    if (run !== pickRun) return;
    offset += items.length;
    for (const it of items) {
      const b = el('button', { className: 'item' }, el('img', { src: it.thumb, alt: it.name }));
      if (pickType === 'video') b.append(el('span', { textContent: clock(it.duration) }));
      b.onclick = () => onPick(it);
      $('grid').append(b);
    }
    $('more').hidden = !more;
    $('pickMsg').textContent = offset ? '' : 'কিছু পাওয়া যায়নি';
  } catch (e) {
    $('pickMsg').textContent = e.message === 'permission' ? 'ফোনের Settings > Apps > CSM Caption > Permissions থেকে Photos and videos অনুমতি দিন' : e.message;
  }
}
$('more').onclick = loadMore;
$('newProject').onclick = () => openPicker('video', startProject);

async function startProject(it) {
  if (it.size > 100e6) return toast('ফাইল ১০০MB-এর বেশি');
  if (it.duration > 300) return toast('ভিডিও ৫ মিনিটের বেশি');
  $('pickMsg').textContent = 'খোলা হচ্ছে…';
  try {
    const { path } = await Media.open({ uri: it.uri, slot: 'video' });
    P = { job: newId(), path, src: Cap.convertFileSrc(path), thumb: it.thumb, duration: it.duration, lines: [], edit: { ...DEFAULT_EDIT, end: it.duration }, hasAudio: true, fontId: null, sel: -1 };
    style.font = DEFAULT_STYLE.font;
    vid.src = P.src;
    $('logo').hidden = true; $('film').replaceChildren();
    history.replaceState({ name: 'editor' }, ''); show('editor', false);
    drawTimeline(); applyLook();
  } catch (e) { toast('❌ ' + e.message); }
}

/* ---------- player ---------- */
const vid = $('vid');
function ratio() {
  const r = P?.edit.ratio;
  return r && r !== 'original' ? r.split(':').reduce((a, b) => a / b) : vid.videoWidth / vid.videoHeight || 9 / 16;
}
function fit() {
  const box = $('viewport').getBoundingClientRect(), r = ratio();
  if (!box.width) return requestAnimationFrame(() => screen === 'editor' && fit());
  const w = Math.min(box.width, box.height * r);
  $('stage').style.width = w + 'px'; $('stage').style.height = w / r + 'px';
}
window.onresize = () => screen === 'editor' && fit();
vid.onloadedmetadata = async () => {
  P.duration = vid.duration; P.edit.end = vid.duration;
  fit(); drawTimeline();
  const job = P.job, count = clamp(Math.ceil(P.duration), 6, 30);
  try {
    const { frames, hasAudio } = await Media.frames({ path: P.path, count });
    P.hasAudio = hasAudio;
    if (P.job === job) $('film').replaceChildren(...frames.map((f) => { const i = el('i'); i.style.backgroundImage = `url(${f})`; return i; }));
  } catch {}
};
const toggle = () => {
  if (!vid.paused) return vid.pause();
  if (vid.currentTime >= P.edit.end - 0.1 || vid.currentTime < P.edit.start) vid.currentTime = P.edit.start;
  vid.play();
};
$('play').onclick = toggle;
$('play').innerHTML = icon('play');
$('mute').innerHTML = icon('sound');
$('mute').onclick = () => { vid.muted = !vid.muted; $('mute').innerHTML = icon(vid.muted ? 'mute' : 'sound'); };
vid.onplay = () => ($('play').innerHTML = icon('pause'));
vid.onpause = () => ($('play').innerHTML = icon('play'));

/* ---------- timeline ---------- */
let autoScroll = -1;
const span = (l) => [l[0].s, l[l.length - 1].e];
$('scroll').onscroll = () => {
  if (!P || !vid.paused || Math.abs($('scroll').scrollLeft - autoScroll) < 2) return;
  vid.currentTime = clamp($('scroll').scrollLeft / PPS, 0, P.duration);
};
$('scroll').ontouchstart = () => vid.pause();

function drawTimeline() {
  if (!P) return;
  $('track').style.width = P.duration * PPS + 'px';
  $('film').querySelectorAll('b').forEach((b) => b.remove());
  for (const [a, b] of [[0, P.edit.start], [P.edit.end, P.duration]]) {
    if (b - a < 0.05) continue;
    const shade = el('b'); shade.style.left = a * PPS + 'px'; shade.style.width = (b - a) * PPS + 'px'; $('film').append(shade);
  }
  $('caps').replaceChildren(...P.lines.map(block));
}
function block(line, i) {
  const [s, e] = span(line);
  const n = el('div', { className: 'block' + (i === P.sel ? ' sel' : ''), textContent: line.map((w) => w.w).join(' ') });
  const place = () => { const [a, b] = span(P.lines[i]); n.style.left = a * PPS + 'px'; n.style.width = Math.max((b - a) * PPS - 2, 14) + 'px'; };
  place();
  if (i !== P.sel) { n.onclick = () => { P.sel = i; vid.currentTime = s + 0.01; drawTimeline(); }; return n; }
  n.append(el('div', { className: 'h l' }), el('div', { className: 'h r' }));
  n.onpointerdown = (down) => {
    const mode = down.target.classList.contains('l') ? 'l' : down.target.classList.contains('r') ? 'r' : 'move';
    const base = P.lines[i].map((w) => ({ ...w })), [from, to] = span(base);
    const min = i ? span(P.lines[i - 1])[1] : 0, max = i + 1 < P.lines.length ? span(P.lines[i + 1])[0] : P.duration;
    n.setPointerCapture(down.pointerId);
    n.onpointermove = (m) => {
      const d = (m.clientX - down.clientX) / PPS;
      let a = from, b = to;
      if (mode === 'move') { a = clamp(from + d, min, Math.max(min, max - (to - from))); b = a + (to - from); }
      else if (mode === 'l') a = clamp(from + d, min, to - 0.2);
      else b = clamp(to + d, from + 0.2, max);
      const k = (b - a) / (to - from || 1);
      P.lines[i] = base.map((w) => ({ ...w, s: a + (w.s - from) * k, e: a + (w.e - from) * k }));
      place();
    };
    n.onpointerup = n.onpointercancel = () => (n.onpointermove = null);
  };
  return n;
}

/* ---------- caption preview ও drag ---------- */
function applyLook() {
  vid.style.filter = PREVIEW_FILTERS[P.edit.filter][1];
  vid.playbackRate = vid.defaultPlaybackRate = P.edit.speed;
  vid.volume = Math.min(P.edit.volume, 1);
  store.set('style', JSON.stringify(style));
  const logo = P.edit.logo;
  $('logo').hidden = !logo;
  if (logo) Object.assign($('logo').style, { left: logo.x * 100 + '%', top: logo.y * 100 + '%', width: logo.size + '%' });
  lastKey = '';
}
let lastKey = '';
function frame() {
  requestAnimationFrame(frame);
  if (!P || screen !== 'editor') return;
  const t = vid.currentTime;
  if (!vid.paused) {
    if (t >= P.edit.end) vid.pause();
    autoScroll = t * PPS; $('scroll').scrollLeft = autoScroll;
  }
  $('time').textContent = `${clock(t)} / ${clock(P.duration)}`;
  const line = P.lines.find((l) => t >= l[0].s && t <= l[l.length - 1].e);
  let at = 0;
  line?.forEach((w, j) => { if (t >= w.s) at = j; });
  const key = line ? line.map((w) => w.w).join(' ') + at + JSON.stringify(style) : '';
  if (key === lastKey) return;
  lastKey = key;
  const cap = $('cap'), tp = style.template;
  cap.replaceChildren();
  if (!line) return;
  cap.style.cssText = `left:${style.x * 100}%;top:${style.y * 100}%;font-family:'${style.font}';font-weight:${style.font === 'CsmCustom' ? 400 : 700};color:${style.color};font-size:${style.size}cqmin`;
  const shown = tp === 'pop' ? [line[at]] : tp === 'reveal' ? line.slice(0, at + 1) : line;
  shown.forEach((w) => {
    const s = el('span', { textContent: w.w });
    if (w === line[at] && tp !== 'minimal') {
      if (tp === 'box') s.style.cssText = `color:#000;text-shadow:none;-webkit-text-stroke:.28em ${style.highlight};paint-order:stroke`;
      else if (tp === 'neon') s.style.cssText = `text-shadow:0 0 .2em ${style.highlight},0 0 .5em ${style.highlight}`;
      else s.style.color = style.highlight;
    }
    cap.append(s);
  });
}
frame();

function draggable(node, onMove) {
  node.onpointerdown = (down) => {
    down.preventDefault();
    node.setPointerCapture(down.pointerId);
    node.onpointermove = (m) => {
      const r = $('stage').getBoundingClientRect();
      onMove(clamp((m.clientX - r.left) / r.width, 0.05, 0.95), clamp((m.clientY - r.top) / r.height, 0.05, 0.95));
    };
    node.onpointerup = node.onpointercancel = () => { node.onpointermove = null; applyLook(); };
  };
}
draggable($('cap'), (x, y) => { style.x = x; style.y = y; Object.assign($('cap').style, { left: x * 100 + '%', top: y * 100 + '%' }); });
draggable($('logo'), (x, y) => { Object.assign(P.edit.logo, { x, y }); Object.assign($('logo').style, { left: x * 100 + '%', top: y * 100 + '%' }); });

/* ---------- tools ---------- */
const TEMPLATES = { karaoke: 'Karaoke', pop: 'Word Pop', box: 'Glow Box', neon: 'Neon', reveal: 'Reveal', minimal: 'Minimal' };
// প্রিভিউ-এর জন্য CSS filter; ffmpeg render-এর filter আলাদা (FFMPEG_FILTERS, নিচে)
const PREVIEW_FILTERS = {
  none: ['Original', 'none'], bright: ['Bright', 'brightness(1.12)'], vivid: ['Vivid', 'saturate(1.4) contrast(1.08)'],
  warm: ['Warm', 'sepia(.25) saturate(1.2)'], cinema: ['Cinema', 'contrast(1.15) saturate(.85) brightness(.96)'], bw: ['B&W', 'grayscale(1)'],
};
const chips = (options, current, pick) => el('div', { className: 'chips' }, ...Object.entries(options).map(([v, label]) =>
  el('button', { textContent: label, className: String(v) === String(current) ? 'on' : '', onclick: () => { pick(v); applyLook(); openPanel(panel); } })));
const slider = (label, value, min, max, step, onInput) => el('label', { className: 'row' }, el('span', { textContent: label }),
  el('input', { type: 'range', min, max, step, value, oninput: (e) => { onInput(+e.target.value); applyLook(); } }));
const swatches = (label, key) => el('div', { className: 'row' }, el('span', { textContent: label }), el('div', { className: 'swatches' },
  ...['#ffffff', '#000000', '#ffe000', '#22d3ee', '#4ade80', '#f472b6', '#fb923c', '#ef4444'].map((c) => {
    const b = el('button', { className: style[key] === c ? 'on' : '', onclick: () => { style[key] = c; applyLook(); openPanel(panel); } });
    b.style.background = c; return b;
  })));

function regroup() {
  const words = P.lines.flat(), lines = [];
  let cur = [];
  for (const w of words) {
    if (cur.length && (cur.length >= style.per || w.s - cur[cur.length - 1].e > 0.7)) { lines.push(cur); cur = []; }
    cur.push(w);
  }
  if (cur.length) lines.push(cur);
  P.lines = lines; P.sel = -1; drawTimeline();
}
function retext(i, text) {
  const old = P.lines[i], t = text.trim().split(/\s+/).filter(Boolean), [a, b] = span(old), step = (b - a) / (t.length || 1);
  if (!t.length) P.lines.splice(i, 1);
  else P.lines[i] = t.map((w, j) => (t.length === old.length ? { ...old[j], w } : { w, s: a + j * step, e: a + (j + 1) * step }));
  P.sel = -1; drawTimeline(); lastKey = '';
}
function addLine() {
  const t = vid.currentTime;
  let i = P.lines.findIndex((l) => l[0].s > t);
  if (i < 0) i = P.lines.length;
  const end = Math.min(t + 2, P.lines[i]?.[0].s ?? P.duration);
  if (end - t < 0.3 || (i && span(P.lines[i - 1])[1] > t)) return toast('ফাঁকা জায়গায় playhead রাখুন');
  P.lines.splice(i, 0, [{ w: 'নতুন', s: t, e: end }]);
  P.sel = i; drawTimeline(); openPanel('text');
}

const TOOLS = {
  ai: ['AI Caption', 'ai'], text: ['লেখা', 'text'], style: ['Template', 'style'], font: ['Font', 'font'], trim: ['Trim', 'trim'],
  speed: ['Speed/Sound', 'speed'], crop: ['Ratio', 'crop'], filter: ['Filter', 'filter'], logo: ['Logo', 'logo'],
};
const PANELS = {
  text: () => [
    el('button', { className: 'ghost', textContent: '+ এই সময়ে caption যোগ', onclick: addLine }),
    slider('লাইনে শব্দ', style.per, 1, 8, 1, (v) => { style.per = v; regroup(); }),
    ...P.lines.map((l, i) => el('div', { className: 'line' }, el('small', { textContent: clock(l[0].s) }),
      el('input', { type: 'text', value: l.map((w) => w.w).join(' '), onfocus: () => (vid.currentTime = l[0].s + 0.01), onchange: (e) => { retext(i, e.target.value); openPanel('text'); } }))),
  ],
  style: () => [
    chips(TEMPLATES, style.template, (v) => (style.template = v)),
    swatches('রং', 'color'), swatches('Highlight', 'highlight'),
    slider('সাইজ', style.size, 4, 16, 0.5, (v) => (style.size = v)),
    el('p', { className: 'dim', textContent: 'Caption আঙুল দিয়ে টেনে যেখানে খুশি রাখুন।' }),
  ],
  font: () => [
    chips({ 'Noto Sans Bengali': 'Noto Bengali', ...(P.fontId ? { CsmCustom: P.fontName } : {}) }, style.font, (v) => (style.font = v)),
    el('button', { className: 'ghost', textContent: '+ নিজের font (.ttf / .otf)', onclick: () => $('fontInput').click() }),
  ],
  trim: () => [
    el('p', { className: 'dim', textContent: `রাখা হবে: ${clock(P.edit.start)} – ${clock(P.edit.end)}` }),
    slider('শুরু', P.edit.start, 0, P.duration, 0.1, (v) => { P.edit.start = Math.min(v, P.edit.end - 1); vid.currentTime = P.edit.start; drawTimeline(); }),
    slider('শেষ', P.edit.end, 0, P.duration, 0.1, (v) => { P.edit.end = Math.max(v, P.edit.start + 1); vid.currentTime = P.edit.end; drawTimeline(); }),
  ],
  speed: () => [
    chips({ 0.5: '0.5x', 0.75: '0.75x', 1: '1x', 1.25: '1.25x', 1.5: '1.5x', 2: '2x' }, P.edit.speed, (v) => (P.edit.speed = +v)),
    slider('আওয়াজ', P.edit.volume, 0, 2, 0.1, (v) => (P.edit.volume = v)),
  ],
  crop: () => [chips({ original: 'Original', '9:16': '9:16 Reels', '1:1': '1:1', '4:5': '4:5', '16:9': '16:9' }, P.edit.ratio, (v) => { P.edit.ratio = v; fit(); })],
  filter: () => [chips(Object.fromEntries(Object.entries(PREVIEW_FILTERS).map(([k, v]) => [k, v[0]])), P.edit.filter, (v) => (P.edit.filter = v))],
  logo: () => [
    el('button', { className: 'ghost', textContent: 'ছবি বাছুন (logo / sticker)', onclick: () => openPicker('image', pickLogo) }),
    ...(P.edit.logo ? [slider('সাইজ', P.edit.logo.size, 8, 70, 1, (v) => (P.edit.logo.size = v)),
      el('button', { className: 'ghost', textContent: 'Logo সরান', onclick: () => { P.edit.logo = null; applyLook(); openPanel('logo'); } })] : []),
  ],
};
let panel = '';
function openPanel(name) {
  const keep = panel === name ? $('panelBody').scrollTop : 0;
  panel = name; $('panel').hidden = false;
  $('panelTitle').textContent = TOOLS[name][0];
  $('panelBody').replaceChildren(...PANELS[name]());
  $('panelBody').scrollTop = keep;
  [...$('tools').children].forEach((b) => b.classList.toggle('on', b.dataset.tool === name));
}
function closePanel() { panel = ''; $('panel').hidden = true; [...$('tools').children].forEach((b) => b.classList.remove('on')); }
$('closePanel').onclick = closePanel;
for (const [key, [label, ic]] of Object.entries(TOOLS)) {
  const b = el('button', { onclick: () => (key === 'ai' ? autoCaption() : openPanel(key)) });
  b.dataset.tool = key; b.innerHTML = icon(ic) + label; $('tools').append(b);
}

/* ---------- progress UI ও job wrapper ---------- */
let task = null; // { cancelled, xhr?, ffmpegId? }
function progress(text, pct) {
  $('progress').hidden = false;
  $('ringbox').classList.toggle('spin', pct == null);
  $('ringbox').style.setProperty('--p', pct ?? 0);
  $('pct').textContent = pct == null ? '' : Math.round(pct) + '%';
  $('stage_text').textContent = text;
}
$('cancel').onclick = () => {
  if (task) {
    task.cancelled = true;
    task.xhr?.abort();
    if (task.ffmpegId && Media) Media.cancel({ id: task.ffmpegId }).catch(() => {});
  }
  task = null; $('progress').hidden = true;
};
async function job(fn) {
  if (task) return;
  const me = (task = { cancelled: false });
  vid.pause(); closePanel(); $('ringThumb').src = P.thumb;
  const check = (v) => { if (me.cancelled) throw new Error('cancel'); return v; };
  try { await fn(me, check); } catch (e) { if (!me.cancelled) toast('❌ ' + e.message); }
  if (task === me) { task = null; $('progress').hidden = true; }
}

/* ---------- AI Caption: ভিডিও থেকে locally অডিও বের করে, শুধু অডিও chunk সার্ভারে পাঠায় ---------- */
async function chunkDuration(path) {
  return new Promise((ok, fail) => {
    const a = new Audio();
    a.onloadedmetadata = () => ok(a.duration || 0);
    a.onerror = () => fail(new Error('অডিও পড়া যায়নি'));
    a.src = Cap.convertFileSrc(path);
  });
}
async function extractAudioChunks(me, check) {
  const { path: dir } = check(await Media.ensureDir({ name: `audio-${P.job}` }));
  progress('অডিও বের করা হচ্ছে (locally)', null);
  me.ffmpegId = newId();
  const r = check(await Media.ffmpeg({
    id: me.ffmpegId,
    args: [
      '-y', '-i', P.path.replace('file://', ''),
      '-vn', '-ac', '1', '-ar', '16000', '-b:a', '64k',
      '-f', 'segment', '-segment_time', '30',
      dir.replace('file://', '') + '/a%03d.mp3',
    ],
  }));
  me.ffmpegId = null;
  if (!r.ok) throw new Error('অডিও বের করা যায়নি');
  const { items } = check(await Media.listDir({ path: dir }));
  if (!items.length) throw new Error('এই ভিডিওতে অডিও পাওয়া যায়নি');
  return items;
}
function autoCaption() {
  if (!P.hasAudio) return toast('এই ভিডিওতে কোনো অডিও ট্র্যাক নেই');
  if (P.lines.length && !confirm('আগের caption মুছে নতুন বানাবে?')) return;
  job(async (me, check) => {
    const chunks = check(await extractAudioChunks(me, check));
    const lang = $('lang').value;
    const words = [];
    let elapsed = 0;
    for (let i = 0; i < chunks.length; i++) {
      check();
      progress(`Caption তৈরি হচ্ছে (${i + 1}/${chunks.length})`, (i / chunks.length) * 100);
      const dur = await chunkDuration(chunks[i]);
      const blob = check(await (await fetch(Cap.convertFileSrc(chunks[i]))).blob());
      const d = check(await transcribeChunk(blob, lang));
      for (const w of d.words || []) words.push({ w: w.w, s: +(w.s + elapsed).toFixed(2), e: +(w.e + elapsed).toFixed(2) });
      elapsed += dur;
    }
    if (!words.length) throw new Error('কোনো কথা পাওয়া যায়নি');
    P.lines = [words];
    regroup(); openPanel('text');
  });
}

/* ---------- font ফাইল (preview + পরে render-এ ব্যবহারের জন্য) ---------- */
$('fontInput').onchange = async () => {
  const file = $('fontInput').files[0];
  $('fontInput').value = '';
  if (!file) return;
  if (!/\.(ttf|otf)$/i.test(file.name) || file.size > 10e6) return toast('১০MB-এর ছোট .ttf বা .otf দিন');
  try {
    const buf = await file.arrayBuffer();
    const face = new FontFace('CsmCustom', buf);
    await face.load();
    for (const f of document.fonts) if (f.family === 'CsmCustom') document.fonts.delete(f);
    document.fonts.add(face);
    Object.assign(P, { fontFile: file, fontId: newId(), fontName: file.name.replace(/\.\w+$/, '') });
    style.font = 'CsmCustom'; applyLook(); openPanel('font');
  } catch { toast('Font ফাইলটা পড়া যায়নি'); }
};
async function pickLogo(it) {
  try {
    const { path } = await Media.open({ uri: it.uri, slot: 'logo' });
    const img = new Image();
    img.src = Cap.convertFileSrc(path);
    await img.decode();
    // ছোট PNG বানাই, render দ্রুত হবে
    const k = Math.min(1, 720 / Math.max(img.width, img.height));
    const c = el('canvas', { width: img.width * k, height: img.height * k });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    P.logoBlob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
    $('logo').src = c.toDataURL();
    P.edit.logo = { x: 0.82, y: 0.12, size: 24 };
    history.back(); setTimeout(() => { applyLook(); openPanel('logo'); }, 80);
  } catch (e) { toast('❌ ' + e.message); }
}

/* ---------- local render (export): ffmpeg দিয়ে caption burn, সব ফোনেই হয়, সার্ভার লাগে না ---------- */
async function blobToBase64(blob) {
  return new Promise((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1] || '');
    r.onerror = fail;
    r.readAsDataURL(blob);
  });
}

/** TTF/OTF-এর 'head'/'OS2'/'name' table পড়ে family name ও ascent+descent-ratio বের করে (python fontTools-এর সমতুল্য) */
function readFontInfo(buf) {
  try {
    const dv = new DataView(buf);
    const numTables = dv.getUint16(4);
    const tables = {};
    for (let i = 0; i < numTables; i++) {
      const rec = 12 + i * 16;
      const tag = String.fromCharCode(dv.getUint8(rec), dv.getUint8(rec + 1), dv.getUint8(rec + 2), dv.getUint8(rec + 3));
      tables[tag] = { offset: dv.getUint32(rec + 8), length: dv.getUint32(rec + 12) };
    }
    const head = tables['head'], os2 = tables['OS/2'], name = tables['name'];
    const unitsPerEm = head ? dv.getUint16(head.offset + 18) : 1000;
    let k = 1.3;
    if (os2 && os2.length >= 78 && unitsPerEm > 0) {
      const asc = dv.getUint16(os2.offset + 74), desc = dv.getUint16(os2.offset + 76);
      if (asc + desc > 0) k = (asc + desc) / unitsPerEm;
    }
    let family = 'CsmCustom';
    if (name) {
      const count = dv.getUint16(name.offset + 2);
      const strOff = dv.getUint16(name.offset + 4);
      let best = null;
      for (let i = 0; i < count; i++) {
        const r = name.offset + 6 + i * 12;
        const platformID = dv.getUint16(r), nameID = dv.getUint16(r + 6), len = dv.getUint16(r + 8), off = dv.getUint16(r + 10);
        if (nameID === 1 || nameID === 16) {
          const start = name.offset + strOff + off;
          let s = '';
          if (platformID === 1) { for (let j = 0; j < len; j++) s += String.fromCharCode(dv.getUint8(start + j)); }
          else { for (let j = 0; j + 1 < len; j += 2) s += String.fromCharCode(dv.getUint16(start + j)); }
          if (s && (nameID === 16 || !best)) best = s;
        }
      }
      if (best) family = best;
    }
    return { family, k };
  } catch {
    return { family: 'CsmCustom', k: 1.3 };
  }
}

const assColor = (hexv) => { let h = String(hexv || '').replace('#', ''); if (h.length !== 6 || /[^0-9a-fA-F]/.test(h)) h = 'FFFFFF'; return `&H${h.slice(4, 6)}${h.slice(2, 4)}${h.slice(0, 2)}&`; };
const assTs = (t) => { const cs = Math.round(Math.max(t, 0) * 100), pad = (n) => String(n).padStart(2, '0'); return `${Math.floor(cs / 360000)}:${pad(Math.floor(cs / 6000) % 60)}:${pad(Math.floor(cs / 100) % 60)}.${pad(cs % 100)}`; };
const assClean = (t) => String(t).replace(/[{}\\]/g, '').trim().split(/\s+/).filter(Boolean).join(' ');
const assNum = (v, lo, hi, def_) => { const f = parseFloat(v); return Number.isNaN(f) ? def_ : clamp(f, lo, hi); };

/** job.py-এর build_ass()-এর সরাসরি JS port */
function buildAss(st, lines, w, h, font, k, bold) {
  const px = Math.min(w, h) * assNum(st.size, 3, 18, 8) / 100;
  const size = Math.round(px * k);
  const main = assColor(st.color || '#FFFFFF'), hi = assColor(st.highlight || '#FFE000');
  const pos = `\\an5\\pos(${Math.round(w * assNum(st.x, 0, 1, 0.5))},${Math.round(h * assNum(st.y, 0, 1, 0.82))})`;
  let out = `[Script Info]\nScriptType: v4.00+\nPlayResX: ${w}\nPlayResY: ${h}\nWrapStyle: 0\n\n[V4+ Styles]\n` +
    `Format: Name, Fontname, Fontsize, PrimaryColour, OutlineColour, BackColour, Bold, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n` +
    `Style: C,${font},${size},${main},&H000000&,&H80000000&,${bold},1,${Math.max(2, Math.floor(px / 14))},1,5,${Math.floor(w / 20)},${Math.floor(w / 20)},0,1\n\n` +
    `[Events]\nFormat: Layer, Start, End, Style, Text\n`;
  const tpl = st.template || 'karaoke';
  for (const line of lines) {
    const ws = line.filter((x) => assClean(x.w));
    if (!ws.length) continue;
    if (tpl === 'minimal') {
      out += `Dialogue: 0,${assTs(ws[0].s)},${assTs(ws[ws.length - 1].e)},C,{${pos}\\fad(120,120)}${ws.map((x) => assClean(x.w)).join(' ')}\n`;
      continue;
    }
    for (let i = 0; i < ws.length; i++) {
      const cur = ws[i];
      const end = i + 1 < ws.length ? ws[i + 1].s : cur.e;
      let text;
      if (tpl === 'pop') {
        text = `{\\c${hi}\\fscx70\\fscy70\\t(0,120,\\fscx115\\fscy115)}${assClean(cur.w)}`;
      } else {
        const subset = tpl === 'reveal' ? ws.slice(0, i + 1) : ws;
        const parts = subset.map((x, j) => {
          let t = assClean(x.w);
          if (j === i) {
            let tag;
            if (tpl === 'box') tag = `\\3c${hi}\\c&H000000&\\bord${Math.max(4, Math.floor(px * 0.16))}\\shad0`;
            else if (tpl === 'neon') tag = `\\3c${hi}\\bord${Math.max(3, Math.floor(px * 0.12))}\\blur${Math.max(3, Math.floor(px * 0.1))}`;
            else tag = `\\c${hi}`;
            t = `{${tag}}${t}{\\r}`;
          }
          return t;
        });
        text = parts.join(' ');
      }
      out += `Dialogue: 0,${assTs(cur.s)},${assTs(end)},C,{${pos}}${text}\n`;
    }
  }
  return out;
}

const RATIOS = { '9:16': 9 / 16, '1:1': 1, '4:5': 4 / 5, '16:9': 16 / 9 };
const FFMPEG_FILTERS = {
  bright: 'eq=brightness=0.06', vivid: 'eq=saturation=1.4:contrast=1.08',
  warm: 'colorbalance=rs=0.1:gs=0.02:bs=-0.1:rm=0.08:bm=-0.08',
  cinema: 'eq=contrast=1.15:saturation=0.85:brightness=-0.02', bw: 'hue=s=0',
};
function targetSize(iw, ih, ratioKey) {
  let w = iw || 720, h = ih || 1280;
  if (RATIOS[ratioKey]) { const r = RATIOS[ratioKey]; w = Math.min(iw, ih * r); h = Math.min(ih, iw / r); }
  const k = Math.min(1, 1280 / Math.max(w, h));
  w = Math.max(2, Math.round((w * k) / 2) * 2);
  h = Math.max(2, Math.round((h * k) / 2) * 2);
  return [w, h];
}
const escAss = (p) => p.replace(/\\/g, '\\\\').replace(/:/g, '\\:');

function buildRenderArgs({ src, w, h, edit, hasAudio, assPath, fontsDir, logoPath, dst }) {
  const pre = [];
  if (RATIOS[edit.ratio]) { const r = RATIOS[edit.ratio]; pre.push(`crop=w='min(iw,ih*${r})':h='min(ih,iw/${r})'`); }
  pre.push(`scale=${w}:${h}:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1`);
  if (FFMPEG_FILTERS[edit.filter]) pre.push(FFMPEG_FILTERS[edit.filter]);
  pre.push(`ass=${escAss(assPath)}:fontsdir=${escAss(fontsDir)}`);

  const total = P.duration;
  let start = assNum(edit.start, 0, total, 0), end = assNum(edit.end, 0, total, total);
  if (end - start < 0.5) { start = 0; end = total; }
  const speed = assNum(edit.speed, 0.5, 2, 1);
  const cut = `trim=start=${start.toFixed(2)}:end=${end.toFixed(2)},setpts=(PTS-STARTPTS)/${speed},format=yuv420p`;

  let graph = `[0:v]${pre.join(',')}[v0];`;
  const inputs = ['-i', src];
  if (logoPath && edit.logo) {
    inputs.push('-i', logoPath);
    const lw = Math.max(2, Math.round((w * assNum(edit.logo.size, 5, 90, 24)) / 100));
    const x = assNum(edit.logo.x, 0, 1, 0.8), y = assNum(edit.logo.y, 0, 1, 0.1);
    graph += `[1:v]scale=${lw}:-1[lg];[v0][lg]overlay=x=${Math.round(w * x)}-w/2:y=${Math.round(h * y)}-h/2[v1];[v1]${cut}[v]`;
  } else {
    graph += `[v0]${cut}[v]`;
  }
  const maps = ['-map', '[v]'];
  if (hasAudio) {
    const vol = assNum(edit.volume, 0, 2, 1);
    graph += `;[0:a]atrim=start=${start.toFixed(2)}:end=${end.toFixed(2)},asetpts=PTS-STARTPTS,atempo=${speed},volume=${vol}[a]`;
    maps.push('-map', '[a]', '-c:a', 'aac', '-b:a', '128k');
  }
  return ['-y', ...inputs, '-filter_complex', graph, ...maps, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-movflags', '+faststart', dst];
}

async function getFontForRender() {
  if (style.font === 'CsmCustom' && P.fontFile) {
    const b64 = await blobToBase64(P.fontFile);
    const w = await Media.writeBytes({ dir: `font-${P.job}`, name: 'custom.ttf', base64: b64 });
    const buf = await P.fontFile.arrayBuffer();
    return { path: w.path, buf };
  }
  const a = await Media.ensureAsset({ name: 'fonts/NotoSansBengali-Bold.ttf' });
  const buf = await (await fetch(Cap.convertFileSrc(a.path))).arrayBuffer();
  return { path: a.path, buf };
}

$('export').onclick = () => job(async (me, check) => {
  progress('প্রস্তুত হচ্ছে', null);
  const iw = vid.videoWidth, ih = vid.videoHeight;
  const [w, h] = targetSize(iw, ih, P.edit.ratio);

  const font = check(await getFontForRender());
  const { family, k } = readFontInfo(font.buf);
  const bold = style.font === 'CsmCustom' ? 0 : -1;
  const assText = buildAss(style, P.lines, w, h, family, k, bold);
  const assW = check(await Media.writeText({ dir: `render-${P.job}`, name: 'sub.ass', text: assText }));
  const fontsDir = font.path.replace(/\/[^/]+$/, '').replace('file://', '');

  let logoPath = null;
  if (P.edit.logo && P.logoBlob) {
    const b64 = await blobToBase64(P.logoBlob);
    const lw = check(await Media.writeBytes({ dir: `render-${P.job}`, name: 'logo.png', base64: b64 }));
    logoPath = lw.path.replace('file://', '');
  }
  const outW = check(await Media.ensurePath({ dir: `render-${P.job}`, name: 'out.mp4' }));

  const args = buildRenderArgs({
    src: P.path.replace('file://', ''), w, h, edit: P.edit, hasAudio: P.hasAudio,
    assPath: assW.path.replace('file://', ''), fontsDir, logoPath, dst: outW.path.replace('file://', ''),
  });
  const totalMs = Math.max(500, ((P.edit.end - P.edit.start) / P.edit.speed) * 1000 || P.duration * 1000);
  progress('Render হচ্ছে', 0);
  me.ffmpegId = newId();
  const r = check(await Media.ffmpeg({ id: me.ffmpegId, args, totalMs }));
  me.ffmpegId = null;
  if (!r.ok) throw new Error('Render ব্যর্থ হয়েছে, আবার চেষ্টা করুন');

  P.url = outW.path;
  $('doneThumb').src = P.thumb; $('save').disabled = false;
  show('done');
});

$('save').onclick = async () => {
  $('save').disabled = true; $('ringThumb').src = P.thumb; $('cancel').hidden = true;
  progress('সেভ হচ্ছে', 0);
  const sub = await Media.addListener('progress', (e) => progress('সেভ হচ্ছে', e.percent));
  try {
    await Media.save({ url: P.url, name: `CSM_Caption_${Date.now()}.mp4` });
    toast('Gallery > Movies/CSMCaption-এ সেভ হয়েছে ✅');
  } catch (e) { toast('❌ ' + e.message); $('save').disabled = false; }
  sub.remove(); $('progress').hidden = true; $('cancel').hidden = false;
};

/* ffmpeg (audio extract / render) দুটোরই progress % এখান থেকে আসে */
Media?.addListener('ffmpegProgress', (e) => { if (task) progress($('stage_text').textContent, e.percent); });

/* ---------- শুরু ---------- */
history.replaceState({ name: 'lock' }, '');
if (store.get('open') && store.get('key')) { history.replaceState({ name: 'home' }, ''); show('home', false); }

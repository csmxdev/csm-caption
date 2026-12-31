/* Motion template: AI/preset keyframe → যেকোনো layer (text, ছবি, sticker, badge)-এ। প্রিভিউ ও export একই হিসাব।
   x,y = element-এর নিজের জায়গা থেকে দূরত্ব (frame-এর ভাগ), scale/opacity = গুণ, rotate = ডিগ্রি, at = millisecond */
const MOTION_PROPS = { x: [-2, 2, 0], y: [-2, 2, 0], scale: [0, 10, 1], rotate: [-3600, 3600, 0], opacity: [0, 1, 1],
  scaleX: [-20, 20, 1], scaleY: [-20, 20, 1], skewX: [-80, 80, 0], skewY: [-80, 80, 0], flipX: [-36000, 36000, 0], flipY: [-36000, 36000, 0], blur: [0, 60, 0] };
const EXTRA_PROPS = ['scaleX', 'scaleY', 'skewX', 'skewY', 'flipX', 'flipY', 'blur'];
const splitUnits = (text, by) => (by === 'word' ? text.split(/(\s+)/).filter(Boolean)
  : [...new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment(text)].map((p) => p.segment));
/** অক্ষর/শব্দ ধরে চললে শেষ ইউনিটের জন্য বাড়তি সময় (s) */
function staggerTime(layer) {
  const m = layer.motion;
  if (!m.by || layer.type !== 'text') return 0;
  const n = String(layer.text || '').split('\n').reduce((sum, ln) => sum + splitUnits(ln, m.by).filter((u) => u.trim()).length, 0);
  return (Math.max(0, n - 1) * m.stagger) / 1000;
}
/** canvas-এ scaleX/Y, skew, flip, blur */
function extraTransform(ctx, v, frameWidth) {
  const rad = Math.PI / 180;
  ctx.transform(1, Math.tan((v.skewY || 0) * rad), Math.tan((v.skewX || 0) * rad), 1, 0, 0);
  ctx.scale((v.scaleX ?? 1) * Math.cos((v.flipY || 0) * rad), (v.scaleY ?? 1) * Math.cos((v.flipX || 0) * rad));
  if (v.blur > 0.05) ctx.filter = `blur(${(v.blur * frameWidth) / 720}px)`;
}
const MOTION_BASE = Object.fromEntries(Object.entries(MOTION_PROPS).map(([k, v]) => [k, v[2]]));
const MOTION_STORE = 'motionTemplates';

function parseMotion(text) {
  const raw = typeof text === 'string' ? JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] || text) : text;
  if (!Array.isArray(raw?.keyframes) || !raw.keyframes.length || raw.keyframes.length > 200) throw new Error('keyframes ভুল');
  const keyframes = raw.keyframes.map((k) => {
    if (!Number.isFinite(k?.at) || k.at < 0) throw new Error('at ভুল');
    const out = { at: Math.min(60000, Math.round(k.at)), ease: DESIGN_EASE[k.ease] || (Array.isArray(k.ease) && k.ease.length === 4 && k.ease.every(Number.isFinite)) ? k.ease : 'inout' };
    for (const [p, [min, max]] of Object.entries(MOTION_PROPS)) if (Number.isFinite(k[p])) out[p] = clamp(k[p], min, max);
    return out;
  }).sort((a, b) => a.at - b.at);
  const last = keyframes.at(-1).at;
  const duration = clamp(Math.round(Math.max(Number(raw.duration) || 0, last)), 100, 60000);
  const by = ['letter', 'word'].includes(raw.by) ? raw.by : '';
  return { name: String(raw.name || 'Animation').slice(0, 40), duration, keyframes, ...(by && { by, stagger: clamp(Number(raw.stagger) || 80, 0, 2000) }) };
}

/** layer-এর সময়সীমার কোন অংশে animation চলবে (সেকেন্ড) */
function motionWindow(layer) {
  const m = layer.motion, length = layer.end - layer.start, d = Math.min(m.length || m.duration / 1000, length);
  const total = Math.min(d + staggerTime(layer), length);
  if (m.place === 'loop') return [layer.start, layer.end, d, total];
  return m.place === 'end' ? [layer.end - total, layer.end, d, total] : [layer.start, layer.start + total, d, total];
}

function applyMotion(layer, time) {
  const m = layer.motion;
  if (!m) return layer;
  const [from, , d, total] = motionWindow(layer);
  let t = Math.max(0, time - from);
  t = m.place === 'loop' ? t % total : Math.min(t, total);
  const at = (delay) => designAt(MOTION_BASE, m.keyframes, (Math.min(d, Math.max(0, t - delay)) / d) * m.duration, m.duration);
  if (m.by && layer.type === 'text') return { ...layer, units: { by: m.by, at: (i) => at((i * m.stagger) / 1000) } };
  const v = at(0);
  return {
    ...layer, x: layer.x + v.x, y: layer.y + v.y, rotation: (layer.rotation || 0) + v.rotate,
    size: layer.size * Math.max(0.001, v.scale), opacity: v.scale <= 0.001 ? 0 : (layer.opacity ?? 100) * clamp(v.opacity, 0, 1),
    extra: Object.fromEntries(EXTRA_PROPS.map((p) => [p, v[p]])),
  };
}

/** video বা পুরো caption-এর জন্য: [start,end] সময়ে motion-এর মান */
function motionAt(motion, start, end, time) {
  const v = applyMotion({ x: 0, y: 0, size: 1, rotation: 0, opacity: 1, start, end, motion }, time);
  return { ...v.extra, x: v.x, y: v.y, scale: v.size, rot: v.rotation, opacity: v.opacity };
}
let captionBuffer = null;
function drawMotionCaption(ctx, line, t, w, h) {
  captionBuffer ||= document.createElement('canvas');
  if (captionBuffer.width !== w || captionBuffer.height !== h) { captionBuffer.width = w; captionBuffer.height = h; }
  const own = captionBuffer.getContext('2d'), cx = style.x * w, cy = style.y * h;
  own.clearRect(0, 0, w, h);
  const box = drawCaption(own, style, line, t, cx, cy, w, h);
  const m = motionAt(P.capMotion, line[0].s, line[line.length - 1].e, t);
  ctx.save();
  ctx.globalAlpha = m.opacity;
  ctx.translate(cx + m.x * w, cy + m.y * h); ctx.rotate((m.rot * Math.PI) / 180); ctx.scale(m.scale, m.scale); extraTransform(ctx, m, w);
  ctx.drawImage(captionBuffer, -cx, -cy);
  ctx.restore();
  return box;
}
/** video-তে দেওয়া motion (না থাকলে null) */
const videoMotionAt = (t) => (P.videoMotion ? motionAt(P.videoMotion, P.edit.start, P.edit.end, t) : null);
/** export: design effect আর video motion একসাথে */
function exportEffects(start, end, speed, fps) {
  const base = videoSamples(P.design, P.lines, start, end, speed, fps);
  if (!P.videoMotion) return base;
  const groups = P.design?.mode === 'auto' ? designGroups(P.design, P.lines) : null;
  const step = (1000 / Math.min(fps, 60)) * speed, motion = [], colors = [];
  for (let t = start * 1000; t <= end * 1000; t += step) {
    const fx = P.design?.video ? videoFx(P.design, groups, t + 0.5) : null, d = videoTransform(fx), m = videoMotionAt(t / 1000);
    const ms = Math.round(t - start * 1000);
    motion.push([ms, d.scale * m.scale, d.tx + m.x, d.ty + m.y, d.rot + m.rot]);
    colors.push([ms, ...colorMatrix({ ...fx, brightness: (fx?.brightness ?? 1) * m.opacity })]);
  }
  return { motion, colors };
}

const preset = (name, duration, keyframes) => ({ name, duration, keyframes: keyframes.map((k) => ({ ease: 'inout', ...k })) });
const MOTION_PRESETS = [
  preset('উপর থেকে পড়া', 900, [{ at: 0, y: -0.8 }, { at: 900, y: 0, ease: 'bounce' }]),
  preset('Pop', 600, [{ at: 0, scale: 0, opacity: 0 }, { at: 600, scale: 1, opacity: 1, ease: 'back' }]),
  preset('বাম থেকে slide', 700, [{ at: 0, x: -1 }, { at: 700, x: 0, ease: 'out' }]),
  preset('ঘুরে আসা', 900, [{ at: 0, scale: 0, rotate: -360 }, { at: 900, scale: 1, rotate: 0, ease: 'out' }]),
  preset('পড়ে ডানে গিয়ে fade', 3000, [{ at: 0, y: -0.8 }, { at: 1000, y: 0, ease: 'bounce' }, { at: 1500, x: 0, opacity: 1 }, { at: 2300, x: 0.35, ease: 'inout' }, { at: 3000, opacity: 0 }]),
  preset('দোল', 1200, [{ at: 0, rotate: 0 }, { at: 300, rotate: 12 }, { at: 900, rotate: -12 }, { at: 1200, rotate: 0 }]),
];

const savedMotions = () => { try { return JSON.parse(store.get(MOTION_STORE) || '[]'); } catch { return []; } };
const storeMotions = (list) => store.set(MOTION_STORE, JSON.stringify(list.slice(0, 60)));
function saveMotion(m) {
  const list = savedMotions();
  let name = m.name, i = 2;
  while (list.some((x) => x.name === name)) name = `${m.name} ${i++}`;
  storeMotions([{ name, duration: m.duration, keyframes: m.keyframes, by: m.by, stagger: m.stagger }, ...list]);
  toast(`★ "${name}" save হয়েছে`);
  redo();
}

/* ---------- চলমান ছোট preview ---------- */
let motionCards = [], motionLoop = 0;
function paintCards(now) {
  motionCards = motionCards.filter((c) => c.canvas.isConnected);
  for (const { canvas, motion, sample } of motionCards) {
    const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    const length = motion.duration / 1000, t = Math.min(length, (now % (motion.duration + 600)) / 1000);
    ctx.clearRect(0, 0, w, h);
    drawLayer(ctx, applyMotion({ ...sample, start: 0, end: length, keyframes: [], motion: { ...motion, place: 'start', length } }, t), w, h);
  }
  motionLoop = motionCards.length ? requestAnimationFrame(paintCards) : 0;
}
function motionCard(motion, sample, onUse, actions = []) {
  const ratio = view.width && view.height ? view.height / view.width : 16 / 9;
  const canvas = el('canvas', { width: 200, height: Math.round(200 * ratio) });
  motionCards.push({ canvas, motion, sample });
  motionLoop ||= requestAnimationFrame(paintCards);
  return el('div', { className: 'mcard' },
    el('button', { className: 'mview', title: 'ব্যবহার করুন', onclick: onUse }, canvas),
    el('small', { textContent: motion.name }),
    el('div', { className: 'mact' }, ...actions.map(([textContent, title, onclick]) => el('button', { className: 'mini', textContent, title, onclick }))));
}

/* ---------- AI: এক prompt-এ ৩টা ---------- */
let motionPrompt = '', motionResults = [], motionBusy = false;
async function askMotion(current) {
  if (motionBusy) return;
  if (!motionPrompt.trim()) return toast('কী রকম animation চান লিখুন');
  motionBusy = true; redo();
  try {
    const r = await apiFetch('/api/motion', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(120000),
      body: JSON.stringify({ prompt: motionPrompt.slice(0, 1000), current: current ? JSON.stringify({ name: current.name, duration: current.duration, keyframes: current.keyframes, by: current.by, stagger: current.stagger }) : '' }) });
    motionResults = (r.variants || []).flatMap((v) => { try { return [parseMotion(v)]; } catch { return []; } });
    if (!motionResults.length) throw new Error('AI ঠিক JSON দেয়নি, আবার চেষ্টা করুন');
  } catch (e) { toast('❌ ' + e.message); }
  motionBusy = false;
  if (panel === 'motion') redo();
}

let motionChosen = null, motionTarget = null; // বেছে নেওয়া animation, আর কোথায় বসবে ('video' | 'cap' | layer)
function motionPanel() {
  motionCards = [];
  const sample = { type: 'text', text: 'আমার গান', size: 13, color: '#ffffff', x: 0.5, y: 0.5, rotation: 0 };
  const label = (x) => (x.type === 'image' ? 'ছবি' : (x.text || '…').split('\n')[0].slice(0, 12));
  const targets = [['video', '🎬 ভিডিও', P], ['cap', '💬 সব caption', P], ...P.layers.map((x) => [x, label(x), x])];
  if (!targets.some(([id]) => id === motionTarget)) motionTarget = null;
  const found = targets.find(([id]) => id === motionTarget);
  const key = motionTarget === 'video' ? 'videoMotion' : motionTarget === 'cap' ? 'capMotion' : 'motion';
  const owner = found?.[2], current = owner?.[key];
  const choose = (m) => { motionChosen = structuredClone({ name: m.name, duration: m.duration, keyframes: m.keyframes, by: m.by, stagger: m.stagger }); redo(); };
  const preview = () => {
    const from = motionTarget === 'video' ? P.edit.start : motionTarget === 'cap' ? P.lines[0]?.[0].s : motionTarget.start;
    if (Number.isFinite(from)) { seekProjectTime(from + 0.001, false); vid.play(); }
  };
  const apply = () => {
    owner[key] = { ...structuredClone(motionChosen), place: current?.place || 'start' };
    drawTimeline(); redo(); preview();
  };
  const grid = (cards) => el('div', { className: 'mgrid' }, ...cards);
  const ask = el('textarea', { rows: 3, value: motionPrompt, placeholder: 'যেমন: উপর থেকে পড়বে, তারপর ডানে যাবে, তারপর fade হয়ে যাবে', oninput: () => (motionPrompt = ask.value) });
  ask.style.cssText = 'width:100%;user-select:text';
  const saved = savedMotions();
  return [
    ask,
    el('button', { className: 'primary', disabled: motionBusy, textContent: motionBusy ? 'AI ৩টা বানাচ্ছে…' : '✨ ৩টা animation বানান', onclick: () => askMotion() }),
    ...(current ? [ghost(`✎ "${current.name}"-এ উপরের কথামতো বদল করুন`, () => askMotion(current))] : []),
    ...(motionResults.length ? [dim('১. পছন্দেরটায় tap করুন · ★ দিলে save'),
      grid(motionResults.map((m) => motionCard(m, sample, () => choose(m), [['★', 'Save', () => saveMotion(m)]])))] : []),
    dim(motionChosen ? `২. "${motionChosen.name}" কোথায় বসবে?` : '২. কোথায় বসবে?'),
    el('div', { className: 'chips' }, ...targets.map(([id, t]) => el('button', { textContent: t, className: id === motionTarget ? 'on' : '', onclick: () => { motionTarget = id; if (typeof id === 'object') P.pick = P.layers.indexOf(id); redo(); } }))),
    ...(motionChosen && found ? [el('button', { className: 'primary', textContent: '✅ বসান', onclick: apply })] : []),
    ...(current ? [
      dim(`চালু: ${current.name}`),
      el('div', { className: 'chips' }, ...[['start', 'শুরুতে'], ['end', 'শেষে'], ['loop', 'বারবার']].map(([v, t]) => el('button', { textContent: t, className: current.place === v ? 'on' : '', onclick: () => { current.place = v; redo(); preview(); } }))),
      slider('সময় (s)', current.length || current.duration / 1000, 0.2, 10, 0.1, (v) => (current.length = v)),
      el('div', { className: 'btnrow' },
        ghost('★ Save', () => saveMotion(current)),
        ghost('✕ সরান', () => { delete owner[key]; drawTimeline(); redo(); })),
    ] : []),
    ...(motionTarget === 'cap' && P.design ? [dim('JSON design চালু থাকলে caption-এর animation দেখা যাবে না।')] : []),
    dim(saved.length ? 'আমার template' : 'আমার template: এখনো কিছু save করা হয়নি'),
    grid(saved.map((m, i) => motionCard(m, sample, () => choose(m), [
      ['✎', 'নাম বদলান', () => { const name = prompt('নতুন নাম', m.name)?.trim(); if (name) { saved[i] = { ...m, name: name.slice(0, 40) }; storeMotions(saved); redo(); } }],
      ['×', 'মুছুন', () => { if (confirm(`"${m.name}" মুছবেন?`)) { saved.splice(i, 1); storeMotions(saved); redo(); } }],
    ]))),
    dim('তৈরি template'),
    grid(MOTION_PRESETS.map((m) => motionCard(m, sample, () => choose(m)))),
  ];
}

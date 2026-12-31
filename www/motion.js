/* Motion template: AI/preset keyframe → যেকোনো layer (text, ছবি, sticker, badge)-এ। প্রিভিউ ও export একই হিসাব।
   x,y = element-এর নিজের জায়গা থেকে দূরত্ব (frame-এর ভাগ), scale/opacity = গুণ, rotate = ডিগ্রি, at = millisecond */
const MOTION_PROPS = { x: [-2, 2, 0], y: [-2, 2, 0], scale: [0, 10, 1], rotate: [-3600, 3600, 0], opacity: [0, 1, 1] };
const MOTION_BASE = Object.fromEntries(Object.entries(MOTION_PROPS).map(([k, v]) => [k, v[2]]));
const MOTION_STORE = 'motionTemplates';

function parseMotion(text) {
  const raw = typeof text === 'string' ? JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] || text) : text;
  if (!Array.isArray(raw?.keyframes) || !raw.keyframes.length || raw.keyframes.length > 60) throw new Error('keyframes ভুল');
  const keyframes = raw.keyframes.map((k) => {
    if (!Number.isFinite(k?.at) || k.at < 0) throw new Error('at ভুল');
    const out = { at: Math.min(60000, Math.round(k.at)), ease: DESIGN_EASE[k.ease] ? k.ease : 'inout' };
    for (const [p, [min, max]] of Object.entries(MOTION_PROPS)) if (Number.isFinite(k[p])) out[p] = clamp(k[p], min, max);
    return out;
  }).sort((a, b) => a.at - b.at);
  const last = keyframes.at(-1).at;
  const duration = clamp(Math.round(Math.max(Number(raw.duration) || 0, last)), 100, 60000);
  return { name: String(raw.name || 'Animation').slice(0, 40), duration, keyframes };
}

/** layer-এর সময়সীমার কোন অংশে animation চলবে (সেকেন্ড) */
function motionWindow(layer) {
  const m = layer.motion, length = layer.end - layer.start, d = Math.min(m.length || m.duration / 1000, length);
  if (m.place === 'loop') return [layer.start, layer.end, d];
  return m.place === 'end' ? [layer.end - d, layer.end, d] : [layer.start, layer.start + d, d];
}

function applyMotion(layer, time) {
  const m = layer.motion;
  if (!m) return layer;
  const [from, , d] = motionWindow(layer);
  let t = Math.max(0, time - from);
  t = m.place === 'loop' ? t % d : Math.min(t, d);
  const v = designAt(MOTION_BASE, m.keyframes, (t / d) * m.duration, m.duration);
  return {
    ...layer, x: layer.x + v.x, y: layer.y + v.y, rotation: (layer.rotation || 0) + v.rotate,
    size: layer.size * Math.max(0.001, v.scale), opacity: v.scale <= 0.001 ? 0 : (layer.opacity ?? 100) * clamp(v.opacity, 0, 1),
  };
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
  storeMotions([{ name, duration: m.duration, keyframes: m.keyframes }, ...list]);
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
      body: JSON.stringify({ prompt: motionPrompt.slice(0, 1000), current: current ? JSON.stringify({ name: current.name, duration: current.duration, keyframes: current.keyframes }) : '' }) });
    motionResults = (r.variants || []).flatMap((v) => { try { return [parseMotion(v)]; } catch { return []; } });
    if (!motionResults.length) throw new Error('AI ঠিক JSON দেয়নি, আবার চেষ্টা করুন');
  } catch (e) { toast('❌ ' + e.message); }
  motionBusy = false;
  if (panel === 'motion') redo();
}

function motionPanel() {
  motionCards = [];
  const l = P.layers[P.pick];
  if (!l) return [dim('আগে একটা text, sticker বা ছবি যোগ করুন, তারপর এখানে animation দিন।'),
    el('div', { className: 'btnrow' }, ghost('+ Text', () => openPanel('title')), ghost('+ Sticker / ছবি', () => openPanel('sticker')))];
  const sample = { ...l, x: 0.5, y: 0.5, rotation: l.rotation || 0 };
  const use = (m) => {
    l.motion = { ...structuredClone({ name: m.name, duration: m.duration, keyframes: m.keyframes }), place: l.motion?.place || 'start' };
    seekProjectTime(motionWindow(l)[0] + 0.001, false); drawTimeline(); redo(); vid.play();
  };
  const grid = (cards) => el('div', { className: 'mgrid' }, ...cards);
  const ask = el('textarea', { rows: 3, value: motionPrompt, placeholder: 'যেমন: উপর থেকে পড়বে, তারপর ডানে যাবে, তারপর fade হয়ে যাবে', oninput: () => (motionPrompt = ask.value) });
  ask.style.cssText = 'width:100%;user-select:text';
  const saved = savedMotions();
  const label = (x) => (x.type === 'image' ? 'ছবি' : (x.text || '…').split('\n')[0].slice(0, 12));
  return [
    el('div', { className: 'chips' }, ...P.layers.map((x, i) => el('button', { textContent: label(x), className: i === P.pick ? 'on' : '', onclick: () => { P.pick = i; redo(); } }))),
    ask,
    el('button', { className: 'primary', disabled: motionBusy, textContent: motionBusy ? 'AI ৩টা বানাচ্ছে…' : '✨ ৩টা animation বানান', onclick: () => askMotion() }),
    ...(l.motion ? [ghost(`✎ "${l.motion.name}"-এ উপরের কথামতো বদল করুন`, () => askMotion(l.motion))] : []),
    ...(motionResults.length ? [dim('পছন্দেরটায় tap করুন · ★ দিলে save'),
      grid(motionResults.map((m) => motionCard(m, sample, () => use(m), [['★', 'Save', () => saveMotion(m)]])))] : []),
    ...(l.motion ? [
      dim(`চালু: ${l.motion.name}`),
      el('div', { className: 'chips' }, ...[['start', 'শুরুতে'], ['end', 'শেষে'], ['loop', 'বারবার']].map(([v, t]) => el('button', { textContent: t, className: l.motion.place === v ? 'on' : '', onclick: () => { l.motion.place = v; use(l.motion); } }))),
      slider('সময় (s)', l.motion.length || l.motion.duration / 1000, 0.2, 10, 0.1, (v) => (l.motion.length = v)),
      el('div', { className: 'btnrow' },
        ghost('★ Save', () => saveMotion(l.motion)),
        ghost('সব layer-এ দিন', () => { P.layers.forEach((x) => { x.motion = structuredClone(l.motion); }); drawTimeline(); toast('সব layer-এ দেওয়া হলো'); }),
        ghost('✕ সরান', () => { delete l.motion; drawTimeline(); redo(); })),
    ] : []),
    dim(saved.length ? 'আমার template' : 'আমার template: এখনো কিছু save করা হয়নি'),
    grid(saved.map((m, i) => motionCard(m, sample, () => use(m), [
      ['✎', 'নাম বদলান', () => { const name = prompt('নতুন নাম', m.name)?.trim(); if (name) { saved[i] = { ...m, name: name.slice(0, 40) }; storeMotions(saved); redo(); } }],
      ['×', 'মুছুন', () => { if (confirm(`"${m.name}" মুছবেন?`)) { saved.splice(i, 1); storeMotions(saved); redo(); } }],
    ]))),
    dim('তৈরি template'),
    grid(MOTION_PRESETS.map((m) => motionCard(m, sample, () => use(m)))),
  ];
}

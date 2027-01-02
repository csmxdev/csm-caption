// Reference design: home hero, shortcut card, নিচের nav, export chips
(() => {
  const home = $('home'), start = $('newProject');
  const make = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
  const button = (cls, html, onclick) => { const b = make(`<button type="button" class="${cls}">${html}</button>`); b.onclick = onclick; return b; };
  const pick = (message) => { start.click(); if (message) toast(message); };
  const go = (selector) => home.querySelector(selector).scrollIntoView({ behavior: 'smooth' });

  const header = home.querySelector('.home-header');
  header.prepend(button('mk-icon', '☰', () => show('settings')));
  const crown = () => button('mk-pro', '<i>👑</i>Premium', () => toast('Premium শীঘ্রই আসছে'));
  header.append(crown());
  start.before(make('<div class="mk-hero"><h1>Create Stunning<br>Videos with <em>AI</em></h1><p>Auto Captions • Premium Templates<br>Professional Editing</p><svg viewBox="0 0 100 90" fill="none" stroke="#16e0ff" stroke-width="3" aria-hidden="true"><path d="M8 34h78v48H8zM8 34L5 20L80 4l4 14zM20 17l12 12M40 13l12 12M60 9l12 12"/><path d="M38 46v24l22-12z" fill="#16e0ff"/></svg></div>'));
  start.querySelector('.hero-copy b').textContent = 'New Project';
  const grid = make('<div class="mk-grid"></div>');
  [['<svg class="nx" viewBox="0 0 24 24"><path d="M4 20L15 9M17 3v4M15 5h4M8 3v3M6.5 4.5h3M20 11v3M18.5 12.5h3"/></svg>', 'AI Caption', 'Auto Generate', () => pick('ভিডিও বেছে নিন, তারপর AI Caption চাপুন')],
    ['<svg class="nx" viewBox="0 0 24 24"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></svg>', 'Template', 'Premium Design', () => openGallery()],
    ['<svg class="nx" viewBox="0 0 24 24"><path d="M4 5h16v14H4zM10 9l5 3-5 3z"/></svg>', 'Edit Video', 'Professional Tools', () => pick()],
    ['<svg class="nx" viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>', 'Export', 'High Quality', () => { go('.home-section'); toast('একটা project খুলে Export চাপুন'); }],
  ].forEach(([ic, title, sub, fn]) => grid.append(button('', `<i aria-hidden="true">${ic}</i><span><b>${title}</b><small>${sub}</small></span>`, fn)));
  start.after(grid);

  const item = (ic, label, fn, cls = '') => button(cls, `<i aria-hidden="true">${ic}</i>${label}`, fn);
  const nav = make('<nav class="mk-nav" aria-label="Main"></nav>');
  nav.append(
    item('<svg class="nx" viewBox="0 0 24 24"><path d="M3 11l9-8 9 8M6 9v11h12V9"/></svg>', 'Home', () => home.scrollTo({ top: 0, behavior: 'smooth' }), 'on'),
    item('<svg class="nx" viewBox="0 0 24 24"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></svg>', 'Template', () => openGallery()),
    item('▶', '', () => pick(), 'mk-play'),
    item('<svg class="nx" viewBox="0 0 24 24"><path d="M3 6h6l2 2h10v11H3z"/></svg>', 'Projects', () => go('.home-section')),
    item('<svg class="nx" viewBox="0 0 24 24"><path d="M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/></svg>', 'Settings', () => show('settings')));
  home.append(nav);
  nav.before($('reportProblem'));

  // Export-এর dropdown গুলোকে বড় button বানানো; মূল select-ই আসল মান রাখে
  const dialog = $('exportSetup');
  const chips = () => dialog.querySelectorAll('.export-option select').forEach((select) => {
    select.parentElement.querySelector('.mk-chips')?.remove();
    select.classList.add('mk-hidden');
    const row = make('<div class="mk-chips"></div>');
    [...select.options].forEach((o) => {
      const b = button(o.value === select.value ? 'on' : '', '', () => {
        select.value = o.value; select.dispatchEvent(new Event('change', { bubbles: true })); chips();
      });
      b.textContent = o.textContent; row.append(b);
    });
    if (select.closest('#exportResolution')) {
      [...row.children].forEach((b) => { if (!['720p', '1080p'].includes(b.textContent)) b.remove(); else b.innerHTML = b.textContent.toUpperCase() + `<small>(${b.textContent === '720p' ? 'HD' : 'FHD'})</small>`; });
      [['2K', 'QHD'], ['4K', 'UHD']].forEach(([n, t]) => row.append(button('', `${n}<small>(${t})</small>`, () => toast(n + ' export শীঘ্রই আসছে'))));
    }
    select.after(row);
  });
  new MutationObserver(() => { if (!dialog.hidden) chips(); }).observe(dialog, { attributes: true, attributeFilter: ['hidden'] });

  // Template Gallery
  let wanted = null;
  const gallery = make('<div id="mkGallery" class="screen" hidden><div class="mk-top"></div><div class="mk-tabs"></div><div class="mk-cards"></div></div>');
  document.body.append(gallery);
  const close = () => (gallery.hidden = true);
  const openGallery = () => (gallery.hidden = false);
  gallery.querySelector('.mk-top').append(button('mk-icon', '‹', close), make('<b>Template Gallery</b>'), button('mk-icon', '⌕', () => toast('Search শীঘ্রই আসছে')), crown());
  const cards = [['neonpink', 'Neon Pink Pro', 'DREAM<br>BIG', '#c05bff', '#ffd21f', '#4a1550,#f0702a', 'trending'],
    ['cyber', 'Neon Blue', 'GOOD<br>VIBES', '#1e9bff', '#35f0ff', '#07143d,#3b1670', 'popular'],
    ['laser', 'Gaming Style', 'SUBSCRIBE<br>NOW', '#22e06b', '#7dff4d', '#03150c,#0b3a1c', 'trending'],
    ['lavender', 'Motivational', 'Never<br>Give Up', '#9a5bff', '#ffffff', '#1b0b45,#5a1f8c', 'popular'],
    ['candy', 'Thank You', '💗 THANK YOU 💗', '#ff2fa8', '#ffd21f', '#2a0524,#5c0d45', 'new'],
    ['signature', 'Follow', '✦ Follow 👑', '#b44bff', '#ffffff', '#0a1240,#2b1266', 'new']];
  const list = gallery.querySelector('.mk-cards'), tabs = gallery.querySelector('.mk-tabs');
  const render = (filter) => list.replaceChildren(...cards.filter((c) => !filter || c[6] === filter).map(([key, name, art, c, t, bg]) => {
    const card = button('mk-card', `<div class="art">${art}</div><div class="cap"><span>${name}</span><span>▶ ⬇</span></div>`, () => { wanted = { key, name }; close(); pick(); });
    card.style.cssText = `--c:${c};--t:${t};--bg2:linear-gradient(135deg,${bg})`;
    return card;
  }));
  [['', '▦ All Templates'], ['trending', '🔥 Trending'], ['popular', '⭐ Popular'], ['new', '⚡ New']].forEach(([f, label], i) => {
    const b = button(i ? '' : 'on', label, () => { [...tabs.children].forEach((x) => x.classList.toggle('on', x === b)); render(f); });
    tabs.append(b);
  });
  render('');
  const bar = nav.cloneNode(true);
  [...bar.children].forEach((b, i) => { b.classList.toggle('on', i === 1); b.onclick = () => { if (i !== 1) { close(); nav.children[i].click(); } }; });
  gallery.append(bar);
  // বাছা template editor খোলার পর লাগানো
  new MutationObserver(() => {
    if ($('editor').hidden || !$('templateSetup').hidden || !wanted) return;
    applyCaptionTemplate({ style: { template: wanted.key } }, wanted.name); wanted = null;
  }).observe($('templateSetup'), { attributes: true, attributeFilter: ['hidden'] });

  // Editor header ও toolbar
  const head = $('editor').querySelector('header');
  head.querySelector('.project-title').after(make('<span class="mk-title">Video Editor</span>'));
  $('export').before(button('mk-pill', '▶ Preview', () => $('play').click()), button('mini', '⛶', () => $('viewport').requestFullscreen?.()));
  const tools = $('tools'), tool = (k) => tools.querySelector(`[data-tool="${k}"]`);
  const main = [['ai', 'AI Caption'], ['title', 'Text'], ['sticker', 'Sticker'], ['music', 'Music'], ['anim', 'Effect'], ['filter', 'Filter']];
  // সব টুল একসারিতে, swipe করে দেখা যায়; প্রধানগুলো শুরুতে
  [...main].reverse().forEach(([k, label]) => { const b = tool(k); b.lastChild.textContent = label; tools.prepend(b); });

  // Export Settings
  const card = dialog.querySelector('.export-card');
  $('exportTitle').textContent = 'Export Settings';
  $('exportClose').textContent = '‹';
  card.querySelector('.wizard-top').append(button('mk-icon', '⌂', () => { dialog.hidden = true; show('home'); }));
  const info = make('<div class="mk-info"><img alt=""><div></div></div>');
  $('exportResolution').before(info);
  const toggle = make('<label class="mk-row">🖼️<span>Save to Gallery<small>Save your video locally</small></span><input type="checkbox" role="switch" checked></label>');
  $('exportStart').before(button('mk-row', '👑<span>Watermark<small>PIN দিয়ে সরান</small></span>›', () => $('watermarkRemove').click()), toggle);
  $('exportStart').innerHTML = '🚀 Start Export →';
  new MutationObserver(() => {
    if (dialog.hidden || !P) return;
    const seconds = projectDuration();
    info.querySelector('img').src = P.thumb || 'icon.png';
    info.lastChild.innerHTML = `<b>Video Info</b><p>▶ Duration: ${clock(seconds)}</p><p>🖥 Resolution: ${dialog.querySelector('select').value}P</p><p>📄 Size: ~${(seconds * 0.57).toFixed(1)} MB</p>`;
  }).observe(dialog, { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(() => { if (!$('done').hidden && toggle.querySelector('input').checked && !$('save').disabled) $('save').click(); })
    .observe($('done'), { attributes: true, attributeFilter: ['hidden'] });
})();

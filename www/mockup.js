// Reference design: home hero, shortcut card, নিচের nav, export chips
(() => {
  const home = $('home'), start = $('newProject');
  const make = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
  const button = (cls, html, onclick) => { const b = make(`<button type="button" class="${cls}">${html}</button>`); b.onclick = onclick; return b; };
  const pick = (message) => { start.click(); if (message) toast(message); };
  const go = (selector) => home.querySelector(selector).scrollIntoView({ behavior: 'smooth' });

  start.before(make('<div class="mk-hero"><h1>AI দিয়ে দারুণ ভিডিও বানান</h1><p>Auto caption, template আর editing</p><img src="icon.png" alt=""></div>'));

  const grid = make('<div class="mk-grid"></div>');
  [['✨', 'AI Caption', 'ভিডিও বেছে শুরু করুন', () => pick('ভিডিও বেছে নিন, তারপর editor-এ AI Caption চাপুন')],
    ['▦', 'Template', 'ভিডিওতে style লাগান', () => pick()],
    ['✎', 'Edit video', 'আগের draft খুলুন', () => go('.home-section')],
    ['☁', 'Cloud backup', 'Save করা project', () => go('.cloud-section')],
  ].forEach(([ic, title, sub, fn]) => grid.append(button('', `<i aria-hidden="true">${ic}</i><span><b>${title}</b><small>${sub}</small></span>`, fn)));
  start.after(grid);

  const item = (ic, label, fn, cls = '') => button(cls, `<i aria-hidden="true">${ic}</i>${label}`, fn);
  const nav = make('<nav class="mk-nav" aria-label="Main"></nav>');
  nav.append(
    item('⌂', 'Home', () => home.scrollTo({ top: 0, behavior: 'smooth' }), 'on'),
    item('▦', 'Template', () => pick()),
    item('▶', 'নতুন', () => pick(), 'mk-play'),
    item('▤', 'Projects', () => go('.home-section')),
    item('⚙', 'Settings', () => show('settings')));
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
    select.after(row);
  });
  new MutationObserver(() => { if (!dialog.hidden) chips(); }).observe(dialog, { attributes: true, attributeFilter: ['hidden'] });
})();

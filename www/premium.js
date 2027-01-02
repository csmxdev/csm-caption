// Premium UI layer: সহজ slider, tab করা Template panel, swipe-to-close, ৫s skip
(() => {
  const body = $('panelBody');

  /* slider: value দেখা যায়, − / + বাটন, double tap করলে আগের মান */
  function enhanceSlider(row) {
    const input = row.querySelector('input[type=range]');
    if (!input || row.classList.contains('pslider')) return;
    row.classList.add('pslider');
    const start = input.value;
    const decimals = (String(input.step).split('.')[1] || '').length;
    const out = el('b', { className: 'pval' });
    const sync = () => (out.textContent = Number(input.value).toFixed(decimals));
    const fire = () => input.dispatchEvent(new Event('input', { bubbles: true }));
    const stepper = (text, label, dir) => el('button', {
      type: 'button', className: 'pstep', textContent: text, ariaLabel: label,
      onclick: () => { dir > 0 ? input.stepUp() : input.stepDown(); fire(); },
    });
    input.addEventListener('input', sync);
    input.addEventListener('dblclick', () => { input.value = start; fire(); });
    // label-এ tap করলে যেন নিজে নিজে button চাপ না পড়ে
    row.addEventListener('click', (e) => { if (e.target !== input && !e.target.closest('button')) e.preventDefault(); });
    input.before(stepper('−', 'কমান', -1));
    input.after(stepper('+', 'বাড়ান', 1), out);
    sync();
  }
  new MutationObserver(() => body.querySelectorAll('label.row').forEach(enhanceSlider))
    .observe(body, { childList: true, subtree: true });

  /* Template panel: ৩টা tab, যাতে লম্বা scroll না লাগে */
  const buildStyle = EDIT_PANELS.style;
  let tab = 0;
  EDIT_PANELS.style = () => {
    const nodes = buildStyle();
    const isSlider = (n, name) => n.matches?.('label.row') && n.firstElementChild?.textContent === name;
    const size = nodes.findIndex((n) => isSlider(n, 'সাইজ'));
    const colors = nodes.findIndex((n) => n.matches?.('div.row') && n.firstElementChild?.textContent === 'রং');
    if (size < 0 || colors < size) return nodes;
    const first = nodes.slice(0, size);
    const tools = first.filter((n) => n.matches('button.ghost'));
    const groups = [
      [...first.filter((n) => !tools.includes(n)), ...(tools.length ? [el('div', { className: 'btnrow' }, ...tools)] : [])],
      nodes.slice(size, colors),
      nodes.slice(colors),
    ];
    const tabs = el('div', { className: 'ptabs' }, ...['Template', 'সাইজ ও Border', 'রং ও Effect'].map((name, i) =>
      el('button', { type: 'button', textContent: name, className: i === tab ? 'on' : '', onclick: () => { tab = i; openPanel('style'); body.scrollTop = 0; } })));
    return [tabs, ...groups[tab]];
  };

  /* panel-এর উপরের দিক ধরে নিচে টানলে বন্ধ */
  const sheet = $('panel'), grab = sheet.querySelector('.grab');
  let y0 = null, dy = 0;
  grab.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    y0 = e.clientY; dy = 0; grab.setPointerCapture(e.pointerId);
  });
  grab.addEventListener('pointermove', (e) => {
    if (y0 === null) return;
    dy = Math.max(0, e.clientY - y0); sheet.style.transform = `translateY(${dy}px)`;
  });
  const release = () => {
    if (y0 === null) return;
    y0 = null; sheet.style.transform = '';
    if (dy > 70) closePanel();
  };
  grab.addEventListener('pointerup', release);
  grab.addEventListener('pointercancel', release);

  /* ৫ সেকেন্ড পেছনে / সামনে */
  const skip = (text, label, delta) => el('button', {
    type: 'button', className: 'icon pskip', textContent: text, ariaLabel: label, title: label,
    onclick: () => { if (P) seekProjectTime(clamp(projectTime() + delta, 0, projectDuration())); },
  });
  $('play').before(skip('−5', '৫ সেকেন্ড পেছনে', -5));
  $('play').after(skip('+5', '৫ সেকেন্ড সামনে', 5));

  /* বাছাই করা tool চোখের সামনে রাখা */
  $('tools').addEventListener('click', (e) => e.target.closest('button')?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }));
})();

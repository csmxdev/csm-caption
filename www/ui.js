// ডিজাইন সেটিংস: ফোনেই সেভ থাকে
(() => {
  const def = { s: 1, ic: 1, glass: 0.09, blur: 18, round: 1 };
  let ui = { ...def };
  try { Object.assign(ui, JSON.parse(localStorage.getItem('ui') || '{}')); } catch {}
  const inputs = document.querySelectorAll('[data-ui]');
  const apply = () => {
    for (const k in def) document.documentElement.style.setProperty('--' + k, ui[k] + (k === 'blur' ? 'px' : ''));
    inputs.forEach((i) => (i.value = ui[i.dataset.ui]));
  };
  const save = () => { try { localStorage.setItem('ui', JSON.stringify(ui)); } catch {} };
  inputs.forEach((i) => (i.oninput = () => { ui[i.dataset.ui] = +i.value; apply(); save(); }));
  document.getElementById('uiReset').onclick = () => { ui = { ...def }; apply(); save(); };
  apply();
})();

// ওয়াটারমার্ক: সঠিক PIN (Worker যাচাই করে) না দেওয়া পর্যন্ত থাকবে
const markLogo = new Image(); markLogo.src = 'icon.png';
const unlocked = () => !!session && store.get('nowm') === session.email;

/** corner: 0 ওপর-বাম, 1 ওপর-ডান, 2 নিচ-বাম, 3 নিচ-ডান */
function drawMark(ctx, w, h, corner) {
  const px = Math.min(w, h) * 0.024, text = 'MADE CSM VIDEO EDITOR';
  ctx.save();
  ctx.font = `700 ${px}px system-ui, sans-serif`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  const icon = px * 1.5, bw = ctx.measureText(text).width + icon + px * 1.7, bh = px * 2.3, m = px * 1.2;
  const x = corner % 2 ? w - bw - m : m, y = corner > 1 ? h - bh - m : m;
  ctx.beginPath(); ctx.roundRect(x, y, bw, bh, bh / 2);
  ctx.fillStyle = 'rgba(20,20,30,.32)'; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fill();
  ctx.lineWidth = Math.max(1, px * 0.08); ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.stroke();
  if (markLogo.complete && markLogo.naturalWidth) ctx.drawImage(markLogo, x + px * 0.45, y + (bh - icon) / 2, icon, icon);
  ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = px * 0.3;
  ctx.fillText(text, x + icon + px * 0.9, y + bh / 2);
  ctx.restore();
  return { x, y, w: bw, h: bh };
}

function askPin() {
  if (document.getElementById('pinbox')) return;
  vid.pause();
  const box = document.createElement('div'); box.id = 'pinbox';
  box.innerHTML = '<div><b>ওয়াটারমার্ক সরাতে PIN দিন</b><input type="password" inputmode="numeric" maxlength="6" placeholder="6 সংখ্যার PIN" autocomplete="off"><p class="err"></p><button class="primary small">ঠিক আছে</button><button class="ghost small">বাতিল</button></div>';
  document.body.append(box);
  const input = box.querySelector('input'), msg = box.querySelector('p'), [ok, cancel] = box.querySelectorAll('button');
  cancel.onclick = () => box.remove();
  ok.onclick = async () => {
    if (!/^\d{6}$/.test(input.value)) return (msg.textContent = '6 সংখ্যার PIN দিন');
    ok.disabled = true; msg.textContent = '';
    try {
      const r = await fetch(`${apiBase()}/api/unlock`, {
        method: 'POST',
        headers: { authorization: `Bearer ${await token()}`, 'content-type': 'application/json' },
        body: JSON.stringify({ pin: input.value }),
      });
      const data = await r.json().catch(() => ({ error: `Error ${r.status}` }));
      if (data.error) throw new Error(data.error);
      store.set('nowm', session.email); box.remove(); toast('ওয়াটারমার্ক সরানো হয়েছে ✅');
    } catch (e) { msg.textContent = e.message; ok.disabled = false; }
  };
  input.focus();
}

/* ---------- Tastatur og visual viewport ---------- */
{ const vv = window.visualViewport, root = document.documentElement;
  const upd = () => { if (!vv) return; root.style.setProperty('--vvh', vv.height + 'px'); root.style.setProperty('--vvt', vv.offsetTop + 'px'); };
  vv?.addEventListener('resize', upd); vv?.addEventListener('scroll', upd); upd();
  document.addEventListener('focusin', e => { const el = e.target; if (!el.closest?.('.sheet') || !/INPUT|SELECT|TEXTAREA/.test(el.tagName)) return; setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 320); });
}

/* ---------- Toast / angre ---------- */
let toastT, undoFn = null;
function toast(msg, undo) {
  $('#toastmsg').textContent = msg; undoFn = undo || null; $('#toastundo').hidden = !undo;
  $('#toast').classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => $('#toast').classList.remove('show'), undo ? 5000 : 2200);
}
$('#toastundo').addEventListener('click', () => { if (undoFn) { undoFn(); undoFn = null; } $('#toast').classList.remove('show'); });

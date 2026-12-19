/* ---------- Tegning ---------- */
function render() {
  if (fillRecurring()) save();
  shareMemo = {};
  if (ui.scope !== 'all' && ui.scope !== 'f' && !isAdult(ui.scope)) ui.scope = 'all';
  renderNav();
  const v = { oversikt: vOversikt, inntekt: vInntekt, faste: vFaste, kategorier: vKategorier, forbruk: vForbruk, lan: vLan, rapport: vRapport, sparing: vSparing, eiendeler: vEiendeler, kontoer: vKontoer, bidrag: vBidrag, trans: vTransaksjoner, aar: vAar, import: vImport, innst: vInnst, mer: vMer }[ui.tab] || vOversikt;
  $('#main').innerHTML = v();
  document.title = 'Familieøkonomi · ' + TABS.find(t => t[0] === ui.tab)[1];
  if (ui.tab === 'oversikt') wireChart();
  if (ui.tab === 'rapport' && $('#chartR')) { const N = ui.rper, end = addMonth(curMonth(), -1), ms = Array.from({length:N}, (_,i) => addMonth(end, i - N + 1));
    wireCols($('#chartR'), $('#tipR'), i => `<b>${monthLabel(ms[i])}</b><div><span>${esc(ui.rcat)}</span><span class="num">${kr(calc(ms[i], ui.scope).cats[ui.rcat] || 0)}</span></div>`); }
  if (ui.tab === 'bidrag' && $('#chartB')) { const ms = Array.from({length:6}, (_,i) => addMonth(ui.month, i - 5));
    wireCols($('#chartB'), $('#tipB'), i => { const c = contrib([ms[i]]); return `<b>${monthLabel(ms[i])}</b>` + adults().map(p => `<div><span><i class="dot" style="background:${ownerCol(p.id)}"></i> ${esc(p.name)}</span><span class="num">${kr(c[p.id].sum)}</span></div>`).join(''); }); }
}
function wireCols(ch, tip, html) {
  if (!ch) return;
  const show = col => { ch.querySelectorAll('.col').forEach(c => c.classList.toggle('on', c === col)); tip.innerHTML = html(Number(col.dataset.i));
    const cb = col.getBoundingClientRect(), pb = ch.getBoundingClientRect(); let x = cb.left - pb.left + cb.width / 2 - 90; x = Math.max(0, Math.min(x, pb.width - 180));
    tip.style.left = x + 'px'; tip.style.top = '-10px'; tip.classList.add('show'); };
  const hide = () => { tip.classList.remove('show'); ch.querySelectorAll('.col').forEach(c => c.classList.remove('on')); };
  ch.querySelectorAll('.col').forEach(c => { c.addEventListener('mouseenter', () => show(c)); c.addEventListener('focus', () => show(c)); c.addEventListener('click', () => show(c)); });
  ch.addEventListener('mouseleave', hide); ch.addEventListener('focusout', hide);
}
function wireChart() {
  const ch = $('#chart6'); if (!ch) return; const tip = $('#tip6');
  const months = Array.from({length:6}, (_,i) => addMonth(ui.month, i - 5));
  const show = col => {
    ch.querySelectorAll('.col').forEach(c => c.classList.toggle('on', c === col));
    const i = Number(col.dataset.i), r = calc(months[i], ui.scope);
    tip.innerHTML = `<b>${monthLabel(months[i])}</b><div><span><i class="dot" style="background:var(--s1)"></i> ${ui.scope === 'f' ? 'Inn' : 'Inntekt'}</span><span class="num">${kr(r.inc)}</span></div><div><span><i class="dot" style="background:var(--s2)"></i> Utgifter</span><span class="num">${kr(r.out)}</span></div>${r.tout ? `<div><span><i class="dot" style="background:var(--ink3)"></i> Til felles</span><span class="num">${kr(r.tout)}</span></div>` : ''}<div class="muted"><span>Til overs</span><span class="num">${kr(r.left)}</span></div>`;
    const cb = col.getBoundingClientRect(), pb = ch.getBoundingClientRect();
    let x = cb.left - pb.left + cb.width / 2 - 90; x = Math.max(0, Math.min(x, pb.width - 180));
    tip.style.left = x + 'px'; tip.style.top = '-10px'; tip.classList.add('show');
  };
  const hide = () => { tip.classList.remove('show'); ch.querySelectorAll('.col').forEach(c => c.classList.remove('on')); };
  ch.querySelectorAll('.col').forEach(c => { c.addEventListener('mouseenter', () => show(c)); c.addEventListener('focus', () => show(c)); c.addEventListener('click', () => show(c)); });
  ch.addEventListener('mouseleave', hide); ch.addEventListener('focusout', hide);
}

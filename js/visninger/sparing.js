/* ---------- Sparing ---------- */
function vSparing() {
  const ord = [...adults().map(p => p.id), 'f', ...children().map(p => p.id)];
  const list = filt(S.savings).slice().sort((a,b) => ord.indexOf(a.owner) - ord.indexOf(b.owner)), mk = ui.month, y = mk.slice(0,4);
  const total = list.reduce((s,sv) => s + savBal(sv), 0);
  const ids = new Set(list.map(x => x.id));
  const tsAll = S.savingtx.filter(t => ids.has(t.savingId));
  const month = tsAll.filter(t => t.date.startsWith(mk)).reduce((s,t) => s + sgn(t), 0);
  const ytd = tsAll.filter(t => t.date.startsWith(y) && t.date.slice(0,7) <= mk).reduce((s,t) => s + sgn(t), 0);
  let h = frame('formue', { add: 'saving', month: true });
  h += `<section class="card" style="margin-bottom:6px"><div class="duo" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div><span class="muted small">Totalt</span><b class="num" style="font-size:clamp(16px,4.6vw,22px);white-space:nowrap">${kr(total)}</b></div><div><span class="muted small">I ${monthName(mk)}</span><b class="num" style="font-size:clamp(16px,4.6vw,22px);white-space:nowrap">${kr(month)}</b></div><div><span class="muted small">Hittil i ${y}</span><b class="num" style="font-size:clamp(16px,4.6vw,22px);white-space:nowrap">${kr(ytd)}</b></div></div></section>`;
  if (!list.length) return h + `<div class="list"><div class="empty">Ingen sparing ennå.<br>Legg inn sparekontoer, BSU, fond eller sparemål.<br><button class="link" data-add="saving">Legg til sparing</button></div></div>`;
  h += `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 4px"><button class="btn ghost" data-add="savingtx">Innskudd eller uttak</button>${children().length ? '<button class="btn ghost" data-add="split">Gave til barn</button>' : ''}<button class="btn ghost" data-act="saveAll">Månedens sparing</button></div>`;
  list.forEach(sv => {
    const b = savBal(sv), pct = sv.goal ? Math.min(100, b / sv.goal * 100) : 0;
    const ts = S.savingtx.filter(t => t.savingId === sv.id).sort((a,c) => c.date.localeCompare(a.date));
    const gt = goalText(sv);
    h += `<div class="lh"><span>${esc(sv.name)}</span><span style="display:flex;align-items:center;gap:6px"><i class="dot" style="background:${ownerCol(sv.owner)}"></i>${esc(ownerName(sv.owner))}</span></div><div class="list">
      <button class="row" data-edit="saving" data-id="${esc(sv.id)}" style="display:grid;gap:8px;align-items:stretch">
        <span style="display:flex;justify-content:space-between;gap:8px"><span class="muted small">${esc(sv.type)}${isChild(sv.owner) ? ' · tilhører ' + esc(ownerName(sv.owner)) : sv.kid ? ' · øremerket ' + esc(kidName(sv.kid)) : ''}</span><span class="muted small">Endre</span></span>
        <span style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap"><span><span class="muted small">Saldo</span><br><b style="font-size:26px;letter-spacing:-.01em" class="num">${kr(b)}</b></span><span class="muted small num" style="text-align:right">${sv.goal ? `Mål ${kr(sv.goal)}<br>` : ''}${sv.monthly ? `${kr(sv.monthly)}/mnd planlagt${active(sv, ui.month) ? '' : ' (ikke denne måneden)'}<br>fra ${esc(payerName(savFrom(sv)))}${sv.due ? `, trekkes ${sv.due}.` : ''}${periodText(sv) ? ` · ${periodText(sv)}` : ''}` : 'Ingen fast plan'}</span></span>
        ${sv.goal ? `<span class="prog"><i style="width:${pct}%;background:var(--s4)"></i></span><span class="muted small num">${Math.round(pct)} % av målet · ${kr(Math.max(0, sv.goal - b))} igjen</span>` : ''}
        ${gt ? `<span class="small" style="font-weight:600">${esc(gt)}</span>` : ''}
        ${(g => g ? `<span class="muted small num">Gaver i ${ui.month.slice(0,4)}: ${kr(g)}</span>` : '')(ts.filter(t => t.payer === 'x' && t.dir === 'in' && t.date.startsWith(ui.month.slice(0,4))).reduce((a,t) => a + t.amount, 0))}
      </button>
      ${ts.slice(0, ui.open[sv.id] ? ts.length : 5).map(t => row('savingtx', t, t.dir === 'out' ? 'Uttak' + (t.name ? ' · ' + t.name : '') : t.payer === 'x' ? 'Gave' + (t.name ? ' · ' + t.name : '') + (t.group ? ' (fordelt)' : '') : `Innskudd fra ${isAcct(t.payer) ? accName(t.payer).toLowerCase() : payerName(t.payer)}`, dateLabel(t.date) + (t.dir === 'in' && t.payer !== 'x' && t.name ? ' · ' + t.name : ''), (t.dir === 'out' ? '− ' : '') + kr(t.amount), '', t.dir === 'out' ? '↑' : t.payer === 'x' ? '★' : '↓', t.dir === 'out' ? 'var(--s2)' : t.payer === 'x' ? 'var(--s3)' : 'var(--s4)')).join('')}
      ${ts.length > 5 ? `<button class="link" data-more="${esc(sv.id)}" style="padding:10px 16px;width:100%;text-align:left">${ui.open[sv.id] ? 'Vis færre' : `Vis alle ${ts.length} innskudd og uttak`}</button>` : ''}
    </div>`;
  });
  return h + '<p class="muted small" style="margin:0 4px">Saldo er saldoen da kontoen ble lagt inn, pluss innskudd og minus uttak. Avkastning og renter er ikke med, så juster saldoen av og til. Måneder uten registrerte innskudd bruker planlagt beløp i oversikten. Før sparing her og ikke som fast utgift, ellers telles den to ganger.</p>';
}

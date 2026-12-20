/* ---------- Lister ---------- */
function row(type, it, title, sub, amount, amountSub, icon, col) {
  return `<button class="row" data-edit="${type}" data-id="${esc(it.id)}"><span class="ic" style="background:${col}">${esc(icon)}</span>
    <span class="m"><b>${esc(title)}</b><small>${esc(sub)}</small></span>
    <span class="a"><b class="num">${amount}</b>${amountSub ? `<small>${amountSub}</small>` : ''}</span><span class="chev">${I.chev}</span></button>`;
}
const inScope = o => ui.scope === 'all' || o === ui.scope || (ui.scope !== 'f' && o === 'f' && false);
function filt(list) { return ui.scope === 'all' ? list : list.filter(x => x.owner === ui.scope); }

function vInntekt() {
  const mk = ui.month, allI = filt(S.income), list = allI.filter(i => i.freq === 'once' || active(i, mk)), goneI = allI.filter(i => i.freq !== 'once' && !active(i, mk));
  const tot = list.reduce((s,i) => s + perMonth(i, mk), 0);
  let h = frame('budsjett', { add: 'income', month: true });
  h += `<div class="totalbar"><span class="muted">Sum i ${monthName(mk)}</span><b class="num">${kr(tot)}</b></div>`;
  const ic = {}; list.forEach(i => { const v = perMonth(i, mk); if (v) ic[i.category] = (ic[i.category] || 0) + v; });
  const ice = Object.entries(ic).sort((a,b) => b[1] - a[1]), imax = ice[0]?.[1] || 1;
  if (ice.length > 1) h += `<section class="card" style="margin:10px 0 4px"><h2>Per kategori <small>${monthName(mk)}</small></h2><div class="bars">${ice.map(([k,v]) => `<div class="bar"><span>${esc(k)}</span><div class="tr"><i style="width:${v / imax * 100}%"></i></div><span class="v num">${kr(v)}</span></div>`).join('')}</div></section>`;
  const varies = list.filter(i => i.est && i.freq === 'm');
  if (varies.length) h += `<section class="card" style="margin:10px 0 4px"><h2>Varierer <small>${monthName(mk)}</small></h2>${varies.map(i => `<div class="acrow"><span>${esc(i.name)}<br><small class="muted">${i.actual[mk] != null ? 'registrert' : `anslag ${kr(fixEst(i))}`}</small></span><button class="btn ${i.actual[mk] != null ? 'ghost' : 'pri'}" data-act="incActual" data-id="${esc(i.id)}">${i.actual[mk] != null ? kr(i.actual[mk]) : 'Registrer'}</button></div>`).join('')}</section>`;
  if (!list.length) return h + `<div class="list"><div class="empty">Ingen inntekter ennå.<br><button class="link" data-add="income">Legg til inntekt</button></div></div>`;
  [...adults().map(p => p.id), 'f', ...children().map(p => p.id)].forEach(o => {
    const g = list.filter(i => i.owner === o); if (!g.length) return;
    h += `<div class="lh"><span>${esc(ownerName(o))}</span><span class="num">${kr(g.reduce((s,i) => s + perMonth(i, mk), 0))}/mnd</span></div><div class="list">` +
      g.map(i => row('income', i, i.name, [i.category, FREQ[i.freq].l + (i.freq === 'once' && i.date ? ' ' + dateLabel(i.date) : '') + (i.freq !== 'once' && i.due && incHits(i, mk) ? `, ${payDate(i, mk) <= today() ? 'utbetalt' : 'utbetales'} ${dateLabel(payDate(i, mk))}` : ''), i.to ? '→ ' + accName(i.to) : '', i.freq !== 'once' ? periodText(i) : ''].filter(Boolean).join(' · '), i.est ? (i.actual[mk] != null ? kr(i.actual[mk]) : 'ca. ' + kr(fixEst(i))) : kr(i.amount), i.freq !== 'm' && i.freq !== 'once' ? `${kr(perMonth(i, mk))}/mnd` : '', i.category[0], INCOL[i.category] || '#8e8e93')).join('') + '</div>';
  });
  if (goneI.length) h += `<div class="lh"><span>Ikke aktive i ${monthName(mk)}</span><span>${goneI.length}</span></div><div class="list" style="opacity:.7">` + goneI.map(i => row('income', i, i.name, [ownerName(i.owner), periodText(i) || 'avsluttet'].join(' · '), kr(i.amount), FREQ[i.freq].l.toLowerCase(), i.category[0], '#8e8e93')).join('') + '</div>';
  return h + '<p class="muted small" style="margin:0 4px">Legg inn hver inntekt på den som mottar den, eller på Felles. Går pengene rett inn på en felleskonto, som barnebidrag ofte gjør, velger du kontoen under «Går inn på». Da regnes inntekten som felles. Oppgi beløpet etter skatt. Årlige og kvartalsvise beløp regnes om til per måned.</p>';
}
function vFaste() {
  const all = filt(S.fixed), mk = ui.month, list = all.filter(f => active(f, mk)), gone = all.filter(f => !active(f, mk));
  const tot = list.reduce((s,f) => s + perMonth(f, mk), 0);
  let h = frame('budsjett', { add: 'fixed', month: true });
  h += `<div class="totalbar"><span class="muted">Per måned</span><b class="num">${kr(tot)}</b></div>`;
  if (!all.length) return h + `<div class="list"><div class="empty">Ingen faste utgifter ennå.<br><button class="link" data-add="fixed">Legg til fast utgift</button></div></div>`;
  const cats = [...new Set(list.map(f => f.category))].sort((a,b) => CATS.indexOf(a) - CATS.indexOf(b));
  cats.forEach(c => {
    const g = list.filter(f => f.category === c);
    h += `<div class="lh"><span>${esc(c)}</span><span class="num">${kr(g.reduce((s,f) => s + perMonth(f, mk), 0))}/mnd</span></div><div class="list">` +
      g.map(f => row('fixed', f, f.name, [ownerName(f.owner) + (isFelles(f.owner) && f.payer !== 'f' ? ` (fra ${payerName(f.payer)})` : ''), FREQ[f.freq].l + (f.due ? `, forfaller ${f.due}.${(f.freq === 'y' || f.freq === 'q') && f.dueMonth ? ' ' + MONTHS[f.dueMonth - 1] : ''}` : ''), f.paid.includes(mk) ? '✓ betalt' : '', periodText(f), f.kid !== '' ? kidName(f.kid) : ''].filter(Boolean).join(' · '), f.est ? (f.actual[mk] != null ? kr(f.actual[mk]) : 'ca. ' + kr(fixEst(f))) : kr(f.amount), f.freq !== 'm' ? `${kr(perMonth(f, mk))}/mnd` : f.est && f.actual[mk] == null ? 'varierer' : '', c[0], CATCOL[c] || '#8e8e93')).join('') + '</div>';
  });
  if (gone.length) h += `<div class="lh"><span>Ikke aktive i ${monthName(mk)}</span><span>${gone.length}</span></div><div class="list" style="opacity:.7">` + gone.map(f => row('fixed', f, f.name, [f.category, periodText(f) || 'avsluttet'].join(' · '), kr(f.amount), FREQ[f.freq].l.toLowerCase(), f.category[0], '#8e8e93')).join('') + '</div>';
  return h;
}
function vForbruk() {
  const mk = ui.month; const q = ui.q.trim().toLowerCase();
  let list = q ? filt(S.expenses) : filt(S.expenses).filter(e => e.date.startsWith(mk));
  const cats = [...new Set(list.map(e => e.category))];
  if (ui.cat) list = list.filter(e => e.category === ui.cat);
  if (q) list = list.filter(e => (e.name + ' ' + e.category).toLowerCase().includes(q));
  list.sort((a,b) => b.date.localeCompare(a.date));
  const tot = list.reduce((s,e) => s + e.amount, 0);
  let h = head('Forbruk', { add: 'expense', month: true }) + scopeSeg();
  h += `<div class="tools"><input class="search" id="q" type="search" placeholder="Søk i alle kjøp" value="${esc(ui.q)}" aria-label="Søk i alle kjøp"><button class="btn ghost" data-tab="import" style="min-height:40px;padding:8px 14px">Importer</button></div>`;
  if (cats.length > 1) h += `<div class="chips">${[['','Alle'], ...cats.map(c => [c,c])].map(([k,l]) => `<button data-cat="${esc(k)}" aria-pressed="${ui.cat === k}">${esc(l)}</button>`).join('')}</div>`;
  if (ui.cat && S.settings.budgets[ui.cat]) { const b = S.settings.budgets[ui.cat], sp = calc(mk, 'all').cats[ui.cat] || 0;
    h += `<section class="card" style="margin-bottom:12px">${budgetRow(ui.cat, sp, b, mk)}</section>`; }
  h += `<div class="totalbar"><span class="muted">${q ? `${list.length} treff i alle måneder` : `${list.length} kjøp i ${monthName(mk)}`}</span><b class="num">${kr(tot)}</b></div>`;
  if (!list.length) return h + `<div class="list"><div class="empty">Ingen kjøp registrert.<br><button class="link" data-add="expense">Registrer et kjøp</button></div></div>`;
  const days = [...new Set(list.map(e => e.date))];
  days.forEach(d => {
    const g = list.filter(e => e.date === d);
    h += `<div class="lh"><span>${cap(new Date(d + 'T12:00').toLocaleDateString('nb-NO', q && !d.startsWith(curMonth().slice(0,4)) ? {day:'numeric',month:'long',year:'numeric'} : {weekday:'long',day:'numeric',month:'long'}))}</span><span class="num">${kr(g.reduce((s,e) => s + e.amount, 0))}</span></div><div class="list">` +
      g.map(e => row('expense', e, e.name, [e.bill === 'open' ? 'regning, ikke betalt' : e.bill ? 'regning, betalt' : '', e.category, ownerName(e.owner) + (isFelles(e.owner) && e.payer !== 'f' ? ` (fra ${payerName(e.payer)})` : ''), e.kid !== '' ? kidName(e.kid) : '', e.by && e.by !== me() && byName(e.by) ? 'lagt inn av ' + byName(e.by) : ''].filter(Boolean).join(' · '), kr(e.amount), '', e.category[0], CATCOL[e.category] || '#8e8e93')).join('') + '</div>';
  });
  return h;
}
function vLan() {
  const list = filt(S.loans);
  const owe = list.filter(l => !isLent(l)), lent = list.filter(isLent);
  const debt = owe.reduce((s,l) => s + remaining(l), 0), mon = owe.reduce((s,l) => s + loanMonthly(l), 0);
  let h = frame('formue', { add: 'loan' });
  h += `<section class="card" style="margin-bottom:6px"><div class="duo"><div><span class="muted small">Restgjeld</span><b class="num" style="font-size:26px">${kr(debt)}</b></div><div><span class="muted small">Per måned</span><b class="num" style="font-size:26px">${kr(mon)}</b></div></div></section>`;
  if (!list.length) return h + `<div class="list"><div class="empty">Ingen lån registrert.<br><button class="link" data-add="loan">Legg til lån</button></div></div>`;
  h += `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 4px"><button class="btn ghost" data-add="payment">Registrer innbetaling</button><button class="btn ghost" data-act="payAll">Registrer månedens terminer</button></div>`;
  const card = l => {
    const r = remaining(l), o = l.original || l.balance, pct = o ? Math.max(0, Math.min(100, (o - r) / o * 100)) : 0;
    const pays = S.payments.filter(p => p.loanId === l.id).sort((a,b) => b.date.localeCompare(a.date));
    const paidSum = pays.reduce((s,p) => s + p.amount, 0), intSum = pays.reduce((s,p) => s + p.interest, 0);
    const sub = l.kind === 'private' ? (isLent(l) ? `Lånt ut til ${l.lender || 'andre'}` : `Lånt fra ${l.lender || 'privatperson'}`) : `${l.type}${l.lender ? ' · ' + l.lender : ''}`;
    return `<div class="lh"><span>${esc(l.name)}</span><span>${esc(ownerName(l.owner))}</span></div><div class="list">
      <button class="row" data-edit="loan" data-id="${esc(l.id)}" style="display:grid;gap:8px;align-items:stretch">
        <span style="display:flex;justify-content:space-between;gap:8px"><span class="muted small">${esc(sub)} · ${l.rate.toLocaleString('nb-NO')} % rente${!isLent(l) ? ' · trekkes fra ' + esc(isAcct(l.payFrom) ? accName(l.payFrom).toLowerCase() : payerName(l.payFrom)) : ''}</span><span class="muted small">Endre</span></span>
        <span style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap"><span><span class="muted small">${isLent(l) ? 'Til gode' : 'Gjenstår'}</span><br><b style="font-size:26px;letter-spacing:-.01em" class="num">${kr(r)}</b></span><span class="muted small num" style="text-align:right">${l.original ? `Lånt ${kr(l.original)}<br>` : ''}${l.est ? (loanEst(l) ? `ca. ${kr(loanEst(l))}/mnd, varierer` : 'Varierer') : l.monthly ? `${kr(l.monthly)}/mnd avtalt` : 'Ingen fast avtale'}</span></span>
        <span class="prog"><i style="width:${pct}%"></i></span>
        <span class="small" style="font-weight:600">${esc(payoffText(l))}</span>
        <span class="muted small num">${Math.round(pct)} % nedbetalt · ${isLent(l) ? 'mottatt' : 'innbetalt'} ${kr(paidSum)}${intSum ? `, hvorav renter ${kr(intSum)}` : ''}${l.due ? ` · forfall ${l.due}.` : ''}</span>
        ${(() => { if (isLent(l)) return ''; const { by, total } = loanPaidBy(l); if (!total) return '';
          const ks = [...adults().map(p => p.id), '?'].filter(k => by[k] > 0);
          return `<span class="muted small" style="margin-top:4px">Hvem har betalt ned</span><span class="sbar" style="height:22px">${ks.map(k => `<i style="width:${by[k] / total * 100}%;background:${k === '?' ? 'var(--ink3)' : ownerCol(k)};font-size:12px">${by[k] / total > .18 ? (k === '?' ? 'Ufordelt' : esc(ownerName(k))) + ' ' + Math.round(by[k] / total * 100) + ' %' : ''}</i>`).join('')}</span>
          <span class="muted small num">${ks.map(k => `${k === '?' ? 'Ufordelt' : esc(ownerName(k))} ${kr(by[k])}`).join(' · ')}</span>`; })()}
        ${l.rates.length ? `<span class="muted small num">Renteendringer: ${l.rates.slice(-3).reverse().map(r => `${dateLabel(r.date)} ${r.date.slice(0,4)}: ${r.from.toLocaleString('nb-NO')} → ${r.to.toLocaleString('nb-NO')} %`).join(' · ')}</span>` : ''}
      </button>
      ${pays.slice(0, ui.open[l.id] ? pays.length : 6).map(p => row('payment', p, isLent(l) ? 'Mottatt' : `Betalt fra ${isAcct(p.payer) ? accName(p.payer).toLowerCase() : payerName(p.payer)}`, dateLabel(p.date) + (p.interest ? ` · renter ${kr(p.interest)}` : ''), kr(p.amount), p.interest ? `avdrag ${kr(Math.max(0, p.amount - p.interest))}` : '', isLent(l) ? '↑' : '↓', 'var(--s3)')).join('')}
      ${pays.length > 6 ? `<button class="link" data-more="${esc(l.id)}" style="padding:10px 16px;width:100%;text-align:left">${ui.open[l.id] ? 'Vis færre' : `Vis alle ${pays.length} innbetalinger`}</button>` : ''}
    </div>`;
  };
  const groups = [['Banklån', owe.filter(l => l.kind === 'bank')], ['Private lån', owe.filter(l => l.kind === 'private')], ['Lånt ut til andre', lent]];
  groups.forEach(([t, g]) => { if (g.length) h += `<h2 style="font-size:22px;margin:26px 4px 0;letter-spacing:-.01em">${t}</h2>` + g.map(card).join(''); });
  return h + '<p class="muted small" style="margin:12px 4px 0">Restgjeld er restgjelden da lånet ble lagt inn, minus avdragene (innbetalt minus renter). Tiden som gjenstår regnes ut fra snittet av innbetalingene de siste seks månedene, eller avtalt beløp per måned hvis ingen innbetalinger er registrert. Utlån til andre regnes ikke som utgift. «Hvem har betalt ned» fordeler innbetalinger fra en felleskonto etter hvor mye hver har overført til den kontoen de siste 12 månedene før innbetalingen.</p>';
}

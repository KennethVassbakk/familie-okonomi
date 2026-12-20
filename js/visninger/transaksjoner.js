/* ---------- Transaksjoner ---------- */
// Alt som skjer med pengene i én måned, samlet i én liste: inntekt, regninger, lån, kjøp, overføringer og sparing.
// Hver linje har «fra» og «til». Er fra/til en voksen eller en konto, har den en id, så listen kan filtreres på den.
// Det som ikke er registrert ennå, eller har dato etter i dag, er «planlagt» og holdes utenfor summene.
function txList(mk) {
  const out = [], td = today(), mo = Number(mk.slice(5));
  const P = id => ({ id, label: payerName(id) }), L = label => ({ id: '', label });
  const day = d => `${mk}-${pad(Math.min(d || 1, daysIn(mk)))}`;
  const add = o => out.push({ ...o, planned: !!o.planned || o.date > td });
  const hitMonth = it => it.freq === 'y' ? it.dueMonth === mo : it.freq === 'q' ? ((mo - it.dueMonth) % 3 + 3) % 3 === 0 : true;

  S.income.forEach(i => {
    const to = P(incAcct(i) || i.owner), base = { kind: 'inc', type: 'income', it: i, title: i.name, from: L(i.category), to };
    if (i.freq === 'once') { if (String(i.date).startsWith(mk)) add({ ...base, date: i.date, amount: i.amount }); return; }
    if (!active(i, mk)) return;
    if ((i.freq === 'y' || i.freq === 'q') && i.dueMonth) { if (incHits(i, mk)) add({ ...base, date: payDate(i, mk), amount: i.amount, note: FREQ[i.freq].l.toLowerCase() }); return; }
    add({ ...base, date: payDate(i, mk), amount: perMonth(i, mk), note: i.freq === 'm' ? '' : FREQ[i.freq].l.toLowerCase() + ', fordelt' });
  });
  S.fixed.forEach(f => {
    if (!active(f, mk)) return;
    if ((f.freq === 'y' || f.freq === 'q') && (!f.dueMonth || !hitMonth(f))) return;
    const amount = f.freq === 'w' ? perMonth(f, mk) : f.est ? (f.actual[mk] ?? fixEst(f)) : f.amount;
    const paid = f.paid.includes(mk);
    add({ kind: 'fix', type: 'fixed', it: f, title: f.name, from: P(isFelles(f.owner) ? f.payer : f.owner), to: L(f.category), date: day(f.due ? workDay(mk, f.due) : 1), amount,
      est: f.est && f.actual[mk] == null, planned: f.due && !paid && day(workDay(mk, f.due)) > td, note: paid ? 'betalt' : '' });
  });
  S.loans.forEach(l => {
    if (isLent(l)) return;
    const ps = S.payments.filter(p => p.loanId === l.id && p.date.startsWith(mk));
    ps.forEach(p => add({ kind: 'loan', type: 'payment', it: p, title: l.name, from: P(p.payer), to: L(l.name), date: p.date, amount: p.amount, note: [p.extra ? 'ekstra' : '', p.interest ? `${kr(p.interest)} i renter` : ''].filter(Boolean).join(' · ') }));
    if (!ps.some(p => !p.extra) && loanMonthly(l, mk) > 0) add({ kind: 'loan', type: 'loan', it: l, title: l.name, from: P(l.payFrom), to: L(l.name), date: day(workDay(mk, l.due)), amount: loanEst(l), est: !!l.est, planned: true, note: 'ikke registrert' });
  });
  S.expenses.forEach(e => { if (e.date.startsWith(mk)) add({ kind: e.bill ? 'fix' : 'exp', type: 'expense', it: e, title: e.name || e.category, from: P(isFelles(e.owner) ? e.payer : e.owner), to: L(e.category), date: e.date, amount: e.amount, planned: e.bill === 'open', note: e.bill === 'open' ? 'ikke betalt' : e.bill ? 'betalt' : '' }); });
  S.transfers.forEach(t => { if (t.date.startsWith(mk)) add({ kind: 'tr', type: 'transfer', it: t, title: t.name || 'Overføring', from: P(t.owner), to: P(t.to), date: t.date, amount: t.amount, note: t.rep || t.src ? 'fast' : '' }); });
  S.savings.forEach(sv => {
    const ts = S.savingtx.filter(t => t.savingId === sv.id && t.date.startsWith(mk));
    ts.forEach(t => add(t.dir === 'out'
      ? { kind: 'sav', type: 'savingtx', it: t, title: 'Uttak · ' + sv.name, from: L(sv.name), to: L('Uttak'), date: t.date, amount: t.amount }
      : { kind: 'sav', type: 'savingtx', it: t, title: sv.name, from: t.payer === 'x' ? L('Gave') : P(t.payer), to: L(sv.name), date: t.date, amount: t.amount, note: t.extra ? 'ekstra' : '' }));
    if (!ts.some(t => !t.extra && t.payer !== 'x') && savePlan(sv, mk) > 0) add({ kind: 'sav', type: 'saving', it: sv, title: sv.name, from: P(savFrom(sv)), to: L(sv.name), date: day(sv.due ? workDay(mk, sv.due) : 25), amount: sv.monthly, planned: true, note: 'ikke registrert' });
  });
  return out.sort((a,b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'nb'));
}
const TXKIND = { inc: ['Inntekt', 'var(--s1)', '+'], fix: ['Regning', 'var(--s2)', 'R'], loan: ['Lån', '#5856d6', 'L'], exp: ['Kjøp', 'var(--s3)', 'K'], tr: ['Overføring', 'var(--ink3)', '⇄'], sav: ['Sparing', 'var(--s4)', 'S'] };

function vTransaksjoner() {
  const mk = ui.month, id = ui.tacc || '';
  const ents = [...adults().map(p => [p.id, p.name]), ...accts().map(a => [a.id, a.name])];
  if (id && !ents.some(([k]) => k === id)) ui.tacc = '';
  let all = txList(mk);
  if (ui.tacc) all = all.filter(t => t.from.id === ui.tacc || t.to.id === ui.tacc);
  const sign = t => !ui.tacc ? 0 : t.to.id === ui.tacc && t.from.id !== ui.tacc ? 1 : t.from.id === ui.tacc && t.to.id !== ui.tacc ? -1 : 0;
  const done = all.filter(t => !t.planned), plan = all.filter(t => t.planned);
  const inn = done.reduce((s,t) => s + (sign(t) > 0 ? t.amount : 0), 0), ut = done.reduce((s,t) => s + (sign(t) < 0 ? t.amount : 0), 0);
  const pin = plan.reduce((s,t) => s + (sign(t) > 0 ? t.amount : 0), 0), put = plan.reduce((s,t) => s + (sign(t) < 0 ? t.amount : 0), 0);

  let h = head('Transaksjoner', { month: true, back: true });
  h += `<div class="chips" role="group" aria-label="Vis for">${[['', 'Alle'], ...ents].map(([k,l]) => `<button data-tacc="${esc(k)}" aria-pressed="${ui.tacc === k}">${esc(l)}</button>`).join('')}</div>`;
  if (ui.tacc) {
    h += `<section class="card"><div class="eq num"><span>Inn <b>${kr(inn)}</b></span><span>Ut <b>${kr(ut)}</b></span><span>Netto <b class="${inn - ut < 0 ? 'neg' : ''}">${inn - ut < 0 ? '−' : '+'}${kr(Math.abs(inn - ut))}</b></span></div>
      ${pin || put ? `<p class="muted small" style="margin:8px 0 0">Planlagt resten av ${monthName(mk)}: ${pin ? `${kr(pin)} inn` : ''}${pin && put ? ', ' : ''}${put ? `${kr(put)} ut` : ''}.</p>` : ''}</section>`;
  } else h += `<p class="muted small" style="margin:0 4px 12px">${done.length} transaksjoner i ${monthName(mk)}${plan.length ? `, ${plan.length} planlagt` : ''}. Velg en person eller konto over for å se inn, ut og netto.</p>`;

  if (!all.length) return h + `<div class="list"><div class="empty">Ingen transaksjoner ${ui.tacc ? 'for ' + esc(payerName(ui.tacc)) + ' ' : ''}i ${monthName(mk)}.</div></div>`;
  const rowOf = t => {
    const [kl, col, ic] = TXKIND[t.kind], s = sign(t);
    const sub = [`${t.from.label} → ${t.to.label}`, t.planned && t.note !== 'ikke registrert' ? 'planlagt' : '', t.note].filter(Boolean).join(' · ');
    const amt = `${s > 0 ? '+' : s < 0 ? '−' : ''}${t.est ? 'ca. ' : ''}${kr(t.amount)}`;
    return row(t.type, t.it, t.title, sub, amt, kl, ic, col).replace('class="row"', `class="row tx${t.planned ? ' planned' : ''}${s > 0 ? ' pos' : ''}"`);
  };
  const byDay = {}; all.forEach(t => (byDay[t.date] = byDay[t.date] || []).push(t));
  Object.keys(byDay).sort().reverse().forEach(d => {
    const g = byDay[d], net = g.reduce((s,t) => s + sign(t) * (t.planned ? 0 : t.amount), 0);
    h += `<div class="lh"><span>${cap(dateLabel(d))}</span>${ui.tacc && net ? `<span class="num">${net > 0 ? '+' : '−'}${kr(Math.abs(net))}</span>` : ''}</div><div class="list">${g.map(rowOf).join('')}</div>`;
  });
  return h + `<p class="muted small" style="margin:12px 4px 0">Faste regninger og inntekter står på forfallsdagen. «Planlagt» er det som har dato etter i dag eller ikke er registrert ennå (lån og sparing), og er ikke med i summene. Trykk på en linje for å endre den.</p>`;
}

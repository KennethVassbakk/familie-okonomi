/* ---------- Bidrag ---------- */
function periodMonths() {
  if (ui.bper === 'ytd') { const a = []; for (let m = ui.month.slice(0,4) + '-01'; m <= ui.month; m = addMonth(m, 1)) a.push(m); return a; }
  if (ui.bper === '12') return Array.from({length:12}, (_,i) => addMonth(ui.month, i - 11));
  return [ui.month];
}
function contrib(months) {
  const set = new Set(months), inM = d => set.has(String(d).slice(0,7));
  const z = () => ({ inc:0, tr:0, bills:0, loan:0, save:0, trBy: {} });
  const r = { fk: { inn:0, finc:0, ut:0 }, acc: Object.fromEntries(accts().map(a => [a.id, { inn:0, ut:0, inc:0 }])) }; adults().forEach(p => r[p.id] = z());
  const P = id => isAdult(id) ? r[id] : null;
  const OUT = (payer, v) => { const a = r.acc[payer] || r.acc.f; a.ut += v; r.fk.ut += v; };
  months.forEach(m => {
    S.income.forEach(i => { const v = perMonth(i, m); const ac = incAcct(i); if (!ac && P(i.owner)) r[i.owner].inc += v; else { r.fk.finc += v; (r.acc[ac] || r.acc.f).inc += v; } });
    S.fixed.forEach(f => { if (!isFelles(f.owner)) return; const v = perMonth(f, m); if (P(f.payer)) r[f.payer].bills += v; else OUT(f.payer, v); });
  });
  S.transfers.forEach(t => { if (inM(t.date) && isAcct(t.owner) && r.acc[t.owner]) { r.acc[t.owner].ut += t.amount; (r.acc[t.to] || r.acc.f).inn += t.amount; return; }
    if (inM(t.date) && P(t.owner)) { r[t.owner].tr += t.amount; r[t.owner].trBy[t.to] = (r[t.owner].trBy[t.to] || 0) + t.amount; r.fk.inn += t.amount; (r.acc[t.to] || r.acc.f).inn += t.amount; } });
  S.expenses.forEach(e => { if (isFelles(e.owner) && inM(e.date)) { if (P(e.payer)) r[e.payer].bills += e.amount; else OUT(e.payer, e.amount); } });
  S.payments.forEach(p => { const l = S.loans.find(x => x.id === p.loanId); if (!l || isLent(l) || !isFelles(l.owner) || !inM(p.date)) return; if (P(p.payer)) r[p.payer].loan += p.amount; else OUT(p.payer, p.amount); });
  S.savingtx.forEach(t => { const sv = S.savings.find(x => x.id === t.savingId); if (!sv || !isFelles(sv.owner) || t.dir === 'out' || t.payer === 'x' || !inM(t.date)) return; if (P(t.payer)) r[t.payer].save += t.amount; else OUT(t.payer, t.amount); });
  adults().forEach(p => { const k = p.id; r[k].sum = r[k].tr + r[k].bills + r[k].loan + r[k].save; });
  return r;
}
function vBidrag() {
  const months = periodMonths(), c = contrib(months), A = adults();
  const per = ui.bper === 'ytd' ? `hittil i ${ui.month.slice(0,4)}` : ui.bper === '12' ? 'siste 12 måneder' : `i ${monthName(ui.month)}`;
  let h = head('Bidrag', { month: true, add: 'transfer', back: true });
  if (A.length < 2) return h + '<section class="card"><div class="empty">Bidrag sammenligner hva de voksne bidrar med. Legg til en voksen til under Innstillinger.<br><button class="link" data-tab="innst">Gå til Innstillinger</button></div></section>';
  const tot = A.reduce((s,p) => s + c[p.id].sum, 0), itot = A.reduce((s,p) => s + c[p.id].inc, 0);
  const cs = Object.fromEntries(A.map(p => [p.id, tot ? c[p.id].sum / tot : 1 / A.length])), is = Object.fromEntries(A.map(p => [p.id, itot ? c[p.id].inc / itot : 1 / A.length]));
  const pct = x => Math.round(x * 100) + ' %';
  const sbar = (label, sh) => `<div class="share"><span>${label}</span><div class="sbar">${A.map(p => sh[p.id] > 0 ? `<i style="width:${sh[p.id] * 100}%;background:${ownerCol(p.id)}">${sh[p.id] > .16 ? esc(p.name) + ' ' + pct(sh[p.id]) : ''}</i>` : '').join('')}</div></div>`;
  h += `<div class="seg" role="group" aria-label="Periode">${[['m','Måned'],['ytd','Hittil i år'],['12','12 måneder']].map(([k,l]) => `<button data-bper="${k}" aria-pressed="${ui.bper === k}">${l}</button>`).join('')}</div>`;
  if (!tot) {
    h += `<section class="card"><div class="empty">Ingen bidrag registrert ${per}.<br>Registrer overføringer til felleskontoene, og hvem som betalte felles lån og regninger.<br><button class="link" data-add="transfer">Registrer overføring</button>${ui.bper === 'm' ? ' · <button class="link" data-act="copyTransfers">Kopier forrige måned</button>' : ''}</div></section>`;
  } else {
    const diff = Object.fromEntries(A.map(p => [p.id, c[p.id].sum - tot * is[p.id]]));
    const even = A.every(p => Math.abs(diff[p.id]) < tot * .01);
    const msg = even ? 'Dere bidrar omtrent i takt med inntekten.' : A.filter(p => Math.abs(diff[p.id]) >= tot * .01).map(p => `${esc(p.name)} har bidratt <b class="num">${kr(Math.abs(diff[p.id]))}</b> ${diff[p.id] > 0 ? 'mer' : 'mindre'} enn sin andel etter inntekt.`).join(' ');
    const fair = A.map(p => `${esc(p.name)} <span class="num">${kr(tot * is[p.id])}</span>`).join(', ');
    const bh = A.slice().sort((x,y) => diff[x.id] - diff[y.id])[0], sh = is[bh.id];
    const eqT = !even && sh < 1 ? Math.ceil(Math.max(0, (sh * tot - c[bh.id].sum) / (1 - sh)) / 100) * 100 : 0;
    h += `<section class="card" style="padding:20px"><div class="muted small" style="margin-bottom:10px">Bidrag til felles ${per}</div>
      <div class="duo" style="grid-template-columns:repeat(${Math.min(A.length, 3)},minmax(0,1fr))">${A.map(p => `<div><span class="small" style="display:flex;align-items:center;gap:6px"><i class="dot" style="background:${ownerCol(p.id)}"></i>${esc(p.name)}</span><b class="num">${kr(c[p.id].sum)}</b><span class="muted small">${c[p.id].inc ? pct(c[p.id].sum / c[p.id].inc) + ' av egen inntekt' : 'ingen inntekt registrert'}</span></div>`).join('')}</div>
      ${sbar('Andel av bidraget', cs)}${sbar('Andel av inntekten', is)}
      <div class="callout">${msg} I takt med inntekten skulle bidraget fordelt seg slik: ${fair}.
      ${eqT ? `<div style="margin-top:10px">For å jevne ut kan ${esc(bh.name)} overføre <b class="num">${kr(eqT)}</b> ekstra til ${esc(accName('f').toLowerCase())}.</div><button class="link" data-act="equalize" data-o="${bh.id}" data-amt="${eqT}">Registrer utjevning</button>` : ''}</div>
    </section>`;
  }
  h += `<div class="grid g2" style="margin-top:14px"><section class="card"><h2>Slik fordeler det seg <small>${per}</small></h2>
    <div class="scroll"><table class="pp num"><thead><tr><th>kr</th>${A.map(p => `<th>${esc(p.name)}</th>`).join('')}</tr></thead><tbody>
    ${accts().map(a => `<tr><td style="white-space:normal">Til ${esc(a.name.toLowerCase())}</td>${A.map(p => `<td>${NF.format(Math.round(c[p.id].trBy[a.id] || 0))}</td>`).join('')}</tr>`).join('')}
    ${[['Felles regninger betalt selv','bills'],['Felles lån betalt selv','loan'],['Felles sparing betalt selv','save']].map(([l,k]) => `<tr><td style="white-space:normal">${l}</td>${A.map(p => `<td>${NF.format(Math.round(c[p.id][k]))}</td>`).join('')}</tr>`).join('')}
    <tr class="tot"><td>Sum bidrag</td>${A.map(p => `<td>${NF.format(Math.round(c[p.id].sum))}</td>`).join('')}</tr>
    <tr><td class="muted">Inntekt</td>${A.map(p => `<td class="muted">${NF.format(Math.round(c[p.id].inc))}</td>`).join('')}</tr>
    </tbody></table></div></section>
    <section class="card"><h2>${accts().length > 1 ? 'Felleskontoene' : esc(accName('f'))} <small>${per}</small></h2>
    <div class="scroll"><table class="pp num"><thead><tr><th>kr</th><th>Inn</th><th>Ut</th><th>Netto</th></tr></thead><tbody>
      ${accts().map(a => { const x = c.acc[a.id], net = x.inn + x.inc - x.ut; return `<tr><td style="white-space:normal">${esc(a.name)}</td><td>${NF.format(Math.round(x.inn + x.inc))}</td><td>${NF.format(Math.round(x.ut))}</td><td style="font-weight:600;${net < 0 ? 'color:var(--red)' : ''}">${NF.format(Math.round(net))}</td></tr>`; }).join('')}
    </tbody></table></div>
    <p class="muted small" style="margin:10px 0 0">Inn er overføringer fra dere${c.fk.finc ? `, pluss inntekt som går rett inn på kontoene, som barnetrygd og barnebidrag (${kr(c.fk.finc)})` : ''}. Ut er regninger, lån og sparing som er satt til å trekkes fra kontoen. Negativ netto betyr at det går mer ut enn inn.</p>
    <button class="link" data-tab="kontoer">Se saldo og avstem</button></section></div>`;

  // seks måneder
  const ms = Array.from({length:6}, (_,i) => addMonth(ui.month, i - 5)), cc = ms.map(m => contrib([m]));
  const mx = Math.max(1, ...cc.flatMap(x => A.map(p => x[p.id].sum))), step = niceStep(mx / 3), top = Math.ceil(mx / step) * step;
  h += `<section class="card" style="margin-top:14px"><h2>Bidrag per måned</h2>
    <div class="legend" style="margin-bottom:12px">${A.map(p => `<span><i class="dot" style="background:${ownerCol(p.id)}"></i>${esc(p.name)}</span>`).join('')}</div>
    <div class="chart" id="chartB"><div class="cols">
      ${[1,2,3].filter(i => step * i <= top).map(i => `<div class="gl" style="bottom:${step * i / top * 100}%"><span class="num">${krShort(step * i)}</span></div>`).join('')}
      ${cc.map((x,i) => `<div class="col" data-i="${i}" tabindex="0" aria-label="${monthLabel(ms[i])}: ${A.map(p => esc(p.name) + ' ' + kr(x[p.id].sum)).join(', ')}">${A.map(p => `<i style="height:${x[p.id].sum / top * 100}%;background:${ownerCol(p.id)}"></i>`).join('')}</div>`).join('')}
    </div><div class="xl">${ms.map(m => `<span>${monthLabel(m, true)}</span>`).join('')}</div><div class="tip" id="tipB"></div></div></section>`;

  // overføringer
  const set = new Set(months);
  const trs = S.transfers.filter(t => set.has(t.date.slice(0,7))).sort((a,b) => b.date.localeCompare(a.date));
  h += `<div class="lh"><span>Overføringer ${per}</span><span class="num">${kr(trs.reduce((s,t) => s + t.amount, 0))}</span></div>`;
  h += trs.length ? `<div class="list">${trs.slice(0, ui.open.tr ? trs.length : 40).map(t => row('transfer', t, `${payerName(t.owner)} → ${accName(t.to)}`, dateLabel(t.date) + (t.rep || t.src ? ' · fast' : '') + (t.name ? ' · ' + t.name : ''), kr(t.amount), isAcct(t.owner) ? 'mellom kontoer' : '', payerName(t.owner)[0], isAcct(t.owner) ? 'var(--ink3)' : ownerCol(t.owner))).join('')}${trs.length > 40 ? `<button class="link" data-more="tr" style="padding:10px 16px;width:100%;text-align:left">${ui.open.tr ? 'Vis færre' : `Vis alle ${trs.length} overføringer`}</button>` : ''}</div>`
    : `<div class="list"><div class="empty">Ingen overføringer.<br><button class="link" data-add="transfer">Registrer overføring</button></div></div>`;
  if (ui.bper === 'm') h += `<button class="btn ghost" data-act="copyTransfers" style="margin-bottom:12px">Kopier overføringene fra forrige måned</button>`;
  return h + `<p class="muted small" style="margin:0 4px">Bidrag = overføringer til felleskontoene + felles regninger, felles lån og felles sparing en voksen har betalt fra egen konto. Velg hvem som betalte når du registrerer en innbetaling på lån, eller en felles utgift eller et felles kjøp («Betalt fra»). Andelen etter inntekt bruker inntekten hver voksen får inn på egen konto. Inntekt som går rett inn på en felleskonto, regnes som felles.</p>`;
}

/* ---------- Oversikt ---------- */
function vOversikt() {
  const mk = ui.month, c = calc(mk, ui.scope);
  const tot = Math.max(c.inc, c.out + Math.max(0, c.save) + c.tout, 1);
  const seg = [['Faste', c.fix, 'var(--s1)'], ['Lån', c.loan, 'var(--s2)'], ['Forbruk', c.vari, 'var(--s3)'], ['Sparing', c.save, 'var(--s4)'], ...(isAdult(ui.scope) ? [['Til felles', c.tout, 'var(--ink3)']] : [])];
  const pctOf = v => { const base = c.inc > 0 ? c.inc : tot; return base > 0 && v > 0 ? `<span class="pct">${Math.round(v / base * 100)} %</span>` : ''; };
  const who = ui.scope === 'all' ? 'dere' : ui.scope === 'f' ? 'felleskassen' : esc(ownerName(ui.scope));
  const cats = Object.entries(c.cats).filter(([k]) => k !== 'Lån').sort((a,b) => b[1] - a[1]);
  const cmax = cats[0]?.[1] || 1;

  // seks måneder
  const months = Array.from({length:6}, (_,i) => addMonth(mk, i - 5));
  const series = months.map(m => { const r = calc(m, ui.scope); return { m, inc: r.inc, out: r.out + r.tout, r }; });
  const smax = Math.max(1, ...series.flatMap(s => [s.inc, s.out]));
  const step = niceStep(smax / 3);
  const top = Math.ceil(smax / step) * step;

  let html = head('Oversikt', { month: true, add: 'choose' }) + sampleBanner() + meBanner() + backupBanner() + onboarding() + scopeSeg();
  html += `<section class="card hero">
    <div><div class="lbl">Til overs for ${who} i ${monthName(mk)}</div>
    <div class="big num ${c.left < 0 ? 'neg' : ''}">${kr(c.left)}</div>
    <div class="muted small" style="margin-top:6px">${isAdult(ui.scope) ? `Inntekt ${kr(c.inc)}. Til felles ${kr(c.tout)}${c.tout ? ` (${Math.round(c.toutPct * 100)} % av det dere har satt inn til felles).` : '. Registrer overføringene til felleskontoen under Bidrag.'}` : ui.scope === 'f' ? `Inn til felleskassen: ${kr(c.inc)}${c.tin ? `, av det ${kr(c.tin)} i bidrag fra dere` : ''}${c.own ? ` og ${kr(c.own)} i felles inntekt` : ''}.${c.tin ? '' : ' Registrer overføringer til felleskontoen under Bidrag.'}` : c.inc ? `Av inntekten på ${kr(c.inc)} går ${Math.round(c.out / c.inc * 100)} % til utgifter og ${Math.round(c.save / c.inc * 100)} % til sparing` : 'Legg inn inntekt for å se hvor mye som blir igjen'}</div></div>
    <div class="meter" role="img" aria-label="Fordeling av inntekt">${seg.map(([l,v,col]) => v > 0 ? `<i style="width:${v / tot * 100}%;background:${col}" title="${l}: ${kr(v)}"></i>` : '').join('')}</div>
    <div class="legend">${seg.map(([l,v,col]) => `<span><i class="dot" style="background:${col}"></i>${l} <b class="num">${kr(v)}</b>${pctOf(v)}</span>`).join('')}<span><i class="dot" style="background:var(--fill2)"></i>Til overs <b class="num">${kr(Math.max(0,c.left))}</b>${pctOf(Math.max(0,c.left))}</span></div>
  </section>
  ${billsCard(mk)}
  ${acctCard(mk)}
  <div class="kpis">
    ${[ui.scope === 'f' ? ['bidrag','Inn',c.inc] : ['inntekt','Inntekt',c.inc],['faste','Faste utgifter',c.fix],['lan','Lån',c.loan],['forbruk','Forbruk',c.vari],['sparing','Sparing',c.save]].map(([t,l,v]) =>
      `<button class="kpi" data-tab="${t}"><span>${l}<i class="chev">${I.chev}</i></span><b class="num">${kr(v)}</b>${t === 'inntekt' || t === 'bidrag' ? '<small>&nbsp;</small>' : `<small class="muted num">${pctOf(v) ? pctOf(v).replace(/<[^>]+>/g, '') + (c.inc > 0 ? ' av inntekten' : '') : '&nbsp;'}</small>`}</button>`).join('')}
  </div>
  <div class="grid g2">
    <section class="card"><h2>Utgifter per kategori <small>uten lån</small></h2>
      ${cats.length ? `<div class="bars">${cats.map(([k,v]) => { const b = ui.scope === 'all' ? S.settings.budgets[k] : 0, over = b && v > b;
        return `<div class="bar"><span>${esc(k)}</span><div class="tr"><i style="width:${v / cmax * 100}%;${over ? 'background:var(--red)' : ''}"></i>${b ? `<span class="btick" style="left:${Math.min(100, b / cmax * 100)}%" title="Budsjett ${kr(b)}"></span>` : ''}</div><span class="v num ${over ? 'over' : ''}">${kr(v)}</span></div>`; }).join('')}</div>
        ${ui.scope === 'all' && Object.keys(S.settings.budgets).length ? `<p class="muted small" style="margin:12px 0 0">Den tynne streken er budsjettet. Rødt betyr over budsjett.</p><button class="link" data-tab="kategorier">Se budsjettet</button>` : ui.scope === 'all' ? '<button class="link" data-tab="kategorier">Sett budsjett per kategori</button>' : ''}` : '<div class="empty">Ingen utgifter denne måneden</div>'}
    </section>
    <section class="card"><h2>Siste seks måneder</h2>
      <div class="legend" style="margin-bottom:12px"><span><i class="dot" style="background:var(--s1)"></i>Inntekt</span><span><i class="dot" style="background:var(--s2)"></i>Utgifter</span></div>
      <div class="chart" id="chart6">
        <div class="cols">
          ${[1,2,3].filter(i => step * i <= top).map(i => `<div class="gl" style="bottom:${step * i / top * 100}%"><span class="num">${krShort(step * i)}</span></div>`).join('')}
          ${series.map((s,i) => `<div class="col" data-i="${i}" tabindex="0" aria-label="${monthLabel(s.m)}: inntekt ${kr(s.inc)}, utgifter ${kr(s.out)}"><i style="height:${s.inc / top * 100}%;background:var(--s1)"></i><i style="height:${s.out / top * 100}%;background:var(--s2)"></i></div>`).join('')}
        </div>
        <div class="xl">${series.map(s => `<span>${monthLabel(s.m, true)}</span>`).join('')}</div>
        <div class="tip" id="tip6"></div>
      </div>
    </section>`;

  if (ui.scope === 'all' && adults().length > 1) {
    const rows = adults().map(p => ({ o: p.id, r: calc(mk, p.id) }));
    html += `<section class="card"><h2>Per person <small>${monthName(mk)}</small></h2>
      <table class="pp num"><thead><tr><th>kr</th><th>Inntekt</th><th>Egne</th><th>Til felles</th><th>Igjen</th></tr></thead><tbody>
      ${rows.map(({o,r}) => `<tr><td style="white-space:normal"><i class="dot" style="background:${ownerCol(o)};margin-right:6px"></i>${esc(ownerName(o))}</td><td>${NF.format(Math.round(r.inc))}</td><td>${NF.format(Math.round(r.out + r.save))}</td><td>${NF.format(Math.round(r.tout))}${r.tout ? `<br><span class="muted small">${Math.round(r.toutPct * 100)} %</span>` : ''}</td><td style="font-weight:600;${r.left < 0 ? 'color:var(--red)' : ''}">${NF.format(Math.round(r.left))}</td></tr>`).join('')}
      </tbody></table>
      <p class="muted small" style="margin:10px 0 0">«Til felles» er det hver har overført til felleskontoene og betalt av felles utgifter selv. Prosenten viser fordelingen av det.</p>
      <button class="link" data-tab="bidrag">Se bidrag i detalj</button></section>`;
  }
  html += formueCard(mk) + kidsCard(mk) + '</div>';
  return html;
}
function niceStep(x) { const p = 10 ** Math.floor(Math.log10(x || 1)); const f = x / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }
function onboarding() {
  if (S.sample) return '';
  const steps = [
    ['innst', 'Legg inn familien og felleskontoene', 'Navn, voksne og barn', people().some(p => !/^(Voksen|Barn) \d+$/.test(p.name))],
    ['inntekt', 'Legg inn inntekter', 'Lønn, barnetrygd, barnebidrag', S.income.length > 0],
    ['faste', 'Legg inn faste utgifter', 'Husleie, strøm, forsikring, abonnementer', S.fixed.length > 0],
    ['lan', 'Legg inn lån og sparing', 'Banklån, private lån, sparekontoer', S.loans.length + S.savings.length > 0],
    ['innst', 'Sikre dataene', 'Koble til Google Sheets eller ta sikkerhetskopi', !!S.settings.syncUrl || !!S.settings.lastBackup]
  ];
  const done = steps.filter(x => x[3]).length; if (done === steps.length || S.expenses.length > 20) return '';
  return `<section class="card steps2" style="margin-bottom:14px;padding:0;overflow:hidden"><div style="padding:18px 18px 6px"><h2 style="margin:0">Kom i gang <small class="num">${done} av ${steps.length}</small></h2></div>
    ${steps.map(([t, title, sub, ok]) => `<button class="row" data-tab="${t}"><span class="ic ${ok ? 'done' : ''}" style="background:var(--fill2);color:${ok ? '#fff' : 'var(--ink2)'}">${ok ? '<span style="width:14px;display:grid">' + I.check + '</span>' : ''}</span><span class="m"><b style="${ok ? 'color:var(--ink2);text-decoration:line-through' : ''}">${title}</b><small>${sub}</small></span><span class="chev">${I.chev}</span></button>`).join('')}</section>`;
}
function backupBanner() {
  if (S.sample || S.settings.syncUrl) return '';
  const has = COLLS.some(k => S[k].length); if (!has) return '';
  const lb = S.settings.lastBackup, days = lb ? Math.floor((Date.now() - lb) / 864e5) : null;
  if (days !== null && days < 30) return '';
  return `<div class="banner"><span>Dataene ligger bare i denne nettleseren. ${days === null ? 'Du har ikke tatt sikkerhetskopi ennå.' : `Siste sikkerhetskopi var for ${days} dager siden.`}</span><span style="display:flex;gap:14px"><button class="link" data-act="export">Ta sikkerhetskopi</button><button class="link" data-tab="innst">Koble til Sheets</button></span></div>`;
}
// Kontoene på oversikten: saldo i dag og ved slutten av måneden (vises for Alle og Felles)
function acctCard(mk) {
  if (isAdult(ui.scope) || !accts().length) return '';
  const end = `${mk}-${pad(daysIn(mk))}`, cur = mk === curMonth();
  const rows = accts().map(a => {
    const now = acctBal(a.id), eom = acctBal(a.id, end);
    if (now === null) return `<div class="acrow"><span>${esc(a.name)}</span><button class="link" data-act="acctStart" data-id="${esc(a.id)}">Sett startsaldo</button></div>`;
    return `<button class="acrow" data-tab="kontoer"><span>${esc(a.name)}</span><span class="num">${cur ? `<b class="${now < 0 ? 'neg' : ''}">${kr(now)}</b>` : ''}<small class="muted${eom < 0 ? ' neg' : ''}">${cur ? 'ved månedsslutt ' : `ved utgangen av ${monthName(mk)} `}${kr(eom)}</small></span></button>`;
  }).join('');
  return `<section class="card" style="margin-top:14px"><h2>Kontoer <small>${cur ? 'saldo i dag' : monthName(mk)}</small></h2><div class="aclist">${rows}</div></section>`;
}
function billsCard(mk) {
  const bs = bills(mk, ui.scope); if (!bs.length && !(mk === curMonth() && bills(addMonth(mk, -1), ui.scope).some(b => !b.paid))) return '';
  const open = bs.filter(b => !b.paid), paid = bs.length - open.length;
  const sumOpen = open.reduce((s,b) => s + b.amount, 0);
  // forfalt og ikke haket av: denne måneden før i dag, og hele forrige måned
  let warn = '';
  if (mk === curMonth()) {
    const td = Number(today().slice(8)), late = open.filter(b => b.day < td), pm = addMonth(mk, -1), prev = bills(pm, ui.scope).filter(b => !b.paid);
    const names = a => a.slice(0,3).map(b => esc(b.it.name)).join(', ') + (a.length > 3 ? ` og ${a.length - 3} til` : '');
    if (late.length) warn += `<p class="billwarn">${late.length === 1 ? 'Én har' : `${late.length} har`} passert forfall uten å være haket av: ${names(late)}.</p>`;
    if (prev.length) warn += `<p class="billwarn">${prev.length === 1 ? 'Én' : prev.length} fra ${monthName(pm)} er ikke haket av: ${names(prev)}. <button class="link" data-mstep="-1">Gå til ${monthName(pm)}</button></p>`;
  }
  return `<section class="card" style="margin-top:14px"><h2>Regninger i ${monthName(mk)} <small class="num">${paid} av ${bs.length} betalt</small></h2>${warn}
    ${open.length ? open.slice(0,4).map(b => { const w = whenText(mk, b.day), late = mk === curMonth() && b.day < Number(today().slice(8));
      return `<div class="bill"><button class="chk" data-act="paybill" data-kind="${b.kind}" data-id="${esc(b.it.id)}" aria-pressed="false" aria-label="Merk ${esc(b.it.name)} som betalt">${I.check}</button>
      <span class="m"><span class="bt"><span>${esc(b.it.name)}</span>${payerPill(billPayer(b))}</span><small class="${late ? 'late' : ''}">${w}${b.kind === 'loan' ? ' · lån' : b.kind === 'saving' ? ' · sparing' : ''}</small></span><b class="num">${b.est ? (b.amount ? 'ca. ' + kr(b.amount) : '<span class="muted">Varierer</span>') : kr(b.amount)}</b></div>`; }).join('')
      + (open.length > 4 ? `<button class="link" data-tab="faste">+ ${open.length - 4} til</button>` : '')
      + `<p class="muted small num" style="margin:10px 0 0">Gjenstår å betale: ${kr(sumOpen)}</p>`
      : `<p style="margin:0">Alle regningene for ${monthName(mk)} er betalt.</p>`}
  </section>`;
}
function formueCard(mk) {
  const w = netWorth(ui.scope, mk);
  const mon = S.loans.reduce((s,l) => s + loanMonthly(l, mk) * part(l.owner, ui.scope, mk), 0);
  const nextDone = S.loans.filter(l => !isLent(l) && part(l.owner, ui.scope, mk) > 0).map(l => ({ l, p: payoff(l) })).filter(x => x.p && x.p.months).sort((a,b) => a.p.months - b.p.months)[0];
  return `<section class="card"><h2>Formue <small>${ui.scope === 'all' ? 'husholdningen' : esc(ownerName(ui.scope))}</small></h2>
    <div class="muted small">Nettoformue</div><div class="num" style="font-size:30px;font-weight:700;letter-spacing:-.02em">${kr(w.net)}</div>
    <div class="eq num"><span>Eiendeler <b>${kr(w.assets)}</b></span><span>+ Sparing <b>${kr(w.saving)}</b></span>${w.cash ? `<span>+ Kontoer <b>${kr(w.cash)}</b></span>` : ''}${w.lent ? `<span>+ Utlån <b>${kr(w.lent)}</b></span>` : ''}<span>− Gjeld <b>${kr(w.debt)}</b></span></div>
    <p class="small" style="margin:12px 0 0">Lån koster ${kr(mon)} per måned.${nextDone ? ` Neste lån som blir nedbetalt, er ${esc(nextDone.l.name.toLowerCase())}, om ca. ${dur(nextDone.p.months)}.` : ''}</p>
    <button class="link" data-nav="formue">Se lån, sparing og eiendeler</button></section>`;
}
function nwStrip() {
  const w = netWorth(ui.scope, ui.month);
  return `<section class="card" style="margin-bottom:14px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap"><span class="muted small">Nettoformue ${ui.scope === 'all' ? '' : '· ' + esc(ownerName(ui.scope))}</span>${w.ltv !== null ? `<span class="muted small num">Belåningsgrad bolig ${Math.round(w.ltv * 100)} %</span>` : ''}</div>
    <div class="num" style="font-size:30px;font-weight:700;letter-spacing:-.02em">${kr(w.net)}</div>
    <div class="eq num"><span>Eiendeler <b>${kr(w.assets)}</b></span><span>+ Sparing <b>${kr(w.saving)}</b></span>${w.cash ? `<span>+ Kontoer <b>${kr(w.cash)}</b></span>` : ''}${w.lent ? `<span>+ Utlån <b>${kr(w.lent)}</b></span>` : ''}<span>− Gjeld <b>${kr(w.debt)}</b></span></div></section>`;
}
function savingsCard(mk) {
  const ls = S.savings.filter(sv => part(sv.owner, ui.scope, mk) > 0);
  const total = ls.reduce((s,sv) => s + savBal(sv) * part(sv.owner, ui.scope, mk), 0);
  return `<section class="card"><h2>Sparing <small class="num">Totalt ${kr(total)}</small></h2>
    ${ls.length ? ls.map(sv => { const b = savBal(sv), pct = sv.goal ? Math.min(100, b / sv.goal * 100) : 0;
      return `<div class="loanrow"><div class="t"><b style="font-weight:600">${esc(sv.name)}</b><span class="num">${kr(b)}</span></div>
      ${sv.goal ? `<div class="prog"><i style="width:${pct}%;background:var(--s4)"></i></div>` : ''}
      <div class="muted small" style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><span>${sv.goal ? `${Math.round(pct)} % av ${kr(sv.goal)}` : esc(sv.type)}</span><span class="num">${kr(saveMonth(sv, mk))} i ${monthName(mk)} · ${esc(ownerName(sv.owner))}</span></div></div>`; }).join('')
      : '<div class="empty">Ingen sparing registrert.<br><button class="link" data-add="saving">Legg til sparing</button></div>'}
  </section>`;
}
function loansCard(mk) {
  const all = S.loans.filter(l => part(l.owner, ui.scope, mk) > 0);
  const ls = all.filter(l => !isLent(l)), lent = all.filter(isLent);
  const debt = ls.reduce((s,l) => s + remaining(l) * part(l.owner, ui.scope, mk), 0);
  return `<section class="card"><h2>Lån <small class="num">Restgjeld ${kr(debt)}</small></h2>
    ${ls.length ? ls.map(l => { const r = remaining(l), o = l.original || l.balance, pct = o ? Math.max(0, Math.min(100, (o - r) / o * 100)) : 0;
      return `<div class="loanrow"><div class="t"><b style="font-weight:600">${esc(l.name)}${l.kind === 'private' ? ' <span class="muted small" style="font-weight:400">· privat</span>' : ''}</b><span class="num">${kr(r)}</span></div>
      <div class="prog" title="${Math.round(pct)} % nedbetalt"><i style="width:${pct}%"></i></div>
      <div class="muted small" style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><span>${Math.round(pct)} % nedbetalt · ${l.rate.toLocaleString('nb-NO')} % rente</span><span class="num">${l.est ? 'ca. ' : ''}${kr(loanEst(l))}/mnd · ${esc(ownerName(l.owner))}</span></div>
      <div class="small">${esc(payoffText(l))}</div></div>`; }).join('') : '<div class="empty">Ingen lån registrert</div>'}
    ${lent.length ? `<p class="muted small" style="margin:12px 0 0;border-top:.5px solid var(--sep);padding-top:10px">Andre skylder dere ${kr(lent.reduce((s,l) => s + remaining(l), 0))} (${lent.map(l => esc(l.lender || l.name)).join(', ')}).</p>` : ''}
  </section>`;
}
function kidsCard(mk) {
  const KS = children(); if (!KS.length) return '';
  const kids = KS.map(p => p.name), kidx = id => KS.findIndex(p => p.id === id);
  const sums = kids.map(() => 0);
  const add = (k, v) => { const ix = kidList(k).map(kidx).filter(i => i >= 0); ix.forEach(i => sums[i] += v / ix.length); };
  S.fixed.forEach(f => add(f.kid, perMonth(f, mk) * part(f.owner, ui.scope, mk)));
  S.expenses.forEach(e => e.date.startsWith(mk) && add(e.kid, e.amount * part(e.owner, ui.scope, mk)));
  const mx = Math.max(1, ...sums);
  return `<section class="card"><h2>Barna</h2>
    <div class="muted small" style="margin-bottom:8px">Kostnader i ${monthName(mk)}</div>
    <div class="bars">${kids.map((k,i) => `<div class="bar"><span>${esc(k)}</span><div class="tr"><i style="width:${sums[i] / mx * 100}%;background:var(--s4)"></i></div><span class="v num">${kr(sums[i])}</span></div>`).join('')}</div>
    ${(() => { const sv = kids.map(() => 0), gifts = kids.map(() => 0), y = mk.slice(0,4);
      S.savings.forEach(x => { const who = isChild(x.owner) ? x.owner : x.kid; if (!who) return; const b = savBal(x), g = S.savingtx.filter(t => t.savingId === x.id && t.payer === 'x' && t.dir === 'in' && t.date.startsWith(y)).reduce((a,t) => a + t.amount, 0);
        const idx = kidList(who).map(kidx).filter(i => i >= 0); idx.forEach(i => { if (sv[i] != null) { sv[i] += b / idx.length; gifts[i] += g / idx.length; } }); });
      return sv.some(v => v) ? `<div class="muted small" style="margin:16px 0 6px">Spart til barna</div><table class="pp num"><tbody>${kids.map((k,i) => `<tr><td>${esc(k)}</td><td>${kr(sv[i])}</td><td class="muted">${gifts[i] ? `gaver i år ${kr(gifts[i])}` : ''}</td></tr>`).join('')}</tbody></table>` : ''; })()}
    <button class="link" data-add="split">Registrer gave og fordel den</button>
    <p class="muted small" style="margin:6px 0 0">Merk faste utgifter og kjøp med et barn for å se hva hvert barn koster.</p></section>`;
}

/* ---------- Rapporter ---------- */
function vRapport() {
  const N = ui.rper, end = addMonth(curMonth(), -1), ms = Array.from({length:N}, (_,i) => addMonth(end, i - N + 1));
  const prev = Array.from({length:N}, (_,i) => addMonth(end, i - 2 * N + 1));
  const C = ms.map(m => calc(m, ui.scope)), CP = prev.map(m => calc(m, ui.scope));
  const keys = [...new Set(C.flatMap(c => Object.keys(c.cats)))];
  let h = head('Rapporter', { back: true, sub: '' });
  h += `<div class="seg" role="group" aria-label="Periode">${[[3,'3 mnd'],[6,'6 mnd'],[12,'12 mnd']].map(([k,l]) => `<button data-rper="${k}" aria-pressed="${N === k}">${l}</button>`).join('')}</div>` + scopeSeg();
  if (ui.rcat) return h + rapportDetail(ui.rcat, ms, C);
  const avg = k => C.reduce((s,c) => s + (c.cats[k] || 0), 0) / N, pavg = k => CP.reduce((s,c) => s + (c.cats[k] || 0), 0) / N;
  const rows = keys.map(k => ({ k, a: avg(k), p: pavg(k), ser: C.map(c => c.cats[k] || 0) })).filter(x => x.a > 0).sort((x,y) => y.a - x.a);
  const tIn = C.reduce((s,c) => s + c.inc, 0) / N, tOut = C.reduce((s,c) => s + c.out, 0) / N, tSave = C.reduce((s,c) => s + c.save, 0) / N;
  const big = 'font-size:clamp(16px,4.6vw,22px);white-space:nowrap';
  h += `<section class="card" style="margin-bottom:14px"><div class="muted small">Snitt per måned, ${monthLabel(ms[0]).toLowerCase()} til ${monthLabel(end).toLowerCase()}</div>
    <div class="duo" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-top:8px"><div><span class="muted small">Inntekt</span><b class="num" style="${big}">${kr(tIn)}</b></div><div><span class="muted small">Utgifter</span><b class="num" style="${big}">${kr(tOut)}</b></div><div><span class="muted small">Sparing</span><b class="num" style="${big}">${kr(tSave)}</b></div></div>
    <p class="muted small" style="margin:10px 0 0">Bare hele måneder er med, så inneværende måned telles ikke. Endringen sammenlignes med de ${N} månedene før.</p></section>`;
  if (!rows.length) return h + '<div class="card"><div class="empty">Ingen utgifter i perioden.</div></div>';
  const mx = Math.max(...rows.flatMap(r => r.ser), 1);
  h += `<div class="lh"><span>Snitt per kategori</span><span>trykk for detaljer</span></div><div class="list">${rows.map(r => { const ch = r.p ? (r.a - r.p) / r.p : null;
    return `<button class="row" data-rcat="${esc(r.k)}"><span class="ic" style="background:${CATCOL[r.k] || '#8e8e93'}">${esc(r.k[0])}</span>
      <span class="m"><b>${esc(r.k)}</b><small class="num">${ch === null ? 'Ny i perioden' : Math.abs(ch) < .03 ? 'Omtrent som før' : `${ch > 0 ? '↑' : '↓'} ${Math.round(Math.abs(ch) * 100)} % fra perioden før`}</small></span>
      <span aria-hidden="true" style="display:flex;align-items:flex-end;gap:2px;height:28px;width:${Math.min(N, 12) * 6}px;flex:none">${r.ser.map(v => `<i style="display:block;flex:1;min-width:3px;height:${Math.max(2, v / mx * 28)}px;background:${CATCOL[r.k] || 'var(--s1)'};border-radius:2px;opacity:.85"></i>`).join('')}</span>
      <span class="a"><b class="num">${kr(r.a)}</b><small>per mnd</small></span><span class="chev">${I.chev}</span></button>`; }).join('')}</div>`;
  const names = {}; S.expenses.forEach(e => { const m = e.date.slice(0,7); if (!ms.includes(m)) return; const p = part(e.owner, ui.scope, m); if (!p) return; const k = e.name.trim().toLowerCase(); (names[k] = names[k] || { n: e.name, s: 0, c: 0, cat: e.category }); names[k].s += e.amount * p; names[k].c++; });
  const top = Object.values(names).sort((a,b) => b.s - a.s).slice(0, 8);
  if (top.length) h += `<div class="lh"><span>Hvor dere handler mest</span><span>${N} mnd</span></div><div class="list">${top.map(t => `<div class="row"><span class="ic" style="background:${CATCOL[t.cat] || '#8e8e93'}">${esc(t.n[0] || '?')}</span><span class="m"><b>${esc(t.n)}</b><small>${t.c} kjøp · ${esc(t.cat)}</small></span><span class="a"><b class="num">${kr(t.s / N)}</b><small>per mnd</small></span></div>`).join('')}</div>`;
  return h;
}
function rapportDetail(k, ms, C) {
  const N = ms.length, ser = C.map(c => c.cats[k] || 0), avg = ser.reduce((a,b) => a + b, 0) / N;
  const hi = ser.indexOf(Math.max(...ser)), lo = ser.indexOf(Math.min(...ser)), mx = Math.max(...ser, 1), step = niceStep(mx / 3), top = Math.ceil(mx / step) * step;
  const fx = S.fixed.filter(f => f.category === k && part(f.owner, ui.scope, ms[N - 1]) && ms.some(m => active(f, m)));
  const ex = {}; S.expenses.forEach(e => { const m = e.date.slice(0,7); if (e.category !== k || !ms.includes(m)) return; const p = part(e.owner, ui.scope, m); if (!p) return; const key = e.name.trim().toLowerCase(); (ex[key] = ex[key] || { n: e.name, s: 0, c: 0 }); ex[key].s += e.amount * p; ex[key].c++; });
  const exs = Object.values(ex).sort((a,b) => b.s - a.s), b = S.settings.budgets[k], gap = N > 6 ? 4 : 10;
  let h = `<button class="back" data-rcat="" style="display:inline-flex;margin-bottom:6px">‹ Alle kategorier</button>
    <section class="card"><h2>${esc(k)} <small>${N} måneder</small></h2>
    <div class="duo" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div><span class="muted small">Snitt per mnd</span><b class="num" style="font-size:clamp(18px,5vw,26px);white-space:nowrap">${kr(avg)}</b></div><div><span class="muted small">Høyest</span><b class="num" style="font-size:clamp(16px,4.4vw,20px);white-space:nowrap">${kr(ser[hi])}</b><span class="muted small">${monthLabel(ms[hi])}</span></div><div><span class="muted small">Lavest</span><b class="num" style="font-size:clamp(16px,4.4vw,20px);white-space:nowrap">${kr(ser[lo])}</b><span class="muted small">${monthLabel(ms[lo])}</span></div></div>
    <div class="chart" id="chartR" style="margin-top:18px"><div class="cols" style="grid-template-columns:repeat(${N},minmax(0,1fr));gap:${gap}px">
      ${[1,2,3].filter(i => step * i <= top).map(i => `<div class="gl" style="bottom:${step * i / top * 100}%"><span class="num">${krShort(step * i)}</span></div>`).join('')}
      <div class="gl" style="bottom:${avg / top * 100}%;border-top:2px solid var(--ink);opacity:.5"></div>
      ${ser.map((v,i) => `<div class="col" data-i="${i}" tabindex="0" aria-label="${monthLabel(ms[i])}: ${kr(v)}"><i style="height:${v / top * 100}%;background:${CATCOL[k] || 'var(--s1)'};width:min(28px,70%)"></i></div>`).join('')}
    </div><div class="xl" style="grid-template-columns:repeat(${N},minmax(0,1fr));gap:${gap}px">${ms.map(m => `<span>${N > 6 ? monthLabel(m, true).slice(0,1) : monthLabel(m, true)}</span>`).join('')}</div><div class="tip" id="tipR"></div></div>
    <p class="muted small" style="margin:10px 0 0">Den mørke streken er snittet.${b ? ` Budsjettet er ${kr(b)} per måned.` : ''}</p></section>`;
  if (fx.length) h += `<div class="lh"><span>Faste utgifter i kategorien</span></div><div class="list">${fx.map(f => row('fixed', f, f.name, FREQ[f.freq].l + ' · ' + ownerName(f.owner), kr(perMonth(f, ms[N - 1])), 'per mnd', k[0], CATCOL[k] || '#8e8e93')).join('')}</div>`;
  if (exs.length) h += `<div class="lh"><span>Kjøp i perioden</span><span class="num">${exs.reduce((s,x) => s + x.c, 0)} kjøp</span></div><div class="list">${exs.slice(0,12).map(x => `<div class="row"><span class="ic" style="background:${CATCOL[k] || '#8e8e93'}">${esc(x.n[0] || '?')}</span><span class="m"><b>${esc(x.n)}</b><small>${x.c} kjøp · snitt ${kr(x.s / x.c)}</small></span><span class="a"><b class="num">${kr(x.s)}</b><small>totalt</small></span></div>`).join('')}</div>`;
  if (fx.length && !exs.length) h += `<p class="muted small" style="margin:0 4px">Tallene bygger på det faste beløpet som er lagt inn. Varierer kostnaden, som strøm, får du et ekte snitt ved å registrere eller importere hver regning som kjøp i kategorien i stedet for å bruke et fast beløp.</p>`;
  return h;
}

/* ---------- Mer ---------- */
function vMer() {
  const r = (t, title, sub, ic, col) => `<button class="row" data-tab="${t}"><span class="ic" style="background:${col}">${ic}</span><span class="m"><b>${title}</b><small>${sub}</small></span><span class="chev">${I.chev}</span></button>`;
  return head('Mer', { sub: '' }) + `<div class="list">
    ${r('trans','Transaksjoner','Alle betalinger og overføringer i måneden, per konto', '<span style="width:18px;display:grid">' + I.trans + '</span>', '#5856d6')}
    ${r('rapport','Rapporter','Snitt per kategori, trender og hva pengene går til', '<span style="width:18px;display:grid">' + I.rapport + '</span>', 'var(--s4)')}
    ${r('bidrag','Bidrag','Hvem bidrar med hva til felles', '<span style="width:18px;display:grid">' + I.bidrag + '</span>', 'var(--s1)')}
    ${r('aar','Årsoversikt','Året samlet, renter og BSU til skattemeldingen', '<span style="width:18px;display:grid">' + I.aar + '</span>', 'var(--s2)')}
    ${r('import','Importer fra bank','Les inn transaksjoner fra en CSV-fil', '<span style="width:18px;display:grid">' + I.import + '</span>', 'var(--s3)')}
  </div><div class="list">
    ${r('innst','Innstillinger','Navn, fordeling, Google Sheets og sikkerhetskopi', '<span style="width:18px;display:grid">' + I.innst + '</span>', '#8e8e93')}
  </div>`;
}

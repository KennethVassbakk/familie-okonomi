/* ---------- Eiendeler ---------- */
function vEiendeler() {
  const list = filt(S.assets);
  let h = frame('formue', { add: 'asset' });
  if (!list.length) return h + `<div class="list"><div class="empty">Ingen eiendeler registrert.<br>Legg inn bolig, hytte, bil eller annet av verdi for å se nettoformuen.<br><button class="link" data-add="asset">Legg til eiendel</button></div></div>`;
  h += `<div class="list">${list.map(a => { const age = monthsBetween(a.updated.slice(0,7), curMonth());
    return row('asset', a, a.name, `${a.type} · ${ownerName(a.owner)} · ${age >= 12 ? `verdsatt for ${dur(age)} siden, bør oppdateres` : `verdsatt ${dateLabel(a.updated)} ${a.updated.slice(0,4)}`}`, kr(a.value), '', a.type[0], ASSETTYPES.indexOf(a.type) === 0 ? 'var(--s1)' : a.type === 'Bil' ? 'var(--s2)' : 'var(--s4)'); }).join('')}</div>`;
  return h + '<p class="muted small" style="margin:0 4px">Bruk et realistisk anslag, for eksempel fra en takst, en meglers verdivurdering eller finn.no for bil. Oppdater verdien en gang i året. Belåningsgraden er boliglån delt på verdien av bolig og hytte.</p>';
}

/* ---------- Kontoer ---------- */
function vKontoer() {
  let h = frame('formue', { scope: false });
  h += accts().map(a => {
    const bal = acctBal(a.id), mk = curMonth(), c = contrib([mk]).acc[a.id] || { inn: 0, inc: 0, ut: 0 };
    const last = a.checks.slice().sort((x,y) => y.date.localeCompare(x.date))[0];
    return `<div class="lh"><span>${esc(a.name)}</span><span>${a.id === 'f' ? 'Hovedkonto' : ''}</span></div><section class="card" style="margin-bottom:6px">
      ${bal === null ? `<p style="margin:0 0 6px">Sett en startsaldo for å følge saldoen og kunne avstemme mot banken.</p><button class="btn pri" data-act="acctStart" data-id="${esc(a.id)}">Sett startsaldo</button>`
      : `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap"><span class="muted small">Beregnet saldo i dag</span><span class="muted small num">Start ${kr(a.start)} per ${dateLabel(a.startDate)} ${a.startDate.slice(0,4)}</span></div>
        <div class="num" style="font-size:30px;font-weight:700;letter-spacing:-.02em;${bal < 0 ? 'color:var(--red)' : ''}">${kr(bal)}</div>
        <div class="eq num"><span>Inn i ${monthName(mk)} <b>${kr(c.inn + c.inc)}</b></span><span>Ut <b>${kr(c.ut)}</b></span></div>
        <p class="small" style="margin:10px 0 0">${last ? `Sist avstemt ${dateLabel(last.date)}: ${Math.abs(last.diff) < .5 ? 'ingen avvik' : `avvik på <b class="num ${Math.abs(last.diff) > 0 ? '' : ''}">${last.diff > 0 ? '+' : '−'}${kr(Math.abs(last.diff))}</b> ble korrigert`}.` : 'Ikke avstemt ennå.'}</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn pri" data-act="acctCheck" data-id="${esc(a.id)}">Avstem mot banken</button><button class="btn ghost" data-act="acctStart" data-id="${esc(a.id)}">Endre startsaldo</button>${accts().length > 1 ? `<button class="btn ghost" data-act="acctMove" data-id="${esc(a.id)}">Overfør til annen konto</button>` : ''}</div>
        ${a.checks.length ? `<details style="margin-top:6px"><summary>Avstemminger (${a.checks.length})</summary><table class="pp num"><thead><tr><th>Dato</th><th>Saldo i banken</th><th>Korrigert</th></tr></thead><tbody>${a.checks.slice().sort((x,y) => y.date.localeCompare(x.date)).map(ch => `<tr><td>${dateLabel(ch.date)} ${ch.date.slice(0,4)}</td><td>${ch.actual ? NF.format(Math.round(ch.actual)) : '–'}</td><td>${ch.diff > 0 ? '+' : ''}${NF.format(Math.round(ch.diff))}</td></tr>`).join('')}</tbody></table></details>` : ''}`}
    </section>`; }).join('');
  return h + `<p class="muted small" style="margin:12px 4px 0">Saldoen regnes ut fra startsaldoen, pluss overføringer og inntekt som går inn på kontoen, minus regninger, lån, kjøp og sparing som trekkes fra den. Faste beløp regnes som trukket på forfallsdagen. Avstem av og til: skriv inn saldoen i nettbanken, så føres avviket som en korreksjon.</p>
    <button class="link" data-tab="innst">Legg til eller gi nytt navn til kontoer</button>`;
}
function openAcctSheet(id, mode) {
  const a = accts().find(x => x.id === id); if (!a) return;
  const bal = acctBal(id);
  const body = mode === 'check'
    ? `<div class="form"><div class="fld"><label>Beregnet nå</label><span class="num" style="margin-left:auto">${kr(bal)}</span></div><div class="fld"><label for="ac_v">Saldo i banken</label><input id="ac_v" inputmode="decimal" data-money placeholder="0 kr" autofocus></div></div><div id="ac_diff" class="fhint num" style="margin-top:-8px"></div><p class="fhint">Sjekk at alt som har gått inn og ut i dag, er med i nettbanken først.</p>`
    : `<div class="form"><div class="fld"><label for="ac_v">Saldo</label><input id="ac_v" inputmode="decimal" data-money placeholder="0 kr" value="${a.startDate ? a.start.toLocaleString('nb-NO') : ''}" autofocus></div><div class="fld"><label for="ac_d">Per dato</label><input id="ac_d" type="date" value="${a.startDate || today()}"></div></div><p class="fhint">Saldoen ved slutten av denne dagen. Alt som er registrert etter datoen, regnes inn.</p>`;
  openSheet(`<div class="grab"></div><form id="afrm" novalidate><div class="shead"><button type="button" data-act="close">Avbryt</button><h3>${mode === 'check' ? 'Avstem ' : 'Startsaldo for '}${esc(a.name.toLowerCase())}</h3><button class="sv" type="submit">Lagre</button></div>${body}<div class="err" id="aerr"></div></form>`);
  const v = $('#ac_v');
  v.addEventListener('blur', () => { if (v.value.trim()) v.value = n(v.value).toLocaleString('nb-NO', { maximumFractionDigits: 2 }); });
  if (mode === 'check') v.addEventListener('input', () => { const d = n(v.value) - bal; $('#ac_diff').textContent = v.value.trim() ? (Math.abs(d) < .5 ? 'Stemmer.' : `Avvik: ${d > 0 ? '+' : '−'}${kr(Math.abs(d))}`) : ''; });
  $('#afrm').addEventListener('submit', e => { e.preventDefault();
    if (!v.value.trim()) { $('#aerr').textContent = 'Skriv inn saldoen.'; return; }
    const old = JSON.stringify(a);
    if (mode === 'check') { const actual = n(v.value), diff = actual - bal; a.checks.push({ date: today(), actual, diff }); save(); closeSheet(); render();
      toast(Math.abs(diff) < .5 ? 'Saldoen stemmer' : `Avvik på ${diff > 0 ? '+' : '−'}${kr(Math.abs(diff))} er korrigert`, () => { Object.assign(a, JSON.parse(old)); save(); render(); }); }
    else { a.start = n(v.value); a.startDate = $('#ac_d').value || today(); save(); closeSheet(); render(); toast('Startsaldoen er lagret'); }
  });
}

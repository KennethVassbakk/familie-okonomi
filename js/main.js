/* ---------- Hendelser ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('button,[data-act]'); if (!t) return;
  const d = t.dataset;
  if (d.nav || d.tab) {
    if ($('#scrim')) closeSheet();
    goTab(d.nav ? (SUBS[d.nav] ? ui.last[d.nav] : d.nav) : d.tab); return; }
  if (d.act === 'incActual') { const i = S.income.find(x => x.id === d.id); if (i) openActual(i, ui.month); return; }
  if (d.tacc !== undefined) { ui.tacc = d.tacc; render(); return; }
  if (d.more) { ui.open[d.more] = !ui.open[d.more]; render(); return; }
  if (d.budget) { openBudget(d.budget); return; }
  if (d.rper) { ui.rper = Number(d.rper); render(); return; }
  if (d.rcat != null) { ui.rcat = d.rcat; render(); window.scrollTo(0,0); return; }
  if (d.ystep) { ui.year += Number(d.ystep); render(); return; }
  if (d.impown) { ui.imp.owner = d.impown; ui.imp.txs.forEach(t => t.who = d.impown); render(); return; }
  if (d.scope) { ui.scope = d.scope; render(); return; }
  if (d.mstep) { ui.month = addMonth(ui.month, Number(d.mstep)); ui.cat = ''; render(); return; }
  if (d.cat != null && t.closest('.chips')) { ui.cat = d.cat; render(); return; }
  if (d.add) { if (d.add === 'choose') chooser(); else if (d.add === 'split') openSplit(d.kid); else if (d.add === 'bill') openForm('expense', null, { bill: 'open' }); else if (d.add === 'xinc') openForm('income', null, { freq: 'once', date: today() }); else if (d.add === 'xsav') openForm('savingtx', null, { extra: '1' }); else if (d.add === 'xpay') openForm('payment', null, { extra: '1', interest: 0 }); else openForm(d.add); return; }
  if (d.edit) { openForm(d.edit, d.id); return; }
  if (d.own) { t.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === t)); sheetState.v[d.key || 'owner'] = d.own; refreshVis(); return; }
  if (d.bper) { ui.bper = d.bper; render(); return; }
  if (d.split) { S.settings.split = d.split; save(); render(); return; }
  const a = d.act; if (!a) return;
  if (a === 'close') tryClose();
  else if (a === 'discardYes') closeSheet();
  else if (a === 'discardNo') t.closest('.discard')?.remove();
  else if (a === 'spEven') sheetState?.split?.fillEven();
  else if (a === 'spLast') sheetState?.split?.fillLast();
  else if (a === 'spNewAcc') { const kid = sheetState?.split?.kid; closeSheet(); setTimeout(() => openForm('saving', null, { owner: kid, type: 'Barnesparing' }), 220); }
  else if (a === 'today') { ui.month = curMonth(); render(); }
  else if (a === 'rmBudget') { delete S.settings.budgets[sheetState.budget]; save(); closeSheet(); render(); toast('Budsjettet er fjernet'); }
  else if (a === 'suggestBudget') {
    const old = { ...S.settings.budgets }; let cnt = 0;
    CATS.forEach(k => { const avg = [1,2,3].map(i => calc(addMonth(curMonth(), -i), 'all').cats[k] || 0).reduce((s,v) => s + v, 0) / 3; if (avg > 0) { S.settings.budgets[k] = Math.ceil(avg / 500) * 500; cnt++; } });
    save(); render(); toast(cnt ? `Budsjett foreslått for ${cnt} kategorier` : 'For lite historikk til å foreslå', cnt ? () => { S.settings.budgets = old; save(); render(); } : null);
  }
  else if (a === 'clearBudget') { const old = { ...S.settings.budgets }; S.settings.budgets = {}; save(); render(); toast('Alle budsjetter er fjernet', () => { S.settings.budgets = old; save(); render(); }); }
  else if (a === 'paybill') {
    const mk = ui.month;
    if (d.kind === 'saving') { const sv = S.savings.find(x => x.id === d.id); if (!sv) return; const t = { id: uid(), savingId: sv.id, dir: 'in', payer: savFrom(sv), amount: sv.monthly, date: `${mk}-${pad(workDay(mk, sv.due || 1))}`, name: '' }; S.savingtx.push(t); save(); render(); toast(`${sv.name}: ${kr(sv.monthly)} registrert`, () => { S.savingtx = S.savingtx.filter(x => x.id !== t.id); save(); render(); }); return; }
    if (d.kind === 'expense') { const e = S.expenses.find(x => x.id === d.id); if (!e) return; e.bill = 'paid'; save(); render(); toast(`${e.name || 'Regningen'} er merket som betalt`, () => { e.bill = 'open'; save(); render(); }); return; }
    if (d.kind === 'fixed') { const f = S.fixed.find(x => x.id === d.id); if (!f) return; if (f.est) { openActual(f, mk); return; } f.paid = [...f.paid.filter(m => m !== mk), mk]; save(); render(); toast(`${f.name} er merket som betalt`, () => { f.paid = f.paid.filter(m => m !== mk); save(); render(); }); }
    else { const l = S.loans.find(x => x.id === d.id); if (!l) return;
      if (l.est) { // beløpet varierer: spør hva som faktisk ble betalt
        openForm('payment', null, { loanId: l.id, payer: l.payFrom, date: mk === curMonth() ? today() : `${mk}-${pad(Math.min(l.due || 1, daysIn(mk)))}`, amount: loanEst(l) || '', interest: Math.round(remaining(l) * l.rate / 1200) });
        setTimeout(() => { const a = $('#f_amount'); if (a) { a.focus({ preventScroll: true }); a.select(); } }, 120);
        return; }
      const p = { id: uid(), loanId: l.id, payer: l.payFrom, date: mk === curMonth() ? today() : `${mk}-${pad(Math.min(l.due || 1, daysIn(mk)))}`, amount: l.monthly, interest: Math.round(remaining(l) * l.rate / 1200) };
      S.payments.push(p); save(); render(); toast('Innbetaling registrert', () => { S.payments = S.payments.filter(x => x.id !== p.id); save(); render(); }); }
  }
  else if (a === 'equalize') openForm('transfer', null, { owner: d.o, amount: Number(d.amt), name: 'Utjevning' });
  else if (a === 'resetRules') { S.settings.rules = {}; save(); render(); toast('Importreglene er nullstilt'); }
  else if (a === 'impPaste') { const t = $('#impText')?.value || ''; if (t.trim()) { impSetup(t); render(); } }
  else if (a === 'impReset') { ui.imp = null; render(); }
  else if (a === 'impDo') {
    const I_ = ui.imp, on = I_.txs.filter(t => t.on); if (!on.length) return;
    const added = on.map(t => { const w = t.who || I_.owner; return { id: uid(), name: t.name, amount: t.amount, date: t.date, category: t.cat, owner: isAcct(w) ? 'f' : w, payer: isAcct(w) ? w : 'f', kid: '', ref: t.ref, bill: '' }; });
    on.forEach(t => { if (t.cat !== t.guess) S.settings.rules[ruleKey(t.raw)] = t.cat; });
    S.expenses.push(...added); S.sample = false; save(); ui.imp = null; ui.month = added.map(x => x.date).sort().pop().slice(0,7); goTab('forbruk');
    toast(`${added.length} kjøp importert`, () => { const ids = new Set(added.map(x => x.id)); S.expenses = S.expenses.filter(e => !ids.has(e.id)); save(); render(); });
  }
  else if (a === 'confirmYes') { const fn = sheetState?.confirm; closeSheet(); fn && fn(); }
  else if (a === 'delete') {
    const { type, id } = sheetState; const sc = SCHEMA[type]; const coll = S[sc.coll]; const i = coll.findIndex(x => x.id === id); const [gone] = coll.splice(i, 1);
    let goneP = [];
    let goneT = [];
    if (type === 'loan') { goneP = S.payments.filter(p => p.loanId === id); S.payments = S.payments.filter(p => p.loanId !== id); }
    if (type === 'saving') { goneT = S.savingtx.filter(t => t.savingId === id); S.savingtx = S.savingtx.filter(t => t.savingId !== id); }
    // sletter man en automatisk kopi, skal den ikke komme tilbake
    let tpl = type === 'transfer' && gone.src ? S.transfers.find(t => t.id === gone.src) : null; const skipM = gone.date.slice(0,7);
    if (tpl && !(tpl.skip || []).includes(skipM)) tpl.skip = [...(tpl.skip || []), skipM]; else tpl = null;
    save(); closeSheet(); render();
    toast(`${cap(sc.t)} slettet`, () => { coll.splice(i, 0, gone); S.payments.push(...goneP); S.savingtx.push(...goneT); if (tpl) tpl.skip = tpl.skip.filter(m => m !== skipM); save(); render(); });
  }
  else if (a === 'setMe') { try { localStorage.setItem(ME_KEY, d.id); } catch {} render(); toast('Denne enheten er satt til ' + byName(d.id)); }
  else if (a === 'clearSample') {
    const old = JSON.stringify(S);
    const { syncUrl, syncToken, autoSync, lastBackup } = S.settings;
    S = normalize({ deleted: S.deleted, settings: { syncUrl, syncToken, autoSync, lastBackup, people: [{ id: 'a', name: 'Voksen 1', role: 'adult' }, { id: 'b', name: 'Voksen 2', role: 'adult' }] } }); save(); render();
    toast('Eksempeldata fjernet', () => { S = normalize(JSON.parse(old)); save(); render(); });
  }
  else if (a === 'wipe') confirmSheet('Slette data på denne enheten?', 'Inntekter, utgifter, lån, sparing, kontoer og budsjett på denne enheten slettes, og synk kobles fra. Regnearket i Google Sheets røres ikke. Personene beholdes.', 'Slett', () => {
    const old = JSON.stringify(S);
    clearTimeout(syncTimer); S.settings.syncUrl = ''; S.settings.syncToken = '';
    COLLS.forEach(k => S[k] = []); S.settings.budgets = {}; S.settings.giftSplit = {}; S.settings.accounts = [{ id: 'f', name: 'Felleskonto', start: 0, startDate: '', checks: [] }]; S.sample = false;
    S.deleted = {}; buildSnap();  // ingen slettemerker, så en senere tilkobling aldri sletter noe i regnearket
    save(true); render();
    toast('Data på denne enheten er slettet', () => { S = normalize(JSON.parse(old)); buildSnap(); save(true); render(); });
  });
  else if (a === 'addPerson') { const role = d.role, cnt = people().filter(p => p.role === role).length + 1; const id = uid(); S.settings.people.push({ id, name: (role === 'adult' ? 'Voksen ' : 'Barn ') + cnt, role }); save(); render(); setTimeout(() => { const el = document.getElementById('pn_' + id); el?.focus(); el?.select(); }, 30); }
  else if (a === 'acctStart') openAcctSheet(d.id, 'start');
  else if (a === 'acctMove') openForm('transfer', null, { owner: d.id, to: accts().find(x => x.id !== d.id).id, name: '' });
  else if (a === 'acctCheck') openAcctSheet(d.id, 'check');
  else if (a === 'addAcct') { const id = uid(); S.settings.accounts.push({ id, name: 'Ny konto', start: 0, startDate: '', checks: [] }); save(); render(); setTimeout(() => { const el = document.getElementById('an_' + id); el?.focus(); el?.select(); }, 30); }
  else if (a === 'rmAcct') {
    const id = d.id, ac = accts().find(x => x.id === id); if (!ac || id === 'f') return;
    const refs = COLLS.reduce((s,k) => s + S[k].filter(x => x.payer === id || x.to === id || x.payFrom === id || (k === 'transfers' && x.owner === id)).length, 0);
    const doIt = () => { const old = JSON.stringify(S);
      COLLS.forEach(k => S[k].forEach(x => { if (x.payer === id) x.payer = 'f'; if (x.to === id) x.to = 'f'; if (x.payFrom === id) x.payFrom = 'f'; if (k === 'income' && x.to === id) x.to = 'f'; if (k === 'transfers' && x.owner === id) x.owner = 'f'; }));
      S.transfers = S.transfers.filter(t => t.owner !== t.to);
      S.settings.accounts = accts().filter(x => x.id !== id); Object.assign(S, normalize(S)); save(); render();
      toast(`${ac.name} er fjernet`, () => { S = normalize(JSON.parse(old)); save(); render(); }); };
    if (!refs) doIt(); else confirmSheet(`Fjerne ${ac.name}?`, `${refs} oppføringer bruker ${ac.name}. De flyttes til ${accName('f')}.`, 'Fjern', doIt);
  }
  else if (a === 'rmPerson') {
    const id = d.id, p = pById(id); if (!p) return;
    if (p.role === 'adult' && adults().length === 1) { toast('Det må være minst én voksen'); return; }
    const refs = COLLS.reduce((s,k) => s + S[k].filter(x => x.owner === id || x.payer === id || String(x.kid).split(',').includes(id)).length, 0);
    const doIt = () => { const old = JSON.stringify(S);
      COLLS.forEach(k => S[k].forEach(x => { if (x.owner === id) x.owner = 'f'; if (x.payer === id) x.payer = 'f'; if (String(x.kid).split(',').includes(id)) x.kid = x.kid.split(',').filter(k => k !== id).join(','); }));
      S.transfers = S.transfers.filter(t => t.owner !== id); S.settings.people = people().filter(x => x.id !== id); delete S.settings.customShares[id];
      if (ui.scope === id) ui.scope = 'all'; Object.assign(S, normalize(S)); save(); render();
      toast(`${p.name} er fjernet`, () => { S = normalize(JSON.parse(old)); save(); render(); }); };
    if (!refs) doIt(); else confirmSheet(`Fjerne ${p.name}?`, `${refs} oppføringer er knyttet til ${p.name}. De flyttes til Felles, og overføringer fra ${p.name} til felleskontoen slettes.`, 'Fjern', doIt);
  }
  else if (a === 'pull') pull(true);
  else if (a === 'push') push(false);
  else if (a === 'copyScript') navigator.clipboard?.writeText(APPS_SCRIPT).then(() => toast('Koden er kopiert'), () => toast('Marker koden og kopier den manuelt'));
  else if (a === 'export') {
    const blob = new Blob([JSON.stringify(payload(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob); const el = document.createElement('a'); el.href = url; el.download = `familieokonomi-${today()}.json`; document.body.appendChild(el); el.click(); el.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    S.settings.lastBackup = Date.now(); save(true); render();
    toast('Sikkerhetskopi lastet ned');
  }
  else if (a === 'saveAll') {
    const mk = ui.month, dateFor = sv => sv.due ? `${mk}-${pad(workDay(mk, sv.due))}` : mk === curMonth() ? today() : mk + '-25';
    const todo = filt(S.savings).filter(sv => savePlan(sv, mk) > 0 && !S.savingtx.some(t => t.savingId === sv.id && !t.extra && t.date.startsWith(mk)));
    if (!todo.length) { toast('Månedens sparing er allerede registrert'); return; }
    confirmSheet('Registrere sparing?', `Legger inn ${todo.length} innskudd for ${monthName(mk)} med planlagt beløp, trukket fra kontoen som er valgt på hver sparing. Du kan endre hvert enkelt etterpå.`, 'Registrer', () => {
      const added = todo.map(sv => ({ id: uid(), savingId: sv.id, dir: 'in', payer: savFrom(sv), amount: sv.monthly, date: dateFor(sv), name: '' }));
      S.savingtx.push(...added); save(); render();
      toast(`${added.length} innskudd registrert`, () => { const ids = new Set(added.map(x => x.id)); S.savingtx = S.savingtx.filter(t => !ids.has(t.id)); save(); render(); });
    });
    $('#scrim .action button').style.color = 'var(--blue)';
  }
  else if (a === 'copyTransfers') {
    const prev = addMonth(ui.month, -1), src = S.transfers.filter(t => t.date.startsWith(prev) && !t.rep && !t.src); // faste overføringer kommer av seg selv
    if (!src.length) { toast(S.transfers.some(t => t.date.startsWith(prev)) ? 'Overføringene i ' + monthName(prev) + ' er faste og legges inn automatisk' : 'Ingen overføringer i ' + monthName(prev)); return; }
    const added = src.map(t => ({ ...t, id: uid(), date: ui.month + '-' + pad(Math.min(Number(t.date.slice(8)), daysIn(ui.month))) }));
    S.transfers.push(...added); save(); render();
    toast(`${added.length} overføringer kopiert`, () => { const ids = new Set(added.map(x => x.id)); S.transfers = S.transfers.filter(t => !ids.has(t.id)); save(); render(); });
  }
  else if (a === 'payAll') {
    const mk = ui.month, date = mk === curMonth() ? today() : mk + '-20';
    const open = filt(S.loans).filter(l => remaining(l) > 0 && !S.payments.some(p => p.loanId === l.id && !p.extra && p.date.startsWith(mk)));
    const todo = open.filter(l => !l.est), varies = open.length - todo.length; // lån med varierende beløp registreres ett og ett
    if (!todo.length) { toast(varies ? 'Lån med varierende beløp registreres ett og ett' : 'Alle terminer for ' + monthName(mk) + ' er registrert'); return; }
    confirmSheet('Registrere terminer?', `Legger inn ${todo.length} innbetaling${todo.length > 1 ? 'er' : ''} for ${monthName(mk)} med terminbeløpet og anslåtte renter. Du kan endre hver enkelt etterpå.${varies ? ` ${varies} lån med varierende beløp er ikke med, de registrerer du ett og ett.` : ''}`, 'Registrer', () => {
      const added = todo.map(l => ({ id: uid(), loanId: l.id, payer: l.payFrom, date, amount: l.monthly, interest: Math.round(remaining(l) * l.rate / 1200) }));
      S.payments.push(...added); save(); render();
      toast(`${added.length} innbetaling${added.length > 1 ? 'er' : ''} registrert`, () => { const ids = new Set(added.map(x => x.id)); S.payments = S.payments.filter(p => !ids.has(p.id)); save(); render(); });
    });
    $('#scrim .action button').style.color = 'var(--blue)';
  }
});

document.addEventListener('input', e => {
  const id = e.target.id;
  if (id === 'q') { ui.q = e.target.value; const pos = e.target.selectionStart; render(); const q = $('#q'); q.focus(); q.setSelectionRange(pos, pos); return; }
  if (e.target.dataset.pshare) { S.settings.customShares[e.target.dataset.pshare] = n(e.target.value); save(); }
});
document.addEventListener('change', e => {
  const t = e.target, st = S.settings;
  if (t.dataset.aname) { const ac = accts().find(x => x.id === t.dataset.aname); if (ac) { ac.name = t.value.trim() || ac.name; save(); render(); } }
  else if (t.dataset.pname) { const p = pById(t.dataset.pname); if (p) { p.name = t.value.trim() || p.name; save(); render(); } }
  else if (t.dataset.prole) { const p = pById(t.dataset.prole); if (!p) return;
    if (p.role === 'adult' && t.value === 'child' && adults().length === 1) { toast('Det må være minst én voksen'); render(); return; }
    if (t.value === 'child' && S.transfers.some(x => x.owner === p.id)) { toast(`${p.name} har overføringer til felleskontoen. Slett dem først.`); render(); return; }
    p.role = t.value; if (ui.scope === p.id) ui.scope = 'all'; Object.assign(S, normalize(S)); save(); render(); }
  else if (t.dataset.pshare) { render(); }
  else if (t.id === 'setUrl') { st.syncUrl = t.value.trim(); save(true); if (st.syncUrl) setSync('', 'Klar. Trykk Lagre eller Hent.'); }
  else if (t.id === 'setTok') { st.syncToken = t.value; save(true); }
  else if (t.id === 'setAuto') { st.autoSync = t.checked; save(true); }
  else if (t.id === 'impFile' && t.files[0]) {
    const f = t.files[0];
    if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') { f.arrayBuffer().then(impPdf).catch(() => toast('Filen kunne ikke leses')); return; }
    t.files[0].arrayBuffer().then(buf => { let txt; try { txt = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { txt = new TextDecoder('windows-1252').decode(buf); } impSetup(txt); render(); }).catch(() => toast('Filen kunne ikke leses'));
  }
  else if (t.dataset.map) { ui.imp.map[t.dataset.map] = Number(t.value); impBuild(); render(); }
  else if (t.id === 'impNeg') { ui.imp.negExp = t.value === '1'; impBuild(); render(); }
  else if (t.id === 'impHeader') { ui.imp.header = t.checked; impBuild(); render(); }
  else if (t.dataset.impchk != null) { ui.imp.txs[Number(t.dataset.impchk)].on = t.checked; const on = ui.imp.txs.filter(x => x.on); const b = document.querySelector('[data-act=impDo]'); if (b) { b.textContent = `Importer ${on.length} kjøp`; b.disabled = !on.length; } }
  else if (t.dataset.impcat != null) { ui.imp.txs[Number(t.dataset.impcat)].cat = t.value; }
  else if (t.dataset.impwho != null) { ui.imp.txs[Number(t.dataset.impwho)].who = t.value; }
  else if (t.id === 'importFile' && t.files[0]) {
    const old = JSON.stringify(S);
    t.files[0].text().then(txt => {
      const d = JSON.parse(txt); const keep = { syncUrl: st.syncUrl, syncToken: st.syncToken, autoSync: st.autoSync };
      S = normalize({ ...d, settings: { ...d.settings, ...keep }, sample: false }); save(); render();
      toast('Sikkerhetskopi importert', () => { S = normalize(JSON.parse(old)); save(); render(); });
    }).catch(() => toast('Filen kunne ikke leses'));
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') tryClose(); });
window.addEventListener('storage', e => { if (e.key === KEY) { S = load() || S; render(); } });

window.addEventListener('popstate', e => {
  if (histPending) { if (!--histPending) histQueue.splice(0).forEach(f => f()); return; }
  const st = e.state || {}, scrim = $('#scrim');
  if (scrim && !scrim.dataset.closing && !st.sheet) {
    // Tilbake mens et ark er åpent lukker arket. Er noe endret, blir arket stående og spør først.
    if (sheetDirty) { history.pushState({ ...st, sheet: true }, ''); tryClose(); return; }
    closeSheet(true);
  }
  const t = isTab(st.tab) ? st.tab : tabFromHash() || 'oversikt';
  if (t !== ui.tab) goTab(t, false);
});
history.replaceState({ tab: ui.tab }, '', tabUrl(ui.tab));
render();
if (S.settings.syncUrl) pull(false);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.settings.syncUrl && !$('#scrim')) pull(false); });

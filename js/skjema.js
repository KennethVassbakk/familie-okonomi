/* ---------- Skjema ---------- */
const ownerOpts = () => [...adults().map(p => [p.id, p.name]), ['f', 'Felles']];
const SCHEMA = {
  income: { coll: 'income', t: 'inntekt', f: [['name','Navn','text'],['category','Kategori','select',() => INCATS.map(c => [c,c])],['owner','Hvem mottar','owner'],['to','Går inn på','select',() => [['', 'Mottakerens egen konto'], ...accts().map(a => [a.id, a.name])]],['amount','Beløp','money'],['est','Beløpet','select',() => [['','Fast'],['1','Varierer']],it => it.freq === 'm'],['freq','Hvor ofte','select',() => Object.entries(FREQ).map(([k,v]) => [k,v.l])],['date','Dato','date',null,it => it.freq === 'once'],['due','Utbetales dag','day',null,it => it.freq !== 'once' && it.freq !== 'w'],['dueMonth','Utbetales måned','select',() => [['0','Velg'], ...MONTHS.map((m,i) => [String(i + 1), cap(m)])],it => it.freq === 'y' || it.freq === 'q'],['start','Gjelder fra','date',null,it => it.freq !== 'once'],['end','Gjelder til','date',null,it => it.freq !== 'once'],['change','Endringen gjelder','select',() => [['split','Fra denne måneden'],['all','Hele perioden']],it => !!it._edit && it.freq !== 'once']] },
  fixed: { coll: 'fixed', t: 'fast utgift', f: [['name','Navn','text'],['amount','Beløp','money'],['est','Beløpet','select',() => [['','Fast'],['1','Varierer']]],['freq','Hvor ofte','select',() => Object.entries(FREQ).filter(([k]) => k !== 'once').map(([k,v]) => [k,v.l])],['category','Kategori','select',() => CATS.map(c => [c,c])],['owner','Gjelder','owner'],['payer','Betales fra','payer',null,it => it.owner === 'f'],['kid','Gjelder barn','kids'],['start','Gjelder fra','date'],['end','Gjelder til','date'],['change','Endringen gjelder','select',() => [['split','Fra denne måneden'],['all','Hele perioden']],it => !!it._edit],['due','Forfallsdag','day'],['dueMonth','Forfallsmåned','select',() => [['0','Velg'], ...MONTHS.map((m,i) => [String(i + 1), cap(m)])],it => it.freq === 'y' || it.freq === 'q']] },
  expense: { coll: 'expenses', t: 'kjøp', nt: 1, f: [['amount','Beløp','money'],['name','Hva','text'],['date','Dato','date'],['bill','Status','select',() => [['','Betalt kjøp'],['open','Regning, ikke betalt'],['paid','Regning, betalt']]],['category','Kategori','select',() => CATS.map(c => [c,c])],['owner','Gjelder','owner'],['payer','Betalt fra','payer',null,it => it.owner === 'f'],['kid','Gjelder barn','kids']] },
  loan: { coll: 'loans', t: 'lån', nt: 1, f: [['kind','Slags lån','select',() => [['bank','Banklån'],['private','Privat lån']]],['dir','Retning','select',() => [['owe','Vi har lånt'],['lent','Vi har lånt ut']],it => it.kind === 'private'],['name','Navn','text'],['type','Type','select',() => LOANTYPES.map(c => [c,c]),it => it.kind !== 'private'],['lender','Långiver / person','text'],['owner','Hvem','owner'],['balance','Gjenstår nå','money'],['original','Opprinnelig lån','money'],['rate','Rente %','pct'],['monthly','Per mnd','money'],['est','Beløpet','select',() => [['','Fast'],['1','Varierer']],it => !isLent(it)],['payFrom','Trekkes fra','payer',null,it => !(it.kind === 'private' && it.dir === 'lent')],['start','Første betaling','date',null,it => !(it.kind === 'private' && it.dir === 'lent')],['due','Forfallsdag','day',null,it => !(it.kind === 'private' && it.dir === 'lent')]] },
  payment: { coll: 'payments', t: 'innbetaling', f: [['loanId','Lån','select',() => S.loans.map(l => [l.id, l.name + (isLent(l) ? ' (utlån)' : '')])],['extra','Slags','select',() => [['','Terminbetaling'],['1','Ekstra nedbetaling']]],['payer','Betalt av','payer'],['date','Dato','date'],['amount','Innbetalt','money'],['interest','Hvorav renter','money']] },
  saving: { coll: 'savings', t: 'sparing', nt: 2, f: [['name','Navn','text'],['type','Type','select',() => SAVETYPES.map(c => [c,c])],['owner','Hvem eier','ownerall'],['kid','Øremerket barn','kids',null,it => !isChild(it.owner)],['balance','Saldo nå','money'],['monthly','Planlagt per mnd','money'],['payFrom','Trekkes fra','payer'],['due','Trekkes dag','day'],['start','Gjelder fra','date'],['end','Gjelder til','date'],['goal','Sparemål','money'],['goalDate','Mål innen','date']] },
  savingtx: { coll: 'savingtx', t: 'innskudd', nt: 1, nameOpt: 1, f: [['savingId','Konto','select',() => S.savings.map(sv => [sv.id, sv.name])],['dir','Type','select',() => [['in','Innskudd'],['out','Uttak']]],['extra','Slags','select',() => [['','Fast innskudd'],['1','Ekstra innskudd']],it => it.dir !== 'out'],['payer','Fra','payerx',null,it => it.dir !== 'out'],['amount','Beløp','money'],['date','Dato','date'],['name','Notat','text']] },
  asset: { coll: 'assets', t: 'eiendel', f: [['name','Navn','text'],['type','Type','select',() => ASSETTYPES.map(c => [c,c])],['owner','Hvem eier','ownerall'],['value','Verdi nå','money'],['updated','Verdsatt','date']] },
  transfer: { coll: 'transfers', t: 'overføring', nameOpt: 1, f: [['owner','Fra','from'],['to','Til','acct',null,() => accts().length > 1],['amount','Beløp','money'],['date','Dato','date'],['rep','Gjentas','select',() => [['','Nei'],['m','Hver måned'],['q','Hvert kvartal'],['y','Hvert år']],it => !it.src],['end','Gjentas til','date',null,it => !!it.rep && !it.src],['name','Notat','text']] }
};
const DEFAULTS = {
  income: () => ({ owner: ui.scope === 'all' ? (me() || adults()[0].id) : ui.scope, category: 'Lønn', freq: 'm', date: today() }),
  fixed: () => ({ owner: ui.scope === 'all' ? 'f' : ui.scope, payer: 'f', freq: 'm', category: 'Bolig', kid: '' }),
  saving: () => ({ owner: ui.scope === 'all' ? 'f' : ui.scope, payFrom: isAdult(ui.scope) ? ui.scope : 'f', type: 'Sparekonto', kid: '', goalDate: '' }),
  savingtx: () => { const sv = S.savings[0]; return { savingId: sv?.id || '', dir: 'in', payer: sv ? savFrom(sv) : 'f', amount: sv?.monthly || '', date: ui.month === curMonth() ? today() : ui.month + '-25', name: '' }; },
  asset: () => ({ owner: ui.scope === 'all' ? 'f' : ui.scope, type: 'Bolig', updated: today() }),
  transfer: () => ({ owner: isAdult(ui.scope) ? ui.scope : (me() || adults()[0].id), to: 'f', date: ui.month === curMonth() ? today() : ui.month + '-25', name: '' }),
  expense: () => ({ owner: ui.scope === 'all' ? 'f' : ui.scope, date: ui.month === curMonth() ? today() : ui.month + '-01', category: 'Mat', kid: '', payer: 'f' }),
  loan: () => ({ owner: ui.scope === 'all' ? 'f' : ui.scope, payFrom: isAdult(ui.scope) ? ui.scope : 'f', type: 'Boliglån', kind: ui.tab === 'lan' && ui.loanKind === 'private' ? 'private' : 'bank', dir: 'owe', rate: 0 }),
  payment: () => { const l = S.loans.find(x => !isLent(x)) || S.loans[0]; return { loanId: l?.id || '', payer: l ? l.payFrom : 'f', date: today(), amount: (l && loanEst(l)) || '', interest: l ? Math.round(remaining(l) * l.rate / 1200) : '' }; }
};
let sheetState = null;

function openSheet(html) {
  const root = $('#sheetroot');
  histDo(() => { if (!history.state?.sheet) history.pushState({ ...history.state, sheet: true }, ''); });
  root.innerHTML = `<div class="scrim" id="scrim"><div class="sheet" role="dialog" aria-modal="true">${html}</div></div>`;
  requestAnimationFrame(() => $('#scrim')?.classList.add('show'));
  sheetDirty = false;
  const sh = root.querySelector('.sheet');
  sh.addEventListener('input', () => { sheetDirty = true; });
  $('#scrim').addEventListener('click', e => { if (e.target.id === 'scrim') tryClose(); });
  let y0 = null, dy = 0;
  sh.addEventListener('touchstart', e => { if (e.target.closest('.grab,.shead') && !e.target.closest('button')) { y0 = e.touches[0].clientY; dy = 0; sh.classList.add('drag'); } }, { passive: true });
  sh.addEventListener('touchmove', e => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); sh.style.transform = `translateY(${dy}px)`; }, { passive: true });
  sh.addEventListener('touchend', () => { if (y0 === null) return; sh.classList.remove('drag'); sh.style.transform = ''; y0 = null; if (dy > 110) tryClose(); });
  setTimeout(() => root.querySelector('[autofocus]')?.focus({ preventScroll: true }), 60);
}
let sheetDirty = false;
function tryClose() {
  const sh = document.querySelector('#scrim .sheet'); if (!sh) return;
  if (!sheetDirty) return closeSheet();
  if (sh.querySelector('.discard')) return;
  sh.insertAdjacentHTML('afterbegin', '<div class="discard" role="alert"><span>Forkaste endringene?</span><div><button class="link" data-act="discardNo">Fortsett</button><button class="link" data-act="discardYes" style="color:var(--red)">Forkast</button></div></div>');
  sh.scrollTo({ top: 0, behavior: 'smooth' });
}
function closeSheet(fromHistory) {
  const s = $('#scrim'); if (!s || s.dataset.closing) return; s.dataset.closing = 1;
  if (!fromHistory && history.state?.sheet) histBack();
  s.classList.remove('show'); setTimeout(() => { $('#sheetroot').innerHTML = ''; sheetState = null; }, 200); }

function openForm(type, id, pre) {
  if (type === 'payment' && !S.loans.length) { toast('Legg inn et lån først'); return; }
  if (type === 'savingtx' && !S.savings.length) { toast('Legg inn en sparekonto først'); return; }
  const sc = SCHEMA[type]; const item = id ? S[sc.coll].find(x => x.id === id) : null;
  const v = item ? { ...item, _edit: (type === 'fixed' || type === 'income') ? 1 : undefined, change: 'split' } : { ...DEFAULTS[type](), ...(pre || {}) };
  sheetState = { type, id, v };
  const fields = sc.f.map(([k, label, kind, opts, show], i) => {
    const hide = show && !show(v) ? ' hidden' : '';
    const auto = i === 0 && !item ? ' autofocus' : '';
    const val = v[k] ?? '';
    const AP = adults().map(p => [p.id, p.name]);
    const segs = { owner: ownerOpts(), ownerall: [...AP, ['f', 'Felles'], ...children().map(p => [p.id, p.name])], payer: payerOpts(), from: accts().length > 1 ? payerOpts() : AP, person: AP, payerx: [...payerOpts(), ['x', 'Gave']], acct: accts().map(a => [a.id, a.name]) };
    if (segs[kind] && (segs[kind].length > 4 || segs[kind].reduce((s,[,l]) => s + l.length, 0) > 30 || segs[kind].some(([,l]) => l.length > 12))) return `<div class="fld"${hide} data-k="${k}"><label for="f_${k}">${label}</label><select id="f_${k}" name="${k}">${segs[kind].map(([o,l]) => `<option value="${esc(o)}" ${String(val) === String(o) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`;
    if (segs[kind]) return `<div class="fld"${hide} data-k="${k}" style="display:${hide ? 'none' : 'flex'};flex-direction:column;align-items:stretch;gap:0;padding-top:8px">${kind !== 'owner' ? `<span class="small muted" style="padding-top:2px">${label}</span>` : ''}<div class="seg" role="group" aria-label="${label}">${segs[kind].map(([o,l]) => `<button type="button" data-own="${o}" data-key="${k}" aria-pressed="${val === o}">${esc(l)}</button>`).join('')}</div></div>`;
    if (kind === 'kids') { // avkrysning for ett, flere eller alle barn
      if (!children().length) return '';
      const on = kidList(val);
      return `<div class="fld kidfld"${hide} data-k="${k}"><span class="lbl">${label}</span><div class="kidchips">${children().map(p => `<label class="kidchk"><input type="checkbox" data-kidbox value="${esc(p.id)}" ${on.includes(p.id) ? 'checked' : ''}><span>${esc(p.name)}</span></label>`).join('')}</div></div>`; }
    if (kind === 'select') return `<div class="fld"${hide} data-k="${k}"><label for="f_${k}">${label}</label><select id="f_${k}" name="${k}"${auto}>${opts().map(([o,l]) => `<option value="${esc(o)}" ${String(val) === String(o) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`;
    const attrs = kind === 'money' ? 'inputmode="decimal" data-money placeholder="0 kr"' : kind === 'pct' ? 'inputmode="decimal" placeholder="0,0"' : kind === 'day' ? 'inputmode="numeric" placeholder="Valgfritt, 1–31"' : kind === 'date' ? 'type="date"' : `type="text" autocomplete="off" placeholder="${k === 'name' && !sc.nameOpt ? 'Påkrevd' : 'Valgfritt'}"`;
    const shown = kind === 'money' && val !== '' && val !== 0 ? Number(val).toLocaleString('nb-NO', { maximumFractionDigits: 2 }) : kind === 'money' && val === 0 ? '' : kind === 'pct' && val !== '' ? String(val).replace('.', ',') : kind === 'day' ? (val || '') : val;
    return `<div class="fld"${hide} data-k="${k}"><label for="f_${k}">${label}</label><input id="f_${k}" name="${k}" ${attrs} value="${esc(shown)}"${auto}></div>`;
  }).join('');
  openSheet(`<div class="grab"></div><form id="frm" novalidate>
    <div class="shead"><button type="button" data-act="close">Avbryt</button><h3>${type === 'expense' && v.bill ? (item ? 'Endre regning' : 'Ny regning') : `${item ? 'Endre' : sc.nt === 2 ? 'Ny' : sc.nt ? 'Nytt' : 'Ny'} ${sc.t}`}</h3><button class="sv" type="submit">${item ? 'Lagre' : 'Legg til'}</button></div>
    <div class="form">${fields}</div><div class="err" id="ferr"></div>
    ${type === 'transfer' ? '<p class="fhint">Fra en voksen til en felleskonto teller som bidrag. Mellom to felleskontoer flyttes bare pengene, og det teller ikke som bidrag.</p>' : ''}
    ${type === 'transfer' ? `<p class="fhint">${sheetState.v.src ? 'Denne er lagt inn automatisk fra en fast overføring. Endringer her gjelder bare denne måneden. Slett den hvis den ikke ble gjort denne måneden.' : 'En fast overføring legges inn automatisk på samme dato hver måned, hvert kvartal eller hvert år, til og med «Gjentas til» hvis den er satt. Velg «Nei» for å stoppe den. Overføringer som allerede er lagt inn, blir stående, og skrur du den på igjen, starter den fra inneværende måned.'}</p>` : ''}
    ${type === 'income' ? '<p class="fhint">«Går inn på» styrer om inntekten regnes som personlig eller felles. Barnebidrag og barnetrygd som går rett inn på en felleskonto, regnes som felles og påvirker ikke andelen etter inntekt.</p>' : ''}
    ${(type === 'fixed' || type === 'income') ? `<p class="fhint">«Gjelder fra/til» er valgfritt. Sett «til» når noe sies opp, så stemmer historikken.${item ? ' Endrer du beløpet med «Fra og med denne måneden», avsluttes den gamle raden og en ny starter, slik at tidligere måneder beholder det gamle beløpet.' : ''}</p>` : ''}
    ${type === 'fixed' ? '<p class="fhint">Varierer beløpet, for eksempel kommunale avgifter eller strøm, velger du «Varierer» og skriver et omtrentlig beløp. Når du haker av regningen, fyller du inn det som faktisk ble betalt. Etter hvert brukes snittet av de tre siste som anslag.</p>' : ''}
    ${type === 'income' ? '<p class="fhint">«Utbetales dag» er dagen i måneden pengene kommer, for eksempel 20. Faller den på en lørdag eller søndag, regnes fredagen før. Uten dag regnes den som utbetalt den 1. Varierer beløpet, for eksempel med overtid eller timelønn, velger du «Varierer» og skriver et omtrentlig beløp. Under Inntekt registrerer du hva som faktisk kom inn, og anslaget blir snittet av de tre siste.</p>' : ''}
    ${type === 'expense' ? '<p class="fhint">En regning som ikke er betalt, vises under «Regninger» på oversikten på datoen den forfaller. Der haker du den av når den er betalt. Datoen kan være frem i tid.</p>' : ''}
    ${type === 'fixed' ? '<p class="fhint">Med forfallsdag vises regningen under «Regninger» på oversikten, der dere kan hake den av når den er betalt.</p>' : ''}
    ${type === 'loan' && item ? '<p class="fhint">Endrer du renten, lagres endringen i lånets rentehistorikk.</p>' : ''}
    ${type === 'loan' ? '<p class="fhint">Varierer terminbeløpet, for eksempel på et boliglån med flytende rente, velger du «Varierer» og skriver et omtrentlig beløp. Når du haker av terminen, fyller du inn det som faktisk ble trukket. Etter hvert brukes snittet av de tre siste månedene som anslag.</p>' : ''}
    ${type === 'loan' ? '<p class="fhint">«Gjenstår nå» er utgangspunktet. Avdrag du registrerer som innbetalinger, trekkes fra. For private lån uten rente setter du renten til 0.</p>' : ''}
    ${type === 'savingtx' ? '<p class="fhint">«Gave» brukes for penger fra besteforeldre og andre. Skriv gjerne hvem i notatet. Gaver øker saldoen, men trekkes ikke fra husholdningens budsjett og regnes ikke som bidrag.</p>' : ''}
    ${type === 'saving' ? '<p class="fhint">«Trekkes fra» er kontoen den faste sparingen betales fra: en voksens egen konto eller en felleskonto. Med «Trekkes dag» vises sparingen under Regninger på oversikten, og du haker den av når den er trukket. «Gjelder fra/til» begrenser hvilke måneder den faste sparingen gjelder.</p>' : ''}
    ${type === 'saving' ? '<p class="fhint">Sparemål og dato er valgfrie. Velg et barn hvis kontoen er barnets. Med et mål viser siden når dere når det i dagens tempo.</p>' : ''}
    ${type === 'payment' ? '<p class="fhint">Avdraget (innbetalt minus renter) trekkes fra restgjelden. Rentene er fylt inn som et anslag, så sjekk mot banken.</p>' : ''}
    ${item && (item.by || item.eb) ? `<p class="fhint">${[item.by && byName(item.by) ? 'Lagt inn av ' + esc(byName(item.by)) : '', item.eb && item.eb !== item.by && byName(item.eb) ? 'sist endret av ' + esc(byName(item.eb)) : ''].filter(Boolean).join(', ').replace(/^s/, 'S')}.</p>` : ''}
    ${item ? `<button type="button" class="btn danger full" data-act="delete">Slett ${sc.t}</button>` : ''}
  </form>`);
  const frm = $('#frm');
  frm.addEventListener('submit', e => { e.preventDefault(); submitForm(); });
  frm.querySelectorAll('[data-money]').forEach(el => el.addEventListener('blur', () => { if (el.value.trim()) { const v = n(el.value); el.value = v ? v.toLocaleString('nb-NO', { maximumFractionDigits: 2 }) : ''; } }));
  frm.addEventListener('change', e => {
    if (e.target.name) { sheetState.v[e.target.name] = e.target.value; refreshVis(); }
    if (e.target.name === 'savingId' && !sheetState.id) { const sv = S.savings.find(x => x.id === e.target.value); if (sv) { if (sv.monthly) $('#f_amount').value = sv.monthly; sheetState.v.payer = savFrom(sv); const ps = $('#f_payer'); if (ps) ps.value = sheetState.v.payer; frm.querySelectorAll('[data-key=payer]').forEach(b => b.setAttribute('aria-pressed', b.dataset.own === sheetState.v.payer)); } }
    if (e.target.name === 'loanId' && !sheetState.id) { const l = S.loans.find(x => x.id === e.target.value); if (l) { $('#f_amount').value = loanEst(l) ? loanEst(l).toLocaleString('nb-NO') : ''; $('#f_interest').value = Math.round(remaining(l) * l.rate / 1200); sheetState.v.payer = l.payFrom; const ps = $('#f_payer'); if (ps) ps.value = l.payFrom; frm.querySelectorAll('[data-key=payer]').forEach(b => b.setAttribute('aria-pressed', b.dataset.own === sheetState.v.payer)); } }
  });
}
function refreshVis() {
  const frm = $('#frm'); if (!frm || !sheetState?.type) return;
  SCHEMA[sheetState.type].f.forEach(([k,,,,show]) => { if (!show) return; const el = frm.querySelector(`[data-k=${k}]`); if (!el) return; const on = show(sheetState.v); el.hidden = !on; if (el.style.display) el.style.display = on ? 'flex' : 'none'; });
}
function submitForm() {
  const { type, id, v } = sheetState; const sc = SCHEMA[type]; const out = { ...v };
  for (const [k,,kind] of sc.f) {
    if (['owner','ownerall','payer','person','payerx','acct','from'].includes(kind)) { const el = document.getElementById('f_' + k); if (el) out[k] = el.value; continue; }
    if (kind === 'kids') { const fld = document.querySelector(`#frm [data-k=${k}]`); if (!fld) continue;
      const ch = [...fld.querySelectorAll('[data-kidbox]:checked')].map(x => x.value);
      out[k] = fld.hidden ? '' : ch.length > 1 && ch.length === children().length ? 'both' : ch.join(','); continue; }
    const el = document.getElementById('f_' + k); if (!el) continue;
    out[k] = kind === 'money' || kind === 'pct' || kind === 'day' ? n(el.value) : el.value.trim();
  }
  const err = m => { $('#ferr').textContent = m; };
  if (!sc.nameOpt && 'name' in out && sc.f.some(f => f[0] === 'name') && !out.name) return err('Skriv inn et navn.');
  if ((type === 'fixed' || type === 'loan') && out.due && (out.due < 1 || out.due > 31)) return err('Forfallsdag må være mellom 1 og 31.');
  if (type === 'asset' && out.value <= 0) return err('Skriv inn verdien.');
  if (type !== 'saving' && type !== 'asset' && (type === 'loan' ? out.balance <= 0 : out.amount <= 0)) return err(type === 'loan' ? 'Skriv inn hvor mye som gjenstår.' : 'Skriv inn et beløp over 0.');
  if (type === 'transfer' && out.owner === out.to) return err('Velg to forskjellige kontoer.');
  if (type === 'payment' && out.interest > out.amount) return err('Rentene kan ikke være større enn innbetalingen.');
  if (type === 'expense' && !out.date) return err('Velg en dato.');
  const coll = S[sc.coll];
  if ((type === 'fixed' || type === 'income') && out.start && out.end && out.end < out.start) return err('«Gjelder til» må være etter «Gjelder fra».');
  if (type === 'transfer') { const old = id ? coll.find(x => x.id === id) : null;
    if (out.rep && old && !old.rep) out.repFrom = curMonth();   // skrudd på igjen: ikke fyll inn måneder i mellom
    if (!out.rep) out.end = ''; }
  const mode = out.change; delete out.change; delete out._edit;
  if (id && (type === 'fixed' || type === 'income') && mode === 'split') {
    const old = coll.find(x => x.id === id), cm = curMonth();
    const changed = ['amount','freq','payer','owner','to','category'].some(k => k in out && String(out[k]) !== String(old[k]));
    if (changed && old.freq !== 'once' && (!old.start || old.start.slice(0,7) < cm)) {
      const prevEnd = addMonth(cm, -1) + '-' + pad(daysIn(addMonth(cm, -1)));
      const i = coll.indexOf(old); coll[i] = { ...old, end: prevEnd };
      coll.push({ ...old, ...out, id: uid(), start: cm + '-01', paid: [] });
      Object.assign(S, normalize(S)); save(); closeSheet(); render();
      toast(`Nytt beløp gjelder fra ${monthName(cm)}`, () => { const nw = coll.pop(); coll[coll.findIndex(x => x.id === id)] = old; Object.assign(S, normalize(S)); save(); render(); });
      return;
    }
  }
  if (id) { const i = coll.findIndex(x => x.id === id), old = coll[i];
    if (type === 'loan' && old.rate !== out.rate) out.rates = [...(old.rates || []), { date: today(), from: old.rate, to: out.rate }];
    if (type === 'asset' && old.value !== out.value && out.updated === old.updated) out.updated = today();
    coll[i] = { ...old, ...out }; }
  else coll.push({ ...out, id: uid() });
  Object.assign(S, normalize(S)); S.sample = S.sample && true;
  save(); closeSheet(); render();
  toast(id ? 'Endringen er lagret' : `${cap(sc.t)} lagt til`);
  if (type === 'expense' && !id) ui.month = out.date.slice(0,7);
}

const kidAccounts = kid => S.savings.filter(x => x.owner === kid || kidList(x.kid).includes(kid));
function openSplit(kid) {
  const KS = children(); if (!KS.length) { toast('Legg til et barn under Innstillinger først'); return; }
  kid = kid && isChild(kid) ? kid : (sheetState?.split?.kid || KS[0].id);
  const accs = kidAccounts(kid), mem = S.settings.giftSplit[kid] || {}, st = sheetState?.split || {};
  const AP = adults().map(p => [p.id, p.name]), payers = [['x','Gave'], ...payerOpts()];
  openSheet(`<div class="grab"></div><form id="sfrm" novalidate><div class="shead"><button type="button" data-act="close">Avbryt</button><h3>Fordel penger</h3><button class="sv" type="submit">Lagre</button></div>
    <div class="form">
      <div class="fld"><label for="sp_kid">Til</label><select id="sp_kid">${KS.map(p => `<option value="${esc(p.id)}" ${p.id === kid ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
      <div class="fld"><label for="sp_tot">Totalbeløp</label><input id="sp_tot" inputmode="decimal" data-money placeholder="0 kr" value="${st.tot ? NF.format(st.tot) : ''}" autofocus></div>
      <div class="fld"><label for="sp_from">Fra</label><select id="sp_from">${payers.map(([o,l]) => `<option value="${esc(o)}" ${(st.from || 'x') === o ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
      <div class="fld"><label for="sp_note">Notat</label><input id="sp_note" placeholder="F.eks. bursdag fra mormor" value="${esc(st.note || '')}" autocomplete="off"></div>
      <div class="fld"><label for="sp_date">Dato</label><input id="sp_date" type="date" value="${esc(st.date || today())}"></div>
    </div>
    <div class="lh" style="margin-top:0"><span>Fordeling</span><span id="sp_left" class="num"></span></div>
    ${accs.length ? `<div class="form">${accs.map(x => `<div class="fld"><label for="sa_${esc(x.id)}" style="width:auto;flex:1;display:grid"><span>${esc(x.name)}</span><small class="muted">${esc(x.type)}${mem[x.id] ? ` · vanligvis ${Math.round(mem[x.id])} %` : ''}</small></label><input id="sa_${esc(x.id)}" data-sa="${esc(x.id)}" inputmode="decimal" data-money placeholder="0 kr" style="flex:none;width:8.5em"></div>`).join('')}</div>
      <div style="display:flex;gap:16px;flex-wrap:wrap;margin:-8px 4px 10px">${Object.keys(mem).length ? '<button type="button" class="link" data-act="spLast">Som sist</button>' : ''}<button type="button" class="link" data-act="spEven">Fordel likt</button></div>`
      : `<div class="card"><div class="empty">${esc(ownerName(kid))} har ingen sparekontoer ennå.<br><button type="button" class="link" data-act="spNewAcc">Legg til sparekonto</button></div></div>`}
    <div class="err" id="sperr"></div>
    <p class="fhint">Lagres som ett innskudd per konto. Fordelingen huskes og foreslås neste gang. Gaver trekkes ikke fra husholdningens budsjett.</p></form>`);
  sheetState = { split: { kid, accs: accs.map(x => x.id) } };
  const frm = $('#sfrm'), tot = () => n($('#sp_tot').value), vals = () => accs.map(x => n(document.getElementById('sa_' + x.id).value));
  const upd = () => { const t = tot(), sum = vals().reduce((a,b) => a + b, 0), left = t - sum; const el = $('#sp_left'); if (!el) return;
    el.textContent = !t ? `Fordelt ${kr(sum)}` : Math.abs(left) < .5 ? 'Alt er fordelt' : left > 0 ? `${kr(left)} igjen` : `${kr(-left)} for mye`; el.className = 'num' + (t && left < -.5 ? ' over' : ''); };
  const fill = pcts => { const t = tot(); if (!t) { $('#sperr').textContent = 'Skriv inn totalbeløpet først.'; return; } let used = 0; accs.forEach((x,i) => { const v = i === accs.length - 1 ? t - used : Math.round(t * (pcts[x.id] || 0) / 100); used += v; document.getElementById('sa_' + x.id).value = v ? NF.format(v) : ''; }); $('#sperr').textContent = ''; upd(); };
  sheetState.split.fillEven = () => fill(Object.fromEntries(accs.map(x => [x.id, 100 / accs.length])));
  sheetState.split.fillLast = () => { const tm = accs.reduce((s,x) => s + (mem[x.id] || 0), 0) || 1; fill(Object.fromEntries(accs.map(x => [x.id, (mem[x.id] || 0) / tm * 100]))); };
  frm.addEventListener('input', upd);
  frm.querySelectorAll('[data-money]').forEach(el => el.addEventListener('blur', () => { if (el.value.trim()) { const v = n(el.value); el.value = v ? v.toLocaleString('nb-NO', { maximumFractionDigits: 2 }) : ''; } upd(); }));
  $('#sp_tot').addEventListener('change', () => { if (Object.keys(mem).length && vals().every(v => !v)) sheetState.split.fillLast(); });
  $('#sp_kid').addEventListener('change', e => { sheetState.split = { tot: tot(), from: $('#sp_from').value, note: $('#sp_note').value, date: $('#sp_date').value }; openSplit(e.target.value); });
  frm.addEventListener('submit', e => { e.preventDefault();
    const t = tot(), vs = vals(), sum = vs.reduce((a,b) => a + b, 0);
    if (!accs.length) return; if (!sum) { $('#sperr').textContent = 'Fordel beløpet på minst én konto.'; return; }
    if (t && Math.abs(t - sum) >= .5) { $('#sperr').textContent = `Fordelingen (${kr(sum)}) må bli lik totalbeløpet (${kr(t)}).`; return; }
    const from = $('#sp_from').value, note = $('#sp_note').value.trim(), date = $('#sp_date').value || today(), grp = uid();
    const added = accs.map((x,i) => vs[i] > 0 ? { id: uid(), savingId: x.id, dir: 'in', payer: from, amount: vs[i], date, name: note, group: grp } : null).filter(Boolean);
    S.settings.giftSplit[kid] = Object.fromEntries(accs.map((x,i) => [x.id, vs[i] / sum * 100]));
    S.savingtx.push(...added); save(); closeSheet(); render();
    toast(`${kr(sum)} fordelt på ${added.length} ${added.length === 1 ? 'konto' : 'kontoer'}`, () => { const ids = new Set(added.map(x => x.id)); S.savingtx = S.savingtx.filter(t => !ids.has(t.id)); save(); render(); });
  });
  upd();
}
function chooser() {
  const reg = [['expense','Kjøp','forbruk'],['bill','Regning som skal betales','faste'],['xinc','Ekstra inntekt','inntekt'],['xsav','Ekstra innskudd på sparing','sparing'],['xpay','Ekstra nedbetaling på lån','lan'],['transfer','Overføring','bidrag'],['payment','Innbetaling på lån','lan'],['savingtx','Innskudd på sparing','sparing'],['split','Gave til barn, fordelt på kontoer','sparing']];
  const nw = [['fixed','Fast utgift','faste'],['income','Inntekt','inntekt'],['loan','Lån','lan'],['saving','Sparekonto eller sparemål','sparing'],['asset','Eiendel','formue']];
  const b = ([t,l,ic]) => `<button data-add="${t}"><span style="color:var(--blue);width:24px;display:grid">${I[ic]}</span>${l}</button>`;
  openSheet(`<div class="grab"></div><div class="shead"><span></span><h3>Legg til</h3><button type="button" class="sv" data-act="close">Ferdig</button></div>
    <div class="lh" style="margin-top:4px"><span>Registrer</span></div><div class="action">${reg.map(b).join('')}</div>
    <div class="lh"><span>Nytt i oversikten</span></div><div class="action">${nw.map(b).join('')}</div>
    <div class="action" style="margin-top:14px"><button data-tab="import"><span style="color:var(--blue);width:24px;display:grid">${I.import}</span>Importer fra bank</button></div>`);
}
// Avhaking av en fast utgift med varierende beløp: spør hva som faktisk ble betalt
function openActual(f, mk) {
  const est = f.actual[mk] ?? fixEst(f);
  openSheet(`<div class="grab"></div><form id="actfrm" novalidate><div class="shead"><button type="button" data-act="close">Avbryt</button><h3>${esc(f.name)}</h3><button class="sv" type="submit">${f.paid ? 'Betalt' : 'Lagre'}</button></div>
    <div class="form"><div class="fld"><label for="f_actual">${esc(cap(monthName(mk)))}</label><input id="f_actual" inputmode="decimal" data-money placeholder="0 kr" value="${est ? est.toLocaleString('nb-NO') : ''}"></div></div><div class="err" id="ferr"></div>
    <p class="fhint">Skriv inn beløpet som faktisk ble ${f.paid ? 'betalt' : 'utbetalt'}. ${est ? `Anslaget på ${kr(est)} er ${Object.keys(f.actual).length ? 'snittet av de siste regningene' : 'beløpet du har lagt inn'}.` : ''}</p></form>`);
  sheetState = { actual: f.id };
  setTimeout(() => { const a = $('#f_actual'); if (a) { a.focus({ preventScroll: true }); a.select(); } }, 120);
  $('#actfrm').addEventListener('submit', e => { e.preventDefault();
    const v = n($('#f_actual').value); if (!(v > 0)) { $('#ferr').textContent = 'Skriv inn et beløp over 0.'; return; }
    const before = { actual: { ...f.actual }, paid: f.paid ? [...f.paid] : null };
    f.actual = { ...f.actual, [mk]: v }; if (f.paid) f.paid = [...f.paid.filter(m => m !== mk), mk]; save(); closeSheet(); render();
    toast(`${f.name}: ${kr(v)} ${f.paid ? 'betalt' : 'registrert'}`, () => { f.actual = before.actual; if (before.paid) f.paid = before.paid; save(); render(); }); });
}
function confirmSheet(title, text, btn, fn) {
  openSheet(`<div class="grab"></div><div class="shead"><span></span><h3>${esc(title)}</h3><span></span></div>
    <p style="text-align:center;margin:4px 8px 18px">${esc(text)}</p>
    <div class="action"><button class="btn full" data-act="confirmYes" style="color:var(--red);justify-content:center;font-weight:600">${esc(btn)}</button><button class="btn full" data-act="close" style="justify-content:center">Avbryt</button></div>`);
  sheetState = { confirm: fn };
}

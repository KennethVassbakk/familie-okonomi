/* ---------- Data ---------- */
function normalize(d) {
  d = d && typeof d === 'object' ? d : {};
  const s = d.settings || {};
  const out = {
    sample: !!d.sample, updatedAt: n(d.updatedAt),
    deleted: (() => { const x = d.deleted || d.settings?._deleted; return x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k,v]) => [k, n(v)])) : {}; })(),
    settings: {
      people: (() => {
        let ps = Array.isArray(s.people) && s.people.length ? s.people.map(p => ({ id: String(p.id || uid()), name: String(p.name || 'Person'), role: p.role === 'child' ? 'child' : 'adult' }))
          : [{ id: 'a', name: s.names?.a || 'Voksen 1', role: 'adult' }, { id: 'b', name: s.names?.b || 'Voksen 2', role: 'adult' },
             ...(Array.isArray(s.kids) && s.kids.length ? s.kids : ['Barn 1','Barn 2']).map((k,i) => ({ id: 'k' + i, name: String(k), role: 'child' }))];
        if (!ps.some(p => p.role === 'adult')) ps.unshift({ id: 'a', name: 'Voksen 1', role: 'adult' });
        return ps;
      })(),
      accounts: (() => { let as = Array.isArray(s.accounts) ? s.accounts.map(a => ({ id: String(a.id || uid()), name: String(a.name || 'Konto'), start: n(a.start), startDate: a.startDate ? String(a.startDate).slice(0,10) : '', checks: (Array.isArray(a.checks) ? a.checks : []).map(c => ({ date: String(c.date || ''), actual: n(c.actual), diff: n(c.diff) })) })) : [];
        if (!as.some(a => a.id === 'f')) as.unshift({ id: 'f', name: 'Felleskonto', start: 0, startDate: '', checks: [] }); return as; })(),
      split: ['equal','income','custom'].includes(s.split) ? s.split : 'equal',
      customShares: s.customShares && typeof s.customShares === 'object' ? Object.fromEntries(Object.entries(s.customShares).map(([k,v]) => [k, n(v)])) : { a: s.customA == null ? 50 : n(s.customA), b: s.customA == null ? 50 : 100 - n(s.customA) },
      syncUrl: s.syncUrl || '', syncToken: s.syncToken || '', autoSync: s.autoSync !== false,
      budgets: Object.fromEntries(Object.entries(s.budgets && typeof s.budgets === 'object' ? s.budgets : {}).map(([k,v]) => [k, n(v)]).filter(([,v]) => v > 0)),
      _u: n(s._u), rules: s.rules && typeof s.rules === 'object' ? s.rules : {}, giftSplit: s.giftSplit && typeof s.giftSplit === 'object' ? s.giftSplit : {}, lastBackup: n(s.lastBackup)
    }
  };
  const arr = (k, f) => out[k] = (Array.isArray(d[k]) ? d[k] : []).map(r => { const o = f(r); if (r?.by) o.by = String(r.by); if (r?.eb) o.eb = String(r.eb); return o; });
  const obj = v => { if (v && typeof v === 'object' && !Array.isArray(v)) return v; if (typeof v === 'string' && v.startsWith('{')) { try { return JSON.parse(v); } catch {} } return {}; };
  const list = v => { if (Array.isArray(v)) return v; if (typeof v === 'string' && v.startsWith('[')) { try { return JSON.parse(v); } catch {} } return []; };
  const acctIds = out.settings.accounts.map(a => a.id);
  const PS = out.settings.people, ids = new Set(PS.map(p => p.id)), adultIds = PS.filter(p => p.role === 'adult').map(p => p.id), kidIds = new Set(PS.filter(p => p.role === 'child').map(p => p.id));
  const okPayer = v => adultIds.includes(v) || acctIds.includes(v);
  // kid: '' (ingen), 'both' (alle barna) eller en kommaliste med barn, f.eks. 'k0,k2'
  const kidFix = v => { if (v == null || v === '') return ''; v = String(v); if (v === 'both') return v; return [...new Set(v.split(',').map(x => x.trim()).map(x => /^\d+$/.test(x) ? 'k' + x : x).filter(x => kidIds.has(x)))].join(','); };
  const base = r => ({ ...r, id: String(r.id || uid()), name: String(r.name ?? ''), owner: ids.has(r.owner) || r.owner === 'f' ? r.owner : 'f', amount: n(r.amount) });
  arr('income', r => ({ ...base(r), start: r.start ? String(r.start).slice(0,10) : '', end: r.end ? String(r.end).slice(0,10) : '', to: acctIds.includes(r.to) ? r.to : '', category: r.category || 'Annet', freq: FREQ[r.freq] ? r.freq : 'm', date: r.date ? String(r.date).slice(0,10) : '', due: Math.min(31, Math.max(0, Math.round(n(r.due)) || 0)), dueMonth: Math.min(12, Math.max(0, Math.round(n(r.dueMonth)) || 0)), est: [true, 1, '1', 'true', 'TRUE'].includes(r.est) ? '1' : '', actual: Object.fromEntries(Object.entries(obj(r.actual)).filter(([m, v]) => /^\d{4}-\d{2}$/.test(m) && n(v) > 0).map(([m, v]) => [m, n(v)])) }));
  arr('fixed', r => ({ ...base(r), start: r.start ? String(r.start).slice(0,10) : '', end: r.end ? String(r.end).slice(0,10) : '', freq: FREQ[r.freq] && r.freq !== 'once' ? r.freq : 'm', category: r.category || 'Annet', kid: kidFix(r.kid), due: Math.min(31, Math.max(0, Math.round(n(r.due)))), dueMonth: Math.min(12, Math.max(0, Math.round(n(r.dueMonth)))), paid: list(r.paid).map(String), est: [true, 1, '1', 'true', 'TRUE'].includes(r.est) ? '1' : '', actual: Object.fromEntries(Object.entries(obj(r.actual)).filter(([m, v]) => /^\d{4}-\d{2}$/.test(m) && n(v) > 0).map(([m, v]) => [m, n(v)])) }));
  arr('expenses', r => ({ ...base(r), date: String(r.date || today()).slice(0,10), category: r.category || 'Annet', kid: kidFix(r.kid), bill: r.bill === 'open' || r.bill === 'paid' ? r.bill : '' }));  // bill: engangsregning, ubetalt (open) eller betalt (paid)
  arr('loans', r => ({ ...base(r), start: r.start ? String(r.start).slice(0,10) : '', kind: r.kind === 'private' ? 'private' : 'bank', dir: r.dir === 'lent' ? 'lent' : 'owe', type: r.type || 'Annet', lender: String(r.lender ?? ''), original: n(r.original), balance: n(r.balance), rate: n(r.rate), monthly: n(r.monthly), est: [true, 1, '1', 'true', 'TRUE'].includes(r.est) ? '1' : '', payFrom: r.payFrom, due: Math.min(31, Math.max(0, Math.round(n(r.due)))), rates: list(r.rates).map(x => ({ date: String(x.date || ''), from: n(x.from), to: n(x.to) })) }));
  arr('payments', r => ({ u: n(r.u), id: String(r.id || uid()), loanId: String(r.loanId ?? ''), date: String(r.date || today()).slice(0,10), amount: n(r.amount), interest: n(r.interest), payer: r.payer, extra: [true, 1, '1'].includes(r.extra) ? '1' : '' }));
  out.payments.forEach(p => { if (!okPayer(p.payer)) { const l = out.loans.find(x => x.id === p.loanId); p.payer = l && adultIds.includes(l.owner) ? l.owner : 'f'; } });
  ['fixed','expenses'].forEach(k => out[k].forEach(x => { if (!okPayer(x.payer)) x.payer = 'f'; }));
  out.loans.forEach(l => { if (!okPayer(l.payFrom)) l.payFrom = adultIds.includes(l.owner) ? l.owner : 'f'; });
  arr('savings', r => ({ ...base(r), type: SAVETYPES.includes(r.type) ? r.type : 'Annet', balance: n(r.balance), goal: n(r.goal), goalDate: r.goalDate ? String(r.goalDate).slice(0,10) : '', monthly: n(r.monthly), due: Math.min(31, Math.max(0, Math.round(n(r.due)) || 0)), start: r.start ? String(r.start).slice(0,10) : '', end: r.end ? String(r.end).slice(0,10) : '', kid: kidFix(r.kid), payFrom: okPayer(r.payFrom) ? r.payFrom : adultIds.includes(r.owner) ? r.owner : 'f' }));
  arr('savingtx', r => ({ u: n(r.u), group: r.group || undefined, id: String(r.id || uid()), savingId: String(r.savingId ?? ''), date: String(r.date || today()).slice(0,10), amount: Math.abs(n(r.amount)), dir: r.dir === 'out' ? 'out' : 'in', payer: okPayer(r.payer) || r.payer === 'x' ? r.payer : 'f', name: String(r.name ?? '') , extra: [true, 1, '1'].includes(r.extra) ? '1' : '' }));
  arr('assets', r => ({ ...base(r), type: ASSETTYPES.includes(r.type) ? r.type : 'Annet', value: n(r.value), updated: r.updated ? String(r.updated).slice(0,10) : today() }));
  arr('transfers', r => ({ u: n(r.u), id: String(r.id || uid()), owner: adultIds.includes(r.owner) || acctIds.includes(r.owner) ? r.owner : adultIds[0], to: acctIds.includes(r.to) ? r.to : 'f', amount: n(r.amount), date: String(r.date || today()).slice(0,10), name: String(r.name ?? ''), rep: ['m','q','y'].includes(r.rep) ? r.rep : '', end: r.end ? String(r.end).slice(0,10) : '', repFrom: /^\d{4}-\d{2}$/.test(String(r.repFrom ?? '')) ? String(r.repFrom) : '', src: String(r.src ?? ''), skip: list(r.skip).map(String) }));
  return out;
}

function sample() {
  const tr = [], st = [];
  const m = curMonth(); let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const ex = [];
  for (let i = 0; i < 7; i++) {
    const mk = addMonth(m, -i); const maxDay = i === 0 ? Math.max(1, Number(today().slice(8))) : 28;
    const d = () => `${mk}-${pad(1 + Math.floor(rnd() * maxDay))}`;
    for (let j = 0; j < 5; j++) ex.push({ name: ['Rema 1000','Kiwi','Meny','Coop Extra','Bunnpris'][j], amount: 900 + Math.round(rnd()*1400), date: d(), category: 'Mat', owner: j === 1 ? 'a' : 'f', payer: j === 0 || j === 3 ? 'b' : 'f' });
    if (i > 0) { st.push({ savingId: 'xbuf', date: `${mk}-26`, amount: i === 2 ? 2000 : 3000, payer: 'f' }); st.push({ savingId: 'xbsu', date: `${mk}-26`, amount: 2000, payer: 'b' }); st.push({ savingId: 'xfond', date: `${mk}-26`, amount: 1500, payer: 'a' }); st.push({ savingId: 'xbarn', date: `${mk}-26`, amount: 500, payer: i % 2 ? 'a' : 'b' }); }
    if (i === 1) st.push({ savingId: 'xbarn', date: `${mk}-24`, amount: 2000, payer: 'x', name: 'Fra mormor' });
    if (i === 4) st.push({ savingId: 'xbarn2', date: `${mk}-14`, amount: 1000, payer: 'x', name: 'Bursdag' });
    if (i === 3) st.push({ savingId: 'xbuf', date: `${mk}-12`, amount: 4500, dir: 'out', name: 'Ny vaskemaskin' });
    tr.push({ owner: 'a', to: 'f', amount: 7000 + Math.round(rnd()*5) * 1000, date: `${mk}-${i === 0 ? '01' : '25'}`, name: 'Fast overføring' });
    tr.push({ owner: 'b', to: 'f', amount: 6000 + Math.round(rnd()*4) * 1000, date: `${mk}-${i === 0 ? '01' : '25'}`, name: 'Fast overføring' });
    tr.push({ owner: 'a', to: 'xlk', amount: 11000, date: `${mk}-${i === 0 ? '01' : '25'}`, name: 'Lån' });
    tr.push({ owner: 'b', to: 'xlk', amount: i % 2 ? 9000 : 10000, date: `${mk}-${i === 0 ? '01' : '25'}`, name: 'Lån' });
    ex.push({ name: 'Fjordkraft strøm', amount: [2890, 2150, 1320, 980, 890, 950, 1040][i], date: `${mk}-${i === 0 ? '05' : '20'}`, category: 'Strøm', owner: 'f', payer: 'a' });
    ex.push({ name: 'Drivstoff', amount: 700 + Math.round(rnd()*500), date: d(), category: 'Transport', owner: 'a' });
    ex.push({ name: 'Vinterdress', amount: 600 + Math.round(rnd()*700), date: d(), category: 'Klær', owner: 'f', kid: String(i % 2) });
    ex.push({ name: 'Middag ute', amount: 500 + Math.round(rnd()*900), date: d(), category: 'Fritid', owner: 'b' });
    if (i % 2 === 0) ex.push({ name: 'Apotek', amount: 150 + Math.round(rnd()*300), date: d(), category: 'Helse', owner: 'b' });
  }
  const pay = [];
  for (let i = 0; i <= 5; i++) { const mk = addMonth(m,-i); if (i === 0 && Number(today().slice(8)) < 20) continue; const extra = i % 3 === 1; pay.push({ loanId: 'xbolig', date: `${mk}-20`, amount: 17500, interest: 11300 + i*20, payer: 'xlk' }); if (extra) pay.push({ loanId: 'xbolig', date: `${mk}-21`, amount: 5000, interest: 0, payer: 'a' }); }
  for (let i = 1; i <= 8; i++) pay.push({ loanId: 'xpriv', date: `${addMonth(m,-i)}-05`, amount: i <= 3 ? 2500 : 2000, interest: 0, payer: 'xlk' });
  for (let i = 1; i <= 4; i++) pay.push({ loanId: 'xutl', date: `${addMonth(m,-i)}-10`, amount: 1000, interest: 0 });
  return normalize({
    sample: true,
    income: [
      { name: 'Lønn', category: 'Lønn', owner: 'a', amount: 48000, freq: 'm' },
      { name: 'Lønn', category: 'Lønn', owner: 'b', amount: 41000, freq: 'm' },
      { name: 'Barnebidrag', category: 'Barnebidrag', owner: 'b', to: 'f', amount: 1850, freq: 'm' },
      { name: 'Barnetrygd', category: 'Barnetrygd', owner: 'f', amount: 3500, freq: 'm' },
      { name: 'Utleie av bod', category: 'Utleie', owner: 'a', amount: 600, freq: 'm' },
      { name: 'Feriepenger', category: 'Feriepenger', owner: 'a', amount: 50000, freq: 'once', date: `${m.slice(0,4)}-06-15` }
    ],
    fixed: [
      { name: 'Felleskostnader', category: 'Bolig', owner: 'f', amount: 3600, freq: 'm', due: 1, paid: [m] },

      { name: 'Internett', category: 'Abonnement', owner: 'f', amount: 649, freq: 'm', due: 15 },
      { name: 'Barnehage', category: 'Barn', owner: 'f', amount: 1500, freq: 'm', kid: '0', due: 25 },
      { name: 'SFO', category: 'Barn', owner: 'f', amount: 2600, freq: 'm', kid: '1', due: 25 },
      { name: 'Fotball', category: 'Fritid', owner: 'f', amount: 1800, freq: 'y', kid: '1' },
      { name: 'Innbo og reise', category: 'Forsikring', owner: 'f', amount: 5400, freq: 'y', due: 28, dueMonth: Number(m.slice(5)) },
      { name: 'Bilforsikring', category: 'Forsikring', owner: 'a', amount: 7800, freq: 'y' },
      { name: 'Mobil', category: 'Abonnement', owner: 'a', amount: 399, freq: 'm' },
      { name: 'Mobil', category: 'Abonnement', owner: 'b', amount: 349, freq: 'm' },
      { name: 'Strømmetjenester', category: 'Abonnement', owner: 'f', amount: 279, freq: 'm', end: `${addMonth(m,-3)}-30` },
      { name: 'Strømmetjenester', category: 'Abonnement', owner: 'f', amount: 329, freq: 'm', start: `${addMonth(m,-2)}-01` },
      { name: 'Viaplay', category: 'Abonnement', owner: 'f', amount: 449, freq: 'm', start: `${addMonth(m,-8)}-01`, end: `${addMonth(m,-4)}-28` },
      { name: 'Treningssenter', category: 'Fritid', owner: 'b', amount: 549, freq: 'm' },
      { name: 'Tannregulering', category: 'Helse', owner: 'f', amount: 6000, freq: 'y', kid: '1' }
    ],
    expenses: ex,
    loans: [
      { id: 'xbolig', name: 'Boliglån', type: 'Boliglån', lender: 'Banken', owner: 'f', payFrom: 'xlk', original: 3200000, balance: 2650000, rate: 5.1, monthly: 17500, due: 20, rates: [{ date: `${addMonth(m,-7)}-01`, from: 4.85, to: 5.1 }] },
      { name: 'Billån', type: 'Billån', lender: 'Finans', owner: 'a', original: 280000, balance: 160000, rate: 6.9, monthly: 4200, due: 22 },
      { name: 'Studielån', type: 'Studielån', lender: 'Lånekassen', owner: 'b', original: 420000, balance: 310000, rate: 4.8, monthly: 2300 },
      { id: 'xpriv', name: 'Lån fra foreldre', kind: 'private', dir: 'owe', lender: 'Mor og far', owner: 'f', payFrom: 'xlk', original: 100000, balance: 100000, rate: 0, monthly: 2000 },
      { id: 'xutl', name: 'Utlån til bror', kind: 'private', dir: 'lent', lender: 'Bror', owner: 'a', original: 20000, balance: 20000, rate: 0, monthly: 1000 }
    ],
    payments: pay,
    transfers: tr,
    savings: [
      { id: 'xbuf', name: 'Buffer', type: 'Buffer', owner: 'f', balance: 78000, goal: 150000, goalDate: `${Number(m.slice(0,4)) + 2}-06-30`, monthly: 3000 },
      { id: 'xbsu', name: 'BSU', type: 'BSU', owner: 'b', balance: 112000, goal: 300000, monthly: 2000 },
      { id: 'xfond', name: 'Indeksfond', type: 'Fond og aksjer', owner: 'a', balance: 64000, monthly: 1500 },
      { name: 'Aksjesparekonto', type: 'Fond og aksjer', owner: 'b', balance: 41000, monthly: 1000 },
      { id: 'xbarn', name: 'Barnesparing', type: 'Barnesparing', owner: 'k0', balance: 18000, monthly: 500 },
      { id: 'xbarn2', name: 'Sparegris-konto', type: 'Barnesparing', owner: 'k1', balance: 4200, goal: 10000, monthly: 0 },
      { name: 'Barnefond', type: 'Fond og aksjer', owner: 'k1', balance: 9000, monthly: 300 }
    ],
    savingtx: st,
    assets: [
      { name: 'Leiligheten', type: 'Bolig', owner: 'f', value: 3900000, updated: `${addMonth(m,-3)}-10` },
      { name: 'Bilen', type: 'Bil', owner: 'a', value: 210000, updated: `${addMonth(m,-14)}-01` }
    ],
    settings: { budgets: { Mat: 8000, Fritid: 2500, Klær: 1500, Transport: 1500, Helse: 600 }, accounts: [{ id: 'f', name: 'Felleskonto', start: 12000, startDate: `${addMonth(m,-3)}-01`, checks: [{ date: `${addMonth(m,-1)}-28`, actual: 0, diff: -640 }] }, { id: 'xlk', name: 'Lånekonto', start: 4000, startDate: `${addMonth(m,-3)}-01`, checks: [] }] }
  });
}

function load() { try { const r = localStorage.getItem(KEY); return r ? normalize(JSON.parse(r)) : null; } catch { return null; } }
let S = load() || sample();
let syncTimer = null, snap = new Map();
const setKey = st => { const { syncUrl, syncToken, autoSync, _u, lastBackup, ...rest } = st; return JSON.stringify(rest); };
function buildSnap() { snap = new Map(); COLLS.forEach(k => S[k].forEach(x => { const { u, ...r } = x; snap.set(k + ':' + x.id, JSON.stringify(r)); })); snap.set('settings', setKey(S.settings)); }
function stamp() {
  const now = Date.now(), seen = new Set();
  const who = me();
  COLLS.forEach(k => S[k].forEach(x => { const key = k + ':' + x.id; seen.add(key); let { u, ...r } = x, j = JSON.stringify(r); if (snap.get(key) === j) return;
    if (who) { if (!snap.has(key)) { if (!x.by) x.by = who; } else x.eb = who; ({ u, ...r } = x); j = JSON.stringify(r); }
    x.u = now; snap.set(key, j); }));
  [...snap.keys()].forEach(key => { if (key !== 'settings' && !seen.has(key)) { S.deleted[key.split(':')[1]] = now; snap.delete(key); } });
  const sk = setKey(S.settings); if (snap.get('settings') !== sk) { S.settings._u = now; snap.set('settings', sk); }
  const cut = now - 120 * 864e5; Object.keys(S.deleted).forEach(id => { if (S.deleted[id] < cut) delete S.deleted[id]; });
}
buildSnap();
/* Faste overføringer: en overføring med rep 'm' er en mal. Hver måned etter malens måned, til og med inneværende måned,
   får en kopi med id «<mal-id>-<måned>», så flere enheter lager den samme raden. Sletter man en kopi, legges måneden i malens skip. */
function fillRecurring() {
  const cm = curMonth(), have = new Set(S.transfers.map(t => t.id)), added = [];
  const STEP = { m: 1, q: 3, y: 12 };
  S.transfers.filter(t => STEP[t.rep]).forEach(t => {
    const last = t.end ? t.end.slice(0,7) : cm;  // «Gjentas til»
    for (let m = addMonth(t.date.slice(0,7), STEP[t.rep]); m <= cm && m <= last; m = addMonth(m, STEP[t.rep])) {
      const id = `${t.id}-${m}`;
      // repFrom: måneden gjentakelsen ble skrudd på igjen; måneder før det fylles ikke inn
      if (have.has(id) || (t.skip || []).includes(m) || (t.repFrom && m < t.repFrom)) continue;
      added.push({ id, owner: t.owner, to: t.to, amount: t.amount, date: `${m}-${pad(Math.min(Number(t.date.slice(8)), daysIn(m)))}`, name: t.name, rep: '', src: t.id, skip: [] });
    }
  });
  if (added.length) S.transfers.push(...added);
  return added.length;
}
function save(skipSync) {
  stamp();
  S.updatedAt = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
  if (!skipSync && S.settings.syncUrl && S.settings.autoSync) { clearTimeout(syncTimer); syncTimer = setTimeout(() => push(true), 1200); }
}

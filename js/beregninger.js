/* ---------- Beregninger ---------- */
const active = (it, mk) => (!it.start || it.start.slice(0,7) <= mk) && (!it.end || it.end.slice(0,7) >= mk);
// Faste utgifter med varierende beløp (est): faktisk beløp per måned ligger i it.actual. Anslaget er snittet av de tre siste.
const fixEst = it => { const v = Object.keys(it.actual || {}).sort().slice(-3).map(m => it.actual[m]); return v.length ? Math.round(v.reduce((a,b) => a + b, 0) / v.length) : it.amount; };
const fixAmt = (it, mk) => !it.est ? it.amount : it.freq === 'm' && it.actual?.[mk] != null ? it.actual[mk] : fixEst(it);
const perMonth = (it, mk) => it.freq === 'once' ? (String(it.date).startsWith(mk) ? it.amount : 0) : active(it, mk) ? fixAmt(it, mk) * (FREQ[it.freq] || FREQ.m).f : 0;
const periodText = it => { const f = it.start ? monthLabel(it.start.slice(0,7)).toLowerCase() : '', t = it.end ? monthLabel(it.end.slice(0,7)).toLowerCase() : ''; return f && t ? `${f} – ${t}` : f ? `fra ${f}` : t ? `til ${t}` : ''; };
const remaining = l => Math.max(0, l.balance - S.payments.filter(p => p.loanId === l.id).reduce((s,p) => s + Math.max(0, p.amount - p.interest), 0));
const sgn = t => t.dir === 'out' ? -t.amount : t.amount;
const savBal = sv => sv.balance + S.savingtx.filter(t => t.savingId === sv.id).reduce((s,t) => s + sgn(t), 0);
const savFrom = sv => sv.payFrom || (isAdult(sv.owner) ? sv.owner : 'f');  // hvor den faste sparingen trekkes fra
const savePlan = (sv, mk) => active(sv, mk) ? sv.monthly : 0;  // planlagt beløp, bare innenfor «Gjelder fra/til»
// Ekstra innskudd kommer i tillegg til den faste sparingen; uten registrert fast innskudd regnes planen med
const saveMonth = (sv, mk) => { const ts = S.savingtx.filter(t => t.savingId === sv.id && t.payer !== 'x' && t.date.startsWith(mk)), reg = ts.filter(t => !t.extra), ex = ts.filter(t => t.extra);
  return (reg.length ? reg.reduce((s,t) => s + sgn(t), 0) : savePlan(sv, mk)) + ex.reduce((s,t) => s + sgn(t), 0); };
function savePace(sv) {
  const since = addMonth(curMonth(), -6), ts = S.savingtx.filter(t => t.savingId === sv.id && t.date.slice(0,7) >= since);  // gaver teller med i tempoet mot målet
  const ms = new Set(ts.map(t => t.date.slice(0,7))).size;
  return ms ? { pace: ts.reduce((s,t) => s + sgn(t), 0) / ms, src: 'snitt' } : { pace: sv.monthly, src: 'plan' };
}
const monthsBetween = (a, b) => { const [y1,m1] = a.split('-').map(Number), [y2,m2] = b.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1); };
function goalText(sv) {
  const bal = savBal(sv); if (!sv.goal) return '';
  if (bal >= sv.goal) return 'Målet er nådd';
  const left = sv.goal - bal, { pace, src } = savePace(sv), ps = `${kr(pace)}/mnd ${src === 'snitt' ? 'i snitt' : 'som planlagt'}`;
  let t = pace > 0 ? `Med ${ps} nås målet om ca. ${dur(Math.ceil(left / pace))} (${monthLabel(addMonth(curMonth(), Math.ceil(left / pace))).toLowerCase()})` : 'Sett inn penger eller et planlagt beløp per måned for å få et anslag';
  if (sv.goalDate) { const ml = Math.max(1, monthsBetween(curMonth(), sv.goalDate.slice(0,7))), need = left / ml;
    t += `. For å nå målet innen ${monthLabel(sv.goalDate.slice(0,7)).toLowerCase()} trengs ${kr(need)}/mnd${pace >= need ? ', så dere er i rute' : `, ${kr(need - pace)} mer enn i dag`}`; }
  return t;
}
const isLent = l => l.kind === 'private' && l.dir === 'lent';
// Varierer beløpet, er estimatet snittet av de tre siste månedene med innbetalinger. Uten innbetalinger brukes beløpet som er skrevet inn.
function loanEst(l) {
  if (!l.est) return l.monthly;
  const bym = {}; S.payments.forEach(p => { if (p.loanId === l.id && !p.extra) bym[p.date.slice(0,7)] = (bym[p.date.slice(0,7)] || 0) + p.amount; });
  const last = Object.keys(bym).sort().slice(-3);
  return last.length ? Math.round(last.reduce((s,m) => s + bym[m], 0) / last.length) : l.monthly;
}
const loanMonthly = (l, mk) => !isLent(l) && remaining(l) > 0 && (!mk || !l.start || l.start.slice(0,7) <= mk) ? loanEst(l) : 0;  // før «Første betaling» er det ingen termin
function payoff(l) {
  const r = remaining(l); if (r <= 0) return { done: true };
  const since = addMonth(curMonth(), -6);
  const recent = S.payments.filter(p => p.loanId === l.id && p.date.slice(0,7) >= since);
  const months = new Set(recent.map(p => p.date.slice(0,7))).size;
  let pace = months ? recent.reduce((s,p) => s + p.amount, 0) / months : loanEst(l), src = months ? 'snitt' : 'termin';
  if (!(pace > 0)) return null;
  const i = l.rate / 1200; let mo;
  if (i > 0) { if (pace <= r * i) return { never: true, pace, src }; mo = Math.ceil(-Math.log(1 - i * r / pace) / Math.log(1 + i)); }
  else mo = Math.ceil(r / pace);
  return { months: mo, pace, src, end: addMonth(curMonth(), mo) };
}
const dur = mo => { const y = Math.floor(mo / 12), m = mo % 12; return [y ? `${y} år` : '', m ? `${m} mnd` : ''].filter(Boolean).join(' og ') || 'under 1 mnd'; };
function payoffText(l) {
  const p = payoff(l); if (!p) return 'Registrer innbetalinger for å få et anslag';
  if (p.done) return 'Nedbetalt';
  const pace = `${kr(p.pace)}/mnd ${p.src === 'snitt' ? 'i snitt' : 'i terminbeløp'}`;
  if (p.never) return `Med ${pace} dekkes ikke rentene, så lånet blir ikke nedbetalt`;
  return `Ca. ${dur(p.months)} igjen (${monthLabel(p.end).toLowerCase()}) med ${pace}`;
}
const people = () => S.settings.people;
const adults = () => people().filter(p => p.role === 'adult');
const children = () => people().filter(p => p.role === 'child');
const pById = id => people().find(p => p.id === id);
const isAdult = id => adults().some(p => p.id === id);
const isChild = id => children().some(p => p.id === id);
const me = () => { try { const v = localStorage.getItem(ME_KEY); return v && isAdult(v) ? v : ''; } catch { return ''; } };
const byName = id => pById(id)?.name || '';
const PCOL = ['var(--s1)','var(--s2)','var(--s4)','#ec4647','#ee7fac','#008a17'];
let shareMemo = {};
function shares(mk) {
  if (shareMemo[mk]) return shareMemo[mk];
  const A = adults(), st = S.settings, eq = Object.fromEntries(A.map(p => [p.id, 1 / A.length]));
  let r = eq;
  if (st.split === 'custom') { const t = A.reduce((s,p) => s + Math.max(0, n(st.customShares[p.id])), 0); if (t > 0) r = Object.fromEntries(A.map(p => [p.id, Math.max(0, n(st.customShares[p.id])) / t])); }
  else if (st.split === 'income') { const inc = Object.fromEntries(A.map(p => [p.id, S.income.filter(i => incOwner(i) === p.id && i.freq !== 'once').reduce((s,i) => s + perMonth(i, mk), 0)])); const t = Object.values(inc).reduce((a,b) => a + b, 0); if (t > 0) r = Object.fromEntries(A.map(p => [p.id, inc[p.id] / t])); }
  return shareMemo[mk] = r;
}
function part(owner, scope, mk) {
  if (isChild(owner)) owner = 'f';
  if (scope === 'all') return 1;
  if (scope === 'f') return owner === 'f' ? 1 : 0;
  if (owner === scope) return 1;
  if (owner === 'f') return shares(mk)[scope] || 0;
  return 0;
}
// Pengestrøm per visning: felles utgifter betales fra felleskontoene, ikke fra privatkontoene.
// En voksen ser derfor bare egne poster, pluss det han faktisk har overført og betalt til felles (r.tout).
// Felles ser felles poster, pluss bidragene fra de voksne (r.tin). Alle = voksne + felles.
// (part() brukes fortsatt for andel av felles gjeld og formue.)
const flowPart = (owner, scope) => { if (isChild(owner)) owner = 'f'; return scope === 'all' ? 1 : scope === 'f' ? (owner === 'f' ? 1 : 0) : (owner === scope ? 1 : 0); };
// Utbetalingsdato for en inntekt i måneden mk: dagen som er satt (eller den 1.), flyttet til fredagen før hvis den faller på en helg
// Forfall på lørdag/søndag trekkes neste virkedag; havner det i neste måned, brukes fredagen før
function workDay(mk, day) {
  const dim = daysIn(mk), d = new Date(Number(mk.slice(0,4)), Number(mk.slice(5)) - 1, Math.min(day || 1, dim)), wd = d.getDay();
  if (wd === 6 || wd === 0) { const fwd = d.getDate() + (wd === 6 ? 2 : 1); d.setDate(fwd <= dim ? fwd : d.getDate() - (wd === 6 ? 1 : 2)); }
  return d.getDate();
}
function payDate(i, mk) {
  if (!i.due) return `${mk}-01`;
  const d = new Date(Number(mk.slice(0,4)), Number(mk.slice(5)) - 1, Math.min(i.due, daysIn(mk))), wd = d.getDay();
  if (wd === 6) d.setDate(d.getDate() - 1); else if (wd === 0) d.setDate(d.getDate() - 2);
  return `${mk}-${pad(d.getDate())}`;
}
const incHits = (i, mk) => !(i.freq === 'y' || i.freq === 'q') || !i.dueMonth || (i.freq === 'y' ? i.dueMonth === Number(mk.slice(5)) : ((Number(mk.slice(5)) - i.dueMonth) % 3 + 3) % 3 === 0);
function calc(mk, scope) {
  const r = { inc:0, fix:0, loan:0, vari:0, cats:{} };
  const addCat = (c, v) => { if (v) r.cats[c] = (r.cats[c] || 0) + v; };
  S.income.forEach(i => r.inc += perMonth(i, mk) * flowPart(incOwner(i), scope));
  S.fixed.forEach(f => { const v = perMonth(f, mk) * flowPart(f.owner, scope); r.fix += v; addCat(f.category, v); });
  S.loans.forEach(l => { if (isLent(l)) return; const ps = S.payments.filter(p => p.loanId === l.id && p.date.startsWith(mk)), reg = ps.filter(p => !p.extra); const v = ((reg.length ? reg.reduce((s,p) => s + p.amount, 0) : loanMonthly(l, mk)) + ps.filter(p => p.extra).reduce((s,p) => s + p.amount, 0)) * flowPart(l.owner, scope); r.loan += v; addCat('Lån', v); });
  S.expenses.forEach(e => { if (e.date.startsWith(mk)) { const v = e.amount * flowPart(e.owner, scope); r.vari += v; addCat(e.category, v); } });
  r.save = 0; S.savings.forEach(sv => r.save += saveMonth(sv, mk) * flowPart(sv.owner, scope));
  // Felleskassen får pengene sine fra de voksne: overføringer til felleskontoer og felles regninger, lån og sparing
  // en voksen har betalt selv. Uten dette ser felles ut som et stort underskudd.
  r.own = r.inc; r.tin = 0; r.tout = 0;
  if (scope === 'f') { const c = contrib([mk]); r.tin = adults().reduce((s,p) => s + c[p.id].sum, 0); r.inc += r.tin; }
  r.out = r.fix + r.loan + r.vari;
  if (isAdult(scope)) { // det den voksne faktisk har overført og betalt til felles, og hvor stor del av alle bidragene det er
    const c = contrib([mk]), all = adults().reduce((s,p) => s + c[p.id].sum, 0);
    r.tout = c[scope].sum; r.toutPct = all ? r.tout / all : 0;
  }
  r.left = r.inc - r.out - r.save - r.tout;
  return r;
}
const ownerName = o => o === 'f' ? 'Felles' : pById(o)?.name || 'Ukjent';
const ownerCol = o => { if (o === 'f') return 'var(--s3)'; const i = adults().findIndex(p => p.id === o); return i >= 0 ? PCOL[i % PCOL.length] : '#f2a600'; };
const kidList = k => !k ? [] : k === 'both' ? children().map(p => p.id) : String(k).split(',').filter(id => isChild(id));
const kidName = k => k === 'both' ? 'Alle barna' : kidList(k).map(id => pById(id)?.name ?? '').filter(Boolean).join(' og ');
const isFelles = o => o === 'f' || isChild(o);
const accts = () => S.settings.accounts;
const isAcct = id => accts().some(a => a.id === id);
const accName = id => accts().find(a => a.id === id)?.name || 'Felleskonto';
const payerName = id => id === 'x' ? 'Gave' : isAcct(id) ? accName(id) : ownerName(id);
const incOwner = i => i.to ? 'f' : i.owner;
const incAcct = i => i.to || (isAdult(i.owner) ? '' : 'f');
function acctBal(id, upto) {
  const a = accts().find(x => x.id === id); if (!a || !a.startDate) return null;
  upto = upto || today(); const sd = a.startDate, inR = d => d > sd && d <= upto; let b = a.start;
  const months = []; for (let m = sd.slice(0,7); m <= upto.slice(0,7); m = addMonth(m, 1)) months.push(m);
  const occ = (it, m, day) => { const d = `${m}-${pad(Math.min(day || 1, daysIn(m)))}`; return inR(d) || (it.paid && it.paid.includes(m) && d > sd); };
  const recur = (it, m) => { const mo = Number(m.slice(5)); if (it.freq !== 'once' && !active(it, m)) return 0;
    if (it.freq === 'once') return String(it.date).startsWith(m) && inR(it.date) ? it.amount : 0;
    if ((it.freq === 'y' || it.freq === 'q') && it.dueMonth) { const hit = it.freq === 'y' ? it.dueMonth === mo : ((mo - it.dueMonth) % 3 + 3) % 3 === 0; return hit && occ(it, m, it.due) ? it.amount : 0; }
    return occ(it, m, it.due) ? perMonth(it, m) : 0; };
  months.forEach(m => {
    S.income.forEach(i => { if ((incAcct(i) || '') === id) b += recur({ ...i, due: i.due ? Number(payDate(i, m).slice(8)) : 0 }, m); });
    S.fixed.forEach(f => { if (isFelles(f.owner) && f.payer === id) b -= recur(f, m); });
  });
  S.transfers.forEach(t => { if (!inR(t.date)) return; if (t.to === id) b += t.amount; if (t.owner === id) b -= t.amount; });
  S.expenses.forEach(e => { if (e.payer === id && isFelles(e.owner) && inR(e.date)) b -= e.amount; });
  S.payments.forEach(p => { if (p.payer === id && inR(p.date)) b -= p.amount; });
  S.savingtx.forEach(t => { if (t.payer === id && t.dir === 'in' && inR(t.date)) b -= t.amount; });
  a.checks.forEach(c => { if (inR(c.date)) b += c.diff; });
  return b;
}
function acctSplit(acc, upto) {
  const from = addMonth(upto.slice(0,7), -11) + '-01', sums = {};
  S.transfers.forEach(t => { if (t.to === acc && isAdult(t.owner) && t.date >= from && t.date <= upto) sums[t.owner] = (sums[t.owner] || 0) + t.amount; });
  const tot = Object.values(sums).reduce((a,b) => a + b, 0);
  return tot ? Object.fromEntries(Object.entries(sums).map(([k,v]) => [k, v / tot])) : null;
}
function loanPaidBy(l) {
  const by = {}, add = (k, v) => by[k] = (by[k] || 0) + v; let total = 0;
  S.payments.filter(p => p.loanId === l.id).forEach(p => { total += p.amount;
    if (isAdult(p.payer)) add(p.payer, p.amount);
    else { const sp = acctSplit(p.payer, p.date); if (sp) Object.entries(sp).forEach(([k, f]) => add(k, p.amount * f)); else add('?', p.amount); } });
  return { by, total };
}
const payerOpts = () => [...adults().map(p => [p.id, p.name]), ...accts().map(a => [a.id, a.name])];
const daysIn = mk => { const [y,m] = mk.split('-').map(Number); return new Date(y, m, 0).getDate(); };
const remainingAt = (l, date) => Math.max(0, l.balance - S.payments.filter(p => p.loanId === l.id && p.date <= date).reduce((s,p) => s + Math.max(0, p.amount - p.interest), 0));
const savBalAt = (sv, date) => sv.balance + S.savingtx.filter(t => t.savingId === sv.id && t.date <= date).reduce((s,t) => s + sgn(t), 0);
function netWorth(scope, mk) {
  const P = o => part(o, scope, mk);
  const assets = S.assets.reduce((s,a) => s + a.value * P(a.owner), 0);
  const saving = S.savings.reduce((s,x) => s + savBal(x) * P(x.owner), 0);
  const lent = S.loans.filter(isLent).reduce((s,l) => s + remaining(l) * P(l.owner), 0);
  const debt = S.loans.filter(l => !isLent(l)).reduce((s,l) => s + remaining(l) * P(l.owner), 0);
  const cash = accts().reduce((s,a) => { const v = acctBal(a.id); return s + (v === null ? 0 : v * P('f')); }, 0);
  const homeV = S.assets.filter(a => a.type === 'Bolig' || a.type === 'Hytte').reduce((s,a) => s + a.value * P(a.owner), 0);
  const homeD = S.loans.filter(l => !isLent(l) && l.kind === 'bank' && l.type === 'Boliglån').reduce((s,l) => s + remaining(l) * P(l.owner), 0);
  return { assets, saving, lent, debt, cash, net: assets + saving + lent + cash - debt, ltv: homeV && homeD ? homeD / homeV : null };
}
// Hvem som betaler en regning: eieren hvis den er personlig, ellers den som er satt som betaler (person eller konto)
const billPayer = b => b.kind === 'saving' ? savFrom(b.it) : b.kind === 'loan' ? (isFelles(b.it.owner) ? b.it.payFrom : b.it.owner) : (isFelles(b.it.owner) ? b.it.payer : b.it.owner);
const payerPill = id => `<span class="pill" style="--c:${isAdult(id) ? ownerCol(id) : ownerCol('f')}">${isAdult(id) ? esc(ownerName(id)) : 'Felles'}</span>`;  // kontoer er felles; da står det bare «Felles»
// En regning hører til den som betaler den: personlige til eieren, felles til den voksne som betaler, ellers til Felles
const billFor = (owner, payer, scope) => { if (scope === 'all') return true; const who = isFelles(owner) ? (isAdult(payer) ? payer : 'f') : owner; return who === scope; };
function bills(mk, scope) {
  const out = [], dim = daysIn(mk), mo = Number(mk.slice(5));
  S.fixed.forEach(f => {
    if (!f.due || f.freq === 'w' || !active(f, mk) || !billFor(f.owner, f.payer, scope)) return;
    if (f.freq === 'y' && f.dueMonth !== mo) return;
    if (f.freq === 'q' && (!f.dueMonth || ((mo - f.dueMonth) % 3 + 3) % 3 !== 0)) return;
    out.push({ kind: 'fixed', it: f, day: workDay(mk, f.due), amount: f.est ? f.actual[mk] ?? fixEst(f) : f.amount, est: !!f.est && f.actual[mk] == null, paid: f.paid.includes(mk) });
  });
  S.loans.forEach(l => {
    if (!l.due || isLent(l) || remaining(l) <= 0 || (l.start && l.start.slice(0,7) > mk) || !billFor(l.owner, l.payFrom, scope)) return;
    out.push({ kind: 'loan', it: l, day: workDay(mk, l.due), amount: loanEst(l), est: !!l.est, paid: S.payments.some(p => p.loanId === l.id && !p.extra && p.date.startsWith(mk)) });
  });
  S.savings.forEach(sv => { // fast sparing med trekkdag
    if (!sv.due || !(sv.monthly > 0) || !active(sv, mk) || !billFor(sv.owner, savFrom(sv), scope)) return;
    out.push({ kind: 'saving', it: sv, day: workDay(mk, sv.due), amount: sv.monthly, paid: S.savingtx.some(t => t.savingId === sv.id && !t.extra && t.date.startsWith(mk)) });
  });
  S.expenses.forEach(e => { // engangsregninger
    if (!e.bill || !e.date.startsWith(mk) || !billFor(e.owner, e.payer, scope)) return;
    out.push({ kind: 'expense', it: e, day: Number(e.date.slice(8)), amount: e.amount, paid: e.bill === 'paid' });
  });
  return out.sort((a,b) => a.day - b.day);
}
function whenText(mk, day) {
  if (mk !== curMonth()) return `${day}. ${monthName(mk)}`;
  const d = day - Number(today().slice(8));
  return d === 0 ? 'I dag' : d === 1 ? 'I morgen' : d > 1 ? `Om ${d} dager` : d === -1 ? 'Forfalt i går' : `Forfalt for ${-d} dager siden`;
}

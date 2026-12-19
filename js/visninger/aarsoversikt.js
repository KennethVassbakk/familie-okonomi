/* ---------- Årsoversikt ---------- */
function vAar() {
  const y = ui.year, end = `${y}-12-31`, last = String(y) === curMonth().slice(0,4) ? curMonth() : `${y}-12`;
  const ms = []; for (let m = `${y}-01`; m <= last && m <= `${y}-12`; m = addMonth(m, 1)) ms.push(m);
  const rows = ms.map(m => ({ m, r: calc(m, 'all') }));
  const sum = k => rows.reduce((s,x) => s + x.r[k], 0);
  const inc = sum('inc'), out = sum('out'), sv = sum('save'), left = inc - out - sv;
  let h = head('Årsoversikt', { year: true, back: true });
  if (!ms.length) return h + '<div class="card"><div class="empty">Ingen måneder å vise for dette året ennå.</div></div>';
  h += `<div class="kpis" style="margin-top:0">${[['Inntekt',inc],['Utgifter',out],['Sparing',sv],['Til overs',left]].map(([l,v]) => `<div class="kpi"><span>${l}${ms.length < 12 ? ' hittil' : ''}</span><b class="num" style="${v < 0 ? 'color:var(--red)' : ''}">${kr(v)}</b></div>`).join('')}</div>`;
  h += `<section class="card"><h2>Måned for måned</h2><div class="scroll"><table class="pp num"><thead><tr><th>Måned</th><th>Inntekt</th><th>Utgifter</th><th>Sparing</th><th>Igjen</th></tr></thead><tbody>
    ${rows.map(({m,r}) => `<tr><td>${monthLabel(m, true)}</td><td>${NF.format(Math.round(r.inc))}</td><td>${NF.format(Math.round(r.out))}</td><td>${NF.format(Math.round(r.save))}</td><td style="font-weight:600;${r.left < 0 ? 'color:var(--red)' : ''}">${NF.format(Math.round(r.left))}</td></tr>`).join('')}
    <tr class="tot"><td>Sum</td><td>${NF.format(Math.round(inc))}</td><td>${NF.format(Math.round(out))}</td><td>${NF.format(Math.round(sv))}</td><td>${NF.format(Math.round(left))}</td></tr></tbody></table></div>
    <p class="muted small" style="margin:10px 0 0">Måneder uten registrerte lånebetalinger og sparing bruker planlagte beløp.</p></section>`;
  const loans = S.loans.filter(l => !isLent(l));
  const li = loans.map(l => ({ l, int: S.payments.filter(p => p.loanId === l.id && p.date.startsWith(String(y))).reduce((s,p) => s + p.interest, 0), rest: remainingAt(l, end) }));
  h += `<div class="grid g2" style="margin-top:14px"><section class="card"><h2>Til skattemeldingen</h2>
    ${li.length ? `<table class="pp num"><thead><tr><th>Lån</th><th>Renter betalt</th><th>Gjeld 31.12.</th></tr></thead><tbody>
      ${li.map(x => `<tr><td style="white-space:normal">${esc(x.l.name)} <span class="muted small">${esc(ownerName(x.l.owner))}</span></td><td>${NF.format(Math.round(x.int))}</td><td>${NF.format(Math.round(x.rest))}</td></tr>`).join('')}
      <tr class="tot"><td>Sum</td><td>${NF.format(Math.round(li.reduce((s,x) => s + x.int, 0)))}</td><td>${NF.format(Math.round(li.reduce((s,x) => s + x.rest, 0)))}</td></tr></tbody></table>` : '<div class="empty">Ingen lån</div>'}
    ${(() => { const bsu = S.savings.filter(x => x.type === 'BSU'); if (!bsu.length) return '';
      return `<table class="pp num" style="margin-top:14px"><thead><tr><th>BSU</th><th>Innskudd i ${y}</th><th>Saldo 31.12.</th></tr></thead><tbody>${bsu.map(x => `<tr><td>${esc(x.name)} <span class="muted small">${esc(ownerName(x.owner))}</span></td><td>${NF.format(Math.round(S.savingtx.filter(t => t.savingId === x.id && t.dir === 'in' && t.date.startsWith(String(y))).reduce((s,t) => s + t.amount, 0)))}</td><td>${NF.format(Math.round(savBalAt(x, end)))}</td></tr>`).join('')}</tbody></table>`; })()}
    <p class="muted small" style="margin:10px 0 0">Tallene bygger på innbetalingene dere har registrert, og rentene er ofte anslag. Bruk årsoppgaven fra banken som fasit i skattemeldingen.</p></section>
    <section class="card"><h2>Sparing og formue</h2>
    ${S.savings.length ? `<table class="pp num"><thead><tr><th>Konto</th><th>Netto inn i ${y}</th><th>Saldo 31.12.</th></tr></thead><tbody>${S.savings.map(x => `<tr><td style="white-space:normal">${esc(x.name)}</td><td>${NF.format(Math.round(S.savingtx.filter(t => t.savingId === x.id && t.date.startsWith(String(y))).reduce((s,t) => s + sgn(t), 0)))}</td><td>${NF.format(Math.round(savBalAt(x, end)))}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Ingen sparing</div>'}
    ${(() => { const g = S.savingtx.filter(t => t.payer === 'x' && t.dir === 'in' && t.date.startsWith(String(y))).reduce((s,t) => s + t.amount, 0); return g ? `<p class="small num" style="margin:12px 0 0">Gaver til sparing i ${y}: <b>${kr(g)}</b></p>` : ''; })()}
    <p class="small num" style="margin:12px 0 0">Nettoformue nå: <b>${kr(netWorth('all', curMonth()).net)}</b></p></section></div>`;
  return h;
}

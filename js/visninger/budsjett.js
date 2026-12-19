/* ---------- Budsjett per kategori ---------- */
function budgetRow(cat, sp, b, mk) {
  const over = sp > b, pct = b ? sp / b : 0, tick = mk === curMonth() ? Number(today().slice(8)) / daysIn(mk) : null;
  return `<div style="display:grid;gap:6px"><div style="display:flex;justify-content:space-between;gap:8px"><b style="font-weight:600">${esc(cat)}</b><span class="num ${over ? 'over' : ''}">${kr(sp)} <span class="muted">av ${kr(b)}</span></span></div>
    <div class="prog" style="position:relative;overflow:visible"><i style="width:${Math.min(100, pct * 100)}%;background:${over ? 'var(--red)' : pct > (tick ?? 1) ? 'var(--s2)' : 'var(--s1)'}"></i>${tick !== null ? `<span class="btick" style="left:${tick * 100}%" title="Så langt i måneden"></span>` : ''}</div>
    <span class="muted small num">${over ? `<span class="over">Over med ${kr(sp - b)}</span>` : `${kr(b - sp)} igjen`}${tick !== null && !over && pct > tick ? ' · bruker raskere enn planlagt' : ''}</span></div>`;
}
function vKategorier() {
  const mk = ui.month, c = calc(mk, 'all'), B = S.settings.budgets;
  const cats = CATS.map(k => ({ k, sp: c.cats[k] || 0, b: B[k] || 0 }));
  const withB = cats.filter(x => x.b), noB = cats.filter(x => !x.b);
  const tb = withB.reduce((s,x) => s + x.b, 0), ts = withB.reduce((s,x) => s + x.sp, 0);
  let h = frame('budsjett', { month: true, scope: false });
  h += `<section class="card" style="margin-bottom:14px"><div class="muted small">Brukt av budsjettet i ${monthName(mk)}</div>
    <div class="num" style="font-size:30px;font-weight:700;letter-spacing:-.02em">${kr(ts)} <span class="muted" style="font-size:18px;font-weight:500">av ${kr(tb)}</span></div>
    ${tb ? `<div class="prog" style="margin-top:10px;height:10px"><i style="width:${Math.min(100, ts / tb * 100)}%;background:${ts > tb ? 'var(--red)' : 'var(--s1)'}"></i></div>` : ''}
    <p class="muted small" style="margin:10px 0 0">Budsjettet gjelder hele husholdningen og omfatter både faste utgifter og forbruk i kategorien. Den tynne streken viser hvor langt i måneden dere er.</p>
    <div style="display:flex;gap:14px;flex-wrap:wrap"><button class="link" data-act="suggestBudget">Foreslå ut fra de siste 3 månedene</button>${tb ? '<button class="link" data-act="clearBudget" style="color:var(--red)">Fjern alle</button>' : ''}</div></section>`;
  if (withB.length) h += `<div class="lh"><span>Med budsjett</span></div><div class="list">${withB.map(x => `<button class="row" data-budget="${esc(x.k)}" style="display:block">${budgetRow(x.k, x.sp, x.b, mk)}</button>`).join('')}</div>`;
  h += `<div class="lh"><span>Uten budsjett</span><span class="muted">trykk for å sette</span></div><div class="list">${noB.map(x => `<button class="row" data-budget="${esc(x.k)}"><span class="ic" style="background:${CATCOL[x.k] || '#8e8e93'}">${esc(x.k[0])}</span><span class="m"><b>${esc(x.k)}</b><small>Ikke satt</small></span><span class="a"><b class="num">${kr(x.sp)}</b></span><span class="chev">${I.chev}</span></button>`).join('')}</div>`;
  return h;
}
function openBudget(cat) {
  const b = S.settings.budgets[cat] || '';
  const avg = [1,2,3].map(i => calc(addMonth(curMonth(), -i), 'all').cats[cat] || 0).reduce((a,v) => a + v, 0) / 3;
  openSheet(`<div class="grab"></div><form id="bfrm" novalidate><div class="shead"><button type="button" data-act="close">Avbryt</button><h3>Budsjett for ${esc(cat.toLowerCase())}</h3><button class="sv" type="submit">Lagre</button></div>
    <div class="form"><div class="fld"><label for="f_budget">Per måned</label><input id="f_budget" inputmode="decimal" data-money placeholder="0 kr" value="${b ? NF.format(b) : ''}" autofocus></div></div>
    <p class="fhint num">Snitt de siste tre månedene: ${kr(avg)}.</p>
    ${b ? '<button type="button" class="btn danger full" data-act="rmBudget">Fjern budsjett</button>' : ''}</form>`);
  sheetState = { budget: cat };
  $('#bfrm').addEventListener('submit', e => { e.preventDefault(); const v = n($('#f_budget').value); if (v > 0) S.settings.budgets[cat] = v; else delete S.settings.budgets[cat]; save(); closeSheet(); render(); toast('Budsjettet er lagret'); });
}

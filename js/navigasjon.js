/* ---------- Tilstand for visning ---------- */
const ui = { open: {}, tacc: '', tab: 'oversikt', rper: 6, rcat: '', bper: 'm', scope: 'all', month: curMonth(), year: Number(curMonth().slice(0,4)), cat: '', q: '', last: { budsjett: 'kategorier', formue: 'lan' }, imp: null, sync: { state: '', msg: '' } };
const isTab = t => TABS.some(x => x[0] === t);
const tabFromHash = () => { const t = decodeURIComponent(location.hash.slice(1)); return isTab(t) ? t : ''; };
{ let t = tabFromHash(); if (!t) try { t = sessionStorage.getItem('fo.tab'); } catch {} if (isTab(t) && t !== 'import') ui.tab = t; }

/* ---------- Historikk ---------- */
// Hver fane og hvert åpne ark får en egen oppføring i nettleserhistorikken,
// så tilbake-knappen går ett steg tilbake i appen i stedet for å lukke siden.
// history.back() er asynkron: det som skal legges i historikken mens en back() venter, settes i kø til popstate kommer.
const tabUrl = t => t === 'oversikt' ? location.pathname + location.search : '#' + encodeURIComponent(t);
let histPending = 0, histQueue = [];
function histBack() { histPending++; history.back(); }
function histDo(fn) { if (histPending) histQueue.push(fn); else fn(); }
function goTab(t, push = true) {
  if (SUBS[GROUP[t]]) ui.last[GROUP[t]] = t;
  if (t !== 'rapport') ui.rcat = '';
  ui.tab = t; ui.cat = ''; try { sessionStorage.setItem('fo.tab', t); } catch {}
  render(); window.scrollTo(0,0);
  if (push) histDo(() => { if (history.state?.tab !== t || history.state.sheet) history.pushState({ tab: t }, '', tabUrl(t)); });
}

/* ---------- Navigasjon ---------- */
function renderNav() {
  const g = GROUP[ui.tab];
  $('#nav').innerHTML = '<div class="brand">Familieøkonomi</div>'
    + NAV.map(([k,l]) => `<button data-nav="${k}" ${g === k ? 'aria-current="page"' : ''}>${I[k]}<span>${l}</span></button>`).join('')
    + `<button class="mobonly" data-nav="mer" ${g === 'mer' ? 'aria-current="page"' : ''}>${I.mer}<span>Mer</span></button>`
    + '<div class="navsep">Mer</div>'
    + MORE.map(([k,l]) => `<button class="deskonly" data-tab="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${I[k] || I.bidrag}<span>${l}</span></button>`).join('');
}
function frame(group, opts = {}) {
  const t = { budsjett: 'Budsjett', formue: 'Formue' }[group];
  let h = head(t, opts);
  h += `<div class="seg subseg" role="tablist" aria-label="${t}">${SUBS[group].map(([k,l]) => `<button role="tab" data-tab="${k}" aria-pressed="${ui.tab === k}" aria-selected="${ui.tab === k}">${l}</button>`).join('')}</div>`;
  if (group === 'formue') h += nwStrip();
  if (opts.scope !== false) h += scopeSeg();
  return h;
}
function scopeSeg() {
  const o = [['all','Alle'], ...adults().map(p => [p.id, p.name]), ['f','Felles']];
  if (o.length > 4 || o.reduce((s,[,l]) => s + l.length, 0) > 30) return `<div class="chips" role="group" aria-label="Vis for" style="margin-bottom:14px">${o.map(([k,l]) => `<button data-scope="${k}" aria-pressed="${ui.scope === k}">${esc(l)}</button>`).join('')}</div>`;
  return `<div class="seg" role="group" aria-label="Vis for">${o.map(([k,l]) => `<button data-scope="${k}" aria-pressed="${ui.scope === k}">${esc(l)}</button>`).join('')}</div>`;
}
function head(title, opts = {}) {
  const st = ui.sync.state;
  const sub = opts.sub ?? (S.settings.syncUrl ? `<span class="syncdot ${st}"></span>${esc(ui.sync.msg || 'Google Sheets tilkoblet')}` : '');
  return `${opts.back ? '<button class="back" data-nav="mer">‹ Mer</button>' : ''}<header class="top"><div><h1>${esc(title)}</h1>${sub ? `<div class="hsub">${sub}</div>` : ''}</div>
  <div class="hact">${opts.month ? `${ui.month !== curMonth() ? '<button class="today" data-act="today">I dag</button>' : ''}<div class="stepper"><button data-mstep="-1" aria-label="Forrige måned">‹</button><span>${monthLabel(ui.month)}</span><button data-mstep="1" aria-label="Neste måned">›</button></div>` : ''}
  ${opts.year ? `<div class="stepper"><button data-ystep="-1" aria-label="Forrige år">‹</button><span>${ui.year}</span><button data-ystep="1" aria-label="Neste år">›</button></div>` : ''}
  ${opts.add ? `<button class="icbtn pri" data-add="${opts.add}" aria-label="Legg til">${I.plus}</button>` : ''}</div></header>`;
}
const meBanner = () => S.sample || me() || adults().length < 2 ? '' : `<div class="banner"><span>Hvem bruker denne enheten? Da foreslår skjemaene deg, og andre ser hva du har lagt inn.</span><span style="display:flex;gap:16px;flex-wrap:wrap">${adults().map(p => `<button class="link" data-act="setMe" data-id="${esc(p.id)}">Jeg er ${esc(p.name)}</button>`).join('')}</span></div>`;
const sampleBanner = () => S.sample ? `<div class="banner"><span>Du ser på <b>eksempeldata</b>, så du kan se hvordan det fungerer.</span><button class="link" data-act="clearSample">Start med tomt oppsett</button></div>` : '';

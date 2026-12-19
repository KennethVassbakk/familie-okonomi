/* ---------- Innstillinger ---------- */
const APPS_SCRIPT = `// Familieøkonomi – lagring i Google Sheets
// Bytt ut nøkkelen under med en egen, lang tekst. Bruk samme nøkkel i appen.
const TOKEN = 'bytt-meg-til-noe-langt-og-hemmelig';
const TABS = ['income','fixed','expenses','loans','payments','transfers','savings','savingtx','assets'];

function doGet(e) {
  if ((e.parameter.token || '') !== TOKEN) return out({ error: 'Feil nøkkel' });
  const ss = SpreadsheetApp.getActive(), data = {};
  TABS.forEach(t => { const sh = ss.getSheetByName(t); data[t] = sh ? read(sh) : []; });
  const s = ss.getSheetByName('settings');
  data.settings = s ? JSON.parse(s.getRange('A1').getValue() || '{}') : {};
  data.updatedAt = s ? Number(s.getRange('B1').getValue()) || 0 : 0;
  return out(data);
}

function doPost(e) {
  const body = JSON.parse(e.postData.contents);
  if (body.token !== TOKEN) return out({ error: 'Feil nøkkel' });
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const ss = SpreadsheetApp.getActive(), d = body.data;
    TABS.forEach(t => write(ss, t, d[t] || []));
    const s = ss.getSheetByName('settings') || ss.insertSheet('settings');
    s.getRange('A1:B1').setValues([[JSON.stringify(d.settings || {}), d.updatedAt || 0]]);
  } finally { lock.releaseLock(); }
  return out({ ok: true });
}

function write(ss, name, rows) {
  const sh = ss.getSheetByName(name) || ss.insertSheet(name);
  sh.clearContents();
  if (!rows.length) return;
  const keys = [...new Set(rows.flatMap(r => Object.keys(r)))];
  const cell = v => v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : (typeof v === 'string' && /^[=+\\-@]/.test(v) ? "'" + v : v);
  const vals = [keys].concat(rows.map(r => keys.map(k => cell(r[k]))));
  sh.getRange(1, 1, vals.length, keys.length).setValues(vals);
}

function read(sh) {
  const v = sh.getDataRange().getValues(); if (v.length < 2) return [];
  const keys = v[0], tz = Session.getScriptTimeZone();
  return v.slice(1).filter(r => r.some(c => c !== '')).map(r => {
    const o = {};
    keys.forEach((k, i) => { let c = r[i]; if (c instanceof Date) c = Utilities.formatDate(c, tz, 'yyyy-MM-dd'); if (typeof c === 'string' && /^[\\[{]/.test(c)) { try { c = JSON.parse(c); } catch (err) {} } if (c !== '') o[k] = c; });
    return o;
  });
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}`;

function vInnst() {
  const st = S.settings;
  const fld = (id, label, val, attrs = '') => `<div class="fld"><label for="${id}">${label}</label><input id="${id}" value="${esc(val)}" ${attrs}></div>`;
  return head('Innstillinger', { sub: '', back: true }) + `
  <div class="lh"><span>Familien</span></div>
  <div class="form">${st.people.map(p => `<div class="fld"><i class="dot" style="background:${ownerCol(p.id)};flex:none"></i><input id="pn_${esc(p.id)}" data-pname="${esc(p.id)}" value="${esc(p.name)}" aria-label="Navn" autocomplete="off" style="text-align:left">
    <select data-prole="${esc(p.id)}" aria-label="Rolle" style="flex:none;width:auto;direction:ltr"><option value="adult" ${p.role === 'adult' ? 'selected' : ''}>Voksen</option><option value="child" ${p.role === 'child' ? 'selected' : ''}>Barn</option></select>
    <button class="link" data-act="rmPerson" data-id="${esc(p.id)}" aria-label="Fjern ${esc(p.name)}" style="color:var(--red);flex:none;padding:0 4px">Fjern</button></div>`).join('')}</div>
  <div style="display:flex;gap:18px;margin:-6px 0 4px"><button class="link" data-act="addPerson" data-role="adult">Legg til voksen</button><button class="link" data-act="addPerson" data-role="child">Legg til barn</button></div>
  <p class="fhint" style="margin-top:2px">Voksne kan ha inntekt, betale regninger og bidra til felles. Barn kan eie egen sparing og egne fond. Utgifter og sparing som tilhører barn, deles som felles.</p>

  <div class="lh"><span>Hvem bruker denne enheten</span></div>
  <div class="seg" role="group" aria-label="Hvem bruker denne enheten" style="margin-bottom:6px">${adults().map(p => `<button data-act="setMe" data-id="${esc(p.id)}" aria-pressed="${me() === p.id}">${esc(p.name)}</button>`).join('')}</div>
  <p class="fhint" style="margin-top:2px">Gjelder bare denne enheten. Skjemaene foreslår deg, og det du legger inn, merkes med navnet ditt. Dette er ikke innlogging.</p>

  <div class="lh"><span>Felleskontoer</span></div>
  <div class="form">${accts().map(a => `<div class="fld"><i class="dot" style="background:var(--s3);flex:none"></i><input id="an_${esc(a.id)}" data-aname="${esc(a.id)}" value="${esc(a.name)}" aria-label="Kontonavn" autocomplete="off" style="text-align:left">${a.id !== 'f' ? `<button class="link" data-act="rmAcct" data-id="${esc(a.id)}" style="color:var(--red);flex:none;padding:0 4px">Fjern</button>` : '<span class="muted small" style="flex:none">Hovedkonto</span>'}</div>`).join('')}</div>
  <div style="margin:-6px 0 4px"><button class="link" data-act="addAcct">Legg til felleskonto</button></div>
  <p class="fhint" style="margin-top:2px">For eksempel en egen lånekonto eller regningskonto. Overføringer kan gå til hver konto, og regninger, lån og sparing kan trekkes fra dem. Felles inntekt som barnetrygd regnes inn på hovedkontoen.</p>

  <div class="lh"><span>Felles utgifter deles</span></div>
  <div class="form"><div class="fld"><div class="seg" role="group" aria-label="Fordeling" style="margin:6px 0">
    ${[['equal','Likt'],['income','Etter inntekt'],['custom','Egendefinert']].map(([k,l]) => `<button data-split="${k}" aria-pressed="${st.split === k}">${l}</button>`).join('')}</div></div>
    ${st.split === 'custom' ? adults().map(p => `<div class="fld"><label for="sh_${esc(p.id)}">${esc(p.name)}</label><input id="sh_${esc(p.id)}" data-pshare="${esc(p.id)}" inputmode="decimal" value="${n(st.customShares[p.id]) || ''}" placeholder="0"><span class="muted" style="flex:none">%</span></div>`).join('') + `<div class="fld"><span class="muted small">Sum ${Math.round(adults().reduce((s,p) => s + n(st.customShares[p.id]), 0))} %. Prosentene skaleres til 100 %.</span></div>` : ''}
  </div>
  <p class="fhint">Brukes i visningene for hver voksen og i tabellen «Per person».</p>

  <div class="lh"><span>Synkronisering med Google Sheets</span></div>
  <div class="form">
    ${fld('setUrl','Web app-URL',st.syncUrl,'type="url" inputmode="url" placeholder="https://script.google.com/…/exec" autocomplete="off" spellcheck="false" style="text-align:left"')}
    ${fld('setTok','Nøkkel',st.syncToken,'type="password" autocomplete="off" spellcheck="false" placeholder="Samme som i skriptet"')}
    <div class="fld"><label for="setAuto">Lagre automatisk</label><input id="setAuto" type="checkbox" ${st.autoSync ? 'checked' : ''} style="flex:none;width:22px;height:22px;accent-color:var(--blue)"></div>
  </div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin:-4px 0 6px"><button class="btn ghost" data-act="pull">Hent fra Sheets</button><button class="btn ghost" data-act="push">Lagre til Sheets</button></div>
  <p class="fhint" style="margin-top:6px"><span class="syncdot ${ui.sync.state}"></span>${esc(ui.sync.msg || (st.syncUrl ? 'Klar' : 'Ikke tilkoblet. Data lagres bare i denne nettleseren.'))}</p>
  <div class="card" style="margin-bottom:18px"><details><summary>Slik kobler du til Google Sheets (5 minutter)</summary>
    <ol class="steps">
      <li>Lag et nytt, tomt Google-regneark, for eksempel «Familieøkonomi».</li>
      <li>Velg <b>Utvidelser → Apps Script</b>, slett innholdet og lim inn koden under.</li>
      <li>Bytt ut <code>TOKEN</code> med en egen, lang hemmelig tekst og lagre.</li>
      <li>Velg <b>Implementer → Ny implementering → Nettapp</b>. Sett «Kjør som» til <b>deg selv</b> og «Hvem har tilgang» til <b>Alle</b>. Godkjenn tilgangen.</li>
      <li>Kopier nettapp-URL-en (slutter på <code>/exec</code>) og lim den og nøkkelen inn over. Trykk <b>Lagre til Sheets</b> første gang.</li>
      <li>Den andre voksne åpner sin kopi av filen, limer inn samme URL og nøkkel og trykker <b>Hent fra Sheets</b>.</li>
    </ol>
    <p class="muted small">Synk virker når filen åpnes på egen maskin eller fra egen nettside. Den virker ikke i forhåndsvisningen i Claude.</p>
    <p class="muted small">Alle som har både URL-en og nøkkelen, kan lese og endre dataene. Ikke del dem med andre. Dataene vises også som vanlige faner i regnearket. Endringer fra dere begge slås sammen rad for rad. Endrer dere samme rad samtidig, vinner den siste endringen.</p>
    <button class="btn ghost" data-act="copyScript">Kopier koden</button>
    <pre class="code" id="scriptcode">${esc(APPS_SCRIPT)}</pre></details></div>

  <div class="lh"><span>Data</span></div>
  <div class="list">
    <button class="row" data-act="export"><span class="ic" style="background:var(--s1)">↓</span><span class="m"><b>Eksporter sikkerhetskopi</b><small>Laster ned en JSON-fil med alle data</small></span><span class="chev">${I.chev}</span></button>
    <label class="row" style="cursor:pointer"><span class="ic" style="background:var(--s3)">↑</span><span class="m"><b>Importer sikkerhetskopi</b><small>Erstatter dataene her med innholdet i filen</small></span><span class="chev">${I.chev}</span><input type="file" id="importFile" accept=".json,application/json" hidden></label>
    ${S.sample ? `<button class="row" data-act="clearSample"><span class="ic" style="background:var(--s4)">✓</span><span class="m"><b>Start med tomt oppsett</b><small>Fjerner alle eksempeldata, også kontoer og barn</small></span><span class="chev">${I.chev}</span></button>` : ''}
    ${Object.keys(S.settings.rules).length ? `<button class="row" data-act="resetRules"><span class="ic" style="background:#8e8e93">↺</span><span class="m"><b>Nullstill importregler</b><small>${Object.keys(S.settings.rules).length} kategorier siden har lært fra importer</small></span><span class="chev">${I.chev}</span></button>` : ''}
    <button class="row" data-act="wipe"><span class="ic" style="background:var(--red)">×</span><span class="m"><b style="color:var(--red)">Slett data på denne enheten</b><small>Google Sheets røres ikke</small></span><span class="chev">${I.chev}</span></button>
  </div>
  <p class="muted small" style="margin:0 4px">Alt lagres i denne nettleseren. Uten Google Sheets må hver voksen bruke samme enhet, eller dere kan flytte data med sikkerhetskopi.</p>`;
}

/* ---------- Import fra bank ---------- */
const KEYWORDS = [
  [/kredittkort|kortfaktura|bank norwegian|re:?member|sas eurobonus|trumf visa|coop mastercard|komplett bank|instabank|santander|ikano|collector|resurs|klarna/, 'Kredittkort'],
  [/rema|kiwi|meny|coop|extra|obs\b|bunnpris|joker|spar\b|europris|matkroken|oda\b|bama|mat\b/, 'Mat'],
  [/circle k|esso|shell|uno-?x|st1|yx\b|ruter|vy\b|atb|skyss|kolumbus|bompenger|autopass|easypark|apcoa|onepark|flytoget|sas\b|norwegian|widerøe|taxi|bolt|uber|verksted|dekk/, 'Transport'],
  [/apotek|vitus|boots|lege|tannlege|legevakt|optiker|specsavers|fysio/, 'Helse'],
  [/netflix|spotify|hbo|max\b|viaplay|disney|tv ?2|youtube|apple\.com|icloud|google|telia|telenor|ice\b|talkmore|chilimobil|altibox|get\b|nrk|storytel|adobe|microsoft|patreon/, 'Abonnement'],
  [/h&m|hm\b|cubus|kappahl|lindex|zalando|dressmann|carlings|bik bok|xxl|intersport|sport ?1|nike|adidas|skoringen|eurosko|vic\b/, 'Klær'],
  [/fjordkraft|tibber|hafslund|elvia|tensio|lyse|bkk|strøm|nettleie|fortum|motkraft/, 'Strøm'],
  [/if skadeforsikring|gjensidige|tryg|fremtind|storebrand forsikring|frende|codan|forsikring/, 'Forsikring'],
  [/barnehage|sfo|aks\b|babyshop|jollyroom|lekia|br-?leker|ringo|barn/, 'Barn'],
  [/kino|sats|evo|fresh fitness|3t\b|ticketmaster|tikkio|restaurant|pizza|burger|mcdonald|starbucks|espresso|café|cafe|bar\b|pub\b|steam|playstation|xbox|nintendo|bok|ark\b|norli/, 'Fritid'],
  [/husleie|felleskost|obos|usbl|borettslag|ikea|jysk|bauhaus|maxbo|byggmax|obs bygg|clas ohlson|kid interiør|elkjøp|power\b|komplett/, 'Bolig']
];
const ruleKey = d => cleanDesc(d).toLowerCase().replace(/[^a-zæøå& ]+/g, ' ').trim().split(/\s+/).slice(0, 2).join(' ');
function guessCat(desc) {
  const k = ruleKey(desc); if (S.settings.rules[k]) return S.settings.rules[k];
  const low = desc.toLowerCase(); for (const [re, c] of KEYWORDS) if (re.test(low)) return c;
  return 'Annet';
}
function cleanDesc(s) {
  let t = String(s || '').replace(/\*\d{4}\s*/g, '').replace(/\b\d{2}\.\d{2}(\.\d{2,4})?\b/g, '').replace(/\b(NOK|SEK|EUR|USD|DKK)\s*[\d.,]+/gi, '').replace(/kurs:?\s*[\d.,]+/gi, '').replace(/\b(varekjøp|kortkjøp|visa|bankaxept|reservasjon|betaling|giro|overføring)\b/gi, '').replace(/\s{2,}/g, ' ').trim();
  t = t || String(s || '').trim();
  return t.length > 44 ? t.slice(0, 44).trim() + '…' : t;
}
function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '');
  const first = text.split(/\r?\n/).find(l => l.trim()) || '';
  const dl = [';', '\t', ','].map(c => [c, first.split(c).length]).sort((a,b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === dl) { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); f = ''; if (row.some(x => x.trim())) rows.push(row.map(x => x.trim())); row = []; }
    else f += c;
  }
  row.push(f); if (row.some(x => x.trim())) rows.push(row.map(x => x.trim()));
  return rows;
}
function parseAmt(s) {
  s = String(s ?? '').replace(/[\s\u00a0\u202f]|kr|nok/gi, ''); if (!s) return NaN;
  let neg = false; if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); } if (s.endsWith('-')) { neg = true; s = s.slice(0, -1); }
  s = s.replace(/[−–]/g, '-');
  if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (s.includes(',')) s = s.replace(',', '.');
  const v = Number(s); return isFinite(v) ? (neg ? -v : v) : NaN;
}
function parseDate(s) {
  s = String(s || '').trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  if ((m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/))) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${pad(m[2])}-${pad(m[1])}`; }
  return '';
}
function impSetup(text, src) {
  const rows = Array.isArray(text) ? text : parseCSV(text); if (!rows.length) { toast('Fant ingen rader i filen'); return; }
  const h0 = rows[0], header = h0.every(c => !parseDate(c) && isNaN(parseAmt(c)) || /[a-zæøå]/i.test(c)) && h0.some(c => /[a-zæøå]/i.test(c));
  const map = { date: -1, desc: -1, amount: -1, out: -1, in: -1 };
  if (header) h0.forEach((c, i) => { const l = c.toLowerCase();
    if (map.date < 0 && /^(dato|date|bokf|transaksjonsdato|bokført)/.test(l)) map.date = i;
    else if (map.desc < 0 && /(beskrivelse|forklaring|tekst|description|mottaker|merchant|navn|text)/.test(l)) map.desc = i;
    else if (map.out < 0 && /(ut fra|^ut$|uttak|debet|belastet|withdraw)/.test(l)) map.out = i;
    else if (map.in < 0 && /(inn på|^inn$|innskudd|kredit|deposit)/.test(l)) map.in = i;
    else if (map.amount < 0 && /(beløp|amount|^sum)/.test(l)) map.amount = i; });
  const body = header ? rows.slice(1) : rows, cols = Math.max(...rows.map(r => r.length));
  const score = (i, fn) => body.slice(0, 30).filter(r => fn(r[i])).length;
  if (map.date < 0) for (let i = 0; i < cols; i++) if (score(i, parseDate) > body.slice(0,30).length * .6) { map.date = i; break; }
  if (map.amount < 0 && map.out < 0) for (let i = cols - 1; i >= 0; i--) if (i !== map.date && score(i, v => !isNaN(parseAmt(v)) && /\d/.test(v)) > body.slice(0,30).length * .6) { map.amount = i; break; }
  if (map.desc < 0) { let best = -1, bl = 0; for (let i = 0; i < cols; i++) { if ([map.date, map.amount, map.out, map.in].includes(i)) continue; const L = body.slice(0,30).reduce((s,r) => s + (r[i] || '').length, 0); if (L > bl) { bl = L; best = i; } } map.desc = best; }
  const vals = map.amount >= 0 ? body.map(r => parseAmt(r[map.amount])).filter(v => !isNaN(v) && v) : [];
  const negExp = vals.some(v => v < 0) ? vals.filter(v => v < 0).length >= vals.filter(v => v > 0).length : false;
  ui.imp = { rows, header, map, negExp, owner: 'f', payer: 'f', txs: [], src: src || 'csv' };
  impBuild();
}
function loadPdfJs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  return new Promise((ok, fail) => { const V = '3.11.174', s = document.createElement('script');
    s.src = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${V}/pdf.min.js`;
    s.onload = () => { pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${V}/pdf.worker.min.js`; ok(pdfjsLib); };
    s.onerror = () => fail(new Error('pdf.js')); document.head.appendChild(s); });
}
async function pdfLines(buf) {
  const lib = await loadPdfJs(), doc = await lib.getDocument({ data: buf }).promise, lines = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const items = (await (await doc.getPage(p)).getTextContent()).items.filter(it => it.str.trim());
    const rows = [];  // samle tekstbiter med (nesten) samme høyde til én linje
    items.forEach(it => { const y = it.transform[5], r = rows.find(r => Math.abs(r.y - y) < 3); r ? r.it.push(it) : rows.push({ y, it: [it] }); });
    rows.sort((a,b) => b.y - a.y).forEach(r => lines.push(r.it.sort((a,b) => a.transform[4] - b.transform[4]).map(i => i.str.trim()).join('  ')));
  }
  return lines;
}
// En linje på en kortfaktura: dato (ev. to datoer), beskrivelse og beløp til slutt (ev. med valutabeløp i mellom)
function invoiceRows(lines) {
  const out = [['Dato', 'Beskrivelse', 'Beløp']], td = today(), AMT = /(-?\s?\d{1,3}(?:[ .\u00a0]\d{3})*,\d{2}\s?-?)\s*(?:kr|nok)?\s*$/i;
  lines.forEach(l => {
    const m = l.match(/^\s*(\d{1,2}\.\d{1,2}(?:\.\d{2,4})?)\s+(?:\d{1,2}\.\d{1,2}(?:\.\d{2,4})?\s+)?(.*)$/); if (!m) return;
    const a = m[2].match(AMT); if (!a) return;
    let d = m[1]; if (d.split('.').length === 2) { const y = Number(td.slice(0,4)), c = `${d}.${y}`; d = parseDate(c) > td ? `${d}.${y - 1}` : c; }
    const desc = m[2].slice(0, a.index).replace(/\b(NOK|SEK|EUR|USD|DKK|GBP)\s*-?[\d .,]+\s*$/i, '').replace(/-?[\d .]+,\d{2}\s*(NOK|SEK|EUR|USD|DKK|GBP)?\s*$/i, '').trim();
    if (!desc || /^(saldo|sum|totalt|forfall|minste|å betale|overført)/i.test(desc)) return;
    out.push([d, desc, a[1].replace(/\s/g, '')]);
  });
  return out;
}
async function impPdf(buf) {
  let lines; try { lines = await pdfLines(buf); } catch { toast('PDF-en kunne ikke leses. Prøv igjen med nett, eller bruk CSV.'); return; }
  const rows = invoiceRows(lines);
  if (rows.length < 2) { toast('Fant ingen kjøp i PDF-en. Er det en skannet faktura, må du bruke CSV.'); return; }
  impSetup(rows, 'pdf'); render();
}
function impBuild() {
  const I_ = ui.imp, body = I_.header ? I_.rows.slice(1) : I_.rows, mp = I_.map; let skipped = 0, bad = 0;
  I_.txs = [];
  body.forEach(r => {
    const date = parseDate(r[mp.date]); if (!date) { bad++; return; }
    let amt = 0;
    if (mp.amount >= 0) { const v = parseAmt(r[mp.amount]); if (isNaN(v) || !v) { bad++; return; } if (I_.negExp ? v < 0 : v > 0) amt = Math.abs(v); else { skipped++; return; } }
    else if (mp.out >= 0) { const o = parseAmt(r[mp.out]); if (isNaN(o) || !o) { skipped++; return; } amt = Math.abs(o); }
    else { bad++; return; }
    const raw = r[mp.desc] || '', name = cleanDesc(raw), ref = `${date}|${amt}|${raw}`;
    const dup = S.expenses.some(e => e.ref === ref || (e.date === date && Math.abs(e.amount - amt) < .5 && e.name.toLowerCase() === name.toLowerCase()));
    const cat = guessCat(raw), card = cat === 'Kredittkort' && I_.src === 'csv';  // betaling av kortregningen i en kontoutskrift
    I_.txs.push({ date, amount: amt, raw, name, ref, cat, guess: cat, on: !dup && !card, dup, card, who: I_.owner });
  });
  I_.skipped = skipped; I_.bad = bad;
  I_.txs.sort((a,b) => b.date.localeCompare(a.date));
}
function vImport() {
  let h = head('Importer kjøp', { back: true, sub: '' });
  const I_ = ui.imp;
  if (!I_) return h + `<section class="card"><h2>1. Last opp transaksjoner</h2>
    <p style="margin:0 0 12px">Velg en kontoutskrift fra nettbanken som CSV-fil, eller en kredittkortfaktura som PDF. Filen leses bare i nettleseren din og sendes ikke noe sted.</p>
    <label class="btn pri" style="display:inline-flex;align-items:center;cursor:pointer">Velg fil (CSV eller PDF)<input type="file" id="impFile" accept=".csv,.txt,text/csv,.pdf,application/pdf" hidden></label>
    <details style="margin-top:10px"><summary>Eller lim inn teksten</summary><textarea class="paste" id="impText" placeholder="Dato;Forklaring;Beløp&#10;01.12.2026;REMA 1000 SENTRUM;-345,90"></textarea><button class="btn ghost" data-act="impPaste" style="margin-top:8px">Les inn</button></details>
    <p class="muted small" style="margin:14px 0 0">Siden kjenner igjen vanlige kolonner som dato, forklaring, beløp eller ut/inn fra norske banker. Hvis noe blir feil, kan du rette kolonnene i neste steg. PDF må være en faktura med tekst (ikke skannet), og første gang lastes en PDF-leser fra nettet.</p></section>`;
  const hdr = I_.header ? I_.rows[0] : I_.rows[0].map((_,i) => 'Kolonne ' + (i + 1));
  const opt = (k, label, allowNone) => `<div class="fld"><label for="map_${k}">${label}</label><select id="map_${k}" data-map="${k}">${allowNone ? `<option value="-1" ${I_.map[k] < 0 ? 'selected' : ''}>Ingen</option>` : ''}${hdr.map((c,i) => `<option value="${i}" ${I_.map[k] === i ? 'selected' : ''}>${esc(c || 'Kolonne ' + (i + 1))}</option>`).join('')}</select></div>`;
  const on = I_.txs.filter(t => t.on), sum = on.reduce((s,t) => s + t.amount, 0), dups = I_.txs.filter(t => t.dup).length;
  h += `<section class="card" style="margin-bottom:14px"><h2>2. Sjekk kolonnene <small>${I_.rows.length - (I_.header ? 1 : 0)} rader</small></h2>
    <div class="form mapgrid" style="background:var(--fill);margin-bottom:10px">${opt('date','Dato')}${opt('desc','Beskrivelse')}${opt('amount','Beløp', true)}${I_.map.amount < 0 ? opt('out','Ut fra konto', true) : ''}
      ${I_.map.amount >= 0 ? `<div class="fld"><label for="impNeg">Utgifter er</label><select id="impNeg"><option value="1" ${I_.negExp ? 'selected' : ''}>Negative tall</option><option value="0" ${!I_.negExp ? 'selected' : ''}>Positive tall</option></select></div>` : ''}
      <div class="fld"><label for="impHeader">Første rad er overskrift</label><input type="checkbox" id="impHeader" ${I_.header ? 'checked' : ''} style="flex:none;width:22px;height:22px;accent-color:var(--blue)"></div></div>
    <div class="small muted" style="margin:6px 0 4px">Hvem betaler? Gjelder alle radene. Du kan endre hver rad under.</div>
    <div class="${payerOpts().length > 4 ? 'chips' : 'seg'}" role="group" aria-label="Konto">${payerOpts().map(([o,l]) => `<button data-impown="${o}" aria-pressed="${I_.owner === o}">${esc(l)}</button>`).join('')}</div>
    <p class="muted small" style="margin:0">${I_.skipped ? `${I_.skipped} ${I_.skipped === 1 ? 'innbetaling' : 'innbetalinger'} er hoppet over. ` : ''}${I_.bad ? `${I_.bad} ${I_.bad === 1 ? 'rad' : 'rader'} kunne ikke leses. ` : ''}${dups ? `${dups} ser ut til å være importert før og er ikke valgt.` : ''}</p></section>`;
  h += `<section class="card" style="padding:0;overflow:hidden"><div style="padding:18px 18px 8px"><h2 style="margin:0">3. Gå gjennom <small class="num">${on.length} valgt · ${kr(sum)}</small></h2><p class="muted small" style="margin:6px 0 0">Kategoriene er forslag. Siden husker rettelsene dine til neste import. ${I_.txs.some(t => t.card) ? 'Betaling av kortregningen er ikke valgt, så den ikke telles to ganger når kortkjøpene importeres for seg.' : ''}</p></div>
    ${I_.txs.length ? I_.txs.slice(0, 300).map((t,i) => `<div class="improw ${t.dup ? 'dup' : ''}"><input type="checkbox" data-impchk="${i}" ${t.on ? 'checked' : ''} aria-label="Ta med ${esc(t.name)}">
      <span style="display:grid"><b style="font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(t.name)}</b><small class="muted">${dateLabel(t.date)} ${t.date.slice(0,4)}${t.dup ? ' · finnes allerede' : ''}${t.card ? ' · kortbetaling' : ''}</small></span><b class="num">${kr(t.amount)}</b>
      <span class="impsel"><select data-impcat="${i}" aria-label="Kategori">${CATS.map(c => `<option ${t.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select><select data-impwho="${i}" aria-label="Betales fra">${payerOpts().map(([o,l]) => `<option value="${esc(o)}" ${t.who === o ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></span></div>`).join('') : '<div class="empty">Fant ingen utgifter. Sjekk kolonnene over.</div>'}
    ${I_.txs.length > 300 ? `<p class="muted small" style="padding:10px 16px">Viser de 300 nyeste av ${I_.txs.length}. Alle valgte blir importert.</p>` : ''}</section>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin:14px 0"><button class="btn pri" data-act="impDo" ${on.length ? '' : 'disabled'}>Importer ${on.length} kjøp</button><button class="btn" data-act="impReset">Start på nytt</button></div>`;
  return h;
}

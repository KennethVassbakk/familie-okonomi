// Familieøkonomi – lagring i Google Sheets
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
  const cell = v => v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : (typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v);
  const vals = [keys].concat(rows.map(r => keys.map(k => cell(r[k]))));
  sh.getRange(1, 1, vals.length, keys.length).setValues(vals);
}

function read(sh) {
  const v = sh.getDataRange().getValues(); if (v.length < 2) return [];
  const keys = v[0], tz = Session.getScriptTimeZone();
  return v.slice(1).filter(r => r.some(c => c !== '')).map(r => {
    const o = {};
    keys.forEach((k, i) => { let c = r[i]; if (c instanceof Date) c = Utilities.formatDate(c, tz, 'yyyy-MM-dd'); if (typeof c === 'string' && /^[\[{]/.test(c)) { try { c = JSON.parse(c); } catch (err) {} } if (c !== '') o[k] = c; });
    return o;
  });
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

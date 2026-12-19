/* ---------- Synk ---------- */
function setSync(state, msg) { ui.sync = { state, msg }; const el = document.querySelector('.hsub'); if (ui.tab !== 'innst' && el && S.settings.syncUrl) el.innerHTML = `<span class="syncdot ${state}"></span>${esc(msg)}`; if (ui.tab === 'innst') { const p = document.querySelector('.fhint .syncdot'); if (p) p.parentElement.innerHTML = `<span class="syncdot ${state}"></span>${esc(msg)}`; } }
const timeNow = () => new Date().toLocaleTimeString('nb-NO',{hour:'2-digit',minute:'2-digit'});
function payload() { const { syncUrl, syncToken, ...settings } = S.settings; const { deleted, ...rest } = S; return { ...rest, settings: { ...settings, _deleted: deleted } }; }
function mergeRemote(d) {
  const keep = { syncUrl: S.settings.syncUrl, syncToken: S.settings.syncToken, autoSync: S.settings.autoSync, lastBackup: S.settings.lastBackup };
  const R = normalize({ ...d, settings: { ...d.settings, ...keep } });
  const del = { ...S.deleted }; Object.entries(R.deleted).forEach(([id, t]) => { if (!del[id] || t > del[id]) del[id] = t; });
  const out = { ...S, deleted: del, sample: S.sample && !COLLS.some(k => R[k].length) };
  if ((R.settings._u || 0) > (S.settings._u || 0)) out.settings = { ...R.settings, ...keep };
  COLLS.forEach(k => { const m = new Map(S[k].map(x => [x.id, x])); R[k].forEach(x => { const l = m.get(x.id); if (!l || (x.u || 0) > (l.u || 0)) m.set(x.id, x); });
    out[k] = [...m.values()].filter(x => !(del[x.id] && del[x.id] >= (x.u || 0))); });
  if (!S.sample || COLLS.some(k => R[k].length)) out.sample = false;
  const changedLocal = JSON.stringify(COLLS.map(k => out[k].map(x => x.id + (x.u || 0)).sort())) !== JSON.stringify(COLLS.map(k => R[k].map(x => x.id + (x.u || 0)).sort())) || out.settings._u !== R.settings._u;
  return { merged: normalize(out), needPush: changedLocal };
}
async function pull(manual) {
  const { syncUrl, syncToken } = S.settings; if (!syncUrl) { if (manual) toast('Lim inn web app-URL først'); return; }
  setSync('busy', 'Henter …');
  try {
    const r = await fetch(syncUrl + (syncUrl.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(syncToken), { redirect: 'follow' });
    const d = await r.json(); if (d.error) throw new Error(d.error);
    if (S.sample && COLLS.some(k => (d[k] || []).length)) COLLS.forEach(k => S[k] = []);
    const { merged, needPush } = mergeRemote(d);
    S = merged; buildSnap(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
    render(); setSync('ok', 'Synket ' + timeNow());
    if (needPush) await post(true);
    if (manual) toast('Data hentet og slått sammen');
  } catch (e) { setSync('bad', 'Kunne ikke hente: ' + (e.message || 'nettverksfeil')); if (manual) toast('Kunne ikke hente fra Sheets'); }
}
let pushing = false;
async function push(silent) {
  const { syncUrl, syncToken } = S.settings; if (!syncUrl) { if (!silent) toast('Lim inn web app-URL først'); return; }
  if (pushing) return; pushing = true;
  try {
    setSync('busy', 'Synker …');
    const g = await fetch(syncUrl + (syncUrl.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(syncToken), { redirect: 'follow' });
    const d = await g.json(); if (d.error) throw new Error(d.error);
    const { merged } = mergeRemote(d); S = merged; buildSnap(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
    if (!$('#scrim')) render();
    await post(silent);
  } catch (e) { setSync('bad', 'Kunne ikke synke: ' + (e.message || 'nettverksfeil')); if (!silent) toast('Kunne ikke lagre til Sheets'); }
  finally { pushing = false; }
}
async function post(silent) {
  const { syncUrl, syncToken } = S.settings;
  setSync('busy', 'Lagrer …');
  try {
    const r = await fetch(syncUrl, { method: 'POST', body: JSON.stringify({ token: syncToken, data: payload() }), redirect: 'follow' });
    const d = await r.json(); if (d.error) throw new Error(d.error);
    setSync('ok', 'Lagret ' + timeNow()); if (!silent) toast('Lagret til Google Sheets');
  } catch (e) { setSync('bad', 'Kunne ikke lagre: ' + (e.message || 'nettverksfeil')); if (!silent) toast('Kunne ikke lagre til Sheets'); }
}

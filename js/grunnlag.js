/* ---------- Grunnlag ---------- */
const KEY = 'familieokonomi.v1';
const ME_KEY = 'familieokonomi.me';  // hvem som bruker denne enheten; lagres bare lokalt, synkes ikke
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n = v => { const x = Number(String(v ?? '').replace(/\s|kr/g,'').replace(',','.')); return isFinite(x) ? x : 0; };
const NF = new Intl.NumberFormat('nb-NO',{maximumFractionDigits:0});
const kr = v => NF.format(Math.round(v)) + ' kr';
const krShort = v => Math.abs(v) >= 1e6 ? (v/1e6).toLocaleString('nb-NO',{maximumFractionDigits:1}) + ' mill' : Math.abs(v) >= 1000 ? NF.format(Math.round(v/1000)) + 'k' : NF.format(Math.round(v));
const uid = () => 'x' + Math.random().toString(36).slice(2,10);
const pad = x => String(x).padStart(2,'0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; };
const curMonth = () => today().slice(0,7);
const addMonth = (k, d) => { let [y,m] = k.split('-').map(Number); m += d; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return `${y}-${pad(m)}`; };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const monthLabel = (k, short) => { const [y,m] = k.split('-').map(Number); return cap(new Date(y,m-1,1).toLocaleDateString('nb-NO', short ? {month:'short'} : {month:'long',year:'numeric'})).replace('.',''); };
const monthName = k => { const [y,m] = k.split('-').map(Number); return new Date(y,m-1,1).toLocaleDateString('nb-NO',{month:'long'}); };
const dateLabel = d => { if (!d) return ''; const [y,m,dd] = d.split('-').map(Number); return new Date(y,m-1,dd).toLocaleDateString('nb-NO',{day:'numeric',month:'short'}); };

const FREQ = { m:{l:'Månedlig',f:1}, q:{l:'Kvartalsvis',f:1/3}, y:{l:'Årlig',f:1/12}, w:{l:'Ukentlig',f:52/12}, once:{l:'Engangsbeløp',f:0} };
const CATS = ['Bolig','Strøm','Mat','Transport','Barn','Forsikring','Abonnement','Helse','Fritid','Klær','Kredittkort','Annet'];
const SAVETYPES = ['Sparekonto','Buffer','BSU','Fond og aksjer','Barnesparing','Pensjon / IPS','Annet'];
const CATCOL = {Bolig:'#007aff',Strøm:'#ff9f0a',Mat:'#34c759',Transport:'#5856d6',Barn:'#ff2d55',Forsikring:'#5ac8fa',Abonnement:'#af52de',Helse:'#ff3b30',Fritid:'#30b0c7',Klær:'#a2845e',Kredittkort:'#bf5af2',Sparing:'#00c7be',Annet:'#8e8e93',Lån:'#636366'};
const LOANTYPES = ['Boliglån','Billån','Studielån','Forbrukslån','Kredittkort','Annet'];
const INCATS = ['Lønn','Barnebidrag','Barnetrygd','Kontantstøtte','NAV-ytelse','Utleie','Bonus','Feriepenger','Gave','Annet'];
const INCOL = {Lønn:'#007aff',Barnebidrag:'#ff2d55',Barnetrygd:'#ff9f0a',Kontantstøtte:'#ffcc00',['NAV-ytelse']:'#5856d6',Utleie:'#34c759',Bonus:'#00c7be',Feriepenger:'#30b0c7',Gave:'#af52de',Annet:'#8e8e93'};

/* ---------- Ikoner ---------- */
const I = {
 oversikt:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/></svg>',
 inntekt:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>',
 faste:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5"/><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5"/></svg>',
 forbruk:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h3"/></svg>',
 lan:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 10.5 12 4l8.5 6.5"/><path d="M5.5 9v10.5h13V9"/><path d="M10 19.5v-5h4v5"/></svg>',
 innst:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4m0 13.6v2.4M2.8 12h2.4m13.6 0h2.4M5.5 5.5l1.7 1.7m9.6 9.6 1.7 1.7M5.5 18.5l1.7-1.7m9.6-9.6 1.7-1.7"/></svg>',
 bidrag:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="9" cy="12" r="5.5"/><circle cx="15" cy="12" r="5.5"/></svg>',
 sparing:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="7.5" width="15" height="13" rx="3"/><path d="M8 7.5V4.5h8v3M12 17.5v-6m-2.5 2.5L12 11.5l2.5 2.5"/></svg>',
 budsjett:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5H12Z"/><path d="M15 3.9A8.5 8.5 0 0 1 20.1 9H15Z"/></svg>',
 formue:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16M6 16.5V11m4 5.5V8m4 8.5v-6m4 6V5"/></svg>',
 mer:'<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="6" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="18" cy="12" r="1.8"/></svg>',
 aar:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4m8-4v4"/></svg>',
 import:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5Z"/><path d="M14 3.5v5h5M12 11.5v6m-2.5-2.5L12 17.5l2.5-2.5"/></svg>',
 trans:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h13m-3.5-3.5L17 7l-3.5 3.5"/><path d="M20 17H7m3.5-3.5L7 17l3.5 3.5"/></svg>',
 rapport:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5h16"/><path d="M4 15l4.5-4.5 3.5 3 7-7"/><path d="M15 6.5h4v4"/></svg>',
 check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
 plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
 chev:'<svg width="8" height="13" viewBox="0 0 8 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m1.5 1.5 5 5-5 5"/></svg>',
 sync:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.6 1.5A3.8 3.8 0 0 1 17.5 18H7Z"/></svg>'
};
const TABS = [['oversikt','Oversikt'],['inntekt','Inntekt'],['faste','Faste utgifter'],['kategorier','Budsjett'],['forbruk','Forbruk'],['lan','Lån'],['sparing','Sparing'],['eiendeler','Eiendeler'],['kontoer','Kontoer'],['bidrag','Bidrag'],['trans','Transaksjoner'],['rapport','Rapporter'],['aar','Årsoversikt'],['import','Importer fra bank'],['innst','Innstillinger'],['mer','Mer']];
const GROUP = { inntekt:'budsjett', faste:'budsjett', kategorier:'budsjett', lan:'formue', sparing:'formue', eiendeler:'formue', kontoer:'formue', bidrag:'mer', trans:'mer', rapport:'mer', aar:'mer', import:'mer', innst:'mer', mer:'mer', oversikt:'oversikt', forbruk:'forbruk' };
const SUBS = { budsjett: [['kategorier','Kategorier'],['faste','Faste'],['inntekt','Inntekt']], formue: [['lan','Lån'],['sparing','Sparing'],['eiendeler','Eiendeler'],['kontoer','Kontoer']] };
const NAV = [['oversikt','Oversikt'],['budsjett','Budsjett'],['forbruk','Forbruk'],['formue','Formue']];
const MORE = [['trans','Transaksjoner'],['rapport','Rapporter'],['bidrag','Bidrag'],['aar','Årsoversikt'],['import','Importer fra bank'],['innst','Innstillinger']];
const ASSETTYPES = ['Bolig','Hytte','Bil','Båt','Annet'];
const MONTHS = ['januar','februar','mars','april','mai','juni','juli','august','september','oktober','november','desember'];
const COLLS = ['income','fixed','expenses','loans','payments','transfers','savings','savingtx','assets'];

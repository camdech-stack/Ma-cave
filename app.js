import * as store from './store.js';
import { settings, saveSettings, status } from './store.js';
import { suggest, IDEAS } from './pairing.js';

/* ================= utilitaires ================= */
const COLORS = { rouge: 'Rouge', blanc: 'Blanc', rose: 'Rosé', champagne: 'Champagne', effervescent: 'Effervescent', liquoreux: 'Liquoreux', autre: 'Autre' };
const VIN_COLORS = ['rouge', 'blanc', 'rose', 'effervescent', 'liquoreux', 'autre'];
const DOSAGES = { 'brut-nature': 'Brut nature', 'extra-brut': 'Extra-brut', brut: 'Brut', sec: 'Sec', 'demi-sec': 'Demi-sec', doux: 'Doux' };
const STYLES = { 'blanc-de-blancs': 'Blanc de blancs', 'blanc-de-noirs': 'Blanc de noirs', assemblage: 'Assemblage', rose: 'Rosé' };
const kindOf = b => b.kind || (b.color === 'champagne' ? 'champagne' : 'vin');
const REASONS = { offerte: 'Offerte', vendue: 'Vendue', cassee: 'Cassée / bouchonnée', autre: 'Autre' };
const YEAR = new Date().getFullYear();
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => new Date().toISOString().slice(0, 10);
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const dateOf = d => new Date(d + (d.length === 10 ? 'T12:00' : ''));
const fmtDate = d => d ? dateOf(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const fmtMonth = d => { if (!d) return 'Sans date'; const s = dateOf(d).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); return s[0].toUpperCase() + s.slice(1); };
const plural = (n, w, p = w + 's') => `${n} ${n > 1 ? p : w}`;
const stars = n => n ? '★'.repeat(n) + '<span style="opacity:.3">' + '★'.repeat(5 - n) + '</span>' : '';
const title = b => b.name || b.producer || 'Vin sans nom';
const sub = b => [b.name && b.producer && b.producer !== b.name ? b.producer : '', kindOf(b) === 'champagne' ? DOSAGES[b.dosage] : b.appellation || b.region, b.vintage || (kindOf(b) === 'champagne' ? 'Non millésimé' : '')].filter(Boolean).join(' · ');
const toInt = v => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : null; };
const units = () => store.layout();
const unitName = id => units().find(u => u.id === id)?.name || 'Emplacement supprimé';
const locLabel = (b, sep = ' · ') => b.cellar ? unitName(b.cellar) + (b.shelf ? sep + 'étagère ' + b.shelf : '') : '';
const icon = {
  glass: '<svg viewBox="0 0 24 24"><path d="M7 3h10l-1 7a4 4 0 0 1-8 0L7 3z"/><path d="M12 14v6"/><path d="M8 21h8"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  camera: '<svg viewBox="0 0 24 24"><path d="M3 8h3l2-3h8l2 3h3v12H3z"/><circle cx="12" cy="13" r="4"/></svg>',
  box: '<svg viewBox="0 0 24 24"><path d="M3 21V9l9-6 9 6v12"/><path d="M7 21v-8h10v8"/><path d="M7 17h10"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  fork: '<svg viewBox="0 0 24 24"><path d="M7 3v8a2 2 0 0 0 2 2v8M11 3v8a2 2 0 0 1-2 2M9 3v6"/><path d="M17 21V3c-2 1-3 4-3 8h3"/></svg>',
};
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); }
async function guard(fn) { try { await fn(); } catch (e) { toast(e.message || String(e)); } }

/* ================= état de l'interface ================= */
const st = {
  tab: 'cave',
  cave: { cellar: 'all', color: 'all', groupBy: 'shelf', q: '', soon: false },
  bues: { mode: 'bues', degust: false, q: '' },
  degust: { q: '' },
  auth: { email: '', password: '', code: '', name: '' },
};
let sheet = null, F = null;
const exits = () => store.bottles().filter(b => b.status === 'sortie');

/* ================= cartes ================= */
const thumb = b => `<div class="thumb">${b.photo ? `<img src="${b.photo}" alt="" loading="lazy">` : `<span style="color:var(--${{ rose: 'rose', blanc: 'blanc', champagne: 'bulles', effervescent: 'bulles', liquoreux: 'liquoreux' }[b.color] || 'rouge'})">${icon.glass}</span>`}</div>`;
function apogee(b) {
  if (b.drinkUntil && b.drinkUntil < YEAR) return '<span class="tag warn">Apogée passée</span>';
  if (b.drinkFrom && b.drinkFrom > YEAR) return `<span class="tag">Dès ${b.drinkFrom}</span>`;
  if (b.drinkFrom || b.drinkUntil) return '<span class="tag gold">À boire</span>';
  return '';
}
const isSoon = b => b.drinkUntil && b.drinkUntil <= YEAR + 1 && (!b.drinkFrom || b.drinkFrom <= YEAR);
function caveCard(g) {
  const b = g.rep;
  return `<button class="bottle" data-act="open" data-ids="${g.ids.join(',')}">${thumb(b)}
    <div class="t"><div class="name"><span class="dot c-${b.color || 'autre'}"></span>${esc(title(b))}</div><div class="meta">${esc(sub(b))}</div>
    <div class="loc">${b.cellar ? `<span class="tag">${esc(unitName(b.cellar))}${b.shelf ? ' · ét. ' + esc(b.shelf) : ''}</span>` : ''}${b.position ? `<span class="tag">${esc(b.position)}</span>` : ''}${apogee(b)}</div></div>
    <div class="qty">${g.ids.length > 1 ? '×' + g.ids.length : ''}</div></button>`;
}
function logCard(b) {
  const drunk = b.status === 'degust' || b.exit?.drunk;
  const rating = b.status === 'degust' ? b.rating : b.exit?.rating;
  const date = b.status === 'degust' ? b.tastedAt : b.exit?.date;
  const tag = b.status === 'degust' ? `<span class="tag gold">Dégustation${b.place ? ' · ' + esc(b.place) : ''}</span>`
    : drunk ? '<span class="tag">Ma cave</span>' : `<span class="tag">${esc(REASONS[b.exit?.reason] || 'Sortie')}</span>`;
  return `<button class="bottle" data-act="open" data-ids="${b.id}">${thumb(b)}
    <div class="t"><div class="name"><span class="dot c-${b.color || 'autre'}"></span>${esc(title(b))}</div><div class="meta">${esc(sub(b))}</div>
    <div class="loc">${tag}<span class="tag">${esc(fmtDate(date))}</span></div></div><div class="stars">${stars(rating)}</div></button>`;
}
const empty = (ic, h, p, btn = '') => `<div class="empty">${ic}<h3>${h}</h3><p>${p}</p>${btn}</div>`;
const searchBox = (key, ph) => `<label class="search">${icon.search}<input type="search" data-q="${key}" placeholder="${ph}" value="${esc(st[key].q)}" autocomplete="off"></label>`;
const matches = (b, q) => !q || norm(q).split(/\s+/).every(w => norm([b.name, b.producer, b.appellation, b.region, b.country, b.grapes, b.vintage, b.notes, b.position, b.place, b.exit?.notes, b.exit?.occasion].join(' ')).includes(w));
const bucketList = (buckets, cardFn) => buckets.map(([name, items, extra]) => `<section class="group"><div class="group-h"><h3>${esc(name)}</h3><span>${extra ?? plural(items.length, 'bouteille')}</span></div><div class="list">${items.map(cardFn).join('')}</div></section>`).join('');

/* ================= vue : ma cave ================= */
const groupKey = b => [norm(b.producer), norm(b.name), b.vintage || '', b.color, b.dosage || '', b.cellar, b.shelf || '', norm(b.position)].join('|');
function aggregate(list) {
  const m = new Map();
  for (const b of list) { const k = groupKey(b); if (!m.has(k)) m.set(k, { rep: b, ids: [] }); m.get(k).ids.push(b.id); }
  return [...m.values()];
}
function bucketize(groups, by) {
  const m = new Map();
  for (const g of groups) {
    const b = g.rep; let k, order;
    if (by === 'shelf') {
      const ui = units().findIndex(u => u.id === b.cellar);
      k = b.cellar ? `${unitName(b.cellar)} · ${b.shelf ? 'étagère ' + b.shelf : 'sans étagère'}` : 'Emplacement à définir';
      order = `${String(ui < 0 ? 999 : ui).padStart(3, '0')}-${String(b.shelf || 999).padStart(3, '0')}`;
    } else if (by === 'vintage') { k = b.vintage ? String(b.vintage) : 'Non millésimé'; order = b.vintage ? String(9999 - b.vintage) : 'zzzz'; }
    else if (by === 'region') { k = b.region || b.country || 'Région inconnue'; order = b.region || b.country ? norm(k) : 'zzz'; }
    else if (by === 'color') { k = COLORS[b.color] || 'Autre'; order = Object.keys(COLORS).indexOf(b.color) + ''; }
    else { // à boire
      const [lbl, o] = b.drinkUntil && b.drinkUntil < YEAR ? ['Apogée passée', 0] : isSoon(b) ? ['À boire cette année', 1] : b.drinkFrom && b.drinkFrom > YEAR ? ['À garder', 3] : b.drinkFrom || b.drinkUntil ? ['À boire', 2] : ['Sans indication', 4];
      k = lbl; order = String(o);
    }
    if (!m.has(k)) m.set(k, { items: [], order });
    m.get(k).items.push(g);
  }
  return [...m.entries()].sort((a, b) => a[1].order.localeCompare(b[1].order)).map(([k, v]) => [k, v.items, plural(v.items.reduce((n, g) => n + g.ids.length, 0), 'bouteille')]);
}
const inCave = () => store.bottles().filter(b => b.status === 'cave');
function caveResults() {
  const all = inCave(), c = st.cave;
  let list = all.filter(b => (c.cellar === 'all' || b.cellar === c.cellar) && (c.color === 'all' || b.color === c.color) && (!c.soon || isSoon(b) || (b.drinkUntil && b.drinkUntil < YEAR)) && matches(b, c.q));
  if (!list.length) return all.length ? empty(icon.search, 'Rien ici', 'Aucune bouteille ne correspond à ces filtres.')
    : empty(icon.box, 'Ta cave est vide', 'Ajoute ta première bouteille avec le bouton +.');
  return bucketList(bucketize(aggregate(list), c.groupBy), caveCard);
}
const chip = (act, k, v, label, on) => `<button class="chip ${on ? 'on' : ''}" data-act="${act}" data-k="${k}" data-v="${v}">${label}</button>`;
const views = {
  cave: {
    html() {
      const all = inCave(), c = st.cave, soon = all.filter(b => isSoon(b) || (b.drinkUntil && b.drinkUntil < YEAR)).length;
      const val = Math.round(all.reduce((n, b) => n + (b.price || 0), 0));
      return `<div class="head"><div><h1>Ma cave</h1><div class="sub">${syncLabel()}</div></div><button class="icon-btn" data-act="pair" aria-label="Qu’est-ce qu’on mange ?">${icon.fork}</button></div>
        <div class="stats"><div class="stat"><b>${all.length}</b><span>bouteilles</span></div>
        <button class="stat ${c.soon ? 'on' : ''}" data-act="toggle-soon"><b>${soon}</b><span>à boire vite</span></button>
        <div class="stat"><b>${val ? val + ' €' : '—'}</b><span>valeur</span></div></div>
        ${searchBox('cave', 'Rechercher un vin, un producteur…')}
        <div class="chips">${chip('cset', 'cellar', 'all', 'Tout', c.cellar === 'all')}${units().map(u => chip('cset', 'cellar', u.id, esc(u.name), c.cellar === u.id)).join('')}</div>
        <div class="chips">${chip('cset', 'color', 'all', 'Toutes', c.color === 'all')}${Object.entries(COLORS).map(([k, l]) => chip('cset', 'color', k, l, c.color === k)).join('')}</div>
        <div class="chips"><span class="chip-label">Trier</span>${[['shelf', 'Emplacement'], ['vintage', 'Millésime'], ['region', 'Région'], ['color', 'Couleur'], ['drink', 'À boire']].map(([k, l]) => chip('cset', 'groupBy', k, l, c.groupBy === k)).join('')}</div>
        <div id="results">${caveResults()}</div>`;
    },
    results: caveResults,
  },
  bues: {
    html() {
      const b = st.bues, ex = exits().filter(x => x.exit?.drunk), n = ex.length;
      const yr = ex.filter(x => (x.exit.date || '').startsWith(YEAR)).length;
      return `<div class="head"><div><h1>Bues</h1><div class="sub">Historique de dégustation</div></div></div>
        <div class="stats"><div class="stat"><b>${n}</b><span>bouteilles bues</span></div><div class="stat"><b>${yr}</b><span>en ${YEAR}</span></div>
        <div class="stat"><b>${n ? (ex.reduce((s, x) => s + (x.exit.rating || 0), 0) / (ex.filter(x => x.exit.rating).length || 1)).toFixed(1) : '—'}</b><span>note moyenne</span></div></div>
        ${searchBox('bues', 'Rechercher…')}
        <div class="chips">${chip('bset', 'mode', 'bues', 'Bues', b.mode === 'bues')}${chip('bset', 'mode', 'autres', 'Sorties (non bues)', b.mode === 'autres')}
        ${b.mode === 'bues' ? `<button class="chip ${b.degust ? 'on' : ''}" data-act="toggle-degust">+ dégustations</button>` : ''}</div>
        <div id="results">${buesResults()}</div>`;
    },
    results: buesResults,
  },
  degust: {
    html() {
      const n = store.bottles().filter(b => b.status === 'degust').length;
      return `<div class="head"><div><h1>Dégustations</h1><div class="sub">${plural(n, 'vin bu', 'vins bus')} ailleurs</div></div></div>${searchBox('degust', 'Rechercher…')}<div id="results">${degustResults()}</div>`;
    },
    results: degustResults,
  },
  reglages: { html: settingsHtml, results: null },
};
function byMonth(list, dateFn) {
  const m = new Map();
  for (const b of list.sort((a, b) => (dateFn(b) || '').localeCompare(dateFn(a) || ''))) { const k = fmtMonth(dateFn(b)); if (!m.has(k)) m.set(k, []); m.get(k).push(b); }
  return [...m.entries()].map(([k, v]) => [k, v, plural(v.length, 'bouteille')]);
}
function buesResults() {
  const b = st.bues;
  let list = b.mode === 'bues' ? exits().filter(x => x.exit?.drunk) : exits().filter(x => !x.exit?.drunk);
  if (b.mode === 'bues' && b.degust) list = list.concat(store.bottles().filter(x => x.status === 'degust'));
  list = list.filter(x => matches(x, b.q));
  if (!list.length) return empty(icon.glass, 'Rien pour l’instant', 'Sors une bouteille depuis sa fiche pour la retrouver ici.');
  return bucketList(byMonth(list, x => x.status === 'degust' ? x.tastedAt : x.exit?.date), logCard);
}
function degustResults() {
  const list = store.bottles().filter(x => x.status === 'degust' && matches(x, st.degust.q));
  if (!list.length) return empty(icon.star, 'Aucune dégustation', 'Note ici les vins goûtés au restaurant ou chez des amis.');
  return bucketList(byMonth(list, x => x.tastedAt), logCard);
}

/* ================= réglages ================= */
function syncLabel() {
  if (!status.cloud) return 'Sur cet appareil';
  if (!status.user) return 'Hors compte · sur cet appareil';
  if (status.error) return '⚠ ' + esc(status.error);
  if (!status.online) return 'Hors-ligne';
  if (status.syncing) return 'Synchronisation…';
  return (status.cave ? esc(status.cave.name) : 'Aucune cave') + (status.pending ? ` · ${status.pending} en attente` : ' · à jour');
}
function settingsHtml() {
  const a = st.auth, cfg = store.cloudConfig();
  let cloud;
  if (!cfg.url || !cfg.key) {
    cloud = `<p class="lead">Pour synchroniser entre appareils et partager ta cave, renseigne ton projet Supabase gratuit (voir LISEZMOI).</p>
      <div class="field"><label>Project URL</label><input class="input" data-s="sbUrl" placeholder="https://xxxx.supabase.co" value="${esc(settings.sbUrl)}"></div>
      <div class="field"><label>Clé anon / publishable</label><input class="input" data-s="sbKey" value="${esc(settings.sbKey)}"></div>
      <button class="btn" data-act="save-cloud">Enregistrer</button>`;
  } else if (!status.user) {
    cloud = `<div class="field"><label>Email</label><input class="input" type="email" data-auth="email" value="${esc(a.email)}" autocomplete="email"></div>
      <div class="field"><label>Mot de passe (6 caractères min.)</label><input class="input" type="password" data-auth="password" value="${esc(a.password)}" autocomplete="current-password"></div>
      <div class="btns two"><button class="btn" data-act="signin">Me connecter</button><button class="btn ghost" data-act="signup">Créer un compte</button></div>
      ${cfg.fromFile ? '' : '<button class="chip" style="margin-top:12px" data-act="reset-cloud">Changer de projet Supabase</button>'}`;
  } else if (!status.cave) {
    cloud = `<p class="lead">Connecté : ${esc(status.user.email)}</p>
      <div class="field"><label>Créer ma cave</label><input class="input" data-auth="name" placeholder="Cave de la maison" value="${esc(a.name)}"></div>
      <button class="btn" data-act="create-cave">Créer</button>
      <div class="field" style="margin-top:16px"><label>… ou rejoindre avec un code d’invitation</label><input class="input" data-auth="code" placeholder="A1B2C3D4" value="${esc(a.code)}"></div>
      <button class="btn ghost" data-act="join-cave">Rejoindre</button>
      <button class="chip" style="margin-top:12px" data-act="signout">Me déconnecter</button>`;
  } else {
    const c = status.cave;
    cloud = `<p class="lead">Connecté : ${esc(status.user.email)}<br>${syncLabel()}</p>
      ${status.caves.length > 1 ? `<div class="chips">${status.caves.map(x => chip('pick-cave', 'id', x.id, esc(x.name), x.id === c.id)).join('')}</div>` : ''}
      <dl class="kv"><div><dt>Cave</dt><dd>${esc(c.name)}</dd></div><div><dt>Code d’invitation</dt><dd><b>${esc(c.invite_code)}</b></dd></div>
      <div class="wide"><dt>Membres</dt><dd>${esc((c.cave_members || []).map(m => m.email).filter(Boolean).join(', '))}</dd></div></dl>
      <div class="btns two"><button class="btn" data-act="share">Partager</button><button class="btn ghost" data-act="sync">Synchroniser</button></div>
      <div class="btns two"><button class="btn ghost" data-act="new-cave">Autre cave</button><button class="btn ghost" data-act="signout">Déconnexion</button></div>
      <button class="chip" style="margin-top:10px" data-act="leave-cave">Quitter cette cave</button>`;
  }
  return `<div class="head"><div><h1>Réglages</h1></div></div>
    <section class="card"><div class="section-t" style="margin-top:0">Cloud &amp; partage</div>${cloud}</section>
    <section class="card"><div class="section-t" style="margin-top:0">Emplacements</div>
      <p class="lead" style="margin-top:0">Caves, celliers, casiers… et leur nombre d’étagères.</p>
      ${units().map((u, i) => `<div class="settings-row"><input class="input" data-unit="${i}" data-uk="name" value="${esc(u.name)}"><input class="input num" type="number" min="1" max="60" data-unit="${i}" data-uk="shelves" value="${u.shelves}" aria-label="Étagères"><button class="icon-btn" data-act="del-unit" data-i="${i}" aria-label="Supprimer">${icon.close}</button></div>`).join('')}
      <button class="btn ghost" data-act="add-unit">+ Ajouter un emplacement</button></section>
    <section class="card"><div class="section-t" style="margin-top:0">Sauvegarde</div>
      <p class="lead" style="margin-top:0">Un fichier JSON avec toute la cave (photos comprises).</p>
      <div class="btns two" style="margin-top:0"><button class="btn ghost" data-act="export">Exporter</button><button class="btn ghost" data-act="import">Importer</button></div></section>`;
}

/* ================= rendu ================= */
function render() {
  $('#view').innerHTML = views[st.tab].html();
  document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === st.tab));
}
const renderResults = () => { const r = $('#results'); if (r && views[st.tab].results) r.innerHTML = views[st.tab].results(); };
let rt;
const scheduleRender = () => { clearTimeout(rt); rt = setTimeout(() => {
  const a = document.activeElement;
  if (!(a && a.matches('input,textarea') && !sheet)) render(); // ne pas écraser une saisie en cours
  if (sheet?.live) renderSheet(true); }, 60); };
function switchTab(t) { st.tab = t; render(); scrollTo(0, 0); }

/* ================= feuilles (modales) ================= */
function openSheet(s) { sheet = s; renderSheet(); }
function renderSheet(keepScroll) {
  const root = $('#sheet-root');
  if (!sheet) { root.innerHTML = ''; return; }
  const sc = keepScroll ? root.querySelector('.sheet')?.scrollTop : 0;
  const html = sheet.render();
  if (!sheet) return;
  root.innerHTML = `<div class="sheet-bg" data-act="bg"><div class="sheet">${html}</div></div>`;
  if (sc) root.querySelector('.sheet').scrollTop = sc;
}
function closeSheet() { sheet = null; F = null; $('#sheet-root').innerHTML = ''; render(); }
const sheetHead = (h, lead = '') => `<div class="sheet-top"><div><h2>${h}</h2>${lead ? `<p class="lead" style="margin:0">${lead}</p>` : ''}</div><button class="icon-btn" data-act="close" aria-label="Fermer">${icon.close}</button></div>`;
const stepper = (key, val) => `<div class="stepper"><button type="button" data-act="step" data-k="${key}" data-d="-1">−</button><b>${val}</b><button type="button" data-act="step" data-k="${key}" data-d="1">+</button></div>`;
const ratingHtml = (key, val) => `<div class="rating">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="${val >= n ? 'on' : ''}" data-act="rate" data-k="${key}" data-v="${n}">★</button>`).join('')}</div>`;

function addChoice() {
  openSheet({ render: () => `${sheetHead('Ajouter')}<div class="tiles">
    <button class="tile" data-act="add-vin"><span class="ic">${icon.box}</span><span><b>Un vin</b><span>Rouge, blanc, rosé… : appellation, région, cépages.</span></span></button>
    <button class="tile" data-act="add-champagne"><span class="ic">${icon.glass}</span><span><b>Un champagne</b><span>Maison, cuvée, dosage, style — sans appellation ni région.</span></span></button>
    <button class="tile" data-act="add-degust"><span class="ic">${icon.star}</span><span><b>Une dégustation</b><span>Un vin ou un champagne bu ailleurs, sans l’ajouter à ta cave.</span></span></button></div>` });
}

/* ---- formulaire bouteille ---- */
function bottleForm(mode, base = {}, ids = null) {
  const u = units();
  const kind = base.kind || (base.color ? kindOf(base) : 'vin');
  F = { mode, ids, kind, nv: kind === 'champagne' && !!base.id && !base.vintage, dosage: '', style: '', name: '', producer: '', vintage: '', color: 'rouge', appellation: '', region: '', country: '', grapes: '', photo: '', price: '',
    drinkFrom: '', drinkUntil: '', cellar: st.cave.cellar !== 'all' ? st.cave.cellar : u[0]?.id || '', shelf: 1, position: '', qty: 1, notes: '',
    tastedAt: today(), place: '', rating: 0, ...base };
  if (ids) F.qty = ids.length;
  openSheet({ render: formHtml });
}
const field = (label, key, attrs = '') => `<div class="field"><label>${label}</label><input class="input" data-f="${key}" value="${esc(F[key])}" ${attrs}></div>`;
const pills = (key, opts) => `<div class="colors">${Object.entries(opts).map(([k, l]) => `<button type="button" class="${F[key] === k ? 'on' : ''}" data-act="fset" data-k="${key}" data-v="${k}">${l}</button>`).join('')}</div>`;
function champagneFields() {
  return `${field('Maison', 'producer', 'placeholder="Ruinart, Bollinger, Pol Roger…"')}
    ${field('Cuvée', 'name', 'placeholder="Brut Réserve, Grande Cuvée…"')}
    <div class="row">${F.nv ? '<div class="field"><label>Millésime</label><div class="input" style="color:var(--muted)">Non millésimé</div></div>' : field('Millésime', 'vintage', 'inputmode="numeric" placeholder="2015"')}${field('Prix (€)', 'price', 'inputmode="decimal" placeholder="45"')}</div>
    <div class="field"><div class="colors"><button type="button" class="${F.nv ? 'on' : ''}" data-act="fset" data-k="nv" data-v="${F.nv ? '' : '1'}">${F.nv ? '✓ ' : ''}Non millésimé (NV)</button></div></div>
    <div class="field"><label>Dosage (sucre ajouté)</label>${pills('dosage', DOSAGES)}</div>
    <div class="field"><label>Style</label>${pills('style', STYLES)}</div>
    ${field('Cépages (facultatif)', 'grapes', 'placeholder="Chardonnay, pinot noir, meunier"')}`;
}
function formHtml() {
  const isCave = F.mode === 'cave', editing = !!F.ids || !!F.id;
  const shelves = Math.max(units().find(u => u.id === F.cellar)?.shelves || 1, +F.shelf || 0);
  return `${sheetHead(editing ? 'Modifier' : isCave ? (F.kind === 'champagne' ? 'Nouveau champagne' : 'Nouveau vin') : 'Nouvelle dégustation')}
    <button class="scan" data-act="photo"><span class="ph">${F.photo ? `<img src="${F.photo}" alt="">` : icon.camera}</span><span><b>${F.photo ? 'Changer la photo' : 'Photographier l’étiquette'}</b><span>Facultatif — sert de vignette</span></span></button>
    ${F.mode === 'degust' ? `<div class="field"><div class="seg"><button type="button" class="${F.kind !== 'champagne' ? 'on' : ''}" data-act="fset" data-k="kind" data-v="vin">Un vin</button><button type="button" class="${F.kind === 'champagne' ? 'on' : ''}" data-act="fset" data-k="kind" data-v="champagne">Un champagne</button></div></div>` : ''}
    ${F.kind === 'champagne' ? champagneFields() : `${field('Vin / cuvée', 'name', 'placeholder="Château Margaux"')}
    ${field('Producteur', 'producer', 'placeholder="Domaine, château, maison"')}
    <div class="row">${field('Millésime', 'vintage', 'inputmode="numeric" placeholder="2018"')}${field('Prix (€)', 'price', 'inputmode="decimal" placeholder="25"')}</div>
    <div class="field"><label>Couleur</label><div class="colors">${VIN_COLORS.map(k => `<button type="button" class="${F.color === k ? 'on' : ''}" data-act="fset" data-k="color" data-v="${k}"><span class="dot c-${k}"></span>${COLORS[k]}</button>`).join('')}</div></div>
    ${field('Appellation', 'appellation', 'placeholder="Pauillac"')}
    <div class="row">${field('Région', 'region', 'placeholder="Bordeaux"')}${field('Pays', 'country', 'placeholder="France"')}</div>
    ${field('Cépages', 'grapes', 'placeholder="Cabernet sauvignon, merlot"')}`}
    ${isCave ? `<div class="section-t">Rangement</div>
      <div class="field"><label>Emplacement</label><div class="colors">${units().map(u => `<button type="button" class="${F.cellar === u.id ? 'on' : ''}" data-act="fset" data-k="cellar" data-v="${esc(u.id)}">${esc(u.name)}</button>`).join('')}</div></div>
      <div class="field"><label>Étagère</label><div class="shelf-pick">${Array.from({ length: shelves }, (_, i) => i + 1).map(n => `<button type="button" class="${String(F.shelf) === String(n) ? 'on' : ''}" data-act="fset" data-k="shelf" data-v="${n}">${n}</button>`).join('')}<button type="button" class="${!F.shelf ? 'on' : ''}" data-act="fset" data-k="shelf" data-v="">—</button></div></div>
      <div class="field"><label>${editing ? 'Bouteilles à cet emplacement' : 'Nombre de bouteilles'}</label>${stepper('qty', F.qty)}</div>
      ${field('Précision (facultatif)', 'position', 'placeholder="Fond à gauche, 2e rang…"')}
      <div class="section-t">Garde</div>
      <div class="row">${field('À boire dès', 'drinkFrom', `inputmode="numeric" placeholder="${YEAR}"`)}${field('Jusqu’à', 'drinkUntil', `inputmode="numeric" placeholder="${YEAR + 8}"`)}</div>
      <div class="field"><label>Notes</label><textarea class="input" data-f="notes" placeholder="Acheté chez…, cadeau de…">${esc(F.notes)}</textarea></div>`
    : `<div class="section-t">Dégustation</div>
      <div class="row"><div class="field"><label>Date</label><input class="input" type="date" data-f="tastedAt" value="${esc(F.tastedAt)}"></div>${field('Où / avec qui', 'place', 'placeholder="Restaurant, chez Paul…"')}</div>
      <div class="field"><label>Ma note</label>${ratingHtml('rating', F.rating)}</div>
      <div class="field"><label>Commentaires</label><textarea class="input" data-f="notes" placeholder="Nez, bouche, accord…">${esc(F.notes)}</textarea></div>`}
    <div class="btns"><button class="btn" data-act="save-bottle">${editing ? 'Enregistrer' : isCave ? (F.qty > 1 ? `Ajouter ${F.qty} bouteilles` : 'Ajouter à ma cave') : 'Enregistrer la dégustation'}</button></div>`;
}
async function saveBottle() {
  const wine = { name: F.name.trim(), producer: F.producer.trim(), vintage: toInt(F.vintage), color: F.color, appellation: F.appellation.trim(), region: F.region.trim(), country: F.country.trim(), grapes: F.grapes.trim(),
    photo: F.photo, price: F.price === '' ? null : parseFloat(String(F.price).replace(',', '.')) || null, drinkFrom: toInt(F.drinkFrom), drinkUntil: toInt(F.drinkUntil), notes: F.notes.trim() };
  if (F.kind === 'champagne') {
    Object.assign(wine, { kind: 'champagne', color: 'champagne', vintage: F.nv ? null : wine.vintage, dosage: F.dosage, style: F.style, appellation: 'Champagne', region: 'Champagne', country: 'France' });
  } else Object.assign(wine, { kind: 'vin', dosage: '', style: '' });
  if (!wine.name && !wine.producer) return toast(F.kind === 'champagne' ? 'Indique au moins la maison ou la cuvée' : 'Indique au moins le nom du vin ou le producteur');
  if (F.mode === 'cave') {
    const loc = { cellar: F.cellar || null, shelf: toInt(F.shelf), position: F.position.trim() };
    const qty = Math.max(1, toInt(F.qty) || 1);
    if (F.ids) {
      const existing = F.ids.map(store.get).filter(Boolean);
      const updated = existing.slice(0, qty).map(b => ({ ...b, ...wine, ...loc }));
      const extra = Array.from({ length: Math.max(0, qty - existing.length) }, () => ({ id: store.uid(), status: 'cave', addedAt: today(), ...wine, ...loc }));
      await store.save([...updated, ...extra]);
      const removed = existing.slice(qty).map(b => b.id);
      if (removed.length) await store.remove(removed);
      toast('Modifications enregistrées');
    } else {
      await store.save(Array.from({ length: qty }, () => ({ id: store.uid(), status: 'cave', addedAt: today(), ...wine, ...loc })));
      toast(qty > 1 ? `${qty} bouteilles ajoutées` : 'Bouteille ajoutée à ta cave');
    }
  } else {
    await store.save({ ...(F.id ? store.get(F.id) : { id: store.uid(), status: 'degust', addedAt: today() }), ...wine, tastedAt: F.tastedAt || today(), place: F.place.trim(), rating: F.rating || 0 });
    toast(F.id ? 'Dégustation modifiée' : 'Dégustation enregistrée');
  }
  closeSheet();
}

/* ---- photo (redimensionnée pour rester légère) ---- */
function loadImage(file) {
  return new Promise((res, rej) => { const u = URL.createObjectURL(file), i = new Image(); i.onload = () => { URL.revokeObjectURL(u); res(i); }; i.onerror = rej; i.src = u; });
}
async function onPhoto(file) {
  if (!file || !F) return;
  try {
    const img = await loadImage(file), k = Math.min(1, 520 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    F.photo = c.toDataURL('image/jpeg', .72);
    renderSheet(true);
  } catch { toast('Photo illisible'); }
}

/* ---- fiche ---- */
function openDetail(ids) {
  openSheet({ live: true, render: () => {
    const first = store.get(ids[0]);
    const items = ids.map(store.get).filter(b => b && !b.deleted && b.status === first?.status);
    if (!items.length) { setTimeout(closeSheet); return ''; }
    ids = items.map(b => b.id);
    return detailHtml(items);
  } });
}
function kv(pairs) {
  const rows = pairs.filter(([, v]) => v !== null && v !== undefined && v !== '');
  return rows.length ? `<dl class="kv">${rows.map(([k, v, w]) => `<div class="${w ? 'wide' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : '';
}
function detailHtml(items) {
  const b = items[0], ids = items.map(x => x.id).join(',');
  const hero = `<div class="detail-hero">${thumb(b)}<div><h2>${esc(title(b))}</h2><div class="meta">${esc(sub(b))}</div><span class="badge"><span class="dot c-${b.color || 'autre'}"></span>${COLORS[b.color] || 'Autre'}</span></div></div>`;
  const wineKv = kindOf(b) === 'champagne' ? [['Dosage', esc(DOSAGES[b.dosage])], ['Style', esc(STYLES[b.style])], ['Cépages', esc(b.grapes), true], ['Prix', b.price ? esc(b.price) + ' €' : ''], ['À boire', b.drinkFrom || b.drinkUntil ? `${b.drinkFrom || '…'} – ${b.drinkUntil || '…'}` : '']] : [['Appellation', esc(b.appellation)], ['Région', esc([b.region, b.country].filter(Boolean).join(', '))], ['Cépages', esc(b.grapes), true], ['Prix', b.price ? esc(b.price) + ' €' : ''], ['À boire', b.drinkFrom || b.drinkUntil ? `${b.drinkFrom || '…'} – ${b.drinkUntil || '…'}` : '']];
  if (b.status === 'cave') return `${sheetHead('')}${hero}
    <span class="badge gold" style="margin:0 0 12px">${plural(items.length, 'bouteille')}${b.cellar ? ' · ' + esc(locLabel(b)) : ''}</span>
    ${kv([...wineKv, ['Précision', esc(b.position), true], ['Ajoutée le', esc(fmtDate(b.addedAt))], ['Notes', esc(b.notes), true]])}
    <div class="btns"><button class="btn" data-act="exit" data-id="${items[items.length - 1].id}">Sortir une bouteille de la cave</button></div>
    <div class="btns two"><button class="btn ghost" data-act="edit" data-ids="${ids}">Modifier / déplacer</button><button class="btn danger" data-act="delete" data-ids="${ids}">Supprimer</button></div>`;
  if (b.status === 'sortie') {
    const e = b.exit || {};
    return `${sheetHead('')}${hero}<span class="badge ${e.drunk ? 'ok' : ''}" style="margin:0 0 12px">${e.drunk ? 'Bue' : 'Sortie · ' + (REASONS[e.reason] || '')} le ${esc(fmtDate(e.date))}</span>
      ${e.rating ? `<div class="stars" style="font-size:22px;margin-bottom:10px">${stars(e.rating)}</div>` : ''}
      ${kv([['Occasion', esc(e.occasion), true], ['Commentaires', esc(e.notes), true], ['Rangée dans', esc(locLabel(b, ', '))], ...wineKv])}
      <div class="btns two"><button class="btn ghost" data-act="exit" data-id="${b.id}">Modifier la sortie</button><button class="btn ghost" data-act="restore" data-id="${b.id}">Remettre en cave</button></div>
      <div class="btns"><button class="btn danger" data-act="delete" data-ids="${b.id}">Supprimer</button></div>`;
  }
  return `${sheetHead('')}${hero}<span class="badge gold" style="margin:0 0 12px">Dégustée le ${esc(fmtDate(b.tastedAt))}${b.place ? ' · ' + esc(b.place) : ''}</span>
    ${b.rating ? `<div class="stars" style="font-size:22px;margin-bottom:10px">${stars(b.rating)}</div>` : ''}${kv([['Commentaires', esc(b.notes), true], ...wineKv])}
    <div class="btns"><button class="btn" data-act="to-cave" data-id="${b.id}">J’en achète — ajouter à ma cave</button></div>
    <div class="btns two"><button class="btn ghost" data-act="edit" data-ids="${b.id}">Modifier</button><button class="btn danger" data-act="delete" data-ids="${b.id}">Supprimer</button></div>`;
}

/* ---- sortie de cave ---- */
function exitForm(id) {
  const b = store.get(id), e = b.exit || {};
  F = { id, date: e.date || today(), drunk: e.drunk ?? true, rating: e.rating || 0, reason: e.reason || 'offerte', occasion: e.occasion || '', notes: e.notes || '' };
  openSheet({ render: () => `${sheetHead(b.status === 'sortie' ? 'Modifier la sortie' : 'Sortir de la cave', esc(title(b)) + (b.vintage ? ' ' + b.vintage : ''))}
    <div class="field"><label>L’as-tu bue ?</label><div class="seg"><button type="button" class="${F.drunk ? 'on' : ''}" data-act="fset" data-k="drunk" data-v="1">Oui, bue 🍷</button><button type="button" class="${!F.drunk ? 'on' : ''}" data-act="fset" data-k="drunk" data-v="0">Non</button></div></div>
    <div class="field"><label>Date</label><input class="input" type="date" data-f="date" value="${esc(F.date)}"></div>
    ${F.drunk ? `<div class="field"><label>Ma note</label>${ratingHtml('rating', F.rating)}</div>
      <div class="field"><label>Occasion</label><input class="input" data-f="occasion" value="${esc(F.occasion)}" placeholder="Dîner avec…, anniversaire…"></div>
      <div class="field"><label>Commentaires de dégustation</label><textarea class="input" data-f="notes" placeholder="Nez, bouche, accord mets-vin…">${esc(F.notes)}</textarea></div>`
    : `<div class="field"><label>Raison</label><div class="colors">${Object.entries(REASONS).map(([k, l]) => `<button type="button" class="${F.reason === k ? 'on' : ''}" data-act="fset" data-k="reason" data-v="${k}">${l}</button>`).join('')}</div></div>
      <div class="field"><label>Commentaire</label><textarea class="input" data-f="notes" placeholder="Offerte à…">${esc(F.notes)}</textarea></div>`}
    <div class="btns"><button class="btn" data-act="save-exit">Valider</button></div>` });
}

/* ---- qu'est-ce qu'on mange ? (règles locales, sans IA) ---- */
const P = { dish: '', result: null };
function openPair() {
  P.result = null;
  openSheet({ render: () => `${sheetHead('Qu’est-ce qu’on mange ?', 'Les 3 bouteilles de ta cave qui vont le mieux.')}
    <div class="field"><input class="input" data-p="dish" placeholder="Magret de canard, sushis, raclette…" value="${esc(P.dish)}"></div>
    <div class="chips" style="flex-wrap:wrap;margin:0 0 12px;padding:0;overflow:visible">${IDEAS.map(i => `<button class="chip" data-act="idea" data-v="${esc(i)}">${esc(i)}</button>`).join('')}</div>
    <button class="btn" style="width:100%" data-act="run-pair">Proposer des bouteilles</button>
    ${P.result ? `<div style="margin-top:16px">${P.result.picks.length ? (P.result.known ? '' : '<p class="lead">Plat non reconnu : je propose ce qu’il vaut mieux boire en premier.</p>') + P.result.picks.map(p => `<button class="pick" style="width:100%;text-align:left" data-act="open" data-ids="${p.b.id}"><b>${esc(title(p.b))}${p.b.vintage ? ' ' + p.b.vintage : ''}</b><p>${esc(sub(p.b))} · ${esc(locLabel(p.b))}</p><p>${esc(p.why)} ${esc(p.tip)}</p></button>`).join('') : '<p class="lead">Aucune bouteille de ta cave ne convient vraiment à ce plat.</p>'}</div>` : ''}` });
}

/* ================= événements ================= */
const view = $('#view');
const val = el => el.type === 'number' || el.type === 'range' ? el.value : el.value;
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.f !== undefined && F) F[t.dataset.f] = val(t);
  else if (t.dataset.q) { st[t.dataset.q].q = t.value; renderResults(); }
  else if (t.dataset.auth) st.auth[t.dataset.auth] = t.value;
  else if (t.dataset.s) saveSettings({ [t.dataset.s]: t.value.trim() });
  else if (t.dataset.p) P.dish = t.value;
  else if (t.dataset.unit !== undefined) {
    const u = units().map(x => ({ ...x })), i = +t.dataset.unit;
    u[i][t.dataset.uk] = t.dataset.uk === 'shelves' ? Math.max(1, Math.min(60, toInt(t.value) || 1)) : t.value;
    store.saveLayout(u);
  }
});
document.addEventListener('change', e => { if (e.target.dataset.unit !== undefined) scheduleRender(); });
$('#photo-input').addEventListener('change', e => { onPhoto(e.target.files[0]); e.target.value = ''; });
$('#import-input').addEventListener('change', e => guard(async () => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  toast(plural(await store.importData(await f.text()), 'bouteille') + ' importée(s)'); render();
}));
$('#tabbar').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  b.dataset.tab === 'add' ? addChoice() : switchTab(b.dataset.tab);
});

const actions = {
  close: closeSheet,
  bg: (_, e) => { if (e.target.classList.contains('sheet-bg')) closeSheet(); },
  cset: d => { st.cave[d.k] = d.v; render(); },
  bset: d => { st.bues[d.k] = d.v; render(); },
  'toggle-soon': () => { st.cave.soon = !st.cave.soon; render(); },
  'toggle-degust': () => { st.bues.degust = !st.bues.degust; render(); },
  open: d => openDetail(d.ids.split(',')),
  'add-vin': () => bottleForm('cave'),
  'add-champagne': () => bottleForm('cave', { kind: 'champagne', color: 'champagne' }),
  'add-degust': () => bottleForm('degust'),
  edit: d => { const ids = d.ids.split(','), b = store.get(ids[0]); bottleForm(b.status === 'cave' ? 'cave' : 'degust', b, b.status === 'cave' ? ids : null); },
  photo: () => $('#photo-input').click(),
  fset: d => { F[d.k] = d.k === 'drunk' ? d.v === '1' : d.k === 'nv' ? !!d.v : d.v; if (d.k === 'cellar') F.shelf = 1; if (d.k === 'kind') F.color = d.v === 'champagne' ? 'champagne' : 'rouge'; renderSheet(true); },
  step: d => { F[d.k] = Math.max(1, (toInt(F[d.k]) || 1) + +d.d); renderSheet(true); },
  rate: d => { F[d.k] = F[d.k] === +d.v ? 0 : +d.v; renderSheet(true); },
  'save-bottle': () => guard(saveBottle),
  exit: d => exitForm(d.id),
  'save-exit': () => guard(async () => {
    const b = store.get(F.id), exit = F.drunk ? { drunk: true, date: F.date, rating: F.rating, occasion: F.occasion.trim(), notes: F.notes.trim() } : { drunk: false, date: F.date, reason: F.reason, notes: F.notes.trim() };
    await store.save({ ...b, status: 'sortie', exit });
    toast(F.drunk ? 'Santé ! 🍷' : 'Bouteille sortie'); closeSheet();
  }),
  restore: d => guard(async () => { const b = { ...store.get(d.id), status: 'cave' }; delete b.exit; await store.save(b); toast('Remise en cave'); closeSheet(); }),
  'to-cave': d => { const b = store.get(d.id); bottleForm('cave', { ...b, id: undefined, notes: '' }); },
  delete: d => { if (confirm('Supprimer définitivement ?')) guard(async () => { await store.remove(d.ids.split(',')); toast('Supprimé'); closeSheet(); }); },
  pair: openPair,
  idea: d => { P.dish = d.v; renderSheet(true); },
  'run-pair': () => { P.result = suggest(P.dish, inCave()); renderSheet(true); },
  /* réglages */
  'add-unit': () => guard(async () => { await store.saveLayout([...units(), { id: store.uid(), name: 'Nouvel emplacement', shelves: 4 }]); render(); }),
  'del-unit': d => {
    const u = units()[+d.i];
    if (units().length < 2) return toast('Garde au moins un emplacement');
    if (store.bottles().some(b => b.cellar === u.id) && !confirm('Des bouteilles sont rangées ici : elles passeront en « emplacement à définir ». Continuer ?')) return;
    guard(async () => { await store.saveLayout(units().filter((_, i) => i !== +d.i)); render(); });
  },
  export: () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([store.exportData()], { type: 'application/json' }));
    a.download = `ma-cave-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  },
  import: () => $('#import-input').click(),
  'save-cloud': () => guard(async () => { await store.reconfigureCloud(); render(); }),
  'reset-cloud': () => guard(async () => { saveSettings({ sbUrl: '', sbKey: '' }); await store.reconfigureCloud(); render(); }),
  signin: () => guard(async () => { await store.signIn(st.auth.email.trim(), st.auth.password); st.auth.password = ''; toast('Connecté'); }),
  signup: () => guard(async () => {
    const ok = await store.signUp(st.auth.email.trim(), st.auth.password); st.auth.password = '';
    toast(ok ? 'Compte créé' : 'Compte créé : confirme ton email puis connecte-toi');
  }),
  signout: () => guard(async () => { await store.signOut(); render(); }),
  'create-cave': () => guard(async () => { await store.createCave(st.auth.name); st.auth.name = ''; toast('Cave créée'); render(); }),
  'join-cave': () => guard(async () => { await store.joinCave(st.auth.code); st.auth.code = ''; toast('Cave rejointe'); render(); }),
  'new-cave': () => { const n = prompt('Nom de la nouvelle cave ?'); if (n) guard(async () => { await store.createCave(n); render(); }); },
  'pick-cave': d => guard(async () => { await store.selectCave(d.id); render(); }),
  sync: () => guard(async () => { await store.sync(); toast(status.error || 'À jour'); }),
  'leave-cave': () => { if (confirm('Quitter cette cave ? Elle disparaîtra de cet appareil.')) guard(async () => { await store.leaveCave(); render(); }); },
  share: () => guard(async () => {
    const c = status.cave, text = `Rejoins ma cave à vin « ${c.name} » : ${location.origin + location.pathname}\nCode d’invitation : ${c.invite_code}\n(Crée ton compte, puis « Rejoindre une cave ».)`;
    if (navigator.share) { try { await navigator.share({ title: 'Ma Cave', text }); } catch {} }
    else { await navigator.clipboard.writeText(text); toast('Invitation copiée'); }
  }),
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const fn = actions[el.dataset.act]; if (fn) fn(el.dataset, e);
});

/* ================= démarrage ================= */
store.init(scheduleRender).then(render);
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

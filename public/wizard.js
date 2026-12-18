/* Bloqo Assistent: drei Schritte, eine Frage pro Schritt, große Vorschau als Block-Mockup.
   Speichert wie der Editor nur im Browser (gleicher Schlüssel), Teilen per Link. */
import { DEFAULTS, FAMILY, MM, sanitize, renderSvg, pageDesign, encodeShare, decodeShare, RECIPES, applyRecipe, BINDINGS, bindingMarks, PATTERN_NAMES, STANDARD_SHEETS, scaleBlock, logoMaxH, patternFor } from './engine.js';
import { PAPERS, quote, eur } from './pricing.js';
import { openZoom } from './zoom.js';
import { ensureFonts, measureWith, textPath, fontReady, loadFont, previewFace } from './fontkit.js';
import { printPdf, homePdf } from './exporter.js';
import { fetchBrand, applyLogo, applySiteInfo, normalizeLogo, blobToDataUrl, colorSchemes, applyScheme, PRESET_SCHEMES, printable, printableLine, PRINT_PALETTE, contrastWhite, prepareGraphic, tint } from './brandkit.js';

// Privatmodus (/privat/): eigene Bilder nur für den privaten Gebrauch, nichts verlässt den Browser, kein Druckauftrag
const PRIVAT = document.body.dataset.mode === 'privat';
const STORE_KEY = PRIVAT ? 'bloqo-privat-v1' : 'atoma-notiz-design-v1';
const STEP_KEY = PRIVAT ? 'bloqo-privat-step' : 'bloqo-step';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let state = load() || freshDesign();
function freshDesign() {
  const d = applyRecipe(sanitize(DEFAULTS).design, PRIVAT ? 'ideen' : 'notizblock');
  if (PRIVAT) { d.header.title = 'Mein Notizbuch'; d.footer.text = ''; d.name = 'Mein Notizbuch'; }
  return d;
}
let step = +(sessionStorage.getItem(STEP_KEY) || 0);
let brand = null, busy = false, err = '';
let viewIdx = null;
let hoverPreview = null; // welche Seite die große Vorschau zeigt
let curScheme = null; // gewähltes Farbschema, bleibt beim Wechsel der Vorlage erhalten
let order = { paper: sessionStorage.getItem('bloqo-paper') || 'premium100', blocks: 10, shipping: true, sent: false, sending: false };

function load() { try { const r = localStorage.getItem(STORE_KEY); return r ? sanitize(JSON.parse(r)).design : null; } catch (e) { return null; } }
function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { try { const s = Object.assign({}, state, { logo: null }); localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch (e2) { try { localStorage.setItem(STORE_KEY, JSON.stringify(Object.assign({}, state, { logo: null, decor: null }))); } catch (e3) {} } } }

const mctx = document.createElement('canvas').getContext('2d');
function measure(s, sizePt, font) {
  const fam = font.replace('-b', ''), bold = font.endsWith('-b');
  mctx.font = `${bold ? 'bold ' : ''}100px ${FAMILY[fam]}`;
  return mctx.measureText(s).width / 100 * sizePt * MM;
}
const M = measureWith(measure);  // misst Website-Schriften genau
const blockSheets = (d = state) => d.pages.reduce((a, p) => a + p.count, 0);
const contentIndex = d => Math.max(0, d.pages.findIndex(p => p.pattern.type !== 'cover'));
const BIND_SHORT = { atoma: 'Atoma-Lochung', wire: 'Spiralbindung', iso2: 'Abheftlochung', iso4: 'Abheftlochung', glue: 'Abreißblock', none: 'lose Blätter' };

/* ---------- Mockup: Blattstapel mit Bindung ---------- */
let mockSeq = 0;
function pageSvg(d, idx, bg) {
  const pd = pageDesign(d, idx);
  const m = bindingMarks(d, 'front');
  return renderSvg(pd, 'front', { guides: true, holes: d.bind !== 'glue', cutHoles: true, zoneTint: false, holeFill: bg, measure: M, textPath, paper: PAPERS[order.paper] }).svg
    .replace(/width="[\d.]+mm" height="[\d.]+mm"/, `x="0" y="0" width="${m.W}" height="${m.H}"`);
}
/* turn: {from, dir} blättert sichtbar von Seite "from" zur Seite idx (dir 1 vorwärts, -1 zurück) */
function mockup(d, idx = contentIndex(d), bg = '#ebe8e1', turn = null) {
  const m = bindingMarks(d, 'front');
  const { W, H } = m;
  const page = pageSvg(d, idx, bg);
  let over = '';
  if (turn) {
    const top = m.edge === 'top';
    if (turn.dir > 0) over = `<g class="turn ${top ? 'v' : 'h'}">${pageSvg(d, turn.from, bg)}</g>`;
  }
  const base = turn && turn.dir < 0 ? pageSvg(d, turn.from, bg) : page;
  if (turn && turn.dir < 0) over = `<g class="turn back ${m.edge === 'top' ? 'v' : 'h'}">${page}</g>`;
  const padL = 12, padT = 12, padR = 9, padB = 9;
  let back = '';
  const n = d.bind === 'glue' ? 3 : 2;
  const tone = (PAPERS[order.paper] || {}).tone || '#fbfaf7';
  for (let i = n; i >= 1; i--) back += `<rect x="${i * 1.1}" y="${i * 1.1}" width="${W}" height="${H}" fill="${d.bind === 'glue' && i === n ? '#8a7d6b' : tone}" stroke="#d8d4cb" stroke-width="0.25"/>`;
  let bind = '', defs = '';
  const gid = 'silver' + (++mockSeq);
  const along = (pos, u0, du, w) => m.edge === 'top' ? `x="${pos - w / 2}" y="${u0}" width="${w}" height="${du}"` : `x="${u0}" y="${pos - w / 2}" width="${du}" height="${w}"`;
  if (d.bind === 'glue') {
    bind = m.edge === 'top'
      ? `<rect x="-0.6" y="-2.4" width="${W + n * 1.1 + 1.2}" height="5" rx="0.8" fill="#262b33"/><rect x="-0.6" y="-2.4" width="${W + n * 1.1 + 1.2}" height="1" rx="0.5" fill="#454c57"/>`
      : `<rect x="-2.4" y="-0.6" width="5" height="${H + n * 1.1 + 1.2}" rx="0.8" fill="#262b33"/>`;
  }
  if (d.bind === 'wire') bind = m.list.map(p => `<rect ${along(p, -5.2, 10.5, 2.2)} rx="1.1" fill="url(#${gid})" stroke="#8d939b" stroke-width="0.15"/>`).join('');
  if (d.bind === 'atoma') bind = m.list.map(p => `<rect ${along(p, -7.5, 14, 5.4)} rx="2.7" fill="url(#${gid})" stroke="#8d939b" stroke-width="0.2"/><rect ${along(p, -6.3, 11.6, 1)} rx="0.5" fill="#ffffff" opacity=".75"/>`).join('');
  defs = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="${m.edge === 'top' ? 1 : 0}" y2="${m.edge === 'top' ? 0 : 1}"><stop offset="0" stop-color="#9ea4ac"/><stop offset=".35" stop-color="#eef1f4"/><stop offset=".6" stop-color="#c4c9d0"/><stop offset="1" stop-color="#8e949c"/></linearGradient></defs>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-padL} ${-padT} ${W + padL + padR} ${H + padT + padB}">${defs}${back}${base}${over}${bind}</svg>`;
}
function caption(d = state) {
  const f = d.format === 'custom' ? 'Eigenes Maß' : d.format === 'Q100' ? 'Quadrat' : d.format === 'DL' ? 'DIN lang' : d.format;
  const n = blockSheets(d);
  return `${f} · ${BIND_SHORT[d.bind]} · ${n} Blatt${d.back.on ? ` (${n * 2} Seiten)` : ''}`;
}
let turning = false;
function flipTo(i) {
  if (i === viewIdx || i < 0 || i >= state.pages.length) return;
  const from = viewIdx, dir = i > from ? 1 : -1;
  viewIdx = i;
  if (turning || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { renderShow(); return; }
  turning = true;
  $('mock').innerHTML = mockup(state, viewIdx, undefined, { from, dir });
  renderPager();
  setTimeout(() => { turning = false; $('mock').innerHTML = mockup(state, viewIdx); }, 620);
}
function renderShow() {
  const n = state.pages.length;
  if (viewIdx == null || viewIdx >= n) viewIdx = contentIndex(state);
  $('mock').innerHTML = mockup(state, viewIdx);
  renderPager();
}
/* Seite einzeln anpassen: Kopf und Hintergrund je Seitenart, sonst wie der Block */
let pageEditOpen = false;
// Seitenarten mit einstellbarem Linien- bzw. Zeilenabstand
const SPACED = ['lined', 'grid', 'dots', 'todo', 'meeting', 'cornell', 'cornell-dots', 'bujo-daily', 'bujo-week', 'bujo-month', 'bujo-habits', 'bujo-future'];
function pageEditor() {
  const pg = state.pages[viewIdx];
  if (!pg || pg.pattern.type === 'cover') return '';
  const custom = pg.head || pg.decorMode || pg.date || pg.footer || pg.title || pg.rule;
  if (!pageEditOpen) return `<button type="button" class="link pe-open" id="peopen">${custom ? 'Diese Seite: eigene Einstellungen ändern' : 'Diese Seite anpassen'}</button>`;
  const img = PRIVAT ? 'Bild' : 'Logo';
  const seg = (id, opts, cur) => `<div class="segs" id="${id}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${cur === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const d = pg.decor;
  return `<div class="pe" id="pe"><div class="pe-head"><b>${esc(pg.name || PATTERN_NAMES[pg.pattern.type])} · ${pg.count}×</b><button type="button" class="link" id="peclose">Fertig</button></div>
    <div class="row"><span>Kopf</span>${seg('pehead', [['', 'Wie Block'], ['logo', img], ['both', img + ' + Text'], ['text', 'Text'], ['none', 'Ohne']], pg.head || '')}</div>
    <label class="row"><span>Titel</span><input type="text" id="petitle" maxlength="120" placeholder="Wie Block" value="${esc(pg.title || '')}"></label>
    <div class="row"><span>Datum</span>${seg('pedate', [['', 'Wie Block'], ['right', 'Rechts'], ...(state.header.logoPos === 'center' ? [['center', 'Mitte']] : []), ['off', 'Aus']], pg.date || '')}</div>
    <div class="row"><span>Trennlinie</span>${seg('perule', [['', 'Wie Block'], ['on', 'An'], ['off', 'Aus']], pg.rule || '')}</div>
    ${SPACED.includes(pg.pattern.type) ? `<label class="row"><span>Abstand</span><input type="range" id="pesp" min="3" max="12" step="0.5" value="${pg.pattern.spacing}"><em id="pespv">${String(pg.pattern.spacing).replace('.', ',')} mm</em></label>` : ''}
    ${pg.pattern.type === 'bujo-month' ? `<div class="row"><span>Höhe</span>${seg('pefit', [['', 'Nach Abstand'], ['1', 'Volle Höhe']], pg.pattern.fit ? '1' : '')}</div>` : ''}
    ${pg.pattern.type.startsWith('cornell') ? (() => { const dt = pg.pattern.type === 'cornell-dots'; const F = [['lines', 'Linien'], ['dots', 'Punkte'], ['grid', 'Karo'], ['none', 'Leer']];
      return `<div class="row"><span>Notizen</span>${seg('pctop', F, pg.pattern.top || (dt ? 'dots' : 'lines'))}</div><div class="row"><span>Zusammen­fassung</span>${seg('pcbot', F, pg.pattern.bottom || (dt ? 'dots' : 'none'))}</div>`; })() : ''}
    <div class="row"><span>Fußzeile</span>${seg('pefoot', [['', 'Wie Block'], ['off', 'Aus']], pg.footer || '')}</div>
    <div class="row"><span>Hintergrund</span>${seg('pedec', [['', 'Wie Block'], ['none', 'Keiner'], ['own', 'Eigenes']], pg.decorMode || '')}</div>
    ${pg.decorMode === 'own' || pageEditOwn ? `<div class="row"><span></span><div class="pics"><button type="button" class="link" id="pegal">Aus Galerie</button><label class="link">${d ? 'Anderes Bild' : 'Bild wählen'}<input type="file" id="peup" accept="image/*" hidden></label>${d ? `<img class="thumb" src="${d.src}" alt="">` : '<em class="muted">Noch kein Bild</em>'}</div></div>` : ''}
    ${d && pg.decorMode === 'own' ? `<div class="row"><span>Lage</span>${seg('pepos', [['top', 'Oben'], ['bottom', 'Unten'], ['corner', 'Ecke'], ['full', 'Ganze Seite']], d.pos)}</div>
    <label class="row"><span>Deckkraft</span><input type="range" id="peop" min="5" max="70" step="1" value="${Math.round(d.opacity * 100)}"><em id="peopv">${Math.round(d.opacity * 100)} %</em></label>` : ''}
  </div>`;
}
let pageEditOwn = false;
function wirePageEditor() {
  const op = $('peopen'); if (op) op.onclick = () => { pageEditOpen = true; renderPager(); };
  const pg = state.pages[viewIdx]; if (!pg || !$('pe')) return;
  $('peclose').onclick = () => { pageEditOpen = false; pageEditOwn = false; renderPager(); };
  const after = () => { renderShow(); save(); };
  $('pehead').querySelectorAll('button').forEach(b => b.onclick = () => { pg.head = b.dataset.v; after(); renderPager(); });
  $('pedate').querySelectorAll('button').forEach(b => b.onclick = () => { pg.date = b.dataset.v; after(); renderPager(); });
  $('pefoot').querySelectorAll('button').forEach(b => b.onclick = () => { pg.footer = b.dataset.v; after(); renderPager(); });
  const pf = $('pefit'); if (pf) pf.querySelectorAll('button').forEach(b => b.onclick = () => { pg.pattern.fit = b.dataset.v === '1'; after(); renderPager(); });
  ['pctop', 'pcbot'].forEach(id => { const el = $(id); if (el) el.querySelectorAll('button').forEach(b => b.onclick = () => { pg.pattern[id === 'pctop' ? 'top' : 'bottom'] = b.dataset.v; after(); renderPager(); }); });
  $('perule').querySelectorAll('button').forEach(b => b.onclick = () => { pg.rule = b.dataset.v; after(); renderPager(); });
  const sp = $('pesp'); if (sp) sp.oninput = e => { pg.pattern.spacing = +e.target.value; $('pespv').textContent = String(e.target.value).replace('.', ',') + ' mm'; $('mock').innerHTML = mockup(state, viewIdx); save(); };
  $('petitle').oninput = e => { pg.title = e.target.value.slice(0, 120); $('mock').innerHTML = mockup(state, viewIdx); save(); };
  $('pedec').querySelectorAll('button').forEach(b => b.onclick = () => {
    const v = b.dataset.v;
    if (v === 'own' && !pg.decor) { pageEditOwn = true; renderPager(); return; }
    pg.decorMode = v; pageEditOwn = false; after();
  });
  const up = $('peup'); if (up) up.onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const pic = await readPicture(f); pg.decor = { src: pic.src, w: pic.w, h: pic.h, opacity: pg.decor ? pg.decor.opacity : 0.2, pos: pg.decor ? pg.decor.pos : 'full' }; pg.decorMode = 'own'; pageEditOwn = false; after(); }
    catch (ex) { toast(ex.message); }
  };
  const pgal = $('pegal'); if (pgal) pgal.onclick = e => { e.stopPropagation(); openGallery(e.target, g => { pg.decor = { src: g.src, w: g.w, h: g.h, opacity: pg.decor ? pg.decor.opacity : 0.2, pos: pg.decor ? pg.decor.pos : 'full' }; pg.decorMode = 'own'; pageEditOwn = false; renderShow(); save(); }); };
  const ps = $('pepos'); if (ps) ps.querySelectorAll('button').forEach(b => b.onclick = () => { pg.decor.pos = b.dataset.v; after(); });
  const r = $('peop'); if (r) r.oninput = e => { pg.decor.opacity = +e.target.value / 100; $('peopv').textContent = e.target.value + ' %'; $('mock').innerHTML = mockup(state, viewIdx); save(); };
}
function renderPager() {
  const n = state.pages.length;
  const thumbs = n > 1 ? `<div class="pager"><button type="button" class="pg-prev" aria-label="Vorige Seite" ${viewIdx === 0 ? 'disabled' : ''}>‹</button><div class="thumbs">${state.pages.map((p, i) =>
    `<button type="button" data-i="${i}" class="${i === viewIdx ? 'on' : ''}" title="${p.count}× ${esc(p.name || PATTERN_NAMES[p.pattern.type])}">${pageSvg(state, i, '#ffffff')}<span>${p.count}×</span></button>`).join('')}</div><button type="button" class="pg-next" aria-label="Nächste Seite" ${viewIdx === n - 1 ? 'disabled' : ''}>›</button></div>
    <span class="pg-name">${esc(state.pages[viewIdx].name || PATTERN_NAMES[state.pages[viewIdx].pattern.type])} · ${state.pages[viewIdx].count}×</span>` : '';
  $('caption').innerHTML = `<b>${esc(caption())}</b>${thumbs}${pageEditor()}`;
  wirePageEditor();
  if (n > 1) {
    $('caption').querySelector('.pg-prev').onclick = () => flipTo(viewIdx - 1);
    $('caption').querySelector('.pg-next').onclick = () => flipTo(viewIdx + 1);
    $('caption').querySelectorAll('.thumbs button').forEach(b => b.onclick = () => flipTo(+b.dataset.i));
  }
}
document.addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || state.pages.length < 2) return;
  if (e.key === 'ArrowLeft') flipTo(viewIdx - 1);
  if (e.key === 'ArrowRight') flipTo(viewIdx + 1);
});

const withScheme = d => { if (curScheme) applyScheme(d, curScheme); return d; };
/* Vorlage im gewählten Format und Umfang */
const sizesFor = fmt => { const std = STANDARD_SHEETS[fmt] || 72; return [[Math.round(std * 2 / 3 / 4) * 4, 'Dünn'], [std, 'Standard'], [Math.round(std * 4 / 3 / 4) * 4, 'Dick']]; };
const nearestSize = (fmt, n) => sizesFor(fmt).reduce((a, b) => Math.abs(b[0] - n) < Math.abs(a[0] - n) ? b : a)[0];
function recipeIn(id) {
  const fmt = state.format, target = nearestSize(fmt, blockSheets());
  const d = applyRecipe(state, id);
  d.format = fmt;
  return withScheme(scaleBlock(d, target));
}

/* ---------- Schritte ---------- */
const STEPS = [PRIVAT ? 'Motiv' : 'Logo', 'Block', 'Fertig'];
let fontLoading = false;
function render() {
  // Schrift nachladen; schlägt das fehl, zurück auf Standard statt endlos neu zu zeichnen
  if (state.brandFont && !fontReady() && !fontLoading) {
    fontLoading = true;
    ensureFonts(state).then(ok => {
      fontLoading = false;
      if (!ok) { toast(`Die Schrift ${state.brandFont.family} ließ sich nicht laden, wir nehmen die Standardschrift.`); state.brandFont = null; if (state.header.font === 'brand') state.header.font = 'sans'; }
      render();
    });
  }
  sessionStorage.setItem(STEP_KEY, step);
  $('progress').innerHTML = STEPS.map((s, i) => `<li class="${i === step ? 'on' : i < step ? 'done' : ''}"><button type="button" data-s="${i}"><b>${i + 1}</b>${s}</button></li>`).join('');
  $('progress').querySelectorAll('button').forEach(b => b.onclick = () => go(+b.dataset.s));
  const c = $('controls');
  c.innerHTML = '';
  document.querySelector('.wiz').classList.toggle('full', step === 1);
  [PRIVAT ? stepMotiv : stepLogo, stepBlock, stepDone][step](c);
  renderShow();
  save();
}
function go(i) { step = Math.max(0, Math.min(2, i)); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
const html = (s) => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content; };

function schemeRow(D) {
  const schemes = brand ? colorSchemes(brand, brand.picked && brand.picked.info) : PRESET_SCHEMES;
  schemes.forEach(sc => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'scheme' + (state.scheme === sc.id ? ' on' : '');
    const sw = document.createElement('i');
    sw.style.setProperty('--a', sc.accent); sw.style.setProperty('--t', sc.text); sw.style.setProperty('--l', sc.line);
    b.append(sw, document.createTextNode(sc.name));
    b.onclick = () => { applyScheme(state, sc); curScheme = sc; render(); };
    D.appendChild(b);
  });
  // Eigene Farben: Akzent (Linien, Kopflinie, Kästchen) und Text getrennt, je mit druckbarer Palette und Hex-Eingabe
  const setAccent = hex => {
    const p = printable(hex);
    curScheme = { id: 'eigen', name: 'Eigene', accent: p, text: state.header.color || '#1d232b', line: (curScheme && curScheme.line !== '#bcc3cb') ? printableLine(p) : '#bcc3cb' };
    applyScheme(state, curScheme);
    return p;
  };
  const setTextCol = hex => {
    const p = printable(hex);
    state.header.color = p; state.footer.color = tint(p, 0.45); state.scheme = 'eigen';
    if (curScheme) curScheme = Object.assign({}, curScheme, { id: 'eigen', text: p });
    return p;
  };
  D.appendChild(colorPicker('Akzent', () => state.accent, setAccent, state.scheme === 'eigen'));
  D.appendChild(colorPicker('Text', () => state.header.color || '#1d232b', setTextCol, state.scheme === 'eigen'));
}

// Datei-Felder: Klick auf das umgebende Label öffnet den Dialog ausdrücklich (manche Browser ignorieren versteckte Felder)
document.addEventListener('click', e => {
  const lab = e.target.closest && e.target.closest('label');
  if (!lab) return;
  const inp = lab.querySelector('input[type=file]');
  if (!inp || e.target === inp) return;
  e.preventDefault();
  try { if (inp.showPicker) inp.showPicker(); else inp.click(); } catch (x) { inp.click(); }
});
// Klick daneben schließt offene Farbfelder
document.addEventListener('click', () => document.querySelectorAll('.pop').forEach(o => { o.hidden = true; }));

/* Farbknopf mit Feld aus druckbaren Farben und Hex-Eingabe statt des Browser-Wählers */
function colorPicker(label, get, set, on) {
  const wrap = document.createElement('div'); wrap.className = 'pickwrap';
  const pick = document.createElement('button'); pick.type = 'button'; pick.className = 'scheme custom' + (on ? ' on' : '');
  pick.title = label === 'Text' ? 'Farbe für Titel, Datum und Fußzeile' : 'Farbe für Kopflinie, Beschriftungen und Linien';
  const sw = document.createElement('i'); sw.className = 'solid'; sw.style.background = get();
  pick.append(sw, document.createTextNode(label));
  const pop = document.createElement('div'); pop.className = 'pop'; pop.hidden = true;
  pop.innerHTML = `<p class="ptitle">${label === 'Text' ? 'Textfarbe' : 'Akzentfarbe'}</p><div class="pal"></div><label class="hexrow"><span>#</span><input maxlength="7" spellcheck="false" value="${get().replace('#', '')}"><button type="button" class="primary">OK</button></label><p class="pnote"></p>`;
  const choose = hex => {
    const p = set(hex);
    sw.style.background = p;
    pop.querySelector('.pnote').textContent = p !== hex.toLowerCase() ? `Für den Druck angepasst: ${p}` : 'Gut druckbar.';
    renderShow(); save();
  };
  PRINT_PALETTE.forEach(h => { const d = document.createElement('button'); d.type = 'button'; d.title = h; d.style.background = h; d.className = get() === h ? 'on' : ''; d.onclick = () => { choose(h); render(); }; pop.querySelector('.pal').append(d); });
  const hexIn = pop.querySelector('input');
  const applyHex = () => { const v = '#' + hexIn.value.replace(/[^0-9a-f]/gi, '').slice(0, 6); if (v.length === 7) { choose(v); render(); } else pop.querySelector('.pnote').textContent = 'Bitte sechs Zeichen, z. B. 1f3a5f.'; };
  pop.querySelector('.hexrow button').onclick = applyHex;
  hexIn.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); applyHex(); } };
  pick.onclick = e => { e.stopPropagation(); document.querySelectorAll('.pop').forEach(o => { if (o !== pop) o.hidden = true; }); pop.hidden = !pop.hidden; if (!pop.hidden) hexIn.focus(); };
  pop.onclick = e => e.stopPropagation();
  wrap.append(pick, pop);
  return wrap;
}

/* Marke ergänzen: freie Schriften (Google Fonts) und aufbereitete Hintergrundgrafiken */
async function enrichBrand(b) {
  b.freeFonts = [];
  for (const f of (b.fonts || []).slice(0, 4)) { if (await loadFont(f.name, 400)) b.freeFonts.push(f); if (b.freeFonts.length >= 2) break; }
  b.decor = [];
  for (const g of (b.graphics || []).slice(0, 3)) { try { b.decor.push(Object.assign(await prepareGraphic(g, state.header.color || '#16233a'), { raw: g })); } catch (e) {} }
}
const logoRef = l => l ? (l.url || 'inline:' + brand.logos.indexOf(l)) : '';

const headMode = () => state.header.useLogo === false ? 'text' : state.header.textWithLogo ? 'both' : 'logo';

/* Schriftwahl: freie Website-Schriften oder Standard */
/* Freie, gut druckbare Schriften, falls die Website keine liefert oder man etwas anderes möchte */
const MORE_FONTS = [
  { name: 'Inter', category: 'sans-serif' }, { name: 'Montserrat', category: 'sans-serif' }, { name: 'Nunito', category: 'sans-serif' },
  { name: 'Space Grotesk', category: 'sans-serif' }, { name: 'Work Sans', category: 'sans-serif' }, { name: 'DM Sans', category: 'sans-serif' },
  { name: 'Lora', category: 'serif' }, { name: 'Merriweather', category: 'serif' }, { name: 'Playfair Display', category: 'serif' },
  { name: 'Roboto Slab', category: 'serif' }, { name: 'Caveat', category: 'handwriting' }
];
function fontRow(F) {
  const site = ((brand && brand.freeFonts) || []).map(f => ({ name: f.name, category: f.category, site: true }));
  const cur = state.header.font === 'brand' && state.brandFont ? state.brandFont.family : '_std';
  const all = [...site, { name: '_std' }, ...MORE_FONTS.filter(f => !site.some(o => o.name === f.name))];
  if (cur !== '_std' && !all.some(f => f.name === cur)) all.splice(site.length, 0, { name: cur, category: state.brandFont.category });
  const label = n => n === '_std' ? 'Standard' : n;
  // Ausprobieren: Vorschau sofort, Feld bleibt offen; erst Übernehmen schließt, Abbrechen setzt zurück
  const orig = { brandFont: state.brandFont, font: state.header.font };
  let busyFont = false;
  const tryFont = async f => {
    if (busyFont) return; busyFont = true;
    if (f.name === '_std') state.header.font = 'sans';
    else {
      const prev = { brandFont: state.brandFont, font: state.header.font };
      state.brandFont = { family: f.name, category: f.category };
      if (await ensureFonts(state)) state.header.font = 'brand';
      else { state.brandFont = prev.brandFont; state.header.font = prev.font; await ensureFonts(state); toast(`Die Schrift ${f.name} ließ sich gerade nicht laden.`); }
    }
    busyFont = false;
    const now = state.header.font === 'brand' && state.brandFont ? state.brandFont.family : '_std';
    pop.querySelectorAll('.fontlist button').forEach(b => b.classList.toggle('on', b.dataset.n === now));
    btn.querySelector('.fp-name').textContent = label(now); setFace(btn.querySelector('.fp-name'), now);
    renderShow(); save();
  };
  // Auswahlknopf zeigt die aktuelle Schrift in sich selbst, das Feld darunter alle Schriften als Vorschau
  F.className = 'fontpick pickwrap';
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'fontbtn';
  btn.innerHTML = `<span class="fp-name">${esc(label(cur))}</span><span class="fp-tag">${site.some(o => o.name === cur) ? 'von eurer Website' : 'ändern'}</span>`;
  const pop = document.createElement('div'); pop.className = 'pop fontpop'; pop.hidden = true;
  const sample = esc((state.header.title || 'Notizen').slice(0, 22));
  pop.innerHTML = `<p class="ptitle">Schrift für Titel und Kopf</p><div class="fontlist">${all.map(f => `<button type="button" data-n="${esc(f.name)}" class="${f.name === cur ? 'on' : ''}"><span class="fl-sample">${sample}</span><span class="fl-name">${esc(label(f.name))}${f.site ? ' · Website' : ''}</span></button>`).join('')}</div>
    <div class="fontacts"><button type="button" class="link fa-cancel">Abbrechen</button><button type="button" class="primary fa-ok">Übernehmen</button></div>`;
  const setFace = (el, n) => { el.style.fontFamily = n === '_std' ? 'Helvetica, Arial, sans-serif' : `'bq-${n}', system-ui`; };
  setFace(btn.querySelector('.fp-name'), cur);
  if (cur !== '_std') previewFace(cur);
  pop.querySelectorAll('.fontlist button').forEach(b => {
    const n = b.dataset.n; setFace(b.querySelector('.fl-sample'), n);
    b.onclick = () => tryFont(all.find(f => f.name === n));
  });
  pop.querySelector('.fa-ok').onclick = () => { pop.hidden = true; render(); };
  pop.querySelector('.fa-cancel').onclick = async () => { pop.hidden = true; state.brandFont = orig.brandFont; state.header.font = orig.font; await ensureFonts(state); render(); };
  btn.onclick = e => {
    e.stopPropagation(); document.querySelectorAll('.pop').forEach(o => { if (o !== pop) o.hidden = true; });
    pop.hidden = !pop.hidden;
    // Nach oben öffnen, wenn unten kein Platz ist; Liste passt sich der freien Höhe an
    if (!pop.hidden) {
      const r = btn.getBoundingClientRect(), below = window.innerHeight - r.bottom - 12, above = r.top - 70;
      const up = below < 360 && above > below;
      pop.classList.toggle('up', up);
      pop.querySelector('.fontlist').style.maxHeight = Math.max(160, Math.min(300, (up ? above : below) - 50)) + 'px';
    }
    const t = (state.header.title || 'Notizen').slice(0, 22);
    pop.querySelectorAll('.fl-sample').forEach(el => { el.textContent = t; });
    if (!pop.hidden) all.forEach(f => { if (f.name !== '_std') previewFace(f.name); });
  };
  pop.onclick = e => e.stopPropagation();
  F.append(btn, pop);
}

/* Galerie: eigene Bilder nur im Browser (IndexedDB), mehrere auf einmal, überall auswählbar */
let gallery = [];
function galDb() {
  return new Promise((res, rej) => { const r = indexedDB.open('bloqo-galerie', 1); r.onupgradeneeded = () => r.result.createObjectStore('bilder', { keyPath: 'id', autoIncrement: true }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
async function galTx(mode, fn) { const db = await galDb(); return new Promise((res, rej) => { const tx = db.transaction('bilder', mode); const st = tx.objectStore('bilder'); const out = fn(st); tx.oncomplete = () => res(out && out.result !== undefined ? out.result : out); tx.onerror = () => rej(tx.error); }); }
async function galLoad() { try { gallery = await galTx('readonly', st => st.getAll()) || []; } catch (e) { gallery = []; } }
async function galAdd(files) {
  let n = 0;
  for (const f of files) { try { const p = await readPicture(f); await galTx('readwrite', st => st.add({ src: p.src, w: p.w, h: p.h, name: f.name.slice(0, 80), t: Date.now() })); n++; } catch (e) { toast(`${f.name}: ${e.message}`); } }
  await galLoad(); return n;
}
async function galDel(id) { await galTx('readwrite', st => st.delete(id)); await galLoad(); }
/* Auswahlfeld mit den Galeriebildern an einem Anker; onPick(bild) */
function openGallery(anchor, onPick) {
  document.querySelectorAll('.galpop').forEach(o => o.remove());
  const pop = document.createElement('div'); pop.className = 'pop galpop';
  const draw = () => {
    pop.innerHTML = `<p class="ptitle">Eure Galerie</p><div class="galgrid">${gallery.map(g => `<button type="button" data-id="${g.id}" title="${esc(g.name || '')}"><img src="${g.src}" alt=""></button>`).join('')}<label class="galadd" title="Bilder hinzufügen">+<input type="file" multiple accept="image/*" hidden></label></div>${gallery.length ? '' : '<p class="pnote">Noch leer. Mit + mehrere Bilder auf einmal hinzufügen.</p>'}`;
    pop.querySelectorAll('.galgrid button').forEach(b => b.onclick = () => { const g = gallery.find(x => x.id === +b.dataset.id); pop.remove(); if (g) onPick(g); });
    pop.querySelector('input').onchange = async e => { const n = await galAdd([...e.target.files]); if (n) toast(`${n} Bild${n > 1 ? 'er' : ''} in der Galerie.`); draw(); };
  };
  draw();
  pop.onclick = e => e.stopPropagation();
  anchor.closest('.pickwrap, .row, .pe').appendChild(pop);
  setTimeout(() => document.addEventListener('click', function off() { pop.remove(); document.removeEventListener('click', off); }), 0);
}
galLoad().then(() => drawGalStrip());

/* Deckblatt: Lage von Bild und Text */
function coverRows() {
  const h = state.header, y = Math.round(+h.coverY || 40);
  return `<div class="row cvrow"><span>Deckblatt</span><input type="range" id="cvy" min="8" max="92" step="1" value="${y}" title="Höhe von Bild und Text auf dem Deckblatt" aria-label="Höhe auf dem Deckblatt"><div class="segs mini" id="cvx" aria-label="Ausrichtung">${[['left', '⇤', 'Links'], ['center', '↔', 'Mitte'], ['right', '⇥', 'Rechts']].map(([v, l, t]) => `<button type="button" data-v="${v}" title="${t}" class="${(h.coverAlign || 'center') === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>`;
}
function wireCover() {
  const r = $('cvy'); if (!r) return;
  // beim Verschieben das Deckblatt zeigen
  const showCover = () => { const ci = state.pages.findIndex(p => p.pattern.type === 'cover'); if (ci >= 0 && viewIdx !== ci) viewIdx = ci; };
  r.oninput = e => { state.header.coverY = +e.target.value; showCover(); renderShow(); save(); };
  $('cvx').querySelectorAll('button').forEach(b => b.onclick = () => { state.header.coverAlign = b.dataset.v; showCover(); render(); });
}

/* Galerie als Leiste: Vorschaubilder, Löschen, mehrere hinzufügen */
function drawGalStrip() {
  const el = $('galstrip'); if (!el) return;
  el.innerHTML = gallery.slice(-7).reverse().map(g => `<span class="gi"><img src="${g.src}" alt="" title="${esc(g.name || '')}"><button type="button" data-id="${g.id}" aria-label="Löschen" title="Aus der Galerie löschen">×</button></span>`).join('')
    + `<label class="galadd" title="Mehrere Bilder auf einmal hinzufügen">+ Bilder<input type="file" multiple accept="image/*" hidden></label>${gallery.length > 7 ? `<em class="muted">+${gallery.length - 7}</em>` : ''}`;
  el.querySelector('input').onchange = async e => { const n = await galAdd([...e.target.files]); if (n) toast(`${n} Bild${n > 1 ? 'er' : ''} in der Galerie. Jetzt bei Deckblatt oder Seiten „Aus Galerie“ wählen.`); drawGalStrip(); };
  el.querySelectorAll('.gi button').forEach(b => b.onclick = async () => { await galDel(+b.dataset.id); drawGalStrip(); });
}

/* Privatmodus, Schritt 1: eigene Bilder und ein Stil */
const STYLES = [
  { id: 'tusche', name: 'Tusche', sc: { id: 'tusche', accent: '#1d232b', text: '#1d232b', line: '#c9ccd1' }, font: { name: 'Lora', category: 'serif' } },
  { id: 'pastell', name: 'Pastell', sc: { id: 'pastell', accent: '#c9667c', text: '#5a3f4b', line: '#ecd3d9' }, font: { name: 'Nunito', category: 'sans-serif' } },
  { id: 'japan', name: 'Japan minimal', sc: { id: 'japan', accent: '#e8452c', text: '#33383f', line: '#d6d8db' }, font: { name: 'Work Sans', category: 'sans-serif' } },
  { id: 'natur', name: 'Natur', sc: { id: 'natur', accent: '#4f7a52', text: '#2f4a33', line: '#cfdccf' }, font: { name: 'Merriweather', category: 'serif' } },
  { id: 'nacht', name: 'Nachthimmel', sc: { id: 'nacht', accent: '#2f3e7a', text: '#1f2952', line: '#c8cde3' }, font: { name: 'Space Grotesk', category: 'sans-serif' } },
  { id: 'hand', name: 'Handschrift', sc: { id: 'hand', accent: '#a0522d', text: '#3b2a20', line: '#dccbbd' }, font: { name: 'Caveat', category: 'handwriting' } }
];
/* Motive mit dem eigenen ChatGPT oder Claude erstellen: fertige Anweisung per Link übergeben */
const STYLE_LOOK = {
  tusche: 'feine schwarze Tuschezeichnung, lockere Federstriche, leichte Schraffur',
  pastell: 'zarte Pastell-Aquarellfarben (Rosa, Salbei, Himmelblau) mit weichen Konturen',
  japan: 'minimalistische Linienzeichnung mit genau einem roten Akzent und viel Weißraum',
  natur: 'botanische Federzeichnung in Waldgrün und Erdtönen',
  nacht: 'dunkelblaue feine Linien, verträumt, mit Mond und Sternen',
  hand: 'verspielte Doodle-Zeichnung wie mit Fineliner'
};
function aiPrompt(kind, tool) {
  const idea = (($('pidea') || {}).value || '').trim() || 'ein ruhiges Naturmotiv';
  const look = STYLE_LOOK[state.scheme] || STYLE_LOOK.tusche;
  const form = kind === 'cover' ? 'für das Deckblatt eines Notizbuchs: Hochformat 3:4, Motiv im unteren Teil, oben freie Fläche für einen Titel'
    : !state.decor || state.decor.pos === 'corner' ? 'als kleines Motiv für die Ecke einer Notizbuchseite: fast quadratisch, kompakt'
    : state.decor.pos === 'full' ? 'als ganzseitiges Hintergrundmotiv einer Notizbuchseite: Hochformat 2:3, sehr zart, damit man darüber schreiben kann'
    : 'als Panoramastreifen für den ' + (state.decor.pos === 'bottom' ? 'unteren' : 'oberen') + ' Rand einer Notizbuchseite: Querformat 3:1';
  const base = `Erstelle eine eigene, originale Illustration ${form}. Motiv: ${idea}. Stil: ${look}. Weißer Hintergrund, kein Text, kein Rahmen, druckfähig. Bitte nur eigene Motive, keine bekannten Figuren, Marken oder Nachahmungen bestehender Illustrationen.`;
  return tool === 'claude' ? base + ' Zeichne sie als SVG (nur Linien und Flächen, ohne eingebettete Bilder) und gib sie mir als herunterladbare SVG-Datei.' : base + ' Gib mir das Bild als PNG.';
}
function aiButtons(kind) {
  return `<div class="aibtns" data-k="${kind}"><span>Mit KI erstellen:</span><button type="button" class="link" data-t="chatgpt">ChatGPT</button><button type="button" class="link" data-t="claude">Claude</button><button type="button" class="link" data-t="copy">Anweisung kopieren</button></div>`;
}
function wireAi(root) {
  root.querySelectorAll('.aibtns').forEach(box => box.querySelectorAll('button').forEach(b => b.onclick = async () => {
    const kind = box.dataset.k, t = b.dataset.t;
    if (t === 'copy') { const p = aiPrompt(kind, 'chatgpt'); try { await navigator.clipboard.writeText(p); toast('Anweisung kopiert. In ChatGPT oder Claude einfügen, Bild speichern und hier hochladen.'); } catch (e) { window.prompt('Anweisung zum Kopieren:', p); } return; }
    const p = aiPrompt(kind, t);
    window.open(t === 'claude' ? 'https://claude.ai/new?q=' + encodeURIComponent(p) : 'https://chatgpt.com/?q=' + encodeURIComponent(p), '_blank', 'noopener');
    toast('Öffnet in einem neuen Tab. Das fertige Bild speichern und hier hochladen.');
  }));
}

/* Bild lesen, auf höchstens 1800 px verkleinern (passt in den Browserspeicher), Transparenz bleibt */
async function readPicture(f) {
  if (f.size > 15e6) throw new Error('Das Bild ist zu groß (höchstens 15 MB).');
  const url = await blobToDataUrl(f);
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Das Bild konnte nicht gelesen werden.')); i.src = url; });
  const w0 = img.naturalWidth || 1200, h0 = img.naturalHeight || 1200, k = Math.min(1, 1800 / Math.max(w0, h0));
  const c = document.createElement('canvas'); c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const png = f.type === 'image/png' || f.type === 'image/svg+xml' || f.type === 'image/webp';
  return { src: c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.88), w: c.width, h: c.height };
}
function stepMotiv(c) {
  const h = state.header;
  c.append(html(`<h1>Euer eigenes Notizbuch</h1>
    <p class="lead">Eigene Bilder hochladen, Stil wählen. Alles bleibt in eurem Browser und ist nur für den privaten Gebrauch.</p>
    <div class="card"><h3>Stil</h3><div class="schemes" id="styles"></div>
      <label class="row"><span>Name</span><input type="text" id="ptitle" maxlength="60" value="${esc(h.title || '')}" placeholder="z. B. Mein Ideenbuch"></label>
      ${state.pages.some(p => p.pattern.type === 'cover') ? coverRows() : ''}</div>
    <div class="card"><h3>Bilder</h3>
      <div class="row"><span>Galerie</span><div class="galstrip" id="galstrip"></div></div>
      <label class="row"><span>Idee</span><input type="text" id="pidea" maxlength="160" value="${esc(sessionStorage.getItem('bloqo-idee') || '')}" placeholder="z. B. Igel mit Hut zwischen Wildblumen"></label>
      <div class="row"><span>Deckblatt</span><div class="pics"><button type="button" class="link" id="galcover">Aus Galerie</button><label class="link">${state.logo ? 'Anderes Bild' : 'Bild wählen'}<input type="file" id="upcover" accept="image/*" hidden></label>${state.logo ? `<img class="thumb" src="${state.logo.src}" alt=""><button type="button" class="link" id="nocover">Entfernen</button>` : ''}</div></div>
      <div class="row"><span></span>${aiButtons('cover')}</div>
      ${state.logo ? `<div class="row"><span>Im Kopf</span><div class="segs" id="pmode">${[['logo', 'Bild'], ['both', 'Bild + Name'], ['text', 'Name']].map(([v, l]) => `<button type="button" data-v="${v}" class="${headMode() === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>` : ''}
      <div class="row"><span>Seiten</span><div class="pics"><button type="button" class="link" id="galdecor">Aus Galerie</button><label class="link">${state.decor ? 'Anderes Motiv' : 'Motiv wählen'}<input type="file" id="updecor" accept="image/*" hidden></label>${state.decor ? `<img class="thumb" src="${state.decor.src}" alt=""><button type="button" class="link" id="nodecor">Entfernen</button>` : ''}</div></div>
      <div class="row"><span></span>${aiButtons('decor')}</div>
      ${state.decor ? `<div class="row"><span>Lage</span><div class="segs" id="dpos2">${[['top', 'Oben'], ['bottom', 'Unten'], ['corner', 'Ecke'], ['full', 'Ganze Seite']].map(([v, l]) => `<button type="button" data-v="${v}" class="${state.decor.pos === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <label class="row"><span>Deckkraft</span><input type="range" id="dop" min="5" max="70" step="1" value="${Math.round(state.decor.opacity * 100)}"><em id="dopv">${Math.round(state.decor.opacity * 100)} %</em></label>` : ''}
    </div>
    <div class="card"><div class="row top"><span>Farben</span><div class="schemes" id="dots"></div></div><div class="row"><span>Schrift</span><div id="fonts"></div></div></div>`));
  const S = $('styles');
  STYLES.forEach(st => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'scheme' + (state.scheme === st.id ? ' on' : '');
    const sw = document.createElement('i'); sw.style.setProperty('--a', st.sc.accent); sw.style.setProperty('--t', st.sc.text); sw.style.setProperty('--l', st.sc.line);
    b.append(sw, document.createTextNode(st.name));
    b.onclick = async () => { curScheme = st.sc; applyScheme(state, st.sc); state.brandFont = { family: st.font.name, category: st.font.category }; state.header.font = (await ensureFonts(state)) ? 'brand' : 'sans'; render(); };
    S.appendChild(b);
  });
  wireAi(c); wireCover(); drawGalStrip();
  $('galcover').onclick = e => { e.stopPropagation(); openGallery(e.target, g => { state.logo = { src: g.src, w: g.w, h: g.h }; state.header.useLogo = true; if (state.header.title) state.header.textWithLogo = true; render(); }); };
  $('galdecor').onclick = e => { e.stopPropagation(); openGallery(e.target, g => { state.decor = { src: g.src, w: g.w, h: g.h, opacity: state.decor ? state.decor.opacity : 0.25, pos: state.decor ? state.decor.pos : 'corner' }; render(); }); };
  $('pidea').oninput = e => { try { sessionStorage.setItem('bloqo-idee', e.target.value); } catch (x) {} };
  $('ptitle').oninput = e => { state.header.title = e.target.value; state.name = ('Notizbuch ' + e.target.value).trim().slice(0, 80); renderShow(); save(); };
  $('upcover').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const p = await readPicture(f); state.logo = { src: p.src, w: p.w, h: p.h }; state.header.useLogo = true; if (state.header.title) state.header.textWithLogo = true; render(); } catch (ex) { toast(ex.message); } };
  $('updecor').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const p = await readPicture(f); state.decor = { src: p.src, w: p.w, h: p.h, opacity: state.decor ? state.decor.opacity : 0.25, pos: state.decor ? state.decor.pos : 'corner' }; render(); } catch (ex) { toast(ex.message); } };
  const nc = $('nocover'); if (nc) nc.onclick = () => { state.logo = null; render(); };
  const nd = $('nodecor'); if (nd) nd.onclick = () => { state.decor = null; render(); };
  const pm = $('pmode'); if (pm) pm.querySelectorAll('button').forEach(b => b.onclick = () => { const v = b.dataset.v; state.header.useLogo = v !== 'text'; state.header.textWithLogo = v === 'both'; render(); });
  const dp = $('dpos2'); if (dp) dp.querySelectorAll('button').forEach(b => b.onclick = () => { state.decor.pos = b.dataset.v; render(); });
  const op = $('dop'); if (op) op.oninput = e => { state.decor.opacity = +e.target.value / 100; $('dopv').textContent = e.target.value + ' %'; renderShow(); save(); };
  schemeRow($('dots'));
  fontRow($('fonts'));
  c.append(cta('Weiter: Block wählen', () => go(1)));
}

/* Schritt 1: Logo */
function stepLogo(c) {
  c.append(html(`<h1>Euer Logo auf dem Block</h1>
    <p class="lead">Website eintragen, wir holen Logo und Farben. Oder das Logo hochladen.</p>
    <form class="big-input" id="f-site"><input id="site" type="text" inputmode="url" autocomplete="url" placeholder="eure-website.de" value="${esc(brand ? brand.url.replace(/^https?:\/\//, '').replace(/\/$/, '') : '')}"><button class="primary" ${busy ? 'disabled' : ''}>${busy ? 'Moment …' : 'Logo holen'}</button></form>
    <div class="alt"><label class="link">Logo hochladen<input type="file" id="upload" accept="image/*" hidden></label>${state.logo ? '<button class="link" id="nologo">Ohne Logo</button>' : ''}</div>
    ${busy ? '<p class="status"><span class="spin"></span>Wir schauen uns eure Website an …</p>' : ''}
    ${err ? `<p class="warn">${esc(err)}</p>` : ''}`));
  $('f-site').onsubmit = async e => {
    e.preventDefault();
    const v = $('site').value.trim(); if (!v) return;
    busy = true; err = ''; render();
    try {
      brand = await fetchBrand(v);
      applySiteInfo(state, brand);
      if (brand.best) { await applyLogo(state, brand.best, brand); brand.picked = brand.best; }
      else err = 'Auf der Website haben wir kein passendes Logo gefunden. Ladet es einfach hoch.';
      curScheme = colorSchemes(brand, brand.best && brand.best.info)[0]; applyScheme(state, curScheme);
      await enrichBrand(brand);
      if (brand.freeFonts.length) { state.brandFont = { family: brand.freeFonts[0].name, category: brand.freeFonts[0].category }; state.header.font = 'brand'; await ensureFonts(state); }
      state.ref = { site: v, logo: brand.best ? (brand.best.url || 'inline:' + brand.logos.indexOf(brand.best)) : '', decor: -1, decorPos: 'top', recolor: brand.best && brand.best.recolored ? brand.best.recolorHex : '' };
    } catch (ex) { err = ex.message; }
    busy = false; render();
  };
  $('upload').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; // gleiche Datei erneut wählbar (Safari)
    if (!f) return;
    if (f.size > 15e6) { toast('Das Logo ist zu groß (höchstens 15 MB).'); return; }
    try { state.logo = await normalizeLogo(await blobToDataUrl(f)); state.header.title = ''; state.header.subtitle = ''; if (brand) brand.picked = null; if (state.ref) state.ref.logo = ''; render(); toast('Logo übernommen.'); }
    catch (ex) { toast(`„${f.name}“ ließ sich nicht lesen. Bitte als PNG, JPG oder SVG versuchen.`); }
  };
  const nl = $('nologo'); if (nl) nl.onclick = () => { state.logo = null; if (!state.header.title) state.header.title = brand ? brand.name : 'Firmenname'; render(); };

  if (state.logo) {
    const lmax = Math.min(30, Math.floor(logoMaxH(state) * 2) / 2);
    if (state.header.logoH > lmax) state.header.logoH = lmax;
    const card = html(`<div class="card"><h3>Logo</h3><div class="logos" id="logos"></div>
      <label class="row"><span>Größe</span><input type="range" id="lsize" min="5" max="${lmax}" step="0.5" value="${state.header.logoH}"><em id="lsv">${String(state.header.logoH).replace('.', ',')} mm</em></label>
      <div class="row"><span>Im Kopf</span><div class="segs" id="lmode">${[['logo', 'Logo'], ['both', 'Logo + Text'], ['text', 'Text']].map(([v, l]) => `<button type="button" data-v="${v}" class="${headMode() === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      ${headMode() !== 'logo' ? `<label class="row"><span>Text</span><input type="text" id="ttext" maxlength="60" value="${esc(state.header.title)}" placeholder="Firmenname"></label>` : ''}
      <div class="row"><span>Position</span><div class="segs" id="lpos">${[['left', 'Links'], ['center', 'Mitte'], ['right', 'Rechts']].map(([k, l]) => `<button type="button" data-v="${k}" class="${state.header.logoPos === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <div class="row"><span>Datum</span><div class="segs" id="dpos"></div></div>
      ${state.pages.some(p => p.pattern.type === 'cover') ? coverRows() : ''}
      <div class="row top"><span>Farben</span><div class="schemes" id="dots"></div></div>
      <div class="row"><span>Schrift</span><div id="fonts"></div></div>
      ${brand && brand.decor && brand.decor.length ? `<div class="row top"><span>Grafik</span><div class="decor" id="decor"></div></div>` : ''}</div>`);
    c.append(card);
    const L = $('logos');
    const cands = brand ? brand.logos.slice(0, 4) : [];
    cands.forEach(l => {
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'logo' + (brand.picked === l ? ' on' : '') + (l.info.light ? ' dark' : '');
      b.title = l.info.light ? 'Helles Logo, wird für weißes Papier dunkel eingefärbt' : 'Dieses Logo nehmen';
      b.innerHTML = `<img alt="" src="${l.data}">`;
      b.onclick = async () => { await applyLogo(state, l, brand); brand.picked = l; if (state.ref) { state.ref.logo = logoRef(l); state.ref.recolor = l.recolored ? l.recolorHex : ''; } curScheme = colorSchemes(brand, l.info)[0]; applyScheme(state, curScheme); render(); };
      L.appendChild(b);
    });
    if (!cands.length || !brand || !brand.picked) { const cur = document.createElement('div'); cur.className = 'logo on'; cur.innerHTML = `<img alt="" src="${state.logo.src}">`; L.prepend(cur); }
    $('lsize').oninput = e => { state.header.logoH = +e.target.value; $('lsv').textContent = String(e.target.value).replace('.', ',') + ' mm'; renderShow(); save(); };
    $('lpos').querySelectorAll('button').forEach(b => b.onclick = () => { state.header.logoPos = b.dataset.v; render(); });
    dateRow($('dpos')); wireCover();
    $('lmode').querySelectorAll('button').forEach(b => b.onclick = () => {
      const v = b.dataset.v;
      state.header.useLogo = v !== 'text'; state.header.textWithLogo = v === 'both';
      if (v !== 'logo' && !state.header.title) state.header.title = brand ? brand.name : 'Firmenname';
      render();
    });
    const tt = $('ttext'); if (tt) tt.oninput = e => { state.header.title = e.target.value; renderShow(); save(); };
    fontRow($('fonts'));
    const DC = $('decor');
    if (DC) {
      const none = document.createElement('button'); none.type = 'button'; none.className = 'dec' + (!state.decor ? ' on' : ''); none.textContent = 'Keine';
      none.onclick = () => { state.decor = null; if (state.ref) state.ref.decor = -1; render(); }; DC.appendChild(none);
      brand.decor.forEach((g, gi) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'dec' + (state.decor && state.decor.src === g.src ? ' on' : '');
        b.innerHTML = `<img alt="Grafik" src="${g.src}">`;
        b.onclick = () => { state.decor = { src: g.src, w: g.w, h: g.h, opacity: 0.22, pos: (state.decor && state.decor.pos) || 'top' }; if (state.ref) { state.ref.decor = gi; state.ref.decorPos = state.decor.pos; } render(); };
        DC.appendChild(b);
      });
      if (state.decor) {
        const seg = document.createElement('div'); seg.className = 'segs mini';
        seg.innerHTML = ['top', 'bottom'].map(v => `<button type="button" data-v="${v}" class="${state.decor.pos === v ? 'on' : ''}">${v === 'top' ? 'Oben' : 'Unten'}</button>`).join('');
        seg.querySelectorAll('button').forEach(b => b.onclick = () => { state.decor.pos = b.dataset.v; if (state.ref) state.ref.decorPos = b.dataset.v; render(); });
        DC.appendChild(seg);
      }
    }
    schemeRow($('dots'));
  } else if (!busy) {
    c.append(html(`<div class="card"><h3>Ohne Logo</h3><label class="row"><span>Name</span><input type="text" id="title" maxlength="60" value="${esc(state.header.title)}" placeholder="Firmenname"></label>
      <div class="row"><span>Position</span><div class="segs" id="lpos">${[['left', 'Links'], ['center', 'Mitte']].map(([k, l]) => `<button type="button" data-v="${k}" class="${(state.header.logoPos === 'center' ? 'center' : 'left') === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <div class="row"><span>Datum</span><div class="segs" id="dpos"></div></div>
      <div class="row top"><span>Farben</span><div class="schemes" id="dots"></div></div>
      <div class="row"><span>Schrift</span><div id="fonts"></div></div></div>`));
    $('lpos').querySelectorAll('button').forEach(b => b.onclick = () => { state.header.logoPos = b.dataset.v; render(); });
    dateRow($('dpos'));
    $('title').oninput = e => { state.header.title = e.target.value; renderShow(); save(); };
    schemeRow($('dots'));
    fontRow($('fonts'));
  }
  c.append(cta('Weiter: Block wählen', () => go(1)));
}

/* In die Zwischenablage: Clipboard-API, sonst markieren und execCommand (z. B. ohne HTTPS) */
async function copyText(text, inp) {
  try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; } } catch (e) { /* weiter mit Fallback */ }
  inp.focus(); inp.select(); inp.setSelectionRange(0, text.length);
  try { return document.execCommand('copy'); } catch (e) { return false; }
}

/* Datumsfeld im Kopf: rechts, bei mittiger Anordnung auch mittig, oder ohne */
function dateRow(el) {
  const h = state.header, mid = h.logoPos === 'center';
  if (!h.dateLabel) h.dateLabel = 'Datum';
  const cur = h.datePos === 'none' ? 'none' : mid && h.datePos === 'center' ? 'center' : 'right';
  const opts = [['right', 'Rechts'], ...(mid ? [['center', 'Mitte']] : []), ['none', 'Ohne']];
  el.innerHTML = opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${cur === v ? 'on' : ''}">${l}</button>`).join('');
  el.querySelectorAll('button').forEach(b => b.onclick = () => { h.datePos = b.dataset.v; render(); });
}

/* Schritt 2: Block. Reiter Kollektionen (bewährte Zusammenstellungen) oder Einzelne Seiten (Mehrfachauswahl) */
let galTab = 'kollektionen';
const PAGE_TYPES = ['lined', 'grid', 'dots', 'todo', 'meeting', 'cornell', 'cornell-dots', 'bujo-daily', 'bujo-week', 'bujo-month', 'bujo-habits', 'bujo-future', 'blank'];
const FIXED_COUNT = { 'bujo-month': 12, 'bujo-week': 52, 'bujo-future': 2, 'bujo-habits': 12 };
const contentTypes = d => [...new Set(d.pages.filter(p => p.pattern.type !== 'cover').map(p => p.pattern.type))];
/* Block aus gewählten Seitenarten bauen und auf den Umfang verteilen */
function buildFromTypes(types, cover) {
  const target = nearestSize(state.format, blockSheets());
  const d = JSON.parse(JSON.stringify(state));
  d.pages = [];
  if (cover) d.pages.push({ name: '', count: 1, header: false, pattern: patternFor('cover') });
  // bestehende Anzahl behalten, damit eigene Einstellungen beim Hinzufügen oder Entfernen erhalten bleiben
  const had = t => state.pages.find(p => p.pattern.type === t);
  const flexNow = state.pages.filter(p => p.pattern.type !== 'cover' && !FIXED_COUNT[p.pattern.type]);
  const avg = flexNow.length ? Math.round(flexNow.reduce((a, p) => a + p.count, 0) / flexNow.length) : 10;
  PAGE_TYPES.filter(t => types.includes(t)).forEach(t => { const h = had(t); d.pages.push(h ? Object.assign(JSON.parse(JSON.stringify(h)), { count: h.count }) : { name: '', count: FIXED_COUNT[t] || avg, header: true, pattern: patternFor(t) }); });
  d.recipe = 'eigen'; d.logo = state.logo;
  return withScheme(scaleBlock(d, target));
}
function stepBlock(c) {
  const sizes = sizesFor(state.format);
  const total = blockSheets();
  c.append(html(`<div class="gal-head"><h1>Was für ein Block?</h1>
      <div class="gal-opts"><div class="segs tabs" id="tab"><button type="button" data-v="kollektionen" class="${galTab === 'kollektionen' ? 'on' : ''}">Kollektionen</button><button type="button" data-v="seiten" class="${galTab === 'seiten' ? 'on' : ''}">Einzelne Seiten</button></div>
      <div class="segs" id="fmt">${['A4', 'A5', 'A6'].map(f => `<button type="button" data-v="${f}" class="${state.format === f ? 'on' : ''}">${f}</button>`).join('')}</div>
      <div class="segs" id="cnt" title="Standard wie bei Atoma: A4 und A5 mit 72 Blatt (144 Seiten), A6 mit 60 Blatt (120 Seiten)">${sizes.map(([n, l]) => `<button type="button" data-v="${n}" class="${total === n ? 'on' : ''}">${l} <small>${n}</small></button>`).join('')}</div>
      <button type="button" class="primary" id="next2">Weiter</button></div></div>
    <div class="recipes gallery ${galTab === 'seiten' ? 'types' : ''}" id="recipes"></div>`));
  const R = $('recipes');
  if (galTab === 'kollektionen') {
    RECIPES.filter(r => r.id !== 'frei').forEach(r => {
      const d = recipeIn(r.id);
      const types = contentTypes(d);
      const coll = types.length > 1;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'recipe' + (state.recipe === r.id ? ' on' : '') + (coll ? ' coll' : ''); b.title = r.desc;
      // Kollektion: Fächer aus den enthaltenen Seitenarten
      const fan = coll ? `<div class="fan">${types.slice(0, 3).map((t, k) => `<div class="leaf l${k}">${pageSvg(d, d.pages.findIndex(p => p.pattern.type === t), '#ffffff')}</div>`).join('')}</div>` : '';
      b.innerHTML = `${coll ? `<span class="badge">Kollektion · ${types.length} Seitenarten</span>` : ''}<div class="mini">${coll ? fan : mockup(d, contentIndex(d), '#f4f2ed')}</div><b>${esc(r.name)}</b><small>${esc(r.short || '')}</small>`;
      b.onclick = () => { state = recipeIn(r.id); viewIdx = null; render(); if (coll) openSpread(r, $('recipes').querySelector('.recipe.on')); };
      R.appendChild(b);
    });
  } else {
    const cur = contentTypes(state), hasCover = state.pages.some(p => p.pattern.type === 'cover');
    const cv = document.createElement('label'); cv.className = 'covertoggle';
    cv.innerHTML = `<input type="checkbox" ${hasCover ? 'checked' : ''}> Mit Deckblatt (Logo groß)`;
    cv.querySelector('input').onchange = e => { state = buildFromTypes(cur, e.target.checked); viewIdx = null; render(); };
    c.querySelector('.gal-head').after(cv);
    PAGE_TYPES.forEach(t => {
      const on = cur.includes(t);
      const d = buildFromTypes([t], false);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'recipe pick' + (on ? ' on' : '');
      const label = PATTERN_NAMES[t].replace('Bullet Journal: ', '');
      b.innerHTML = `<span class="check">${on ? '✓' : ''}</span><span class="zoom" role="button" tabindex="0" title="Groß ansehen" aria-label="${esc(label)} groß ansehen"><svg viewBox="0 0 24 24" width="16" height="16"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M15.5 15.5 21 21M10.5 7.5v6M7.5 10.5h6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></span><div class="mini">${pageSvg(d, 0, '#ffffff')}</div><b>${esc(label)}</b>${on ? `<span class="cntstep" title="Anzahl Blatt dieser Seite"><span role="button" tabindex="0" data-d="-1" aria-label="Weniger">−</span><em>${(state.pages.find(p => p.pattern.type === t) || {}).count || 0} Blatt</em><span role="button" tabindex="0" data-d="1" aria-label="Mehr">+</span></span>` : ''}`;
      // Anzahl einzeln anpassen: der Block wird dadurch dünner oder dicker
      b.querySelectorAll('.cntstep [data-d]').forEach(sp => {
        const step = e => {
          e.stopPropagation(); e.preventDefault();
          const pg = state.pages.find(p => p.pattern.type === t); if (!pg) return;
          const dir = +sp.dataset.d, by = pg.count >= 20 ? 4 : pg.count >= 8 ? 2 : 1;
          pg.count = Math.max(1, Math.min(300, pg.count + dir * by)); render();
        };
        sp.onclick = step; sp.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') step(e); };
      });
      const cs = b.querySelector('.cntstep'); if (cs) cs.onclick = e => e.stopPropagation();
      const toggle = () => {
        const next = on ? cur.filter(x => x !== t) : [...cur, t];
        if (!next.length) { toast('Mindestens eine Seitenart muss drin sein.'); return; }
        state = buildFromTypes(next, hasCover); viewIdx = null; render();
      };
      b.onclick = toggle;
      const z = b.querySelector('.zoom');
      const zoom = e => { e.stopPropagation(); openZoom({ title: label, sub: on ? 'Ist in eurem Block enthalten.' : 'Noch nicht im Block.', pages: [{ svg: pageSvg(d, 0, '#ffffff'), label: esc(label) }],
        actions: [{ label: 'Schließen' }, { label: on ? 'Aus dem Block nehmen' : 'In den Block aufnehmen', primary: true, run: toggle }] }, b); };
      z.onclick = zoom; z.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') zoom(e); };
      R.appendChild(b);
    });
  }
  $('tab').querySelectorAll('button').forEach(b => b.onclick = () => { galTab = b.dataset.v; render(); });
  $('fmt').querySelectorAll('button').forEach(b => b.onclick = () => { const k = sizes.findIndex(x => x[0] === nearestSize(state.format, total)); state.format = b.dataset.v; scaleBlock(state, sizesFor(state.format)[Math.max(0, k)][0]); render(); });
  $('cnt').querySelectorAll('button').forEach(b => b.onclick = () => { scaleBlock(state, +b.dataset.v); render(); });
  $('next2').onclick = () => go(2);
  const back = cta('Weiter: Fertig', () => go(2), () => go(0)); back.classList.add('only-mobile'); c.append(back);
}

function openSpread(r, fromEl) {
  const d = state;
  openZoom({
    title: r.name, sub: `${r.desc} · ${caption(d)}`,
    pages: d.pages.map((p, i) => ({ svg: pageSvg(d, i, '#ffffff'), label: `<b>${p.count}×</b> ${esc(p.name || PATTERN_NAMES[p.pattern.type])}`, name: p.name || PATTERN_NAMES[p.pattern.type], count: p.count })),
    actions: [{ label: 'Andere Vorlage' }, { label: 'Diese nehmen, weiter', primary: true, run: () => go(2) }]
  }, fromEl);
}

/* Schritt 3: Fertig */
function stepDone(c) {
  const q = quote({ format: state.format === 'custom' ? 'A5' : state.format, paper: order.paper, sheets: order.blocks * blockSheets(), blocks: order.blocks,
    coverSheets: order.blocks * state.pages.filter(p => p.pattern.type === 'cover').reduce((a, p) => a + p.count, 0), duplex: state.back.on, bind: state.bind, shipping: order.shipping });
  c.append(html(`<h1>Fertig. Wie geht's weiter?</h1>
    <div class="choice primary-choice">
      <h3>Drucken lassen <small>gedruckt, geschnitten, mit Atoma-Lochung</small></h3>
      ${order.sent ? `<p class="ok">Danke! Die Anfrage ist raus, ich melde mich per Mail.</p>` : `
      <div class="row"><span>Papier</span><div class="segs" id="paper">${[['office80', '80 g'], ['premium100', 'Premium'], ['recycling100', 'Recycling'], ['natur120', 'Natur 120']].map(([k, l]) => `<button type="button" data-v="${k}" class="${order.paper === k ? 'on' : ''}" title="${esc(PAPERS[k].name + ': ' + PAPERS[k].desc)}">${l}</button>`).join('')}</div></div>
      <div class="row"><span>Blöcke</span><div class="qty"><div class="stepper"><button type="button" id="minus">−</button><input id="blocks" type="number" min="1" max="500" value="${order.blocks}" inputmode="numeric"><button type="button" id="plus">+</button></div><div class="pricebox"><div class="pp"><span><strong>${eur(q.total)}</strong><em>netto gesamt</em></span><span><strong>${eur(q.goods / order.blocks)}</strong><em>pro Block</em></span></div><small>${eur(q.gross)} brutto · inkl. Versand</small></div></div></div>
      <form id="ask" class="ask">
        <div class="two"><input name="name" placeholder="Name" autocomplete="name" required maxlength="100"><input name="email" type="email" placeholder="E-Mail" autocomplete="email" required maxlength="200"></div>
        <input name="note" placeholder="Nachricht, z. B. Wunschtermin (optional)" maxlength="2000">
        <label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
        <button class="primary" ${order.sending ? 'disabled' : ''}>${order.sending ? 'Sende …' : 'Unverbindlich anfragen'}</button>
        <p class="fine">Logo und Druckdatei gehen automatisch mit. Ringe und Umschlag nicht enthalten. Alle Preise zzgl. 19 % USt. <a href="/datenschutz/" target="_blank" rel="noopener">Datenschutz</a> · <a href="/impressum/" target="_blank" rel="noopener">Impressum</a></p>
      </form>`}
    </div>
    <div class="choice slim"><h3>Selbst drucken</h3><div class="btns"><button type="button" id="pdf1">PDF Druckerei</button><button type="button" id="pdf2" title="A4-Bögen, so angeordnet, dass ganze Stapel vor dem Schneiden gelocht werden">PDF zu Hause (A4)</button><button type="button" id="share">Link teilen</button></div></div>`));
  if (!order.sent) {
    $('paper').querySelectorAll('button').forEach(b => b.onclick = () => { order.paper = b.dataset.v; sessionStorage.setItem('bloqo-paper', order.paper); render(); });
    const setBlocks = v => { order.blocks = Math.max(1, Math.min(500, Math.round(v) || 1)); render(); };
    $('minus').onclick = () => setBlocks(order.blocks - (order.blocks > 10 ? 5 : 1));
    $('plus').onclick = () => setBlocks(order.blocks + (order.blocks >= 10 ? 5 : 1));
    $('blocks').onchange = e => setBlocks(+e.target.value);
    $('ask').onsubmit = e => { e.preventDefault(); sendRequest(new FormData(e.target), q); };
  }
  $('pdf1').onclick = () => guard(async () => { const r = await printPdf(state, M, textPath); download(r.blob, fileBase() + '_druckerei.pdf'); toast(`PDF mit ${blockSheets()} Blatt, 3 mm Beschnitt und Schnittmarken.`); });
  $('pdf2').onclick = () => guard(async () => {
    const r = await homePdf(state, M, textPath);
    download(r.blob, fileBase() + (r.punch ? '_a4_zum_lochen.pdf' : '_a4.pdf'));
    if (!r.punch) { toast(`${r.sheets} A4-Bögen mit je ${r.perSheet} Blatt. In Originalgröße drucken${r.tight ? ', am besten randlos' : ''}.`); return; }
    // Anleitung zum lochoptimierten PDF direkt unter den Knöpfen
    const card = $('pdf2').closest('.choice');
    let g = card.querySelector('.punchguide');
    if (!g) { g = html('<div class="punchguide"></div>').firstElementChild; card.append(g); }
    const a5 = r.punch === 'A5', duplex = state.back.on;
    g.innerHTML = `<b>So geht's schnell (${r.sheets} A4-Bögen, je ${r.perSheet} Blatt)</b><ol>
      <li>Drucken: A4 hochkant, Originalgröße (100 %)${duplex ? ', beidseitig, an der langen Kante spiegeln' : ''}.</li>
      ${a5 ? `<li>Stapel lochen, Locher auf A5: obere Kante einlegen und lochen, Stapel drehen, untere Kante lochen.</li>
      <li>Einmal quer in der Mitte schneiden (Marken am Rand).</li>
      <li>Untere Hälften unter die oberen legen: fertig sortiert.</li>`
      : `<li>Einmal quer in der Mitte schneiden (Marken am Rand).</li>
      <li>Jeden Streifen lochen, Locher auf A6: linke Kante, Stapel drehen, rechte Kante.</li>
      <li>Längs in der Mitte schneiden, dann die vier Stapel in dieser Reihenfolge aufeinander: oben links, oben rechts, unten links, unten rechts.</li>`}
    </ol><p>Die Bindekanten liegen alle an den Kanten des Bogens. Darum wird vor dem Schneiden gelocht: Die Werkskante ist der genaue Anschlag.</p>`;
  });
  $('share').onclick = () => guard(async () => {
    const link = await shareLink();
    const card = $('share').closest('.choice');
    let box = card.querySelector('.sharebox');
    if (!box) {
      box = html(`<div class="sharebox"><input type="text" readonly aria-label="Link zum Design"><button type="button" class="copy">Kopieren</button></div>`).firstElementChild;
      card.append(box);
    }
    const inp = box.querySelector('input'), btn = box.querySelector('.copy');
    inp.value = link;
    const note = state.logo && !(state.ref && state.ref.logo) ? 'Hochgeladene Logos stecken nicht im Link, bitte separat schicken.' : 'Logo und Grafik lädt der Link beim Öffnen von der Website.';
    const doCopy = async () => {
      const ok = await copyText(link, inp);
      btn.textContent = ok ? 'Kopiert ✓' : 'Markiert, Strg+C';
      btn.classList.toggle('ok', ok);
      if (ok) toast('Link kopiert. ' + note);
    };
    btn.onclick = doCopy; inp.onclick = () => inp.select();
    btn.textContent = 'Kopieren'; btn.classList.remove('ok'); inp.focus(); inp.select();
  });
  // Privatmodus: nur selbst drucken, kein Auftrag und kein Teilen (eigene Bilder bleiben privat)
  if (PRIVAT) {
    c.querySelector('.primary-choice').remove();
    c.querySelector('h1').textContent = 'Fertig. Jetzt drucken.';
    c.querySelector('.choice.slim').insertAdjacentHTML('beforeend', '<p class="fine privnote">Nur für den privaten Gebrauch. Eure Bilder bleiben in diesem Browser. Ein geteilter Link enthält Stil, Name, Farben und Seiten, aber keine Bilder.</p>');
  }
  // Zurück geht über die Schrittleiste oben, so bleibt alles ohne Scrollen sichtbar
}

async function sendRequest(fd, q) {
  order.sending = true; render();
  const data = Object.fromEntries(fd.entries());
  try {
    const link = await shareLink();
    const summary = [`Design: ${state.name}`, `Block: ${caption()}`, `Aufbau: ${state.pages.map(p => `${p.count} × ${p.name || PATTERN_NAMES[p.pattern.type]}`).join(', ')}`,
      `Bindung: ${BINDINGS[state.bind].name}`, `Papier: ${q.paper}`, `Menge: ${order.blocks} Blöcke (${q.sheets} Blatt)`, `Richtpreis: ${eur(q.total)} netto, ${eur(q.gross)} inkl. 19 % USt`].join('\n');
    const pdf = await printPdf(state, M, textPath);
    const pdfB64 = pdf.blob.size < 7e6 ? await blobToDataUrl(pdf.blob) : '';
    const res = await fetch('/api/anfrage', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, link, summary, logo: state.logo ? state.logo.src : '', pdf: pdfB64, pdfName: fileBase() + '_druckerei.pdf' }) });
    const out = await res.json().catch(() => ({}));
    if (res.ok && out.ok) { order.sent = true; toast('Anfrage gesendet.'); }
    else toast(out.error || 'Senden hat nicht geklappt, bitte später noch einmal.');
  } catch (e) { toast('Senden hat nicht geklappt: ' + e.message); }
  order.sending = false; render();
}

/* ---------- Kleinkram ---------- */
function cta(label, next, back) {
  const d = document.createElement('div'); d.className = 'cta';
  if (back) { const b = document.createElement('button'); b.type = 'button'; b.className = 'ghost'; b.textContent = 'Zurück'; b.onclick = back; d.appendChild(b); }
  const n = document.createElement('button'); n.type = 'button'; n.className = 'primary big'; n.textContent = label; n.onclick = next; d.appendChild(n);
  return d;
}
function fileBase() { return (state.name || 'notizblock').toLowerCase().replace(/[äöüß]/g, c => ({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' }[c])).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'notizblock'; }
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
let tt; function toast(m) { const t = $('toast'); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, 4500); }
async function guard(fn) { try { await fn(); } catch (e) { console.error(e); toast('Das hat nicht geklappt: ' + (e.message || e)); } }

async function restoreRef() {
  const rf = state.ref;
  if (!rf || !rf.site) return;
  toast('Logo und Grafik werden von der Website geladen …');
  try {
    const keep = { accent: state.accent, color: state.header.color, footer: state.footer.color, pages: state.pages.map(p => p.pattern.color), title: state.header.title };
    brand = await fetchBrand(rf.site);
    await enrichBrand(brand);
    const l = rf.logo.startsWith('inline:') ? brand.logos[+rf.logo.slice(7)] : brand.logos.find(x => x.url === rf.logo);
    if (l) { await applyLogo(state, l, brand); brand.picked = l; }
    // Farben und Texte aus dem Link haben Vorrang
    state.accent = keep.accent; state.header.color = keep.color; state.footer.color = keep.footer; state.header.title = keep.title;
    state.pages.forEach((p, i) => { if (keep.pages[i]) p.pattern.color = keep.pages[i]; });
    if (rf.decor >= 0 && brand.decor[rf.decor]) { const g = brand.decor[rf.decor]; state.decor = { src: g.src, w: g.w, h: g.h, opacity: 0.22, pos: rf.decorPos }; }
  } catch (e) { toast('Logo konnte nicht geladen werden: ' + e.message); }
}
/* Teilen-Link: Design plus Bestellung (Papier, Anzahl), öffnet direkt bei Schritt 3 */
async function shareLink() {
  const d = await encodeShare(state), o = `${order.paper}.${order.blocks}`;
  // Kurzlink (ein Jahr gespeichert); klappt das nicht, der lange Link mit dem Design in der Adresse. Bilder sind nie dabei.
  try {
    const r = await fetch('/api/kurz', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ d, o, m: PRIVAT ? 'p' : '' }) });
    const out = r.ok ? await r.json() : null;
    if (out && out.url) return out.url;
  } catch (e) { /* langer Link */ }
  return `${location.origin}/s/${d}?o=${encodeURIComponent(o)}${PRIVAT ? '&m=p' : ''}`;
}
async function fromHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  if (!p.get('d') && !p.get('logo') && !p.get('site') && !p.get('r')) return;
  history.replaceState(null, '', location.pathname);
  // Von der Landingpage: Website schon eingetragen, direkt holen
  // Von der Startseite mit gewählter Kollektion: Kollektion setzen, dann Logo holen
  const rid = p.get('r');
  if (rid && RECIPES.some(r => r.id === rid) && !p.get('d')) {
    state = recipeIn(rid); viewIdx = null; step = 0; render();
    toast(`${RECIPES.find(r => r.id === rid).name} gewählt. Jetzt noch euer Logo.`);
    return;
  }
  const site = (p.get('site') || '').trim().slice(0, 200);
  if (site && !p.get('d')) {
    step = 0; render();
    const f = $('f-site'); if (f) { $('site').value = site; f.requestSubmit(); }
    return;
  }
  try {
    if (p.get('d')) { state = (await decodeShare(p.get('d'))).design; step = PRIVAT ? 0 : 2; if (!PRIVAT) await restoreRef(); }
    const o = /^([a-z0-9]{1,30})\.(\d{1,3})$/.exec(p.get('o') || '');
    if (o) {
      if (PAPERS[o[1]]) { order.paper = o[1]; sessionStorage.setItem('bloqo-paper', o[1]); }
      order.blocks = Math.max(1, Math.min(500, +o[2]));
    }
    if (p.get('logo')) { const r = await fetch('/api/image?url=' + encodeURIComponent(p.get('logo'))); if (r.ok) { state.logo = await normalizeLogo(await blobToDataUrl(await r.blob())); state.header.title = ''; } }
    toast(PRIVAT ? 'Design geladen. Jetzt eigene Bilder für Deckblatt und Seiten hochladen.' : 'Design aus dem Link geladen.');
  } catch (e) { toast('Der Link ließ sich nicht ganz laden.'); }
  render();
}

$('reset').onclick = () => {
  if (!confirm('Alles zurücksetzen? Logo, Farben und Vorlage werden in diesem Browser gelöscht.')) return;
  try { localStorage.removeItem(STORE_KEY); sessionStorage.removeItem(STEP_KEY); } catch (e) {}
  state = freshDesign();
  brand = null; err = ''; curScheme = null; viewIdx = null; galTab = 'kollektionen';
  order = { paper: 'premium100', blocks: 10, shipping: true, sent: false, sending: false };
  step = 0; render(); toast('Zurückgesetzt. Neuer Start.');
};
render();
fromHash();
window.addEventListener('hashchange', fromHash);
window.__bloqo = { get state() { return state; }, get brand() { return brand; } };

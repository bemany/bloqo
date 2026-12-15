/* Bloqo Assistent: drei Schritte, eine Frage pro Schritt, große Vorschau als Block-Mockup.
   Speichert wie der Editor nur im Browser (gleicher Schlüssel), Teilen per Link. */
import { DEFAULTS, FAMILY, MM, sanitize, renderSvg, pageDesign, encodeShare, decodeShare, RECIPES, applyRecipe, BINDINGS, bindingMarks, PATTERN_NAMES, STANDARD_SHEETS, scaleBlock, logoMaxH, patternFor } from './engine.js';
import { PAPERS, quote, eur } from './pricing.js';
import { ensureFonts, measureWith, textPath, fontReady, loadFont, previewFace } from './fontkit.js';
import { printPdf, homePdf } from './exporter.js';
import { fetchBrand, applyLogo, applySiteInfo, normalizeLogo, blobToDataUrl, colorSchemes, applyScheme, PRESET_SCHEMES, printable, printableLine, PRINT_PALETTE, contrastWhite, prepareGraphic, tint } from './brandkit.js';

const STORE_KEY = 'atoma-notiz-design-v1';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let state = load() || applyRecipe(sanitize(DEFAULTS).design, 'notizblock');
let step = +(sessionStorage.getItem('bloqo-step') || 0);
let brand = null, busy = false, err = '';
let viewIdx = null;
let hoverPreview = null; // welche Seite die große Vorschau zeigt
let curScheme = null; // gewähltes Farbschema, bleibt beim Wechsel der Vorlage erhalten
let order = { paper: sessionStorage.getItem('bloqo-paper') || 'premium100', blocks: 10, shipping: true, sent: false, sending: false };

function load() { try { const r = localStorage.getItem(STORE_KEY); return r ? sanitize(JSON.parse(r)).design : null; } catch (e) { return null; } }
function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { try { const s = Object.assign({}, state, { logo: null }); localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch (e2) {} } }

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
function renderPager() {
  const n = state.pages.length;
  const thumbs = n > 1 ? `<div class="pager"><button type="button" class="pg-prev" aria-label="Vorige Seite" ${viewIdx === 0 ? 'disabled' : ''}>‹</button><div class="thumbs">${state.pages.map((p, i) =>
    `<button type="button" data-i="${i}" class="${i === viewIdx ? 'on' : ''}" title="${p.count}× ${esc(p.name || PATTERN_NAMES[p.pattern.type])}">${pageSvg(state, i, '#ffffff')}<span>${p.count}×</span></button>`).join('')}</div><button type="button" class="pg-next" aria-label="Nächste Seite" ${viewIdx === n - 1 ? 'disabled' : ''}>›</button></div>
    <span class="pg-name">${esc(state.pages[viewIdx].name || PATTERN_NAMES[state.pages[viewIdx].pattern.type])} · ${state.pages[viewIdx].count}×</span>` : '';
  $('caption').innerHTML = `<b>${esc(caption())}</b>${thumbs}`;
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
const STEPS = ['Logo', 'Block', 'Fertig'];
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
  sessionStorage.setItem('bloqo-step', step);
  $('progress').innerHTML = STEPS.map((s, i) => `<li class="${i === step ? 'on' : i < step ? 'done' : ''}"><button type="button" data-s="${i}"><b>${i + 1}</b>${s}</button></li>`).join('');
  $('progress').querySelectorAll('button').forEach(b => b.onclick = () => go(+b.dataset.s));
  const c = $('controls');
  c.innerHTML = '';
  document.querySelector('.wiz').classList.toggle('full', step === 1);
  [stepLogo, stepBlock, stepDone][step](c);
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
  const pickFont = async f => {
    if (f.name === '_std') { state.header.font = 'sans'; render(); return; }
    const prev = { brandFont: state.brandFont, font: state.header.font };
    state.brandFont = { family: f.name, category: f.category };
    if (!(await ensureFonts(state))) { state.brandFont = prev.brandFont; state.header.font = prev.font; await ensureFonts(state); toast(`Die Schrift ${f.name} ließ sich gerade nicht laden.`); render(); return; }
    state.header.font = 'brand'; render();
  };
  // Auswahlknopf zeigt die aktuelle Schrift in sich selbst, das Feld darunter alle Schriften als Vorschau
  F.className = 'fontpick pickwrap';
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'fontbtn';
  btn.innerHTML = `<span class="fp-name">${esc(label(cur))}</span><span class="fp-tag">${site.some(o => o.name === cur) ? 'von eurer Website' : 'ändern'}</span>`;
  const pop = document.createElement('div'); pop.className = 'pop fontpop'; pop.hidden = true;
  const sample = esc((state.header.title || 'Notizen').slice(0, 22));
  pop.innerHTML = `<p class="ptitle">Schrift für Titel und Kopf</p><div class="fontlist">${all.map(f => `<button type="button" data-n="${esc(f.name)}" class="${f.name === cur ? 'on' : ''}"><span class="fl-sample">${sample}</span><span class="fl-name">${esc(label(f.name))}${f.site ? ' · Website' : ''}</span></button>`).join('')}</div>`;
  const setFace = (el, n) => { el.style.fontFamily = n === '_std' ? 'Helvetica, Arial, sans-serif' : `'bq-${n}', system-ui`; };
  setFace(btn.querySelector('.fp-name'), cur);
  if (cur !== '_std') previewFace(cur);
  pop.querySelectorAll('.fontlist button').forEach(b => {
    const n = b.dataset.n; setFace(b.querySelector('.fl-sample'), n);
    b.onclick = () => { pop.hidden = true; pickFont(all.find(f => f.name === n)); };
  });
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

/* Schritt 1: Logo */
function stepLogo(c) {
  c.append(html(`<h1>Euer Logo auf dem Block</h1>
    <p class="lead">Website eintragen, wir holen Logo und Farben. Oder das Logo hochladen.</p>
    <form class="big-input" id="f-site"><input id="site" type="text" inputmode="url" autocomplete="url" placeholder="eure-website.de" value="${esc(brand ? brand.url.replace(/^https?:\/\//, '').replace(/\/$/, '') : '')}"><button class="primary" ${busy ? 'disabled' : ''}>${busy ? 'Moment …' : 'Logo holen'}</button></form>
    <div class="alt"><label class="link">Logo hochladen<input type="file" id="upload" accept="image/png,image/jpeg,image/svg+xml,image/webp" hidden></label>${state.logo ? '<button class="link" id="nologo">Ohne Logo</button>' : ''}</div>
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
      state.ref = { site: v, logo: brand.best ? (brand.best.url || 'inline:' + brand.logos.indexOf(brand.best)) : '', decor: -1, decorPos: 'top' };
    } catch (ex) { err = ex.message; }
    busy = false; render();
  };
  $('upload').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > 8e6) { toast('Das Logo ist zu groß (höchstens 8 MB).'); return; }
    try { state.logo = await normalizeLogo(await blobToDataUrl(f)); state.header.title = ''; state.header.subtitle = ''; if (brand) brand.picked = null; if (state.ref) state.ref.logo = ''; render(); }
    catch (ex) { toast('Das Bild konnte nicht gelesen werden.'); }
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
      b.onclick = async () => { await applyLogo(state, l, brand); brand.picked = l; if (state.ref) state.ref.logo = logoRef(l); curScheme = colorSchemes(brand, l.info)[0]; applyScheme(state, curScheme); render(); };
      L.appendChild(b);
    });
    if (!cands.length || !brand || !brand.picked) { const cur = document.createElement('div'); cur.className = 'logo on'; cur.innerHTML = `<img alt="" src="${state.logo.src}">`; L.prepend(cur); }
    $('lsize').oninput = e => { state.header.logoH = +e.target.value; $('lsv').textContent = String(e.target.value).replace('.', ',') + ' mm'; renderShow(); save(); };
    $('lpos').querySelectorAll('button').forEach(b => b.onclick = () => { state.header.logoPos = b.dataset.v; render(); });
    dateRow($('dpos'));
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
const PAGE_TYPES = ['lined', 'grid', 'dots', 'todo', 'meeting', 'cornell', 'bujo-daily', 'bujo-week', 'bujo-month', 'bujo-habits', 'bujo-future', 'blank'];
const FIXED_COUNT = { 'bujo-month': 12, 'bujo-week': 52, 'bujo-future': 2, 'bujo-habits': 12 };
const contentTypes = d => [...new Set(d.pages.filter(p => p.pattern.type !== 'cover').map(p => p.pattern.type))];
/* Block aus gewählten Seitenarten bauen und auf den Umfang verteilen */
function buildFromTypes(types, cover) {
  const target = nearestSize(state.format, blockSheets());
  const d = JSON.parse(JSON.stringify(state));
  d.pages = [];
  if (cover) d.pages.push({ name: '', count: 1, header: false, pattern: patternFor('cover') });
  PAGE_TYPES.filter(t => types.includes(t)).forEach(t => d.pages.push({ name: '', count: FIXED_COUNT[t] || 10, header: true, pattern: patternFor(t) }));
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
      b.innerHTML = `<span class="check">${on ? '✓' : ''}</span><span class="zoom" role="button" tabindex="0" title="Groß ansehen" aria-label="${esc(label)} groß ansehen"><svg viewBox="0 0 24 24" width="16" height="16"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M15.5 15.5 21 21M10.5 7.5v6M7.5 10.5h6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></span><div class="mini">${pageSvg(d, 0, '#ffffff')}</div><b>${esc(label)}</b>`;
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

/* Große Ansicht: Seiten zoomen aus der Karte und liegen groß nebeneinander.
   pages: [{svg, label}], actions: [{label, primary, run}] */
function openZoom({ title, sub, pages, actions }, fromEl) {
  const ov = document.createElement('div'); ov.className = 'spread';
  ov.innerHTML = `<div class="spread-in"><div class="spread-head"><h2>${esc(title)}</h2><p>${esc(sub || '')}</p></div>
    <div class="spread-row">${pages.map(p => `<figure class="spread-page"><div class="sp">${p.svg}</div><figcaption>${p.label}</figcaption></figure>`).join('')}</div>
    <div class="spread-cta"></div></div>`;
  document.body.appendChild(ov);
  const n = pages.length, ar = 148 / 210;
  // Mobil höchstens zwei Seiten nebeneinander, dafür größer und in Zeilen
  const narrow = window.innerWidth < 720, cols = narrow ? Math.min(2, n) : n, rows = Math.ceil(n / cols);
  const maxH = narrow
    ? Math.min((window.innerHeight - 250) / rows - 34, (window.innerWidth - 40 - (cols - 1) * 18) / cols / ar)
    : Math.min(window.innerHeight * (n === 1 ? 0.72 : 0.58), (Math.min(window.innerWidth, 1400) - 80 - (n - 1) * 18) / n / ar);
  ov.querySelectorAll('.sp').forEach(el => { el.style.height = maxH + 'px'; el.style.width = (maxH * ar) + 'px'; });
  if (narrow) { const row = ov.querySelector('.spread-row'); row.style.flexWrap = 'wrap'; row.style.maxWidth = (cols * maxH * ar + (cols - 1) * 18 + 2) + 'px'; row.style.rowGap = '10px'; }
  const close = () => { ov.classList.add('out'); setTimeout(() => ov.remove(), 250); document.removeEventListener('keydown', esck); };
  // Einzelne Seite groß: fährt animiert in die Mitte, die anderen treten zurück
  let focus = -1;
  const figs = [...ov.querySelectorAll('.spread-page')];
  const nav = document.createElement('div'); nav.className = 'sp-nav'; nav.hidden = true;
  nav.innerHTML = '<button type="button" class="sp-prev" aria-label="Vorige Seite">‹</button><button type="button" class="sp-next" aria-label="Nächste Seite">›</button>';
  ov.appendChild(nav);
  // Karussell: gewählte Seite groß in der Mitte, Nachbarn kleiner links und rechts
  let home = null, homeF = null;
  // Verschiebung so, dass die Seite (nicht die ganze Figur samt Beschriftung) bei cx/cy landet; skaliert wird um die Figurmitte
  const place = (i, cx, cy, sc) => { const r = home[i], F = homeF[i], fx = F.left + F.width / 2, fy = F.top + F.height / 2; return `translate(${cx - fx - (r.left + r.width / 2 - fx) * sc}px, ${cy - fy - (r.top + r.height / 2 - fy) * sc}px) scale(${sc})`; };
  const focusOn = k => {
    if (n < 2) return;
    focus = k;
    ov.classList.toggle('focusing', k >= 0);
    // erst messen, wenn die Überschrift fixiert ist, sonst verschiebt sich die Reihe danach noch
    if (!home && k >= 0) { home = figs.map(f => f.querySelector('.sp').getBoundingClientRect()); homeF = figs.map(f => f.getBoundingClientRect()); }
    nav.hidden = k < 0;
    // Überschrift wechselt mit der Seite
    const hd = ov.querySelector('.spread-head');
    if (k < 0) { hd.querySelector('h2').textContent = title; hd.querySelector('p').textContent = sub || ''; }
    else { const pg = pages[k]; hd.querySelector('h2').textContent = pg.name || title; hd.querySelector('p').textContent = `${pg.count ? pg.count + '× im Block · ' : ''}Seite ${k + 1} von ${n}`; }
    if (k < 0) { figs.forEach(f => { f.style.transform = ''; f.style.opacity = ''; f.classList.remove('focus', 'side'); }); return; }
    // Platz unter der fixierten Überschrift (top 22px), damit Seite und Titel sich nie überlagern
    const topY = 22 + hd.offsetHeight + 18, botY = window.innerHeight - 20, midY = (topY + botY) / 2;
    const mob = window.innerWidth < 720;
    ov.classList.toggle('mob', mob);
    if (mob) {
      // Mobil: fokussierte Seite so groß wie möglich, die anderen klein in einer Reihe darunter
      const W = window.innerWidth, thH = Math.min(84, (botY - topY) * 0.14), rowY = botY - thH / 2;
      const areaB = botY - thH - 18, mY = (topY + areaB) / 2;
      const big = Math.min((areaB - topY) / home[k].height, (W - 32) / home[k].width);
      const others = figs.map((_, i) => i).filter(i => i !== k);
      const thW = thH * home[k].width / home[k].height, g = Math.min(10, (W - 24 - others.length * thW) / Math.max(1, others.length - 1));
      const rowW = others.length * thW + (others.length - 1) * g;
      figs.forEach((f, i) => {
        const r = home[i];
        let cx, cy, sc;
        if (i === k) { cx = W / 2; cy = mY; sc = big; }
        else { const j = others.indexOf(i); cx = (W - rowW) / 2 + thW / 2 + j * (thW + g); cy = rowY; sc = thH / r.height; }
        f.style.transform = place(i, cx, cy, sc);
        f.style.opacity = i === k ? 1 : 0.85;
        f.classList.toggle('focus', i === k); f.classList.toggle('side', i !== k);
      });
      nav.querySelector('.sp-prev').disabled = k === 0; nav.querySelector('.sp-next').disabled = k === n - 1;
      return;
    }
    const big = Math.min((botY - topY) / home[k].height, window.innerWidth * 0.5 / home[k].width);
    const bigW = home[k].width * big, side = big * 0.55, sideW = home[k].width * side, gap = 28;
    figs.forEach((f, i) => {
      const r = home[i], off = i - k;
      const sc = off === 0 ? big : Math.abs(off) === 1 ? side : side * 0.8;
      const cx = window.innerWidth / 2 + (off === 0 ? 0 : Math.sign(off) * (bigW / 2 + gap + sideW / 2 + (Math.abs(off) - 1) * (sideW + gap)));
      f.style.transform = place(i, cx, midY, sc);
      f.style.opacity = off === 0 ? 1 : Math.abs(off) === 1 ? 0.8 : 0;
      f.classList.toggle('focus', off === 0); f.classList.toggle('side', Math.abs(off) === 1);
    });
    nav.querySelector('.sp-prev').disabled = k === 0; nav.querySelector('.sp-next').disabled = k === n - 1;
  };
  figs.forEach((f, k) => { f.onclick = e => { e.stopPropagation(); focusOn(focus === k ? -1 : k); }; });
  window.addEventListener('resize', () => { if (focus >= 0) { const k = focus; figs.forEach(f => { f.style.transform = ''; }); home = null; homeF = null; requestAnimationFrame(() => focusOn(k)); } });
  nav.querySelector('.sp-prev').onclick = e => { e.stopPropagation(); if (focus > 0) focusOn(focus - 1); };
  nav.querySelector('.sp-next').onclick = e => { e.stopPropagation(); if (focus < n - 1) focusOn(focus + 1); };
  const esck = e => {
    if (e.key === 'Escape') { if (focus >= 0) focusOn(-1); else close(); }
    if (focus >= 0 && e.key === 'ArrowRight' && focus < n - 1) focusOn(focus + 1);
    if (focus >= 0 && e.key === 'ArrowLeft' && focus > 0) focusOn(focus - 1);
  };
  document.addEventListener('keydown', esck);
  // Wischen auf dem Handy blättert
  let tx = null;
  ov.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
  ov.addEventListener('touchend', e => {
    if (tx === null || focus < 0) return;
    const dx = e.changedTouches[0].clientX - tx; tx = null;
    if (Math.abs(dx) > 50) { if (dx < 0 && focus < n - 1) focusOn(focus + 1); else if (dx > 0 && focus > 0) focusOn(focus - 1); }
  }, { passive: true });
  const ctaBox = ov.querySelector('.spread-cta');
  actions.forEach(a => { const bt = document.createElement('button'); bt.type = 'button'; bt.className = a.primary ? 'primary big' : 'ghost'; bt.textContent = a.label; bt.onclick = () => { close(); if (a.run) a.run(); }; ctaBox.appendChild(bt); });
  ov.onclick = e => { if (focus >= 0) { focusOn(-1); return; } if (e.target === ov) close(); };
  if (!fromEl || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const src = (fromEl.querySelector('.mini') || fromEl).getBoundingClientRect();
  ov.querySelectorAll('.spread-page').forEach((pg, k) => {
    const dst = pg.querySelector('.sp').getBoundingClientRect();
    const sc = (src.height * 0.8) / dst.height;
    const dx = src.left + src.width / 2 - (dst.left + dst.width / 2), dy = src.top + src.height / 2 - (dst.top + dst.height / 2);
    pg.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${sc}) rotate(${(k - (n - 1) / 2) * 5}deg)`, opacity: 0.6 }, { transform: 'none', opacity: 1 }],
      { duration: 520, delay: k * 45, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
  });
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
    <div class="choice slim"><h3>Selbst drucken</h3><div class="btns"><button type="button" id="pdf1">PDF Druckerei</button><button type="button" id="pdf2">PDF zu Hause (A4)</button><button type="button" id="share">Link teilen</button></div></div>`));
  if (!order.sent) {
    $('paper').querySelectorAll('button').forEach(b => b.onclick = () => { order.paper = b.dataset.v; sessionStorage.setItem('bloqo-paper', order.paper); render(); });
    const setBlocks = v => { order.blocks = Math.max(1, Math.min(500, Math.round(v) || 1)); render(); };
    $('minus').onclick = () => setBlocks(order.blocks - (order.blocks > 10 ? 5 : 1));
    $('plus').onclick = () => setBlocks(order.blocks + (order.blocks >= 10 ? 5 : 1));
    $('blocks').onchange = e => setBlocks(+e.target.value);
    $('ask').onsubmit = e => { e.preventDefault(); sendRequest(new FormData(e.target), q); };
  }
  $('pdf1').onclick = () => guard(async () => { const r = await printPdf(state, M, textPath); download(r.blob, fileBase() + '_druckerei.pdf'); toast(`PDF mit ${blockSheets()} Blatt, 3 mm Beschnitt und Schnittmarken.`); });
  $('pdf2').onclick = () => guard(async () => { const r = await homePdf(state, M, textPath); download(r.blob, fileBase() + '_a4.pdf'); toast(`${r.sheets} A4-Bögen mit je ${r.perSheet} Blatt. In Originalgröße drucken${r.tight ? ', am besten randlos' : ''}.`); });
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
  return `${location.origin}/app/#d=${await encodeShare(state)}&o=${encodeURIComponent(order.paper)}.${order.blocks}`;
}
async function fromHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  if (!p.get('d') && !p.get('logo') && !p.get('site')) return;
  history.replaceState(null, '', location.pathname);
  // Von der Landingpage: Website schon eingetragen, direkt holen
  const site = (p.get('site') || '').trim().slice(0, 200);
  if (site && !p.get('d')) {
    step = 0; render();
    const f = $('f-site'); if (f) { $('site').value = site; f.requestSubmit(); }
    return;
  }
  try {
    if (p.get('d')) { state = (await decodeShare(p.get('d'))).design; step = 2; await restoreRef(); }
    const o = /^([a-z0-9]{1,30})\.(\d{1,3})$/.exec(p.get('o') || '');
    if (o) {
      if (PAPERS[o[1]]) { order.paper = o[1]; sessionStorage.setItem('bloqo-paper', o[1]); }
      order.blocks = Math.max(1, Math.min(500, +o[2]));
    }
    if (p.get('logo')) { const r = await fetch('/api/image?url=' + encodeURIComponent(p.get('logo'))); if (r.ok) { state.logo = await normalizeLogo(await blobToDataUrl(await r.blob())); state.header.title = ''; } }
    toast('Design aus dem Link geladen.');
  } catch (e) { toast('Der Link ließ sich nicht ganz laden.'); }
  render();
}

$('reset').onclick = () => {
  if (!confirm('Alles zurücksetzen? Logo, Farben und Vorlage werden in diesem Browser gelöscht.')) return;
  try { localStorage.removeItem(STORE_KEY); sessionStorage.removeItem('bloqo-step'); } catch (e) {}
  state = applyRecipe(sanitize(DEFAULTS).design, 'notizblock');
  brand = null; err = ''; curScheme = null; viewIdx = null; galTab = 'kollektionen';
  order = { paper: 'premium100', blocks: 10, shipping: true, sent: false, sending: false };
  step = 0; render(); toast('Zurückgesetzt. Neuer Start.');
};
render();
fromHash();
window.addEventListener('hashchange', fromHash);
window.__bloqo = { get state() { return state; }, get brand() { return brand; } };

/* Bloqo Assistent: drei Schritte, eine Frage pro Schritt, große Vorschau als Block-Mockup.
   Speichert wie der Editor nur im Browser (gleicher Schlüssel), Teilen per Link. */
import { DEFAULTS, FAMILY, MM, sanitize, renderSvg, pageDesign, encodeShare, decodeShare, RECIPES, applyRecipe, BINDINGS, bindingMarks, PATTERN_NAMES, STANDARD_SHEETS, scaleBlock } from './engine.js';
import { PAPERS, quote, eur } from './pricing.js';
import { printPdf, homePdf } from './exporter.js';
import { fetchBrand, applyLogo, applySiteInfo, normalizeLogo, blobToDataUrl, colorSchemes, applyScheme } from './brandkit.js';

const STORE_KEY = 'atoma-notiz-design-v1';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let state = load() || applyRecipe(sanitize(DEFAULTS).design, 'notizblock');
let step = +(sessionStorage.getItem('bloqo-step') || 0);
let brand = null, busy = false, err = '';
let curScheme = null; // gewähltes Farbschema, bleibt beim Wechsel der Vorlage erhalten
let order = { paper: 'premium100', blocks: 10, shipping: true, sent: false, sending: false };

function load() { try { const r = localStorage.getItem(STORE_KEY); return r ? sanitize(JSON.parse(r)).design : null; } catch (e) { return null; } }
function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { try { const s = Object.assign({}, state, { logo: null }); localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch (e2) {} } }

const mctx = document.createElement('canvas').getContext('2d');
function measure(s, sizePt, font) {
  const fam = font.replace('-b', ''), bold = font.endsWith('-b');
  mctx.font = `${bold ? 'bold ' : ''}100px ${FAMILY[fam]}`;
  return mctx.measureText(s).width / 100 * sizePt * MM;
}
const blockSheets = (d = state) => d.pages.reduce((a, p) => a + p.count, 0);
const contentIndex = d => Math.max(0, d.pages.findIndex(p => p.pattern.type !== 'cover'));
const BIND_SHORT = { atoma: 'Atoma-Lochung', wire: 'Spiralbindung', iso2: 'Abheftlochung', iso4: 'Abheftlochung', glue: 'Abreißblock', none: 'lose Blätter' };

/* ---------- Mockup: Blattstapel mit Bindung ---------- */
let mockSeq = 0;
function mockup(d, idx = contentIndex(d), bg = '#ebe8e1') {
  const pd = pageDesign(d, idx);
  let page = renderSvg(pd, 'front', { guides: true, holes: d.bind !== 'glue', zoneTint: false, holeFill: bg, measure }).svg;
  const m = bindingMarks(d, 'front');
  const { W, H } = m;
  page = page.replace(/width="[\d.]+mm" height="[\d.]+mm"/, `x="0" y="0" width="${W}" height="${H}"`);
  const padL = 12, padT = 12, padR = 9, padB = 9;
  let back = '';
  const n = d.bind === 'glue' ? 3 : 2;
  for (let i = n; i >= 1; i--) back += `<rect x="${i * 1.1}" y="${i * 1.1}" width="${W}" height="${H}" fill="${d.bind === 'glue' && i === n ? '#8a7d6b' : '#fbfaf7'}" stroke="#d8d4cb" stroke-width="0.25"/>`;
  let bind = '', defs = '';
  const gid = 'silver' + (++mockSeq);
  const along = (pos, u0, du, w) => m.edge === 'top' ? `x="${pos - w / 2}" y="${u0}" width="${w}" height="${du}"` : `x="${u0}" y="${pos - w / 2}" width="${du}" height="${w}"`;
  if (d.bind === 'glue') {
    bind = m.edge === 'top'
      ? `<rect x="-0.6" y="-2.4" width="${W + n * 1.1 + 1.2}" height="5" rx="0.8" fill="#262b33"/><rect x="-0.6" y="-2.4" width="${W + n * 1.1 + 1.2}" height="1" rx="0.5" fill="#454c57"/>`
      : `<rect x="-2.4" y="-0.6" width="5" height="${H + n * 1.1 + 1.2}" rx="0.8" fill="#262b33"/>`;
  }
  // Silberne Ringe und Spirale mit Glanzkante
  if (d.bind === 'wire') bind = m.list.map(p => `<rect ${along(p, -5.2, 10.5, 2.2)} rx="1.1" fill="url(#${gid})" stroke="#8d939b" stroke-width="0.15"/>`).join('');
  if (d.bind === 'atoma') bind = m.list.map(p => `<rect ${along(p, -7.5, 14, 5.4)} rx="2.7" fill="url(#${gid})" stroke="#8d939b" stroke-width="0.2"/><rect ${along(p, -6.3, 11.6, 1)} rx="0.5" fill="#ffffff" opacity=".75"/>`).join('');
  defs = m.edge === 'top'
    ? '<defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9ea4ac"/><stop offset=".35" stop-color="#eef1f4"/><stop offset=".6" stop-color="#c4c9d0"/><stop offset="1" stop-color="#8e949c"/></linearGradient></defs>'
    : '<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9ea4ac"/><stop offset=".35" stop-color="#eef1f4"/><stop offset=".6" stop-color="#c4c9d0"/><stop offset="1" stop-color="#8e949c"/></linearGradient></defs>';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-padL} ${-padT} ${W + padL + padR} ${H + padT + padB}">${defs}${back}${page}${bind}</svg>`;
}
function caption(d = state) {
  const f = d.format === 'custom' ? 'Eigenes Maß' : d.format === 'Q100' ? 'Quadrat' : d.format === 'DL' ? 'DIN lang' : d.format;
  const n = blockSheets(d);
  return `${f} · ${BIND_SHORT[d.bind]} · ${n} Blatt${d.back.on ? ` (${n * 2} Seiten)` : ''}`;
}
function renderShow() {
  $('mock').innerHTML = mockup(state);
  $('caption').textContent = caption();
}

const withScheme = d => { if (curScheme) applyScheme(d, curScheme); return d; };
/* Vorlage im gewählten Format und Umfang */
function recipeIn(id) {
  const fmt = state.format, std = STANDARD_SHEETS[fmt] || 72;
  const cur = blockSheets(), factor = cur / std;
  const d = applyRecipe(state, id);
  d.format = fmt;
  return withScheme(scaleBlock(d, Math.max(4, Math.round((STANDARD_SHEETS[fmt] || 72) * (Math.abs(factor - 1) < 0.05 ? 1 : factor)))));
}

/* ---------- Schritte ---------- */
const STEPS = ['Logo', 'Block', 'Fertig'];
function render() {
  sessionStorage.setItem('bloqo-step', step);
  $('progress').innerHTML = STEPS.map((s, i) => `<li class="${i === step ? 'on' : i < step ? 'done' : ''}"><button type="button" data-s="${i}"><b>${i + 1}</b>${s}</button></li>`).join('');
  $('progress').querySelectorAll('button').forEach(b => b.onclick = () => go(+b.dataset.s));
  const c = $('controls');
  c.innerHTML = '';
  [stepLogo, stepBlock, stepDone][step](c);
  renderShow();
  save();
}
function go(i) { step = Math.max(0, Math.min(2, i)); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
const html = (s) => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content; };

/* Schritt 1: Logo */
function stepLogo(c) {
  c.append(html(`<h1>Euer Logo auf dem Block</h1>
    <p class="lead">Website eintragen, wir holen Logo und Farbe. Oder das Logo einfach hochladen.</p>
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
    } catch (ex) { err = ex.message; }
    busy = false; render();
  };
  $('upload').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > 8e6) { toast('Das Logo ist zu groß (höchstens 8 MB).'); return; }
    try { state.logo = await normalizeLogo(await blobToDataUrl(f)); state.header.title = ''; state.header.subtitle = ''; if (brand) brand.picked = null; render(); }
    catch (ex) { toast('Das Bild konnte nicht gelesen werden.'); }
  };
  const nl = $('nologo'); if (nl) nl.onclick = () => { state.logo = null; if (!state.header.title) state.header.title = brand ? brand.name : 'Firmenname'; render(); };

  if (state.logo) {
    const card = html(`<div class="card"><h3>Logo</h3><div class="logos" id="logos"></div>
      <label class="row"><span>Größe</span><input type="range" id="lsize" min="6" max="28" step="0.5" value="${state.header.logoH}"><em id="lsv">${String(state.header.logoH).replace('.', ',')} mm</em></label>
      <div class="row"><span>Position</span><div class="segs" id="lpos">${[['left', 'Links'], ['center', 'Mitte'], ['right', 'Rechts']].map(([k, l]) => `<button type="button" data-v="${k}" class="${state.header.logoPos === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <div class="row top"><span>Farben</span><div class="schemes" id="dots"></div></div></div>`);
    c.append(card);
    const L = $('logos');
    const cands = brand ? brand.logos.slice(0, 5) : [];
    cands.forEach(l => {
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'logo' + (brand.picked === l ? ' on' : '') + (l.info.light ? ' dark' : '');
      b.title = l.info.light ? 'Helles Logo, nur für dunklen Grund' : 'Dieses Logo nehmen';
      b.innerHTML = `<img alt="" src="${l.data}">`;
      b.onclick = async () => { await applyLogo(state, l, brand); brand.picked = l; curScheme = colorSchemes(brand, l.info)[0]; applyScheme(state, curScheme); render(); };
      L.appendChild(b);
    });
    if (!cands.length || !brand || !brand.picked) { const cur = document.createElement('div'); cur.className = 'logo on'; cur.innerHTML = `<img alt="" src="${state.logo.src}">`; L.prepend(cur); }
    $('lsize').oninput = e => { state.header.logoH = +e.target.value; $('lsv').textContent = String(e.target.value).replace('.', ',') + ' mm'; renderShow(); save(); };
    $('lpos').querySelectorAll('button').forEach(b => b.onclick = () => { state.header.logoPos = b.dataset.v; render(); });
    const D = $('dots');
    const schemes = colorSchemes(brand, brand && brand.picked && brand.picked.info);
    schemes.forEach(sc => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'scheme' + (state.scheme === sc.id ? ' on' : '');
      const sw = document.createElement('i');
      sw.style.setProperty('--a', sc.accent); sw.style.setProperty('--t', sc.text); sw.style.setProperty('--l', sc.line);
      b.append(sw, document.createTextNode(sc.name));
      b.onclick = () => { applyScheme(state, sc); curScheme = sc; render(); };
      D.appendChild(b);
    });
    const pick = document.createElement('label'); pick.className = 'scheme custom' + (state.scheme === 'eigen' ? ' on' : ''); pick.title = 'Eigene Akzentfarbe';
    pick.innerHTML = `<i></i>Eigene<input type="color" value="${state.accent}">`;
    pick.querySelector('input').oninput = e => { state.accent = e.target.value; state.scheme = 'eigen'; curScheme = Object.assign({}, curScheme || { text: state.header.color, line: '#b9c2cc' }, { id: 'eigen', accent: e.target.value }); renderShow(); save(); };
    pick.querySelector('input').onchange = () => render();
    D.appendChild(pick);
  } else if (!busy) {
    c.append(html(`<div class="card"><h3>Ohne Logo</h3><label class="row"><span>Name</span><input type="text" id="title" maxlength="60" value="${esc(state.header.title)}" placeholder="Firmenname"></label></div>`));
    $('title').oninput = e => { state.header.title = e.target.value; renderShow(); save(); };
  }
  c.append(cta('Weiter: Block wählen', () => go(1)));
}

/* Schritt 2: Block */
function stepBlock(c) {
  c.append(html(`<h1>Was für ein Block?</h1><p class="lead">Bewährte Vorlagen mit eurem Logo, gelocht für Atoma-Ringbücher. Erst Format und Umfang, dann die Vorlage.</p>`));
  const R = document.createElement('div'); R.className = 'recipes'; R.id = 'recipes';
  RECIPES.filter(r => r.id !== 'frei').forEach(r => {
    const d = recipeIn(r.id);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'recipe' + (state.recipe === r.id ? ' on' : '');
    b.innerHTML = `<div class="mini">${mockup(d, contentIndex(d), '#f4f2ed')}</div><b>${esc(r.name)}</b><small>${esc(caption(d))}</small>`;
    b.onclick = () => { state = recipeIn(r.id); render(); };
    R.appendChild(b);
  });
  const r = RECIPES.find(x => x.id === state.recipe);
  const std = STANDARD_SHEETS[state.format] || 72;
  const sizes = [[Math.round(std * 2 / 3 / 4) * 4, 'Dünn'], [std, 'Standard'], [Math.round(std * 4 / 3 / 4) * 4, 'Dick']];
  const total = blockSheets();
  const card = html(`<div class="card"><h3>${esc(r ? r.name : 'Euer Block')}</h3><p class="desc">${esc(r ? r.desc : '')}</p>
    <div class="row"><span>Format</span><div class="segs" id="fmt">${['A4', 'A5', 'A6'].map(f => `<button type="button" data-v="${f}" class="${state.format === f ? 'on' : ''}">${f}</button>`).join('')}</div></div>
    <div class="row"><span>Umfang</span><div class="segs" id="cnt">${sizes.map(([n, l]) => `<button type="button" data-v="${n}" class="${total === n ? 'on' : ''}">${l}<small>${n} Blatt</small></button>`).join('')}</div></div>
    <div class="row top"><span>Inhalt</span><ul class="plist">${state.pages.map(p => `<li><b>${p.count}×</b> ${esc(p.name || PATTERN_NAMES[p.pattern.type])}</li>`).join('')}</ul></div>
    <p class="hint">${state.format === 'A6' ? 'A6 hat wie bei Atoma standardmäßig 60 Blatt (120 Seiten).' : 'Standard wie bei Atoma-Notizbüchern: 72 Blatt, also 144 Seiten.'} Seiten einzeln zusammenstellen, andere Bindungen oder Lineaturen: im <a href="/editor/">Experten-Editor</a>.</p></div>`);
  c.append(card);
  c.append(R);
  $('fmt').querySelectorAll('button').forEach(b => b.onclick = () => { state.format = b.dataset.v; scaleBlock(state, STANDARD_SHEETS[state.format] || 72); render(); });
  $('cnt').querySelectorAll('button').forEach(b => b.onclick = () => { scaleBlock(state, +b.dataset.v); render(); });
  c.append(cta('Weiter: Fertig', () => go(2), () => go(0)));
}

/* Schritt 3: Fertig */
function stepDone(c) {
  const q = quote({ format: state.format === 'custom' ? 'A5' : state.format, paper: order.paper, sheets: order.blocks * blockSheets(), blocks: order.blocks,
    coverSheets: order.blocks * state.pages.filter(p => p.pattern.type === 'cover').reduce((a, p) => a + p.count, 0), duplex: state.back.on, bind: state.bind, shipping: order.shipping });
  c.append(html(`<h1>Fertig. Wie geht's weiter?</h1>
    <div class="choice primary-choice">
      <h3>Drucken lassen</h3>
      <p class="desc">Ich drucke euren Block auf gutem Papier, schneide ihn und loche ihn mit dem Atoma Locher, fertig für Atoma- und Discbound-Ringbücher. Logo und Druckdatei gehen mit eurer Anfrage automatisch mit.</p>
      ${order.sent ? `<p class="ok">Danke! Die Anfrage ist raus, ich melde mich per Mail.</p>` : `
      <div class="row"><span>Papier</span><div class="segs wrap" id="paper">${['office80', 'premium100', 'recycling100', 'natur120'].map(k => `<button type="button" data-v="${k}" class="${order.paper === k ? 'on' : ''}" title="${esc(PAPERS[k].desc)}">${esc(PAPERS[k].name.replace(' g/m²', ' g'))}</button>`).join('')}</div></div>
      <div class="row"><span>Blöcke</span><div class="stepper"><button type="button" id="minus">−</button><input id="blocks" type="number" min="1" max="500" value="${order.blocks}" inputmode="numeric"><button type="button" id="plus">+</button></div></div>
      <div class="price"><div><strong>${eur(q.total)}</strong><span>Richtpreis inkl. Versand</span></div><div class="per">${eur(q.goods / order.blocks)} pro Block<br>${q.markupPct < 35 ? 'mit Mengenrabatt' : 'ab 10 Blöcken günstiger'}</div></div>
      <form id="ask" class="ask">
        <input name="name" placeholder="Name" autocomplete="name" required maxlength="100">
        <input name="email" type="email" placeholder="E-Mail für die Antwort" autocomplete="email" required maxlength="200">
        <textarea name="note" rows="2" placeholder="Nachricht, z. B. Wunschtermin (optional)" maxlength="2000"></textarea>
        <label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
        <button class="primary" ${order.sending ? 'disabled' : ''}>${order.sending ? 'Sende …' : 'Anfrage senden'}</button>
        <p class="fine">Unverbindlich. Ringe und Umschlag sind nicht enthalten. Kleinunternehmer, keine Umsatzsteuer. Gespeichert wird nichts, die Anfrage geht nur per Mail an mich.</p>
      </form>`}
    </div>
    <div class="choice">
      <h3>Selbst drucken</h3>
      <p class="desc">Druckfertige PDFs mit allen ${blockSheets()} Blatt.</p>
      <div class="btns"><button type="button" id="pdf1">PDF für die Druckerei</button><button type="button" id="pdf2">PDF für zu Hause (A4)</button><button type="button" id="share">Link zum Design</button></div>
    </div>`));
  if (!order.sent) {
    $('paper').querySelectorAll('button').forEach(b => b.onclick = () => { order.paper = b.dataset.v; render(); });
    const setBlocks = v => { order.blocks = Math.max(1, Math.min(500, Math.round(v) || 1)); render(); };
    $('minus').onclick = () => setBlocks(order.blocks - (order.blocks > 10 ? 5 : 1));
    $('plus').onclick = () => setBlocks(order.blocks + (order.blocks >= 10 ? 5 : 1));
    $('blocks').onchange = e => setBlocks(+e.target.value);
    $('ask').onsubmit = e => { e.preventDefault(); sendRequest(new FormData(e.target), q); };
  }
  $('pdf1').onclick = () => guard(async () => { const r = await printPdf(state, measure); download(r.blob, fileBase() + '_druckerei.pdf'); toast(`PDF mit ${blockSheets()} Blatt, 3 mm Beschnitt und Schnittmarken.`); });
  $('pdf2').onclick = () => guard(async () => { const r = await homePdf(state, measure); download(r.blob, fileBase() + '_a4.pdf'); toast(`${r.sheets} A4-Bögen mit je ${r.perSheet} Blatt. In Originalgröße drucken${r.tight ? ', am besten randlos' : ''}.`); });
  $('share').onclick = () => guard(async () => {
    const link = `${location.origin}/app/#d=${await encodeShare(state)}`;
    try { await navigator.clipboard.writeText(link); toast(state.logo ? 'Link kopiert. Das Logo steckt nicht im Link.' : 'Link kopiert.'); } catch (e) { prompt('Link zum Design:', link); }
  });
  const back = document.createElement('div'); back.className = 'cta'; back.innerHTML = '<button type="button" class="ghost">Zurück</button>';
  back.firstChild.onclick = () => go(1); c.append(back);
}

async function sendRequest(fd, q) {
  order.sending = true; render();
  const data = Object.fromEntries(fd.entries());
  try {
    const link = `${location.origin}/app/#d=${await encodeShare(state)}`;
    const summary = [`Design: ${state.name}`, `Block: ${caption()}`, `Aufbau: ${state.pages.map(p => `${p.count} × ${p.name || PATTERN_NAMES[p.pattern.type]}`).join(', ')}`,
      `Bindung: ${BINDINGS[state.bind].name}`, `Papier: ${q.paper}`, `Menge: ${order.blocks} Blöcke (${q.sheets} Blatt)`, `Richtpreis: ${eur(q.total)}`].join('\n');
    const pdf = await printPdf(state, measure);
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

async function fromHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  if (!p.get('d') && !p.get('logo')) return;
  history.replaceState(null, '', location.pathname);
  try {
    if (p.get('d')) { state = (await decodeShare(p.get('d'))).design; step = 1; }
    if (p.get('logo')) { const r = await fetch('/api/image?url=' + encodeURIComponent(p.get('logo'))); if (r.ok) { state.logo = await normalizeLogo(await blobToDataUrl(await r.blob())); state.header.title = ''; } }
    toast('Design aus dem Link geladen.');
  } catch (e) { toast('Der Link ließ sich nicht ganz laden.'); }
  render();
}

render();
fromHash();
window.__bloqo = { get state() { return state; }, get brand() { return brand; } };

/* Atoma Notizblatt Designer: Oberfläche und Exporte.
   Zwischenstand im localStorage dieses Browsers, Sicherung per JSON, Teilen per Link (#d=...). */
import { DEFAULTS, PRESETS, FAMILY, MM, clone, merge, sanitize, pageSize, holeCount, buildScene, renderSvg, encodeShare, decodeShare } from './engine.js';

const STORE_KEY = 'atoma-notiz-design-v1';

let state = load() || clone(DEFAULTS);
let side = 'front';
let brand = null; // Ergebnis der Marken-Erkennung, nur im Speicher
let brandBusy = false;

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? sanitize(JSON.parse(raw)).design : null;
  } catch (e) { return null; }
}
let saveTimer;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const el = document.getElementById('savestate');
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
      el.textContent = 'Im Browser zwischengespeichert';
    } catch (e) {
      try {
        const s = clone(state); s.logo = null;
        localStorage.setItem(STORE_KEY, JSON.stringify(s));
        el.textContent = 'Logo zu groß für den Zwischenspeicher, bitte Design herunterladen';
      } catch (e2) { el.textContent = 'Zwischenspeichern nicht möglich'; }
    }
  }, 300);
}
const get = path => path.split('.').reduce((o, k) => o && o[k], state);
const set = (path, val) => { const ks = path.split('.'); let o = state; for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]]; o[ks[ks.length - 1]] = val; };

/* Textmessung im Browser: Arial/Liberation entsprechen Helvetica in der Breite */
const mctx = document.createElement('canvas').getContext('2d');
function measure(s, sizePt, font) {
  const fam = font.replace('-b', ''), bold = font.endsWith('-b');
  mctx.font = `${bold ? 'bold ' : ''}100px ${FAMILY[fam]}`;
  return mctx.measureText(s).width / 100 * sizePt * MM;
}

/* ---------- PDF ---------- */
function paintItems(pt, items, ox, oy) {
  for (const it of items) {
    switch (it.t) {
      case 'rect': pt.rect(it.x + ox, it.y + oy, it.w, it.h, it.fill, it.stroke, it.sw); break;
      case 'line': pt.line(it.x1 + ox, it.y1 + oy, it.x2 + ox, it.y2 + oy, it.c, it.w); break;
      case 'circle': pt.circle(it.cx + ox, it.cy + oy, it.r, it.fill, it.stroke, it.sw); break;
      case 'text': pt.text(it.s, it.x + ox, it.y + oy, it.size, it.font, it.c); break;
      case 'image':
        pt.save(); if (it.alpha != null) pt.alpha(it.alpha);
        pt.image(it.key, it.src, it.x + ox, it.y + oy, it.w, it.h); pt.restore(); break;
    }
  }
}
function cropMarks(pt, x, y, w, h, off, len) {
  [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].forEach(([cx, cy]) => {
    const sx = cx === x ? -1 : 1, sy = cy === y ? -1 : 1;
    pt.line(cx + sx * off, cy, cx + sx * (off + len), cy, '#000000', 0.1);
    pt.line(cx, cy + sy * off, cx, cy + sy * (off + len), '#000000', 0.1);
  });
}
const sides = st => st.back.on ? ['front', 'back'] : ['front'];

async function exportPrintPdf() {
  const st = state, bleed = +st.print.bleed, slug = st.print.marks ? 8 : 0;
  const doc = new MiniPDF(st.name);
  for (const s of sides(st)) {
    const sc = buildScene(st, s, bleed, measure);
    const pw = sc.W + 2 * (bleed + slug), ph = sc.H + 2 * (bleed + slug);
    const ox = bleed + slug, oy = bleed + slug;
    const pt = doc.painter(ph);
    pt.save(); pt.clipRect(ox - bleed, oy - bleed, sc.W + 2 * bleed, sc.H + 2 * bleed);
    paintItems(pt, sc.items, ox, oy);
    pt.restore();
    if (st.print.marks) cropMarks(pt, ox, oy, sc.W, sc.H, bleed + 1, 5);
    doc.addPage({ w: pw, h: ph, ops: pt.ops, trim: { x: ox, y: oy, w: sc.W, h: sc.H }, bleed: { x: ox - bleed, y: oy - bleed, w: sc.W + 2 * bleed, h: sc.H + 2 * bleed } });
  }
  download(await doc.build(), fileBase() + '_druckerei.pdf');
  toast(`PDF mit ${bleed} mm Beschnitt${st.print.marks ? ' und Schnittmarken' : ''} erstellt.`);
}

async function exportHomePdf() {
  const st = state;
  const { W, H } = pageSize(st);
  let best = null;
  for (const pr of [5, 0]) {
    for (const [aw, ah] of [[210, 297], [297, 210]]) {
      const nx = Math.floor((aw - 2 * pr + 0.6) / W), ny = Math.floor((ah - 2 * pr + 0.6) / H);
      if (nx * ny > 0 && (!best || nx * ny > best.n)) best = { aw, ah, nx, ny, n: nx * ny };
    }
  }
  if (!best) best = { aw: W <= H ? 210 : 297, ah: W <= H ? 297 : 210, nx: 1, ny: 1, n: 1 };
  const doc = new MiniPDF(st.name);
  for (const s of sides(st)) {
    const sc = buildScene(st, s, 0, measure);
    const pt = doc.painter(best.ah);
    const gx = (best.aw - best.nx * W) / 2, gy = (best.ah - best.ny * H) / 2;
    const portrait = best.aw < best.ah;
    for (let i = 0; i < best.nx; i++) for (let j = 0; j < best.ny; j++) {
      // Rückseite: beim Wenden über die lange Kante liegen Vorder- und Rückseite aufeinander
      const col = s === 'back' && portrait ? best.nx - 1 - i : i;
      const row = s === 'back' && !portrait ? best.ny - 1 - j : j;
      const ox = gx + col * W, oy = gy + row * H;
      pt.save(); pt.clipRect(ox, oy, W, H); paintItems(pt, sc.items, ox, oy); pt.restore();
    }
    for (let i = 0; i <= best.nx; i++) { const x = gx + i * W; if (gy > 2) { pt.line(x, 0.5, x, gy - 1, '#999999', 0.1); pt.line(x, gy + best.ny * H + 1, x, best.ah - 0.5, '#999999', 0.1); } }
    for (let j = 0; j <= best.ny; j++) { const y = gy + j * H; if (gx > 2) { pt.line(0.5, y, gx - 1, y, '#999999', 0.1); pt.line(gx + best.nx * W + 1, y, best.aw - 0.5, y, '#999999', 0.1); } }
    doc.addPage({ w: best.aw, h: best.ah, ops: pt.ops });
  }
  download(await doc.build(), fileBase() + '_a4-bogen.pdf');
  const tight = (best.aw - best.nx * W) / 2 < 4 || (best.ah - best.ny * H) / 2 < 4;
  toast(`${best.n} Blatt pro A4-Bogen. Drucken in Originalgröße (100 %)${tight ? ', am besten randlos' : ''}${st.back.on ? ', beidseitig über die lange Kante' : ''}.`);
}

async function exportCalibration() {
  const st = state;
  const { W, H } = pageSize(st);
  const doc = new MiniPDF('Messblatt');
  const pt = doc.painter(H);
  const c = '#000000';
  const edge = st.binding === 'top' ? 'top' : 'left';
  const L = edge === 'top' ? W : H;
  for (let a = 0; a <= L; a++) {
    const len = a % 10 === 0 ? 5 : a % 5 === 0 ? 3.5 : 2;
    if (edge === 'left') pt.line(20, a, 20 + len, a, c, 0.12); else pt.line(a, 20, a, 20 + len, c, 0.12);
    if (a % 10 === 0 && a > 0 && a < L) {
      if (edge === 'left') pt.text(String(a), 26.5, a + 1, 6, 'sans', c); else pt.text(String(a), a - 1.5, 30, 6, 'sans', c);
    }
  }
  for (let d = 0; d <= 20; d++) {
    const len = d % 5 === 0 ? 4 : 2;
    if (edge === 'left') pt.line(d, L / 2 - 30, d, L / 2 - 30 + len, c, 0.12); else pt.line(W / 2 + 30, d, W / 2 + 30 - len, d, c, 0.12);
  }
  const tx = edge === 'left' ? 40 : 15, ty = edge === 'left' ? 30 : 45;
  [
    'Messblatt für den Atoma Locher (' + (st.format === 'custom' ? `${W} x ${H} mm` : st.format) + ')',
    '1. In Originalgröße drucken (100 %, nicht anpassen).',
    '2. Mit dem Atoma Locher an der ' + (edge === 'left' ? 'linken' : 'oberen') + ' Kante lochen.',
    '3. Am Lineal ablesen: Mitte des ersten und letzten Lochs,',
    '    Anzahl der Löcher und Abstand der Lochmitte zur Kante.',
    '4. Werte im Designer unter "Löcher" eintragen.',
    '',
    'Abstand = (letztes Loch minus erstes Loch) geteilt durch (Anzahl minus 1)'
  ].forEach((l, i) => pt.text(l, tx, ty + i * 5, 8, i === 0 ? 'sans-b' : 'sans', c));
  doc.addPage({ w: W, h: H, ops: pt.ops });
  download(await doc.build(), 'atoma_messblatt_' + (st.format === 'custom' ? 'eigen' : st.format) + '.pdf');
  toast('Messblatt erstellt. In Originalgröße drucken und lochen.');
}

function exportSvg() {
  const { svg } = renderSvg(state, side, { measure });
  download(new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n' + svg], { type: 'image/svg+xml' }), fileBase() + (side === 'back' ? '_rueckseite' : '') + '.svg');
}

async function shareLink() {
  const link = `${location.origin}/app/#d=${await encodeShare(state)}`;
  try { await navigator.clipboard.writeText(link); toast(state.logo ? 'Link kopiert. Das Logo ist nicht im Link, bitte für Logos das Design herunterladen.' : 'Link kopiert.'); }
  catch (e) { prompt('Link zum Design:', link); }
}

/* ---------- Download / Import ---------- */
function fileBase() {
  return (state.name || 'notizblatt').toLowerCase().replace(/[äöüß]/g, c => ({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' }[c])).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'notizblatt';
}
function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function exportJson() {
  download(new Blob([JSON.stringify(Object.assign({ app: 'atoma-notizblatt' }, state), null, 2)], { type: 'application/json' }), fileBase() + '.json');
}
function importJson(file) {
  const r = new FileReader();
  r.onload = () => {
    try {
      const obj = JSON.parse(r.result);
      if (!obj || typeof obj !== 'object' || !obj.pattern) throw new Error('kein Design');
      delete obj.app;
      state = sanitize(obj).design;
      buildPanel(); update();
      toast('Design geladen.');
    } catch (e) { toast('Die Datei ist kein gültiges Design.'); }
  };
  r.readAsText(file);
}

/* ---------- Logo ---------- */
function normalizeLogo(dataUrl, hint) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let w = img.naturalWidth || (hint && hint.w) || 800, h = img.naturalHeight || (hint && hint.h) || 400;
      const scale = 1600 / Math.max(w, h);
      const s = Math.max(w, h) < 800 || scale < 1 ? scale : 1; // SVG und kleine Bilder hochrechnen, große verkleinern
      const cw = Math.max(1, Math.round(w * s)), ch = Math.max(1, Math.round(h * s));
      const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      c.getContext('2d').drawImage(img, 0, 0, cw, ch);
      resolve({ src: c.toDataURL('image/png'), w: cw, h: ch });
    };
    img.onerror = () => reject(new Error('Bild nicht lesbar'));
    img.src = dataUrl;
  });
}
const blobToDataUrl = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });

async function setLogoFromDataUrl(dataUrl, hint) {
  state.logo = await normalizeLogo(dataUrl, hint);
  buildPanel(); update();
}
function loadLogoFile(file) {
  if (!file) return;
  if (file.size > 8 * 1024 * 1024) { toast('Logo ist zu groß (max. 8 MB).'); return; }
  blobToDataUrl(file).then(d => setLogoFromDataUrl(d)).catch(() => toast('Das Bild konnte nicht gelesen werden.'));
}
async function loadLogoUrl(url, hint) {
  const res = await fetch('/api/image?url=' + encodeURIComponent(url));
  if (!res.ok) throw new Error(await res.text());
  await setLogoFromDataUrl(await blobToDataUrl(await res.blob()), hint);
}
function svgToDataUrl(svg) {
  const bytes = new TextEncoder().encode(svg); let s = '';
  bytes.forEach(b => { s += String.fromCharCode(b); });
  return 'data:image/svg+xml;base64,' + btoa(s);
}

/* ---------- Marke von Website ---------- */
async function analyzeBrand(url) {
  if (!url.trim()) { toast('Bitte eine Website eintragen.'); return; }
  brandBusy = true; brand = null; buildPanel();
  try {
    const res = await fetch('/api/brand?url=' + encodeURIComponent(url.trim()));
    const data = await res.json().catch(() => ({ error: 'Antwort nicht lesbar' }));
    if (!res.ok || data.error) throw new Error(data.error || 'Fehler ' + res.status);
    brand = data;
    if (!brand.logos.length && !brand.colors.length && !brand.fonts.length) toast('Auf dieser Seite wurde nichts Verwertbares gefunden.');
  } catch (e) {
    toast('Analyse fehlgeschlagen: ' + e.message);
  } finally {
    brandBusy = false; buildPanel();
  }
}
async function pickLogo(l) {
  try {
    if (l.inline) await setLogoFromDataUrl(svgToDataUrl(l.inline), l);
    else await loadLogoUrl(l.url, l);
    toast('Logo übernommen.');
  } catch (e) { toast('Logo konnte nicht geladen werden: ' + e.message); }
}
async function applyBrand() {
  const s = brand.suggestion;
  if (s.title) state.header.title = s.title.slice(0, 120);
  if (s.footer) state.footer.text = s.footer;
  if (s.accent) state.accent = s.accent;
  if (s.text) state.header.color = s.text;
  state.header.font = s.font || 'sans';
  state.name = ('Notizblatt ' + (brand.name || '')).trim().slice(0, 80);
  state.header.on = true;
  if (brand.logos[0]) await pickLogo(brand.logos[0]);
  buildPanel(); update();
  toast('Marke übernommen. Feinheiten unten anpassen.');
}

function brandBox() {
  const w = document.createElement('div'); w.className = 'brand-box';
  const row = document.createElement('form'); row.className = 'brand-row';
  row.innerHTML = '<input type="text" inputmode="url" autocomplete="url" placeholder="z. B. firma.de" aria-label="Website"><button type="submit" class="primary"></button>';
  const inp = row.querySelector('input'), btn = row.querySelector('button');
  inp.value = brand ? brand.url : '';
  btn.textContent = brandBusy ? 'Lese …' : 'Auslesen';
  btn.disabled = brandBusy;
  row.onsubmit = e => { e.preventDefault(); analyzeBrand(inp.value); };
  w.appendChild(row);
  if (!brand) {
    w.insertAdjacentHTML('beforeend', '<p class="mini">Liest Logo, Farben und Schrift einer öffentlichen Website. Es wird nichts gespeichert.</p>');
    return w;
  }
  const h = document.createElement('div'); h.className = 'brand-res';
  const title = document.createElement('div'); title.className = 'brand-name'; title.textContent = brand.name || brand.url; h.appendChild(title);
  if (brand.logos.length) {
    h.insertAdjacentHTML('beforeend', '<span class="lbl">Logo wählen</span>');
    const g = document.createElement('div'); g.className = 'logo-grid';
    brand.logos.forEach(l => {
      const b = document.createElement('button'); b.type = 'button'; b.title = l.source;
      const img = document.createElement('img'); img.alt = l.source; img.loading = 'lazy';
      img.src = l.inline ? svgToDataUrl(l.inline) : '/api/image?url=' + encodeURIComponent(l.url);
      b.appendChild(img); b.onclick = () => pickLogo(l); g.appendChild(b);
    });
    h.appendChild(g);
  }
  if (brand.colors.length) {
    h.insertAdjacentHTML('beforeend', '<span class="lbl">Farbe antippen: links Akzent, rechts Text</span>');
    const g = document.createElement('div'); g.className = 'swatches';
    brand.colors.forEach(c => {
      const b = document.createElement('div'); b.className = 'sw';
      b.innerHTML = '<i></i><button type="button" title="Als Akzentfarbe">A</button><button type="button" title="Als Textfarbe">T</button>';
      b.querySelector('i').style.background = c.hex; // per CSSOM, erlaubt unter der CSP
      b.title = c.hex;
      const [ba, bt] = b.querySelectorAll('button');
      ba.onclick = () => { state.accent = c.hex; buildPanel(); update(); };
      bt.onclick = () => { state.header.color = c.hex; buildPanel(); update(); };
      g.appendChild(b);
    });
    h.appendChild(g);
  }
  if (brand.fonts.length) {
    const f = brand.fonts.map(x => `${x.name} (${{ sans: 'serifenlos', serif: 'mit Serifen', mono: 'Schreibmaschine' }[x.category]})`).join(', ');
    const p = document.createElement('p'); p.className = 'mini';
    p.textContent = `Schriften: ${f}. Im PDF wird daraus ${{ sans: 'Helvetica', serif: 'Times', mono: 'Courier' }[brand.suggestion.font]}.`;
    h.appendChild(p);
  }
  const ap = document.createElement('button'); ap.type = 'button'; ap.className = 'primary wide'; ap.textContent = 'Alles übernehmen';
  ap.onclick = () => applyBrand();
  h.appendChild(ap);
  w.appendChild(h);
  return w;
}

/* ---------- Bedienfeld ---------- */
const SECTIONS = [
  { title: 'Marke von Website', open: true, fields: [{ type: 'brand' }] },
  {
    title: 'Format und Lochrand', open: true, fields: [
      { k: 'name', l: 'Name des Designs', type: 'text', full: true },
      { k: 'format', l: 'Format', type: 'select', opts: [['A4', 'A4'], ['A5', 'A5'], ['A6', 'A6'], ['A7', 'A7 (Locher nicht offiziell)'], ['custom', 'Eigenes Maß']] },
      { k: 'orientation', l: 'Ausrichtung', type: 'select', opts: [['portrait', 'Hochformat'], ['landscape', 'Querformat']] },
      { k: 'customW', l: 'Breite (mm)', type: 'number', step: 1, show: s => s.format === 'custom' },
      { k: 'customH', l: 'Höhe (mm)', type: 'number', step: 1, show: s => s.format === 'custom' },
      { k: 'binding', l: 'Lochung', type: 'select', opts: [['left', 'Links'], ['top', 'Oben']] },
      { k: 'holeZone', l: 'Lochrand (mm)', type: 'number', step: 0.5 },
      { k: 'margin', l: 'Rand sonst (mm)', type: 'number', step: 0.5 },
      { note: 'Im <b>Lochrand</b> wird nichts gedruckt außer Hintergrund und Farbkante. Bei Lochung links liegen die Löcher auf der Rückseite rechts.' }
    ]
  },
  { title: 'Vorlage', fields: [{ k: '_preset', l: 'Stil übernehmen', type: 'preset', full: true }] },
  {
    title: 'Lineatur', fields: [
      { k: 'pattern.type', l: 'Muster', type: 'select', full: true, opts: [['lined', 'Liniert'], ['grid', 'Kariert'], ['dots', 'Punktraster'], ['todo', 'To-do mit Kästchen'], ['cornell', 'Cornell'], ['meeting', 'Besprechung'], ['bujo-daily', 'Bullet Journal: Tag'], ['bujo-week', 'Bullet Journal: Woche'], ['bujo-month', 'Bullet Journal: Monat'], ['bujo-habits', 'Bullet Journal: Habit-Tracker'], ['bujo-future', 'Bullet Journal: Future Log'], ['blank', 'Blanko']] },
      { k: 'pattern.spacing', l: 'Abstand (mm)', type: 'number', step: 0.5, show: s => s.pattern.type !== 'blank' },
      { k: 'pattern.color', l: 'Linienfarbe', type: 'color', show: s => s.pattern.type !== 'blank' },
      { k: 'pattern.weight', l: 'Linienstärke (mm)', type: 'number', step: 0.05, show: s => !['blank', 'dots'].includes(s.pattern.type) },
      { k: 'pattern.dot', l: 'Punktgröße (mm)', type: 'number', step: 0.1, show: s => s.pattern.type === 'dots' || /^bujo-(daily|week|month|future)$/.test(s.pattern.type) },
      { k: 'pattern.marginLine', l: 'Randlinie', type: 'check', show: s => ['lined', 'todo', 'grid'].includes(s.pattern.type) },
      { k: 'pattern.marginPos', l: 'Randlinie bei (mm)', type: 'number', step: 1, show: s => s.pattern.marginLine && ['lined', 'todo', 'grid'].includes(s.pattern.type) },
      { k: 'pattern.marginColor', l: 'Farbe Randlinie', type: 'color', show: s => s.pattern.marginLine && ['lined', 'todo', 'grid'].includes(s.pattern.type) }
    ]
  },
  {
    title: 'Kopfzeile und Logo', fields: [
      { k: 'header.on', l: 'Kopfzeile auf der Vorderseite', type: 'check', full: true },
      { type: 'logo', show: s => s.header.on || s.watermark.on },
      { k: 'header.title', l: 'Titel', type: 'text', full: true, show: s => s.header.on },
      { k: 'header.subtitle', l: 'Untertitel', type: 'text', full: true, show: s => s.header.on },
      { k: 'header.font', l: 'Schrift', type: 'select', opts: [['sans', 'Helvetica'], ['serif', 'Times'], ['mono', 'Courier']], show: s => s.header.on },
      { k: 'header.bold', l: 'Titel fett', type: 'check', show: s => s.header.on },
      { k: 'header.titleSize', l: 'Titel (pt)', type: 'number', step: 0.5, show: s => s.header.on },
      { k: 'header.subSize', l: 'Untertitel (pt)', type: 'number', step: 0.5, show: s => s.header.on },
      { k: 'header.color', l: 'Textfarbe', type: 'color', show: s => s.header.on },
      { k: 'header.align', l: 'Ausrichtung', type: 'select', opts: [['left', 'Links'], ['center', 'Mitte'], ['right', 'Rechts']], show: s => s.header.on },
      { k: 'header.logoPos', l: 'Logo', type: 'select', opts: [['left', 'Links'], ['right', 'Rechts']], show: s => s.header.on && s.logo },
      { k: 'header.logoW', l: 'Logo max. Breite (mm)', type: 'number', step: 1, show: s => s.header.on && s.logo },
      { k: 'header.height', l: 'Höhe Kopf (mm)', type: 'number', step: 1, show: s => s.header.on },
      { k: 'header.dateLabel', l: 'Datumsfeld (leer = aus)', type: 'text', show: s => s.header.on },
      { k: 'header.rule', l: 'Trennlinie', type: 'check', show: s => s.header.on }
    ]
  },
  {
    title: 'Fußzeile', fields: [
      { k: 'footer.text', l: 'Text (leer = aus)', type: 'text', full: true },
      { k: 'footer.size', l: 'Größe (pt)', type: 'number', step: 0.5 },
      { k: 'footer.align', l: 'Ausrichtung', type: 'select', opts: [['left', 'Links'], ['center', 'Mitte'], ['right', 'Rechts']] },
      { k: 'footer.color', l: 'Farbe', type: 'color' },
      { k: 'back.footer', l: 'Auch auf der Rückseite', type: 'check' }
    ]
  },
  {
    title: 'Farben und Akzente', fields: [
      { k: 'accent', l: 'Akzentfarbe', type: 'color' },
      { k: 'bg', l: 'Papierton', type: 'color' },
      { k: 'band.pos', l: 'Farbkante', type: 'select', opts: [['none', 'Keine'], ['binding', 'An der Lochung'], ['outer', 'Außenkante'], ['top', 'Oben']] },
      { k: 'band.width', l: 'Breite Farbkante (mm)', type: 'number', step: 0.5, show: s => s.band.pos !== 'none' },
      { k: 'watermark.on', l: 'Logo als Wasserzeichen', type: 'check', full: true },
      { k: 'watermark.opacity', l: 'Deckkraft (0 bis 1)', type: 'number', step: 0.01, show: s => s.watermark.on },
      { k: 'watermark.size', l: 'Größe (% der Breite)', type: 'number', step: 5, show: s => s.watermark.on },
      { note: 'Farbkante und Papierton laufen in den Beschnitt. Für die Druckerei das PDF mit Beschnitt verwenden.' }
    ]
  },
  {
    title: 'Rückseite und Druck', fields: [
      { k: 'back.on', l: 'Rückseite mit Lineatur (gespiegelt)', type: 'check', full: true },
      { k: 'print.bleed', l: 'Beschnitt (mm)', type: 'number', step: 0.5 },
      { k: 'print.marks', l: 'Schnittmarken', type: 'check' },
      { note: 'Die Druckerei erhält ein PDF mit Endformat, Beschnitt und Schnittmarken. Text ist echte Schrift, Linien sind Vektoren.' }
    ]
  },
  {
    title: 'Löcher (nur Vorschau)', fields: [
      { k: 'holes.autoCount', l: 'Anzahl automatisch', type: 'check', full: true },
      { k: 'holes.count', l: 'Anzahl', type: 'number', step: 1, show: s => !s.holes.autoCount },
      { k: 'holes.pitch', l: 'Abstand Mitte zu Mitte (mm)', type: 'number', step: 0.1 },
      { k: 'holes.edge', l: 'Lochmitte von Kante (mm)', type: 'number', step: 0.1 },
      { k: 'holes.head', l: 'Lochdurchmesser (mm)', type: 'number', step: 0.1 },
      { k: 'holes.slot', l: 'Schlitzbreite (mm)', type: 'number', step: 0.1 },
      { note: 'Atoma veröffentlicht keine Lochmaße. Händler nennen 11 Ringe bei A4 und 8 bei A5. Die Werte hier sind Startwerte: <b>Messblatt</b> drucken (Menü Mehr), lochen, nachmessen und eintragen.' }
    ]
  }
];

function buildPanel() {
  const panel = document.getElementById('panel');
  const openState = {};
  panel.querySelectorAll('details.sec').forEach(d => { openState[d.dataset.t] = d.open; });
  panel.innerHTML = '';
  for (const sec of SECTIONS) {
    const d = document.createElement('details');
    d.className = 'sec'; d.dataset.t = sec.title;
    d.open = sec.title in openState ? openState[sec.title] : !!sec.open;
    d.innerHTML = `<summary>${sec.title}</summary>`;
    const box = document.createElement('div'); box.className = 'fields';
    for (const f of sec.fields) {
      if (f.show && !f.show(state)) continue;
      if (f.note) { const n = document.createElement('div'); n.className = 'note'; n.innerHTML = f.note; box.appendChild(n); continue; }
      box.appendChild(field(f));
    }
    d.appendChild(box);
    panel.appendChild(d);
  }
}

function field(f) {
  if (f.type === 'brand') return brandBox();
  if (f.type === 'logo') {
    const w = document.createElement('div'); w.className = 'logo-box';
    if (state.logo) { const img = document.createElement('img'); img.src = state.logo.src; img.alt = 'Logo'; w.appendChild(img); }
    const lab = document.createElement('label'); lab.className = 'filebtn boxed';
    lab.textContent = state.logo ? 'Logo ersetzen' : 'Logo hochladen';
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/png,image/jpeg,image/svg+xml,image/webp';
    inp.onchange = () => loadLogoFile(inp.files[0]);
    lab.appendChild(inp); w.appendChild(lab);
    if (state.logo) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Entfernen';
      b.onclick = () => { state.logo = null; buildPanel(); update(); };
      w.appendChild(b);
    }
    return w;
  }
  if (f.type === 'preset') {
    const w = document.createElement('label'); w.className = 'f full';
    w.innerHTML = `<span>${f.l}</span>`;
    const sel = document.createElement('select');
    sel.innerHTML = '<option value="">Vorlage wählen …</option>' + Object.entries(PRESETS).map(([k, p]) => `<option value="${k}">${k}: ${p.d}</option>`).join('');
    sel.onchange = () => {
      if (!sel.value) return;
      state = sanitize(merge(state, PRESETS[sel.value].v)).design;
      buildPanel(); update();
      toast(`Vorlage „${sel.value}“ übernommen. Texte und Logo bleiben.`);
    };
    w.appendChild(sel);
    return w;
  }
  const w = document.createElement('label');
  w.className = 'f' + (f.full ? ' full' : '') + (f.type === 'check' ? ' cb' : '');
  const v = get(f.k);
  let inp;
  if (f.type === 'select') {
    inp = document.createElement('select');
    inp.innerHTML = f.opts.map(([val, lab]) => `<option value="${val}"${String(v) === val ? ' selected' : ''}>${lab}</option>`).join('');
  } else {
    inp = document.createElement('input');
    inp.type = f.type === 'check' ? 'checkbox' : f.type;
    if (f.type === 'check') inp.checked = !!v; else inp.value = v == null ? '' : v;
    if (f.step) inp.step = f.step;
    if (f.type === 'number') { inp.min = 0; inp.inputMode = 'decimal'; }
  }
  const structural = f.type === 'check' || f.type === 'select';
  inp.addEventListener(structural ? 'change' : 'input', () => {
    let val = f.type === 'check' ? inp.checked : inp.value;
    if (f.type === 'number') { val = parseFloat(String(val).replace(',', '.')); if (isNaN(val)) return; }
    set(f.k, val);
    if (f.type === 'number' || f.type === 'color') { const s = sanitize(state).design; state = Object.assign(s, { logo: state.logo }); }
    if (structural) buildPanel();
    update();
  });
  if (f.type === 'check') { w.appendChild(inp); w.insertAdjacentHTML('beforeend', `<span>${f.l}</span>`); }
  else { w.innerHTML = `<span>${f.l}</span>`; w.appendChild(inp); }
  return w;
}

/* ---------- Vorschau ---------- */
function update() {
  const showHoles = document.getElementById('ov-holes').checked;
  const showBleed = document.getElementById('ov-bleed').checked;
  const { svg, sc } = renderSvg(state, side, { bleed: showBleed, guides: true, holes: showHoles, measure });
  document.getElementById('preview').innerHTML = svg;
  document.getElementById('info').textContent = `${sc.W} × ${sc.H} mm · ${holeCount(state)} Löcher`;
  save();
}

let toastTimer;
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 5000);
}
async function guard(fn) {
  try { await fn(); } catch (e) { console.error(e); toast('Export fehlgeschlagen: ' + (e && e.message ? e.message : e)); }
}

/* ---------- Design aus Link (#d=...&logo=...) ---------- */
async function loadFromHash() {
  const h = location.hash.slice(1);
  if (!h) return;
  const p = new URLSearchParams(h);
  history.replaceState(null, '', location.pathname + location.search);
  try {
    if (p.get('d')) {
      const { design } = await decodeShare(p.get('d'));
      state = design;
      buildPanel(); update();
      toast('Design aus dem Link geladen.');
    }
    if (p.get('logo')) await loadLogoUrl(p.get('logo'));
  } catch (e) { toast('Der Link konnte nicht vollständig geladen werden: ' + e.message); }
}

/* ---------- Start ---------- */
const $ = id => document.getElementById(id);
$('btn-pdf').onclick = () => guard(exportPrintPdf);
$('btn-pdf-home').onclick = () => guard(exportHomePdf);
$('btn-pdf-home2').onclick = () => guard(exportHomePdf);
$('btn-share').onclick = () => guard(shareLink);
$('btn-svg').onclick = () => guard(exportSvg);
$('btn-cal').onclick = () => guard(exportCalibration);
$('btn-save').onclick = exportJson;
$('file-import').onchange = e => { if (e.target.files[0]) importJson(e.target.files[0]); e.target.value = ''; };
$('btn-reset').onclick = () => {
  if (!confirm('Alle Einstellungen und das Logo in diesem Browser löschen?')) return;
  localStorage.removeItem(STORE_KEY); state = clone(DEFAULTS); brand = null; buildPanel(); update();
};
document.querySelectorAll('.menu-body button').forEach(b => b.addEventListener('click', () => { b.closest('details').open = false; }));
document.addEventListener('click', e => { const m = document.querySelector('.menu'); if (m.open && !m.contains(e.target)) m.open = false; });
document.querySelectorAll('.seg button').forEach(b => b.onclick = () => {
  side = b.dataset.side;
  document.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x === b));
  update();
});
$('ov-holes').onchange = update;
$('ov-bleed').onchange = update;

buildPanel();
update();
loadFromHash();
window.addEventListener('hashchange', loadFromHash);

window.__atoma = { get state() { return state; } };

/* Atoma Notizblatt Designer: Oberfläche und Exporte.
   Zwischenstand im localStorage dieses Browsers, Sicherung per JSON, Teilen per Link (#d=...). */
import { PAPERS, quote, eur, TIERS, MIN_ORDER_SHEETS } from './pricing.js';
import { DEFAULTS, PRESETS, FAMILY, MM, clone, merge, sanitize, pageSize, holeCount, buildScene, renderSvg, encodeShare, decodeShare, pageDesign, sheetList, PATTERN_NAMES, BINDINGS, RECIPES, applyRecipe, patternFor } from './engine.js';

const STORE_KEY = 'atoma-notiz-design-v1';

let state = load() || applyRecipe(sanitize(DEFAULTS).design, 'notizblock');
let side = 'front';
let sel = 0;   // gewählter Baustein
let step = 0;  // Schritt im Ablauf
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
// Lineatur-Felder gehören zum gewählten Baustein
const mapPath = path => path.startsWith('pattern.') ? `pages.${sel}.${path}` : path;
const get = path => mapPath(path).split('.').reduce((o, k) => o && o[k], state);
const set = (path, val) => { const ks = mapPath(path).split('.'); let o = state; for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]]; o[ks[ks.length - 1]] = val; };
const curPage = () => state.pages[Math.min(sel, state.pages.length - 1)];
const blockSheets = () => state.pages.reduce((a, p) => a + p.count, 0);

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
  const cache = {};
  const scene = (i, s) => cache[i + s] || (cache[i + s] = buildScene(pageDesign(st, i), s, bleed, measure));
  for (const i of sheetList(st)) {
    for (const s of sides(st)) {
      const sc = scene(i, s);
      const pw = sc.W + 2 * (bleed + slug), ph = sc.H + 2 * (bleed + slug);
      const ox = bleed + slug, oy = bleed + slug;
      const pt = doc.painter(ph);
      pt.save(); pt.clipRect(ox - bleed, oy - bleed, sc.W + 2 * bleed, sc.H + 2 * bleed);
      paintItems(pt, sc.items, ox, oy);
      pt.restore();
      if (st.print.marks) cropMarks(pt, ox, oy, sc.W, sc.H, bleed + 1, 5);
      doc.addPage({ w: pw, h: ph, ops: pt.ops, trim: { x: ox, y: oy, w: sc.W, h: sc.H }, bleed: { x: ox - bleed, y: oy - bleed, w: sc.W + 2 * bleed, h: sc.H + 2 * bleed } });
    }
  }
  download(await doc.build(), fileBase() + '_druckerei.pdf');
  toast(`PDF mit ${blockSheets()} Blatt (${doc.pages.length} Seiten), ${bleed} mm Beschnitt${st.print.marks ? ' und Schnittmarken' : ''}.`);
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
  const cache = {};
  const scene = (i, s) => cache[i + s] || (cache[i + s] = buildScene(pageDesign(st, i), s, 0, measure));
  const list = sheetList(st);
  const gx = (best.aw - best.nx * W) / 2, gy = (best.ah - best.ny * H) / 2;
  const portrait = best.aw < best.ah;
  for (let c = 0; c < list.length; c += best.n) {
    const chunk = list.slice(c, c + best.n);
    for (const s of sides(st)) {
      const pt = doc.painter(best.ah);
      chunk.forEach((pi, k) => {
        const i = k % best.nx, j = Math.floor(k / best.nx);
        // Rückseite: beim Wenden über die lange Kante liegen Vorder- und Rückseite aufeinander
        const col = s === 'back' && portrait ? best.nx - 1 - i : i;
        const row = s === 'back' && !portrait ? best.ny - 1 - j : j;
        const ox = gx + col * W, oy = gy + row * H;
        pt.save(); pt.clipRect(ox, oy, W, H); paintItems(pt, scene(pi, s).items, ox, oy); pt.restore();
      });
      for (let i = 0; i <= best.nx; i++) { const x = gx + i * W; if (gy > 2) { pt.line(x, 0.5, x, gy - 1, '#999999', 0.1); pt.line(x, gy + best.ny * H + 1, x, best.ah - 0.5, '#999999', 0.1); } }
      for (let j = 0; j <= best.ny; j++) { const y = gy + j * H; if (gx > 2) { pt.line(0.5, y, gx - 1, y, '#999999', 0.1); pt.line(gx + best.nx * W + 1, y, best.aw - 0.5, y, '#999999', 0.1); } }
      doc.addPage({ w: best.aw, h: best.ah, ops: pt.ops });
    }
  }
  download(await doc.build(), fileBase() + '_a4-boegen.pdf');
  const tight = gx < 4 || gy < 4;
  toast(`${Math.ceil(list.length / best.n)} A4-Bögen mit je ${best.n} Blatt. In Originalgröße (100 %) drucken${tight ? ', am besten randlos' : ''}${st.back.on ? ', beidseitig über die lange Kante' : ''}.`);
}

async function exportCalibration() {
  const st = state;
  if (st.bind !== 'atoma') { toast('Das Messblatt ist für den Atoma Locher gedacht. Bitte zuerst die Bindung Atoma wählen.'); return; }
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
  const { svg } = renderSvg(pageDesign(state, sel), side, { measure });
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
      state = sanitize(obj).design; sel = 0;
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
  if (state.header.title === DEFAULTS.header.title) state.header.title = '';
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
let brandErr = '';
/* Logo im Browser auswerten: hell (für dunklen Grund), Foto, Hauptfarbe */
function analyzeLogo(dataUrl) {
  return new Promise(res => {
    const img = new Image();
    img.onload = () => {
      const k = 96 / Math.max(img.naturalWidth || 96, img.naturalHeight || 96, 1);
      const w = Math.max(1, Math.round((img.naturalWidth || 96) * k)), h = Math.max(1, Math.round((img.naturalHeight || 96) * k));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, w, h);
      let d; try { d = ctx.getImageData(0, 0, w, h).data; } catch (e) { res({}); return; }
      let n = 0, lum = 0, white = 0; const buckets = {}; let dark = null, darkL = 1;
      const seen = new Set();
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 128) continue;
        const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, sat = mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1));
        n++; const L0 = 0.2126 * r + 0.7152 * g + 0.0722 * b; lum += L0; if (L0 > 0.93) white++;
        seen.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4));
        if (l < darkL && l < 0.35) { darkL = l; dark = [d[i], d[i + 1], d[i + 2]]; }
        if (sat > 0.35 && l > 0.18 && l < 0.82) {
          let hue = 0; const dd = mx - mn;
          if (mx === r) hue = ((g - b) / dd) % 6; else if (mx === g) hue = (b - r) / dd + 2; else hue = (r - g) / dd + 4;
          const key = Math.round(((hue * 60 + 360) % 360) / 20);
          const bk = buckets[key] || (buckets[key] = { n: 0, r: 0, g: 0, b: 0 });
          bk.n++; bk.r += d[i]; bk.g += d[i + 1]; bk.b += d[i + 2];
        }
      }
      const hex = c3 => '#' + c3.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
      const top = Object.values(buckets).sort((x, y) => y.n - x.n)[0];
      const coverage = n / (w * h);
      res({
        light: n > 0 && lum / n > 0.86,
        whiteShare: n ? white / n : 0,
        photo: coverage > 0.96 && seen.size > 900,
        accent: top && top.n > n * 0.06 ? hex([top.r / top.n, top.g / top.n, top.b / top.n]) : null,
        dark: dark ? hex(dark) : null,
        aspect: (img.naturalWidth || 1) / (img.naturalHeight || 1)
      });
    };
    img.onerror = () => res({ broken: true });
    img.src = dataUrl;
  });
}
async function candidateData(l) {
  if (l.data) return l.data;
  if (l.inline) return (l.data = svgToDataUrl(l.inline));
  const r = await fetch('/api/image?url=' + encodeURIComponent(l.url));
  if (!r.ok) throw new Error('Bild nicht ladbar');
  return (l.data = await blobToDataUrl(await r.blob()));
}
async function analyzeBrand(url) {
  if (!url.trim()) { toast('Bitte eine Website eintragen.'); return; }
  brandBusy = true; brand = null; brandErr = ''; buildPanel();
  try {
    const res = await fetch('/api/brand?url=' + encodeURIComponent(url.trim()));
    const data = await res.json().catch(() => ({ error: 'Antwort nicht lesbar' }));
    if (!res.ok || data.error) throw new Error(data.error || 'Fehler ' + res.status);
    // Logos im Browser prüfen und sortieren: echte Logos vor hellen Varianten und Fotos
    await Promise.all(data.logos.map(async l => { try { l.info = await analyzeLogo(await candidateData(l)); } catch (e) { l.info = { broken: true }; } }));
    data.logos = data.logos.filter(l => !l.info.broken)
      .map(l => Object.assign(l, { rank: (l.score || 0) - (l.info.light ? 20 : 0) - (l.info.photo ? 15 : 0) - (l.info.whiteShare > 0.05 ? 3 : 0) + (l.info.dark ? 1 : 0) - (l.info.aspect > 4 && l.info.accent && l.info.dark ? 2 : 0) + Math.min(3, Math.log2(Math.max(1, l.w * l.h / 20000))) }))
      .sort((a, b) => b.rank - a.rank);
    brand = data;
    await applyBrand();
  } catch (e) {
    brandErr = /403|401|429|nicht geladen|antwortet/.test(e.message) ? 'Diese Website lässt sich nicht automatisch auslesen. Lade das Logo einfach unten hoch.' : e.message;
  } finally {
    brandBusy = false; buildPanel(); update();
  }
}
/* Logo übernehmen; Farbe aus dem Logo, Name nicht doppelt */
async function pickLogo(l, quiet) {
  try {
    const data = await candidateData(l);
    state.logo = await normalizeLogo(data, l);
    state.header.title = '';          // das Logo zeigt den Namen schon
    state.header.subtitle = '';
    state.header.on = true;
    const inf = l.info || {};
    const pal = brand ? brand.colors : [];
    state.accent = inf.accent || (pal.find(c => c.role === 'Akzent') || {}).hex || state.accent;
    state.header.color = inf.dark || (pal.find(c => c.role === 'Text') || {}).hex || '#1d232b';
    brand && (brand.picked = l);
    if (!quiet) toast('Logo übernommen.');
  } catch (e) { toast('Logo konnte nicht geladen werden: ' + e.message); }
  buildPanel(); update();
}
async function applyBrand() {
  const s = brand.suggestion;
  state.footer.text = s.footer || state.footer.text;
  state.name = ('Notizblock ' + (brand.name || '')).trim().slice(0, 80);
  state.header.font = s.font || 'sans';
  const best = brand.logos.find(l => !l.info.light && !l.info.photo) || brand.logos[0];
  if (best) await pickLogo(best, true);
  else { state.header.title = (brand.name || '').slice(0, 120); if (s.accent) state.accent = s.accent; if (s.text) state.header.color = s.text; }
}

function brandBox() {
  const w = document.createElement('div'); w.className = 'brand-box';
  const row = document.createElement('form'); row.className = 'brand-row';
  row.innerHTML = '<input type="text" inputmode="url" autocomplete="url" placeholder="eure-website.de" aria-label="Website"><button type="submit" class="primary"></button>';
  const inp = row.querySelector('input'), btn = row.querySelector('button');
  inp.value = brand ? brand.url.replace(/^https?:\/\//, '').replace(/\/$/, '') : '';
  btn.textContent = brandBusy ? 'Lese …' : 'Los';
  btn.disabled = brandBusy;
  row.onsubmit = e => { e.preventDefault(); analyzeBrand(inp.value); };
  w.appendChild(row);
  if (brandErr) { const p = document.createElement('p'); p.className = 'warn'; p.textContent = brandErr; w.appendChild(p); }
  if (!brand) {
    if (!brandErr) w.insertAdjacentHTML('beforeend', '<p class="mini">Wir holen Logo und Farben von eurer Website und übernehmen sie direkt. Gespeichert wird nichts.</p>');
    return w;
  }
  const h = document.createElement('div'); h.className = 'brand-res';
  if (brand.logos.length > 1) {
    h.insertAdjacentHTML('beforeend', '<span class="lbl">Anderes Logo wählen</span>');
    const g = document.createElement('div'); g.className = 'logo-grid';
    brand.logos.forEach(l => {
      const b = document.createElement('button'); b.type = 'button';
      b.className = (brand.picked === l ? 'on' : '') + (l.info.light ? ' darkbg' : '');
      b.title = l.info.light ? 'Helles Logo für dunklen Hintergrund' : l.source;
      const img = document.createElement('img'); img.alt = l.source; img.src = l.data;
      b.appendChild(img); b.onclick = () => pickLogo(l); g.appendChild(b);
    });
    h.appendChild(g);
  }
  if (brand.colors.length) {
    h.insertAdjacentHTML('beforeend', '<span class="lbl">Akzentfarbe</span>');
    const g = document.createElement('div'); g.className = 'swatch-row';
    const cols = [...new Set([brand.picked && brand.picked.info.accent, ...brand.colors.map(c => c.hex)].filter(Boolean))].slice(0, 8);
    cols.forEach(hex => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'dot' + (state.accent === hex ? ' on' : ''); b.title = hex;
      b.style.background = hex;
      b.onclick = () => { state.accent = hex; buildPanel(); update(); };
      g.appendChild(b);
    });
    h.appendChild(g);
  }
  w.appendChild(h);
  return w;
}

/* ---------- Druck und Lochung auf Anfrage ---------- */
const ORDER_KEY = 'atoma-notiz-order-v1';
let order = (() => { try { return Object.assign({ paper: 'premium100', blocks: 5, perBlock: 50, shipping: true }, JSON.parse(localStorage.getItem(ORDER_KEY) || '{}')); } catch (e) { return { paper: 'premium100', blocks: 5, perBlock: 50, shipping: true }; } })();
function orderQuote() {
  const covers = state.pages.filter(p => p.pattern.type === 'cover').reduce((a, p) => a + p.count, 0);
  return quote({ format: state.format === 'custom' ? 'A5' : state.format, paper: order.paper, sheets: order.blocks * blockSheets(), blocks: order.blocks, coverSheets: order.blocks * covers, duplex: state.back.on, bind: state.bind, shipping: order.shipping });
}
function orderBox() {
  const w = document.createElement('div'); w.className = 'order-box';
  const q = orderQuote();
  const custom = state.format === 'custom';
  w.innerHTML = `
    <p class="mini">Ich drucke deinen Block auf gutem Papier, schneide ihn und binde ihn: ${q.bindLabel}. Ein Hobby, kein Shop: Preise sind Richtwerte, die Bestellung läuft per Anfrage.</p>
    <div class="fields order-fields">
      <label class="f full"><span>Papier</span><select data-k="paper">${Object.entries(PAPERS).map(([k, p]) => `<option value="${k}"${k === order.paper ? ' selected' : ''}>${p.name}: ${p.desc}</option>`).join('')}</select></label>
      <label class="f"><span>Anzahl Blöcke</span><input type="number" min="1" step="1" inputmode="numeric" data-k="blocks" value="${order.blocks}"></label>
      <div class="f"><span>Blatt pro Block</span><b class="ro">${blockSheets()}</b></div>
      <label class="f cb full"><input type="checkbox" data-k="shipping"${order.shipping ? ' checked' : ''}><span>Versand in Deutschland</span></label>
    </div>
    <div class="quote">
      <div class="q-total"><span>Richtpreis netto</span><strong>${eur(q.total)}</strong></div>
      <div class="q-row"><span>inkl. 19 % USt</span><span>${eur(q.gross)}</span></div>
      <div class="q-row"><span>${q.sheets} Blatt ${q.format}${custom ? ' (eigenes Maß, wie A5 gerechnet)' : ''}, ${state.back.on ? 'beidseitig' : 'einseitig'}</span><span>${eur(q.goods)}</span></div>
      <div class="q-row"><span>pro Block (${blockSheets()} Blatt)</span><span>${eur(q.goods / order.blocks)}</span></div>
      <div class="q-row"><span>${q.shipping.name} (${q.shipping.grams} g)</span><span>${eur(q.shipping.eur)}</span></div>
      <details class="q-more"><summary>Wie sich der Preis zusammensetzt</summary>
        <div class="q-row"><span>Papier (${q.a4Sheets} A4-Bögen)</span><span>${eur(q.breakdown.material)}</span></div>
        <div class="q-row"><span>Druck</span><span>${eur(q.breakdown.print)}</span></div>
        <div class="q-row"><span>Zeit: Einrichten, Schneiden, Binden (${q.minutes} Min.)</span><span>${eur(q.breakdown.labor)}</span></div>
        <div class="q-row"><span>Verpackung</span><span>${eur(q.breakdown.packaging)}</span></div>
        <div class="q-row"><span>Aufschlag ${q.markupPct} % (${q.tier})</span><span>${eur(q.breakdown.markup)}</span></div>
        <p class="mini">Mengenrabatt: Der Aufschlag sinkt von ${Math.round(TIERS[0].markup * 100)} % auf ${Math.round(TIERS[TIERS.length - 1].markup * 100)} % ${TIERS[TIERS.length - 1].label.replace('ab ', 'ab ')}. Mindestens ${MIN_ORDER_SHEETS} Blatt. Alle Preise netto zzgl. 19 % USt.</p>
      </details>
    </div>
    <button type="button" class="${askOpen ? '' : 'primary '}wide" data-act="ask">${askOpen ? 'Abbrechen' : 'Druck anfragen'}</button>`;
  w.querySelectorAll('[data-k]').forEach(el => el.addEventListener(el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input', () => {
    const k = el.dataset.k;
    let v = el.type === 'checkbox' ? el.checked : el.tagName === 'SELECT' ? el.value : Math.round(parseFloat(el.value));
    if (typeof v === 'number') { if (!Number.isFinite(v) || v < 1) return; v = Math.min(k === 'blocks' ? 500 : 200, v); }
    order[k] = v;
    try { localStorage.setItem(ORDER_KEY, JSON.stringify(order)); } catch (e) {}
    const focus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null;
    buildPanel();
    if (focus) { const el2 = document.querySelector(`.order-box [data-k="${focus}"]`); if (el2) { el2.focus(); if (el2.setSelectionRange && el2.type === 'text') el2.setSelectionRange(99, 99); } }
  }));
  w.querySelector('[data-act="ask"]').onclick = () => guard(askPrint);
  if (askOpen) w.appendChild(askForm());
  return w;
}
let askOpen = false;
async function requestText() {
  const q = orderQuote();
  const link = `${location.origin}/app/#d=${await encodeShare(state)}`;
  const summary = `Design: ${state.name}\nFormat: ${q.format}, ${state.back.on ? 'beidseitig' : 'einseitig'}\nBindung: ${BINDINGS[state.bind].name}\nPapier: ${q.paper}\nMenge: ${order.blocks} Blöcke à ${blockSheets()} Blatt (${q.sheets} Blatt)\nAufbau je Block: ${state.pages.map(p => `${p.count} × ${p.name || PATTERN_NAMES[p.pattern.type]}`).join(', ')}\nVersand: ${order.shipping ? 'ja, nach Deutschland' : 'nein, Abholung'}\nRichtpreis laut Rechner: ${eur(q.total)} netto, ${eur(q.gross)} inkl. 19 % USt${state.logo ? '\nLogo: als Anhang dabei' : ''}`;
  return { link, summary };
}
async function askPrint() { askOpen = !askOpen; buildPanel(); if (askOpen) { const f = document.querySelector('.ask-form input[name="name"]'); if (f) f.focus(); } }
function askForm() {
  const f = document.createElement('form'); f.className = 'ask-form';
  f.innerHTML = `<label class="f"><span>Name</span><input name="name" type="text" autocomplete="name" maxlength="100" required></label>
    <label class="f"><span>E-Mail für die Antwort</span><input name="email" type="email" autocomplete="email" maxlength="200" required></label>
    <label class="f"><span>Nachricht (optional, z. B. Wunschtermin)</span><textarea name="note" rows="3" maxlength="2000"></textarea></label>
    <label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
    <button type="submit" class="primary wide">Anfrage senden</button>
    <p class="mini">Deine Angaben gehen nur per Mail an mich und werden nirgends gespeichert. Das Logo geht automatisch mit.</p>`;
  f.onsubmit = async e => {
    e.preventDefault();
    const btn = f.querySelector('button'); btn.disabled = true; btn.textContent = 'Sende …';
    const { link, summary } = await requestText();
    const data = Object.fromEntries(new FormData(f).entries());
    try {
      const res = await fetch('/api/anfrage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...data, link, summary, logo: state.logo ? state.logo.src : '' }) });
      const out = await res.json().catch(() => ({}));
      if (res.ok && out.ok) { askOpen = false; buildPanel(); toast('Danke! Die Anfrage ist raus, ich melde mich per Mail.'); return; }
      if (res.status === 503 || res.status === 404) {
        const text = `Hallo,\n\nich möchte Notizblätter drucken und lochen lassen.\n\n${summary}\n\nDesign-Link: ${link}\n\nName: ${data.name}\nE-Mail: ${data.email}\n${data.note || ''}`;
        try { await navigator.clipboard.writeText(text); toast('Das Senden ist noch nicht eingerichtet. Die Anfrage ist kopiert, bitte per Mail schicken.'); }
        catch (e2) { prompt('Anfrage zum Kopieren:', text); }
      } else toast(out.error || 'Senden fehlgeschlagen.');
    } catch (err) { toast('Senden fehlgeschlagen: ' + err.message); }
    btn.disabled = false; btn.textContent = 'Anfrage senden';
  };
  return f;
}

/* ---------- Bedienfeld ---------- */
/* Abschnitte des Bedienfelds */
const SEC = {};
[
  { title: 'Marke von Website', open: true, fields: [{ type: 'brand' }] },
  {
    title: 'Format und Bindung', open: true, fields: [
      { k: 'name', l: 'Name des Designs', type: 'text', full: true },
      { k: 'bind', l: 'Bindung', type: 'select', full: true, opts: Object.entries(BINDINGS).map(([k, b]) => [k, b.name]), onSet: v => { const b = BINDINGS[v]; state.holeZone = b.zone; state.back.on = b.back; state.binding = v === 'glue' ? 'top' : 'left'; } },
      { k: 'format', l: 'Format', type: 'select', opts: [['A4', 'A4'], ['A5', 'A5'], ['A6', 'A6'], ['A7', 'A7'], ['DL', 'DIN lang (99 × 210)'], ['Q100', 'Quadrat 100 × 100'], ['custom', 'Eigenes Maß']] },
      { k: 'orientation', l: 'Ausrichtung', type: 'select', opts: [['portrait', 'Hochformat'], ['landscape', 'Querformat']] },
      { k: 'customW', l: 'Breite (mm)', type: 'number', step: 1, show: s => s.format === 'custom' },
      { k: 'customH', l: 'Höhe (mm)', type: 'number', step: 1, show: s => s.format === 'custom' },
      { k: 'binding', l: 'Bindekante', type: 'select', opts: [['left', 'Links'], ['top', 'Oben']], show: s => s.bind !== 'none' },
      { k: 'holeZone', l: 'Rand an der Bindung (mm)', type: 'number', step: 0.5, show: s => s.bind !== 'none' },
      { k: 'margin', l: 'Rand sonst (mm)', type: 'number', step: 0.5 },
      { note: 'Am <b>Rand der Bindung</b> wird nichts gedruckt außer Hintergrund und Farbkante. Bei Bindung links liegt sie auf der Rückseite rechts. Atoma-Pilzschnitte mache ich selbst mit dem Locher, für Spirale und Abheftlochung reicht der Copyshop oder ein Bürolocher.' }
    ]
  },
  { title: 'Vorlage', fields: [{ k: '_preset', l: 'Stil übernehmen', type: 'preset', full: true }] },
  {
    title: 'Lineatur', fields: [
      { k: 'pattern.type', l: 'Muster', type: 'select', full: true, opts: [['lined', 'Liniert'], ['grid', 'Kariert'], ['dots', 'Punktraster'], ['todo', 'To-do mit Kästchen'], ['cornell', 'Cornell'], ['cornell-dots', 'Cornell mit Punktraster'], ['meeting', 'Besprechung'], ['bujo-daily', 'Bullet Journal: Tag'], ['bujo-week', 'Bullet Journal: Woche'], ['bujo-month', 'Bullet Journal: Monat'], ['bujo-habits', 'Bullet Journal: Habit-Tracker'], ['bujo-future', 'Bullet Journal: Future Log'], ['blank', 'Blanko']] },
      { k: 'pattern.spacing', l: 'Abstand', type: 'range', min: 3, max: 12, step: 0.5, unit: 'mm', full: true, show: s => s.pattern.type !== 'blank' },
      { k: 'pattern.fit', l: 'Tage über die volle Höhe verteilen', type: 'check', full: true, show: s => s.pattern.type === 'bujo-month' },
      { k: 'pattern.top', l: 'Cornell: Notizbereich', type: 'select', opts: [['lines', 'Linien'], ['dots', 'Punkte'], ['grid', 'Karo'], ['none', 'Leer']], show: s => s.pattern.type.startsWith('cornell') },
      { k: 'pattern.bottom', l: 'Cornell: Zusammenfassung', type: 'select', opts: [['lines', 'Linien'], ['dots', 'Punkte'], ['grid', 'Karo'], ['none', 'Leer']], show: s => s.pattern.type.startsWith('cornell') },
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
      { k: 'header.textWithLogo', l: 'Text neben dem Logo', type: 'check', full: true, show: s => s.header.on && s.logo },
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
      { k: 'header.datePos', l: 'Datum', type: 'select', opts: [['right', 'Rechts'], ['center', 'Mitte (bei mittigem Kopf)'], ['none', 'Ohne']], show: s => s.header.on },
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
  { title: 'Druck und Lochung auf Anfrage', fields: [{ type: 'order' }] },
  {
    title: 'Löcher (nur Vorschau)', fields: [
      { k: 'holes.wire', l: 'Teilung der Spirale', type: 'select', full: true, opts: [['3:1', '3:1 (8,47 mm, bis etwa 14 mm Blockdicke)'], ['2:1', '2:1 (12,7 mm, für dicke Blöcke)']], show: s => s.bind === 'wire' },
      { note: 'Abheftlochung nach ISO 838: Löcher mit 6 mm Durchmesser, 80 mm Abstand, Mitte 12 mm von der Kante.', show: s => s.bind === 'iso2' || s.bind === 'iso4' },
      { note: 'Beim Abreißblock zeigt die Vorschau den Leimrand oben. Rückseite meist leer.', show: s => s.bind === 'glue' },
      { note: 'Ohne Bindung gibt es keine Löcher.', show: s => s.bind === 'none' },
      { k: 'holes.autoCount', l: 'Anzahl automatisch', type: 'check', full: true, show: s => s.bind === 'atoma' },
      { k: 'holes.count', l: 'Anzahl', type: 'number', step: 1, show: s => s.bind === 'atoma' && !s.holes.autoCount },
      { k: 'holes.pitch', l: 'Abstand Mitte zu Mitte (mm)', type: 'number', step: 0.1, show: s => s.bind === 'atoma' },
      { k: 'holes.edge', l: 'Lochmitte von Kante (mm)', type: 'number', step: 0.1, show: s => s.bind === 'atoma' },
      { k: 'holes.head', l: 'Lochdurchmesser (mm)', type: 'number', step: 0.1, show: s => s.bind === 'atoma' },
      { k: 'holes.slot', l: 'Schlitzbreite (mm)', type: 'number', step: 0.1, show: s => s.bind === 'atoma' },
      { show: s => s.bind === 'atoma', note: 'Atoma veröffentlicht keine Lochmaße. Händler nennen 11 Ringe bei A4 und 8 bei A5. Die Werte hier sind Startwerte: <b>Messblatt</b> drucken (Menü Mehr), lochen, nachmessen und eintragen.' }
    ]
  }
].forEach(x => { SEC[x.title] = x; });
SEC['Vorlage'] = { title: 'Vorlage für diesen Baustein', open: true, fields: [{ k: '_preset', l: 'Lineatur übernehmen', type: 'preset', full: true }] };
SEC['Lineatur'].open = true;
SEC['Inhalt'] = { title: 'Bausteine des Blocks', open: true, fields: [{ type: 'pages' }] };
SEC['Fertig'] = { title: 'Dein Block', open: true, fields: [{ type: 'summary' }] };

/* Ablauf in drei Schritten */
const STEPS = [
  { name: 'Marke', hint: 'Website eintragen oder Logo hochladen. Das gilt für alle Seiten des Blocks.' },
  { name: 'Block', hint: 'Wähle eine Vorlage. Format, Bindung und Seiten kannst du danach anpassen.' },
  { name: 'Fertig', hint: 'Prüfen, Druckdatei laden, Link teilen oder Druck anfragen.' }
];
function sec(panel, title, open, fill) {
  const d = document.createElement('details');
  d.className = 'sec'; d.dataset.t = title;
  d.open = title in OPEN ? OPEN[title] : open;
  d.addEventListener('toggle', () => { OPEN[title] = d.open; });
  d.innerHTML = `<summary>${title}</summary>`;
  const box = document.createElement('div'); box.className = 'fields';
  fill(box);
  d.appendChild(box); panel.appendChild(d);
}
const OPEN = {};
function addFields(box, list) {
  const view = Object.assign({}, state, { pattern: curPage().pattern });
  for (const f of list) {
    if (f.show && !f.show(view)) continue;
    if (f.note) { const n = document.createElement('div'); n.className = 'note'; n.innerHTML = f.note; box.appendChild(n); continue; }
    box.appendChild(field(f));
  }
}
const pick = (title, keys) => SEC[title].fields.filter(f => keys.includes(f.k));
const except = (title, keys) => SEC[title].fields.filter(f => !keys.includes(f.k) && !f.note);

function buildPanel() {
  const panel = document.getElementById('panel');
  panel.innerHTML = '';
  const nav = document.createElement('nav'); nav.className = 'steps';
  STEPS.forEach((st, i) => {
    const b = document.createElement('button'); b.type = 'button';
    b.className = 'step' + (i === step ? ' on' : '') + (i < step ? ' done' : '');
    b.innerHTML = `<b>${i + 1}</b><span>${st.name}</span>`;
    b.onclick = () => goStep(i);
    nav.appendChild(b);
  });
  panel.appendChild(nav);
  const hint = document.createElement('p'); hint.className = 'step-hint'; hint.textContent = STEPS[step].hint; panel.appendChild(hint);
  [renderMarke, renderBlock, renderFertig][step](panel);
  const foot = document.createElement('div'); foot.className = 'step-nav';
  if (step > 0) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Zurück'; b.onclick = () => goStep(step - 1); foot.appendChild(b); }
  if (step < STEPS.length - 1) { const b = document.createElement('button'); b.type = 'button'; b.className = 'primary'; b.textContent = `Weiter: ${STEPS[step + 1].name}`; b.onclick = () => goStep(step + 1); foot.appendChild(b); }
  panel.appendChild(foot);
}

function renderMarke(panel) {
  sec(panel, 'Eure Website', true, box => box.appendChild(brandBox()));
  sec(panel, 'Logo und Kopf', true, box => {
    box.appendChild(field({ type: 'logo' }));
    addFields(box, [
      { k: 'header.logoH', l: 'Logogröße', type: 'range', min: 5, max: 30, step: 0.5, unit: 'mm', full: true, show: s => !!s.logo },
      { k: 'header.logoPos', l: 'Position', type: 'seg', full: true, opts: [['left', 'Links'], ['center', 'Mitte'], ['right', 'Rechts']], show: s => !!s.logo },
      { k: 'header.title', l: 'Text im Kopf', type: 'text', full: true, ph: 'leer lassen, wenn das Logo den Namen zeigt' },
      { k: 'header.dateLabel', l: 'Datumsfeld', type: 'text', ph: 'leer = ohne' },
      { k: 'header.datePos', l: 'Datum', type: 'seg', full: true, opts: [['right', 'Rechts'], ['center', 'Mitte'], ['none', 'Ohne']] },
      { k: 'footer.text', l: 'Fußzeile', type: 'text', ph: 'z. B. Website' }
    ]);
  });
  sec(panel, 'Farbe', !!state.logo, box => addFields(box, [
    { k: 'accent', l: 'Akzentfarbe', type: 'color' },
    { k: 'header.color', l: 'Textfarbe', type: 'color' }
  ]));
  sec(panel, 'Mehr Einstellungen', false, box => addFields(box, [
    ...pick('Kopfzeile und Logo', ['header.on', 'header.textWithLogo', 'header.subtitle', 'header.font', 'header.bold', 'header.titleSize', 'header.subSize', 'header.rule']),
    ...except('Farben und Akzente', ['accent']),
    ...pick('Fußzeile', ['footer.size', 'footer.align', 'footer.color', 'back.footer'])
  ]));
}

function recipeCards() {
  const g = document.createElement('div'); g.className = 'recipes';
  RECIPES.forEach(r => {
    const d = applyRecipe(state, r.id);
    const idx = Math.max(0, d.pages.findIndex(p => p.pattern.type !== 'cover'));
    const b = document.createElement('button'); b.type = 'button'; b.className = 'recipe' + (state.recipe === r.id ? ' on' : '');
    b.innerHTML = `<div class="thumbwrap">${renderSvg(pageDesign(d, idx), 'front', { guides: true, holes: true, zoneTint: false, holeFill: '#f3f4f6', measure }).svg}</div><b></b><small></small>`;
    b.querySelector('b').textContent = r.name; b.querySelector('small').textContent = r.desc;
    b.onclick = () => { state = applyRecipe(state, r.id); sel = idx; side = 'front'; syncSideButtons(); OPEN['Vorlage wählen'] = true; buildPanel(); update(); };
    g.appendChild(b);
  });
  return g;
}
function renderBlock(panel) {
  sec(panel, 'Vorlage wählen', true, box => box.appendChild(recipeCards()));
  sec(panel, 'Format und Bindung', true, box => addFields(box, [
    ...pick('Format und Bindung', ['format', 'orientation', 'customW', 'customH', 'bind', 'binding'])
  ]));
  sec(panel, 'Seiten im Block', true, box => box.appendChild(pagesBox()));
  sec(panel, 'Lineatur der gewählten Seite', false, box => addFields(box, [...SEC['Vorlage'].fields, ...SEC['Lineatur'].fields]));
  sec(panel, 'Mehr Einstellungen', false, box => addFields(box, [
    ...pick('Format und Bindung', ['holeZone', 'margin']),
    ...SEC['Rückseite und Druck'].fields.filter(f => !f.note),
    ...SEC['Löcher (nur Vorschau)'].fields
  ]));
}
function renderFertig(panel) {
  sec(panel, 'Dein Block', true, box => box.appendChild(summaryBox()));
  sec(panel, 'Druck und Bindung auf Anfrage', true, box => box.appendChild(orderBox()));
}
function goStep(i) {
  step = i; buildPanel(); update();
  const p = document.getElementById('panel'); p.scrollTop = 0;
  if (window.matchMedia('(max-width:860px)').matches) p.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

/* Baukasten: Bausteine des Blocks */
const ADDABLE = [
  ['cover', 'Deckblatt (Logo und Titel, Karton)'], ['lined', 'Liniert'], ['grid', 'Kariert'], ['dots', 'Punktraster'], ['todo', 'To-do'],
  ['cornell', 'Cornell'], ['cornell-dots', 'Cornell mit Punktraster'], ['meeting', 'Besprechung'], ['bujo-daily', 'Bullet Journal: Tag'], ['bujo-week', 'Bullet Journal: Woche'],
  ['bujo-month', 'Bullet Journal: Monat'], ['bujo-habits', 'Habit-Tracker'], ['bujo-future', 'Future Log'], ['blank', 'Blanko']
];
const PRESET_FOR = { lined: 'Klassisch liniert', grid: 'Kariert', dots: 'Punktraster', todo: 'To-do', cornell: 'Cornell', meeting: 'Meeting', 'bujo-daily': 'Bullet Journal: Tag', 'bujo-week': 'Bullet Journal: Woche', 'bujo-month': 'Bullet Journal: Monat', 'bujo-habits': 'Bullet Journal: Habit-Tracker', 'bujo-future': 'Bullet Journal: Future Log' };
function addPage(type) {
  const pr = PRESETS[PRESET_FOR[type]];
  const pattern = merge(curPage().pattern, pr ? pr.v.pattern : { type });
  pattern.type = type;
  state.pages.push({ name: '', count: type === 'cover' ? 1 : type === 'bujo-month' || type === 'bujo-habits' ? 12 : type === 'bujo-future' ? 2 : type === 'bujo-week' ? 52 : 20, header: type !== 'cover', pattern });
  state.pages = sanitize(state).design.pages;
  if (type === 'cover') { const c = state.pages.pop(); state.pages.unshift(c); sel = 0; } else sel = state.pages.length - 1;
  buildPanel(); update();
}
function pagesBox() {
  const w = document.createElement('div'); w.className = 'pages-box';
  const list = document.createElement('ol'); list.className = 'pages';
  state.pages.forEach((pg, i) => {
    const li = document.createElement('li'); li.className = i === sel ? 'on' : '';
    const label = pg.name || PATTERN_NAMES[pg.pattern.type];
    li.innerHTML = `<button type="button" class="pg-sel" title="Bearbeiten und Vorschau"><span class="pg-name"></span><span class="pg-meta"></span></button>
      <input type="number" class="pg-count" min="1" max="500" step="1" inputmode="numeric" aria-label="Anzahl Blatt">
      <div class="pg-act"><button type="button" data-a="up" title="Nach oben">↑</button><button type="button" data-a="down" title="Nach unten">↓</button><button type="button" data-a="del" title="Entfernen">×</button></div>`;
    li.querySelector('.pg-name').textContent = label;
    const own = [pg.head && 'Kopf', pg.title && 'Titel', pg.date && 'Datum', pg.footer && 'Fuß', pg.rule && 'Trennlinie', pg.decorMode && 'Grafik'].filter(Boolean);
    li.querySelector('.pg-meta').textContent = pg.pattern.type === 'cover' ? 'Titelseite' : (pg.header ? 'mit Kopf' : 'ohne Kopf') + (own.length ? ' · eigen: ' + own.join(', ') : '');
    const cnt = li.querySelector('.pg-count'); cnt.value = pg.count;
    cnt.addEventListener('input', () => { const v = Math.round(+cnt.value); if (v >= 1) { pg.count = Math.min(500, v); update(); const t = document.querySelector('.pages-total'); if (t) t.textContent = totalText(); } });
    li.querySelector('.pg-sel').onclick = () => { sel = i; side = 'front'; syncSideButtons(); buildPanel(); update(); };
    li.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      const a = b.dataset.a;
      if (a === 'del') { if (state.pages.length === 1) { toast('Ein Baustein muss bleiben.'); return; } state.pages.splice(i, 1); sel = Math.min(sel, state.pages.length - 1); }
      if (a === 'up' && i > 0) { [state.pages[i - 1], state.pages[i]] = [state.pages[i], state.pages[i - 1]]; sel = i - 1; }
      if (a === 'down' && i < state.pages.length - 1) { [state.pages[i + 1], state.pages[i]] = [state.pages[i], state.pages[i + 1]]; sel = i + 1; }
      buildPanel(); update();
    });
    list.appendChild(li);
  });
  w.appendChild(list);
  const tot = document.createElement('p'); tot.className = 'pages-total'; tot.textContent = totalText(); w.appendChild(tot);
  const add = document.createElement('label'); add.className = 'f full';
  add.innerHTML = '<span>Baustein hinzufügen</span>';
  const sel2 = document.createElement('select');
  sel2.innerHTML = '<option value="">Vorlage wählen …</option>' + ADDABLE.map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
  sel2.onchange = () => { if (sel2.value) addPage(sel2.value); };
  add.appendChild(sel2); w.appendChild(add);
  // Einstellungen nur für diesen Baustein (leer = wie der ganze Block)
  const pg0 = curPage();
  if (pg0.pattern.type !== 'cover') {
    const box = document.createElement('div'); box.className = 'pg-opts full';
    const headVal = !pg0.header ? 'none' : (pg0.head || '');
    const sel = (key, label, opts, cur) => `<label class="f"><span>${label}</span><select data-k="${key}">${opts.map(([v, l]) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
    box.innerHTML = `<p class="pg-opts-h">Nur für diesen Baustein</p>
      ${sel('head', 'Kopf', [['', 'Wie Block'], ['logo', 'Logo'], ['both', 'Logo und Text'], ['text', 'Nur Text'], ['none', 'Ohne Kopf']], headVal)}
      <label class="f"><span>Eigener Titel im Kopf</span><input type="text" data-k="title" maxlength="120" placeholder="Wie Block" value="${(pg0.title || '').replace(/"/g, '&quot;')}"></label>
      ${sel('date', 'Datum', [['', 'Wie Block'], ['right', 'Rechts'], ['center', 'Mitte (bei mittigem Kopf)'], ['off', 'Aus']], pg0.date || '')}
      ${sel('rule', 'Trennlinie unter dem Kopf', [['', 'Wie Block'], ['on', 'An'], ['off', 'Aus']], pg0.rule || '')}
      ${sel('footer', 'Fußzeile', [['', 'Wie Block'], ['off', 'Aus']], pg0.footer || '')}
      ${sel('decorMode', 'Hintergrundgrafik', [['', 'Wie Block'], ['none', 'Keine']].concat(pg0.decorMode === 'own' ? [['own', 'Eigene (aus dem Assistenten)']] : []), pg0.decorMode || '')}`;
    box.querySelectorAll('select').forEach(el => el.onchange = () => {
      const k = el.dataset.k, v = el.value, pg = curPage();
      if (k === 'head') { pg.header = v !== 'none'; pg.head = v === 'none' ? '' : v; }
      else pg[k] = v;
      buildPanel(); update();
    });
    const ti = box.querySelector('input[data-k=title]');
    ti.oninput = () => { curPage().title = ti.value.slice(0, 120); update(); };
    w.appendChild(box);
  }
  const nm = document.createElement('label'); nm.className = 'f full';
  nm.innerHTML = '<span>Eigener Name des Bausteins (optional)</span><input type="text" maxlength="40">';
  const ni = nm.querySelector('input'); ni.value = curPage().name || ''; ni.placeholder = PATTERN_NAMES[curPage().pattern.type];
  ni.oninput = () => { curPage().name = ni.value.slice(0, 40); const n = document.querySelector('.pages li.on .pg-name'); if (n) n.textContent = ni.value || PATTERN_NAMES[curPage().pattern.type]; save(); };
  w.appendChild(nm);
  return w;
}
const totalText = () => `${blockSheets()} Blatt pro Block${state.back.on ? ', beidseitig' : ''}. Tipp: Ringe und Spiralen gibt es für etwa 60 bis 180 Blatt, Abreißblöcke haben meist 50 Blatt.`;
function syncSideButtons() { document.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x.dataset.side === side)); }

function summaryBox() {
  const w = document.createElement('div'); w.className = 'summary-box';
  const { W, H } = pageSize(state);
  w.innerHTML = `<ul class="sum">
      <li><span>Format und Bindung</span><b>${state.format === 'custom' ? `${W} × ${H} mm` : state.format} ${state.orientation === 'landscape' ? 'quer' : 'hoch'}, ${BINDINGS[state.bind].name}${state.bind !== 'none' ? `, ${state.binding === 'top' ? 'oben' : 'links'}` : ''}</b></li>
      <li><span>Blätter pro Block</span><b>${blockSheets()}${state.back.on ? ', beidseitig' : ''}</b></li>
      <li><span>Aufbau</span><b>${state.pages.map(p => `${p.count} × ${p.name || PATTERN_NAMES[p.pattern.type]}`).join(', ')}</b></li>
    </ul>
    <div class="sum-actions">
      <button type="button" class="primary" data-x="pdf">PDF für Druckerei (alle Blätter)</button>
      <button type="button" data-x="home">PDF zum Selbstdrucken (A4-Bögen)</button>
      <button type="button" data-x="share">Design-Link kopieren</button>
      <button type="button" data-x="json">Design herunterladen (.json)</button>
    </div>
    <p class="mini">Der Design-Link enthält Marke, Format und alle Bausteine, aber kein hochgeladenes Logo. Für Logos die .json-Datei mitschicken.</p>`;
  w.querySelector('[data-x="pdf"]').onclick = () => guard(exportPrintPdf);
  w.querySelector('[data-x="home"]').onclick = () => guard(exportHomePdf);
  w.querySelector('[data-x="share"]').onclick = () => guard(shareLink);
  w.querySelector('[data-x="json"]').onclick = exportJson;
  return w;
}

function field(f) {
  if (f.type === 'brand') return brandBox();
  if (f.type === 'order') return orderBox();
  if (f.type === 'pages') return pagesBox();
  if (f.type === 'summary') return summaryBox();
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
    const ps = document.createElement('select');
    ps.innerHTML = '<option value="">Vorlage wählen …</option>' + Object.entries(PRESETS).map(([k, p]) => `<option value="${k}">${k}: ${p.d}</option>`).join('');
    ps.onchange = () => {
      if (!ps.value) return;
      const pg = curPage();
      pg.pattern = Object.assign({}, pg.pattern, PRESETS[ps.value].v.pattern || {});
      buildPanel(); update();
      toast(`Lineatur „${ps.value}“ für diesen Baustein übernommen.`);
    };
    w.appendChild(ps);
    return w;
  }
  if (f.type === 'seg') {
    const w = document.createElement('div'); w.className = 'f' + (f.full ? ' full' : '');
    w.innerHTML = `<span>${f.l}</span>`;
    const g = document.createElement('div'); g.className = 'segs';
    f.opts.forEach(([val, lab]) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = lab; b.className = get(f.k) === val ? 'on' : '';
      b.onclick = () => { set(f.k, val); buildPanel(); update(); };
      g.appendChild(b);
    });
    w.appendChild(g); return w;
  }
  if (f.type === 'range') {
    const w = document.createElement('label'); w.className = 'f range' + (f.full ? ' full' : '');
    w.innerHTML = `<span>${f.l} <em></em></span>`;
    const r = document.createElement('input'); r.type = 'range'; r.min = f.min; r.max = f.max; r.step = f.step; r.value = get(f.k);
    const em = w.querySelector('em'); em.textContent = `${String(get(f.k)).replace('.', ',')} ${f.unit || ''}`;
    r.addEventListener('input', () => { set(f.k, +r.value); em.textContent = `${String(r.value).replace('.', ',')} ${f.unit || ''}`; update(); });
    w.appendChild(r); return w;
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
    if (f.ph) inp.placeholder = f.ph;
  }
  const structural = f.type === 'check' || f.type === 'select';
  inp.addEventListener(structural ? 'change' : 'input', () => {
    let val = f.type === 'check' ? inp.checked : inp.value;
    if (f.type === 'number') { val = parseFloat(String(val).replace(',', '.')); if (isNaN(val)) return; }
    set(f.k, val);
    if (f.onSet) f.onSet(val);
    if (f.type === 'number' || f.type === 'color') { const s = sanitize(state).design; state = Object.assign(s, { logo: state.logo }); }
    if (f.k === 'back.on' || f.k === 'format') { /* Seitenzahl im Preis ändert sich */ }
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
  sel = Math.min(sel, state.pages.length - 1);
  const { svg, sc } = renderSvg(pageDesign(state, sel), side, { bleed: showBleed, guides: true, holes: showHoles, measure });
  document.getElementById('preview').innerHTML = svg;
  const pg = curPage();
  document.getElementById('info').textContent = `${sc.W} × ${sc.H} mm · ${BINDINGS[state.bind].name}${holeCount(state) ? ` (${holeCount(state)} Löcher)` : ''} · ${state.pages.length > 1 ? `Baustein ${sel + 1}/${state.pages.length}: ${pg.name || PATTERN_NAMES[pg.pattern.type]} · ` : ''}${blockSheets()} Blatt`;
  renderStrip();
  save();
}

/* Leiste mit allen Bausteinen unter der Vorschau */
function renderStrip() {
  const el = document.getElementById('strip');
  if (!el) return;
  el.innerHTML = '';
  if (state.pages.length < 2 && step !== 2) { el.hidden = true; return; }
  el.hidden = false;
  state.pages.forEach((pg, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'thumb' + (i === sel ? ' on' : '');
    b.title = `${pg.count} × ${pg.name || PATTERN_NAMES[pg.pattern.type]}`;
    b.innerHTML = renderSvg(pageDesign(state, i), 'front', { measure }).svg + `<span>${pg.count}×</span>`;
    b.onclick = () => { sel = i; side = 'front'; syncSideButtons(); buildPanel(); update(); };
    el.appendChild(b);
  });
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
      state = design; sel = 0; step = 3;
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
  localStorage.removeItem(STORE_KEY); state = applyRecipe(sanitize(DEFAULTS).design, 'notizblock'); brand = null; sel = 0; step = 0; buildPanel(); update();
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

window.__atoma = { get state() { return state; }, get brand() { return brand; } };

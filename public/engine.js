/* Layout-Kern: wird von der App im Browser und vom MCP-Server (Cloudflare Pages Function) genutzt.
   Keine DOM-Abhängigkeiten. Alle Maße in Millimetern, Ursprung oben links im Endformat. */

export const FORMATS = { A4: [210, 297], A5: [148, 210], A6: [105, 148], A7: [74, 105], DL: [99, 210], Q100: [100, 100] };
export const MM = 25.4 / 72;

export const DEFAULTS = {
  v: 1,
  name: 'Mein Notizblatt',
  format: 'A5', customW: 148, customH: 210, orientation: 'portrait',
  bind: 'atoma', binding: 'left', holeZone: 13, margin: 8,
  pattern: { type: 'lined', spacing: 7, color: '#b9c2cc', weight: 0.2, dot: 0.5, marginLine: false, marginPos: 20, marginColor: '#e0a3a3' },
  header: {
    on: true, height: 18, title: 'Firmenname', subtitle: '', font: 'sans', bold: true,
    titleSize: 13, subSize: 8, color: '#1f3a5f', align: 'left', logoPos: 'left', logoW: 22, logoH: 12, coverY: 40, coverAlign: 'center',
    dateLabel: 'Datum', datePos: 'right', rule: true, useLogo: true, textWithLogo: false
  },
  logo: null, // {src, w, h}
  brandFont: null, // {family, category} freie Google-Schrift
  decor: null, // {src, w, h, opacity, pos} dezente Hintergrundgrafik
  footer: { text: 'www.beispiel.de', size: 7, align: 'center', color: '#8a94a0' },
  accent: '#1f3a5f',
  band: { pos: 'none', width: 4 },
  bg: '#ffffff',
  watermark: { on: false, opacity: 0.07, size: 60 },
  back: { on: true, footer: false },
  print: { bleed: 3, marks: true },
  holes: { autoCount: true, count: 8, pitch: 25.4, edge: 6, head: 6, slot: 3, wire: '3:1' }
};

export const PRESETS = {
  'Klassisch liniert': { d: 'Linien im Abstand 7 mm, Trennlinie unter dem Kopf', v: { pattern: { type: 'lined', spacing: 7, color: '#b9c2cc', weight: 0.2, marginLine: false }, band: { pos: 'none', width: 4 }, header: { align: 'left', rule: true } } },
  'Punktraster': { d: 'Punkte im 5-mm-Raster, Farbkante an der Lochung', v: { pattern: { type: 'dots', spacing: 5, color: '#9aa4ae', dot: 0.5 }, band: { pos: 'binding', width: 4 }, header: { align: 'left', rule: false } } },
  'Kariert': { d: '5-mm-Karos', v: { pattern: { type: 'grid', spacing: 5, color: '#c9d1da', weight: 0.15 }, band: { pos: 'none', width: 4 }, header: { align: 'left', rule: true } } },
  'To-do': { d: 'Zeilen mit Kästchen, Farbkante außen', v: { pattern: { type: 'todo', spacing: 8, color: '#b9c2cc', weight: 0.2 }, band: { pos: 'outer', width: 3 }, header: { align: 'left', rule: true } } },
  'Cornell': { d: 'Stichwortspalte, Notizen, Zusammenfassung unten', v: { pattern: { type: 'cornell', spacing: 7, color: '#b9c2cc', weight: 0.2 }, band: { pos: 'none', width: 4 }, header: { align: 'left', rule: true } } },
  'Meeting': { d: 'Thema, Teilnehmer, Ziel, Notizen und nächste Schritte', v: { pattern: { type: 'meeting', spacing: 7, color: '#b9c2cc', weight: 0.2 }, band: { pos: 'top', width: 5 }, header: { align: 'left', rule: true } } },
  'Bullet Journal: Tag': { d: 'Punktraster mit Legende der Zeichen (Aufgabe, erledigt, verschoben, Termin, Notiz)', v: { pattern: { type: 'bujo-daily', spacing: 5, color: '#9aa4ae', dot: 0.5 }, band: { pos: 'none', width: 4 }, header: { align: 'left', rule: false, dateLabel: 'Datum' } } },
  'Bullet Journal: Woche': { d: 'Sieben Tagesfelder mit Punktraster', v: { pattern: { type: 'bujo-week', spacing: 5, color: '#9aa4ae', dot: 0.5 }, band: { pos: 'none', width: 4 }, header: { align: 'left', rule: false, dateLabel: 'Woche' } } },
  'Bullet Journal: Monat': { d: 'Monatsübersicht mit Tagen 1 bis 31 und Aufgabenfeld', v: { pattern: { type: 'bujo-month', spacing: 5, color: '#b9c2cc', weight: 0.15, dot: 0.5 }, band: { pos: 'none', width: 4 }, header: { align: 'left', rule: false, dateLabel: 'Monat' } } },
  'Bullet Journal: Habit-Tracker': { d: 'Gewohnheiten über einen Monat abhaken', v: { pattern: { type: 'bujo-habits', spacing: 6, color: '#c9d1da', weight: 0.15 }, band: { pos: 'none', width: 4 }, header: { align: 'left', rule: false, dateLabel: 'Monat' } } },
  'Bullet Journal: Future Log': { d: 'Sechs Monatsfelder für die Jahresplanung', v: { pattern: { type: 'bujo-future', spacing: 5, color: '#9aa4ae', dot: 0.5 }, band: { pos: 'none', width: 4 }, header: { align: 'left', rule: false, dateLabel: '' } } },
  'Leer mit Logo': { d: 'Blanko mit Logo als Wasserzeichen', v: { pattern: { type: 'blank' }, watermark: { on: true, opacity: 0.06, size: 60 }, band: { pos: 'none', width: 4 }, header: { rule: false } } }
};

/* Bindungsarten: freier Rand an der Bindekante, Rückseite gespiegelt, Name */
export const BINDINGS = {
  atoma: { name: 'Atoma und Discbound (Pilzschnitte)', zone: 13, back: true },
  wire: { name: 'Spiralbindung (Wire-O)', zone: 12, back: true },
  iso2: { name: 'Abheftlochung 2-fach', zone: 20, back: true },
  iso4: { name: 'Abheftlochung 4-fach', zone: 20, back: true },
  glue: { name: 'Abreißblock (oben verleimt)', zone: 7, back: false },
  none: { name: 'Lose Blätter, ohne Bindung', zone: 0, back: false }
};

export const ENUMS = {
  format: ['A4', 'A5', 'A6', 'A7', 'DL', 'Q100', 'custom'],
  bind: ['atoma', 'wire', 'iso2', 'iso4', 'glue', 'none'],
  'holes.wire': ['3:1', '2:1'],
  orientation: ['portrait', 'landscape'],
  binding: ['left', 'top'],
  'pattern.type': ['lined', 'grid', 'dots', 'todo', 'cornell', 'cornell-dots', 'meeting', 'bujo-daily', 'bujo-week', 'bujo-month', 'bujo-habits', 'bujo-future', 'cover', 'blank'],
  'header.font': ['sans', 'serif', 'mono', 'brand'],
  'header.align': ['left', 'center', 'right'],
  'header.logoPos': ['left', 'center', 'right'],
  'header.datePos': ['right', 'center', 'none'],
  'header.coverAlign': ['left', 'center', 'right'],
  'footer.align': ['left', 'center', 'right'],
  'band.pos': ['none', 'binding', 'outer', 'top']
};

const NUMS = {
  customW: [30, 420], customH: [30, 420], holeZone: [0, 40], margin: [0, 40],
  'pattern.spacing': [2, 30], 'pattern.weight': [0.05, 2], 'pattern.dot': [0.1, 3], 'pattern.marginPos': [0, 100],
  'header.height': [6, 80], 'header.titleSize': [4, 60], 'header.subSize': [4, 40], 'header.logoW': [5, 150], 'header.logoH': [4, 40], 'header.coverY': [8, 92],
  'footer.size': [4, 30], 'band.width': [0, 40], 'watermark.opacity': [0, 1], 'watermark.size': [5, 100],
  'print.bleed': [0, 10], 'holes.count': [1, 40], 'holes.pitch': [3, 60], 'holes.edge': [1, 30], 'holes.head': [1, 20], 'holes.slot': [0.5, 15]
};
const STRS = { name: 80, 'header.title': 120, 'header.subtitle': 160, 'header.dateLabel': 30, 'footer.text': 160 };
const COLORS = ['pattern.color', 'pattern.marginColor', 'header.color', 'footer.color', 'accent', 'bg'];
const BOOLS = ['header.textWithLogo', 'header.useLogo', 'pattern.marginLine', 'header.on', 'header.bold', 'header.rule', 'watermark.on', 'back.on', 'back.footer', 'print.marks', 'holes.autoCount'];

export function clone(o) { return JSON.parse(JSON.stringify(o)); }

export function merge(base, over) {
  const out = clone(base);
  if (!over || typeof over !== 'object') return out;
  for (const k of Object.keys(over)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    const v = over[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && base && base[k] && typeof base[k] === 'object') out[k] = merge(base[k], v);
    else out[k] = v;
  }
  return out;
}

const getP = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const setP = (o, p, v) => { const ks = p.split('.'); let t = o; for (let i = 0; i < ks.length - 1; i++) t = t[ks[i]]; t[ks[ks.length - 1]] = v; };

/* Beliebige Eingabe in ein gültiges Design überführen. Unbekanntes fällt auf Standardwerte zurück.
   Gibt {design, warnings} zurück. */
export function sanitize(input, base) {
  const warnings = [];
  const B = base || DEFAULTS;
  const d = merge(B, input && typeof input === 'object' ? input : {});
  const out = clone(B);
  out.v = 1;
  for (const [p, allowed] of Object.entries(ENUMS)) {
    const v = getP(d, p);
    if (allowed.includes(v)) setP(out, p, v);
    else if (!allowed.includes(getP(out, p))) setP(out, p, getP(DEFAULTS, p));
    if (!allowed.includes(v) && v !== getP(B, p)) warnings.push(`${p}: "${v}" ist nicht erlaubt (${allowed.join(', ')}), Standard verwendet`);
  }
  for (const [p, [lo, hi]] of Object.entries(NUMS)) {
    const v = Number(getP(d, p));
    if (Number.isFinite(v)) setP(out, p, Math.min(hi, Math.max(lo, v)));
    else { setP(out, p, getP(DEFAULTS, p)); warnings.push(`${p}: keine Zahl, Standard verwendet`); }
  }
  for (const [p, max] of Object.entries(STRS)) {
    const v = getP(d, p);
    if (v == null) setP(out, p, '');
    else setP(out, p, String(v).replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, max));
  }
  for (const p of COLORS) {
    const v = String(getP(d, p) || '');
    if (/^#[0-9a-fA-F]{6}$/.test(v)) setP(out, p, v.toLowerCase());
    else if (/^#[0-9a-fA-F]{3}$/.test(v)) setP(out, p, ('#' + v.slice(1).split('').map(c => c + c).join('')).toLowerCase());
    else { setP(out, p, getP(DEFAULTS, p)); warnings.push(`${p}: "${v}" ist keine Farbe im Format #rrggbb, Standard verwendet`); }
  }
  for (const p of BOOLS) setP(out, p, !!getP(d, p));
  // Block aus Bausteinen: jede Seite mit eigener Lineatur und Anzahl
  const srcPages = Array.isArray(input && input.pages) ? input.pages.slice(0, 12) : [];
  out.pages = srcPages.map(pg => sanitizePage(pg, out.pattern, warnings)).filter(Boolean);
  if (!out.pages.length) out.pages = [{ name: '', count: 50, header: true, pattern: clone(out.pattern) }];
  out.brandFont = d.brandFont && /^[A-Za-z0-9 ]{2,50}$/.test(d.brandFont.family || '') ? { family: d.brandFont.family, category: ['sans', 'serif', 'mono'].includes(d.brandFont.category) ? d.brandFont.category : 'sans' } : null;
  if (out.header.font === 'brand' && !out.brandFont) out.header.font = 'sans';
  out.decor = cleanDecor(d.decor);
  const rf = d.ref;
  out.ref = rf && typeof rf.site === 'string' && /^[a-z0-9.-]+\.[a-z]{2,}(\/[^\s]*)?$/i.test(rf.site.replace(/^https?:\/\//, '')) && rf.site.length < 200
    ? { site: rf.site.replace(/^https?:\/\//, '').slice(0, 200), logo: typeof rf.logo === 'string' ? rf.logo.slice(0, 600) : '', decor: Number.isInteger(rf.decor) ? Math.max(-1, Math.min(5, rf.decor)) : -1, decorPos: rf.decorPos === 'bottom' ? 'bottom' : 'top', recolor: typeof rf.recolor === 'string' && /^#[0-9a-f]{6}$/i.test(rf.recolor) ? rf.recolor : '' } : null;
  out.recipe = typeof d.recipe === 'string' && /^[a-z-]{1,20}$/.test(d.recipe) ? d.recipe : '';
  out.logo = null;
  const lg = d.logo;
  if (lg && typeof lg.src === 'string' && /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(lg.src) && lg.src.length < 12e6 && +lg.w > 0 && +lg.h > 0) {
    out.logo = { src: lg.src, w: +lg.w, h: +lg.h };
  } else if (lg) warnings.push('logo: ungültig, entfernt');
  return { design: out, warnings };
}

/* Motiv (Hintergrundgrafik) prüfen: nur Data-URLs von Bildern */
function cleanDecor(dc) {
  return dc && typeof dc.src === 'string' && /^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(dc.src) && +dc.w > 0 && +dc.h > 0
    ? { src: dc.src, w: +dc.w, h: +dc.h, opacity: Math.min(1, Math.max(0.05, +dc.opacity || 0.22)), pos: ['top', 'bottom', 'corner', 'full'].includes(dc.pos) ? dc.pos : 'top' } : null;
}
const PAT_NUMS = { spacing: [2, 30], weight: [0.05, 2], dot: [0.1, 3], marginPos: [0, 100] };
function sanitizePage(pg, basePattern, warnings) {
  if (!pg || typeof pg !== 'object') return null;
  const pat = merge(basePattern, pg.pattern || {});
  const o = { name: String(pg.name || '').replace(/[\u0000-\u001f]/g, ' ').slice(0, 40), count: Math.round(Math.min(500, Math.max(1, Number(pg.count) || 1))), header: pg.header !== false, pattern: {} };
  o.pattern.type = ENUMS['pattern.type'].includes(pat.type) ? pat.type : (warnings.push(`pages: Muster "${pat.type}" unbekannt`), 'lined');
  for (const [k, [lo, hi]] of Object.entries(PAT_NUMS)) { const v = Number(pat[k]); o.pattern[k] = Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : DEFAULTS.pattern[k]; }
  for (const k of ['color', 'marginColor']) o.pattern[k] = /^#[0-9a-fA-F]{6}$/.test(String(pat[k])) ? String(pat[k]).toLowerCase() : DEFAULTS.pattern[k];
  o.pattern.marginLine = !!pat.marginLine;
  const FILLS = ['lines', 'dots', 'grid', 'none'];
  if (FILLS.includes(pat.top)) o.pattern.top = pat.top;
  if (FILLS.includes(pat.bottom)) o.pattern.bottom = pat.bottom;
  if (pat.fit) o.pattern.fit = true;
  // eigene Einstellungen je Seitenart: Kopf und Hintergrund (leer = wie der Block)
  o.head = ['logo', 'both', 'text', 'none'].includes(pg.head) ? pg.head : '';
  o.decor = cleanDecor(pg.decor);
  o.decorMode = pg.decorMode === 'none' ? 'none' : pg.decorMode === 'own' && o.decor ? 'own' : '';
  o.date = ['right', 'center', 'off'].includes(pg.date) ? pg.date : '';
  o.footer = pg.footer === 'off' ? 'off' : '';
  o.rule = ['on', 'off'].includes(pg.rule) ? pg.rule : '';
  o.title = typeof pg.title === 'string' ? pg.title.replace(/[\u0000-\u001f]/g, ' ').slice(0, 120) : '';
  if (o.decorMode !== 'own') o.decor = null;
  return o;
}

/* Design für einen Baustein: gemeinsame Marke, eigene Lineatur */
export function pageDesign(st, i) {
  const pg = st.pages && st.pages[i];
  if (!pg) return st;
  const header = Object.assign({}, st.header, { on: st.header.on && pg.header });
  if (pg.head === 'none') header.on = false;
  else if (pg.head) { header.useLogo = pg.head !== 'text'; header.textWithLogo = pg.head === 'both'; }
  if (pg.date === 'off') header.datePos = 'none';
  else if (pg.date) { header.datePos = pg.date; if (!header.dateLabel) header.dateLabel = 'Datum'; }
  if (pg.title) header.title = pg.title;
  if (pg.rule) header.rule = pg.rule === 'on';
  const decor = pg.decorMode === 'none' ? null : pg.decorMode === 'own' && pg.decor ? pg.decor : st.decor;
  const footer = pg.footer === 'off' ? Object.assign({}, st.footer, { text: '' }) : st.footer;
  return Object.assign({}, st, { pattern: pg.pattern, header, decor, footer });
}
/* Reihenfolge aller Blätter eines Blocks als Liste von Baustein-Indizes */
export function sheetList(st) {
  const out = [];
  (st.pages || []).forEach((pg, i) => { for (let k = 0; k < pg.count; k++) out.push(i); });
  return out;
}
export const PATTERN_NAMES = { lined: 'Liniert', grid: 'Kariert', dots: 'Punktraster', todo: 'To-do', cornell: 'Cornell', 'cornell-dots': 'Cornell mit Punktraster', meeting: 'Besprechung', 'bujo-daily': 'Bullet Journal: Tag', 'bujo-week': 'Bullet Journal: Woche', 'bujo-month': 'Bullet Journal: Monat', 'bujo-habits': 'Habit-Tracker', 'bujo-future': 'Future Log', cover: 'Deckblatt', blank: 'Blanko' };

/* ---------- Geometrie ---------- */
export function pageSize(st) {
  let [w, h] = st.format === 'custom' ? [+st.customW || 100, +st.customH || 150] : FORMATS[st.format];
  if (st.orientation === 'landscape') [w, h] = [Math.max(w, h), Math.min(w, h)];
  else [w, h] = [Math.min(w, h), Math.max(w, h)];
  return { W: w, H: h };
}
export function bindEdge(st, s) {
  if (st.binding === 'top') return 'top';
  return s === 'back' ? 'right' : 'left';
}
export function holeCount(st) {
  const { W, H } = pageSize(st);
  const L = st.binding === 'top' ? W : H;
  const b = st.bind || 'atoma';
  if (b === 'wire') return Math.max(2, Math.floor((L - 12) / wirePitch(st)) + 1);
  if (b === 'iso2') return 2;
  if (b === 'iso4') return L >= 250 ? 4 : 2;
  if (b !== 'atoma') return 0;
  if (!st.holes.autoCount) return Math.max(1, Math.round(st.holes.count));
  return Math.max(2, Math.floor((L - 22) / (+st.holes.pitch || 25.4)) + 1);  // abgeglichen mit Atoma: A4 11, A5 8, A7 oben 3
}
const wirePitch = st => (st.holes.wire === '2:1' ? 12.7 : 8.467);

/* ---------- Textmessung ohne DOM: Breiten der PDF-Standardschrift Helvetica (1/1000 em) ---------- */
const HELV = ' 278!278"355#556$556%889&667\'191(333)333*389+584,278-333.278/278:278;278<584=584>584?556@1015A667B667C722D722E667F611G778H722I278J500K667L556M833N722O778P667Q778R722S667T611U722V667W944X667Y667Z611[278\\278]278^469_556`333a556b556c500d556e556f278g556h556i222j222k500l222m833n556o556p556q556r333s500t278u556v500w722x500y500z500{334|260}334~584';
const HELVB = ' 278!333"474#556$556%889&722\'238(333)333*389+584,278-333.278/278:333;333<584=584>584?611@975A722B722C722D722E667F611G778H722I278J556K722L611M833N722O778P667Q778R722S667T611U722V667W944X667Y667Z611[333\\278]333^584_556`333a556b611c556d611e556f333g611h611i278j278k556l278m889n611o611p611q611r389s556t333u611v556w778x556y556z500{389|280}389~584';
function table(s) {
  const t = {};
  for (let i = 0; i < s.length;) { const ch = s[i]; let j = i + 1; while (j < s.length && /[0-9]/.test(s[j])) j++; t[ch] = +s.slice(i + 1, j); i = j; }
  for (let c = 48; c <= 57; c++) t[String.fromCharCode(c)] = 556;
  return t;
}
const TBL = { sans: table(HELV), 'sans-b': table(HELVB) };
const BASE = { 'ä': 'a', 'ö': 'o', 'ü': 'u', 'Ä': 'A', 'Ö': 'O', 'Ü': 'U', 'é': 'e', 'è': 'e', 'á': 'a', 'à': 'a', 'ç': 'c', 'ñ': 'n', 'ß': 'B', '€': '$', '–': '-', '„': '"', '“': '"', '…': '%' };
export function afmWidth(s, sizePt, font) {
  const bold = font.endsWith('-b'), fam = font.replace('-b', '');
  if (fam === 'mono') return [...s].length * 600 / 1000 * sizePt * MM;
  const t = TBL[bold ? 'sans-b' : 'sans'];
  let w = 0;
  for (const ch of s) w += t[ch] || t[BASE[ch]] || 556;
  if (fam === 'serif') w *= 0.9;
  return w / 1000 * sizePt * MM;
}

function fitText(measure, s, sizePt, font, maxW) {
  if (measure(s, sizePt, font) <= maxW) return s;
  let t = s;
  while (t.length > 1 && measure(t + '…', sizePt, font) > maxW) t = t.slice(0, -1);
  return t + '…';
}

/* ---------- Szene ---------- */
export function buildScene(st, s, bleed, measure) {
  measure = measure || afmWidth;
  if (st.logo && st.header && st.header.useLogo === false) st = Object.assign({}, st, { logo: null });
  const { W, H } = pageSize(st);
  const out = [];
  const edge = bindEdge(st, s);
  const hz = +st.holeZone, m = +st.margin;
  const p = st.pattern;
  const lc = p.color, lw = +p.weight || 0.2;

  if (st.bg && st.bg.toLowerCase() !== '#ffffff') out.push({ t: 'rect', x: -bleed, y: -bleed, w: W + 2 * bleed, h: H + 2 * bleed, fill: st.bg });

  // dezente Hintergrundgrafik über die ganze Breite, nur auf der Vorderseite
  if (st.decor && s === 'front') {
    const ar = st.decor.w / st.decor.h, pos = st.decor.pos;
    if (pos === 'full') {                                   // ganze Seite, füllend und mittig
      const dw = W + 2 * bleed, dh = H + 2 * bleed;
      const [fw, fh] = dw / dh > ar ? [dw, dw / ar] : [dh * ar, dh];
      out.push({ t: 'image', key: 'decor', src: st.decor.src, x: -bleed + (dw - fw) / 2, y: -bleed + (dh - fh) / 2, w: fw, h: fh, alpha: st.decor.opacity });
    } else if (pos === 'corner') {                          // kleines Motiv unten rechts, weg von der Bindung
      let cw = W * 0.42, ch = cw / ar;
      if (ch > H * 0.32) { ch = H * 0.32; cw = ch * ar; }
      out.push({ t: 'image', key: 'decor', src: st.decor.src, x: W - 7 - cw, y: H - 9 - ch, w: cw, h: ch, alpha: st.decor.opacity });
    } else {
      const dw = W + 2 * bleed, dh = Math.min(dw / ar, H * 0.4);
      const dwf = dh * ar;
      out.push({ t: 'image', key: 'decor', src: st.decor.src, x: -bleed + (dw - dwf) / 2, y: pos === 'bottom' ? H + bleed - dh : -bleed, w: dwf, h: dh, alpha: st.decor.opacity });
    }
  }
  const bw = +st.band.width;
  let bandPos = null;
  if (st.band.pos !== 'none' && bw > 0) {
    bandPos = st.band.pos;
    if (bandPos === 'binding') bandPos = edge; else if (bandPos === 'outer') bandPos = { left: 'right', right: 'left', top: 'bottom' }[edge];
    const r = {
      left: [-bleed, -bleed, bw + bleed, H + 2 * bleed], right: [W - bw, -bleed, bw + bleed, H + 2 * bleed],
      top: [-bleed, -bleed, W + 2 * bleed, bw + bleed], bottom: [-bleed, H - bw, W + 2 * bleed, bw + bleed]
    }[bandPos];
    out.push({ t: 'rect', x: r[0], y: r[1], w: r[2], h: r[3], fill: st.accent });
  }

  let x0 = m, x1 = W - m, y0 = m, y1 = H - m;
  if (edge === 'left') x0 = Math.max(m, hz);
  if (edge === 'right') x1 = W - Math.max(m, hz);
  if (edge === 'top') y0 = Math.max(m, hz);
  if (bandPos === 'left') x0 = Math.max(x0, bw + 3);
  if (bandPos === 'right') x1 = Math.min(x1, W - bw - 3);
  if (bandPos === 'top') y0 = Math.max(y0, bw + 3);
  if (bandPos === 'bottom') y1 = Math.min(y1, H - bw - 3);
  const cw = x1 - x0;

  const h = st.header;
  let top = y0;
  const isCover = p.type === 'cover';
  if (isCover && s === 'front') {
    // Deckblatt: Höhe (coverY in % der Fläche) und Ausrichtung frei wählbar, Bild und Text wandern gemeinsam
    const midY = y0 + (y1 - y0) * (+h.coverY || 40) / 100, al = h.coverAlign || 'center';
    const ax = w => al === 'left' ? x0 : al === 'right' ? x1 - w : x0 + (cw - w) / 2;
    if (st.logo && st.logo.src) {
      let lw2 = cw * 0.55, lh2 = lw2 * st.logo.h / st.logo.w;
      if (lh2 > (y1 - y0) * 0.3) { lh2 = (y1 - y0) * 0.3; lw2 = lh2 * st.logo.w / st.logo.h; }
      out.push({ t: 'image', key: 'logo', src: st.logo.src, x: ax(lw2), y: Math.max(y0, midY - lh2), w: lw2, h: lh2 });
    }
    const tf = h.font + (h.bold ? '-b' : '');
    let by = midY + 14;
    for (const [txt, size, font] of [[h.title, +h.titleSize * 1.6, tf], [h.subtitle, +h.subSize * 1.5, h.font]]) {
      if (!txt || (st.logo && st.logo.src && !h.textWithLogo)) continue;
      const t2 = fitText(measure, txt, size, font, cw);
      out.push({ t: 'text', s: t2, x: ax(measure(t2, size, font)), y: by, size, font, c: h.color });
      by += size * MM * 1.6;
    }
    const lw = cw * 0.2;
    out.push({ t: 'line', x1: ax(lw), y1: by + 2, x2: ax(lw) + lw, y2: by + 2, c: st.accent, w: 0.5 });
  }
  if (s === 'front' && h.on && !isCover) {
    // Kopf: Höhe ergibt sich aus Logo und Text, Logo in fester Größe (logoH in mm)
    const tf = h.font + (h.bold ? '-b' : '');
    const sf = h.font;
    const hasLogo = st.logo && st.logo.src;
    const center = h.logoPos === 'center';
    const dateOn = !!h.dateLabel && h.align !== 'right' && h.datePos !== 'none';
    const dateMid = center && h.datePos === 'center';
    const ds = 7, lab = (h.dateLabel || '') + ':', dateW = dateOn ? measure(lab, ds, 'sans') + 2 + 26 : 0;
    // Logo in gewünschter Höhe; passt es nicht neben das Datumsfeld, rutscht das Datum in eine eigene Zeile
    let lw2 = 0, lh2 = 0, dateBelow = false;
    if (hasLogo) {
      lh2 = +h.logoH || 12; lw2 = lh2 * st.logo.w / st.logo.h;
      let avail = center ? cw * 0.9 : cw - (dateOn ? dateW + 4 : 0);
      if (!center && dateOn && lw2 > avail) { dateBelow = true; avail = cw * 0.9; }
      if (lw2 > avail) { lw2 = avail; lh2 = lw2 * st.logo.h / st.logo.w; }
    }
    let textCol = center ? cw : Math.max(10, cw - (hasLogo ? lw2 + 4 : 0) - (dateOn && !dateBelow ? dateW + 4 : 0));
    // Text passt nicht neben das Logo: eigene Zeile unter dem Logo statt kürzen
    let textBelow = false;
    if (hasLogo && !center && h.textWithLogo && h.title && measure(h.title, +h.titleSize, h.font + (h.bold ? '-b' : '')) > textCol) {
      textBelow = true; dateBelow = false; textCol = cw - (dateOn ? dateW + 4 : 0);
    }
    const lines = [];
    // Logo oder Text: mit Logo kein Text, außer ausdrücklich gewünscht (Experten-Editor)
    const showText = !hasLogo || h.textWithLogo;
    if (showText && h.title) lines.push({ s: fitText(measure, h.title, +h.titleSize, tf, textCol), size: +h.titleSize, font: tf });
    if (showText && h.subtitle) lines.push({ s: fitText(measure, h.subtitle, +h.subSize, sf, textCol), size: +h.subSize, font: sf });
    const textH = lines.reduce((a, l) => a + l.size * MM * 1.15, 0);
    const hh = center ? Math.max(8, 2 + lh2 + (lh2 && textH ? 2.5 : 0) + textH + (dateOn ? 6 : 0) + 3.5)
             : textBelow ? lh2 + 2 + Math.max(textH, dateOn ? 6 : 0) + 4
                         : Math.max(lh2, textH, dateOn ? 7 : 0, 6) + 4 + (dateBelow ? 7 : 0);
    let tx0 = x0, tx1 = x1;
    if (hasLogo) {
      const ly = center ? y0 + 2 : dateBelow || textBelow ? y0 + 1 : y0 + (hh - 1 - lh2) / 2;
      const lx = center ? x0 + (cw - lw2) / 2 : h.logoPos === 'right' ? x1 - lw2 : x0;
      out.push({ t: 'image', key: 'logo', src: st.logo.src, x: lx, y: ly, w: lw2, h: lh2 });
      if (!center && !textBelow) { if (h.logoPos === 'right') tx1 = lx - 4; else tx0 = lx + lw2 + 4; }
    }
    if (dateOn) {
      const dxEnd = dateMid ? x0 + (cw + dateW) / 2 : h.logoPos === 'right' && hasLogo && !center ? tx1 : x1;
      const byD = y0 + hh - 3;
      out.push({ t: 'text', s: lab, x: dxEnd - dateW, y: byD, size: ds, font: 'sans', c: h.color });
      out.push({ t: 'line', x1: dxEnd - 26, y1: byD + 0.6, x2: dxEnd, y2: byD + 0.6, c: lc, w: 0.2 });
      if (!center && !dateBelow) tx1 = Math.min(tx1, dxEnd - dateW - 4);
    }
    let by = center ? y0 + 2 + lh2 + (lh2 ? 2.5 : 0) : textBelow ? y0 + 1 + lh2 + 2 : y0 + ((dateBelow ? hh - 7 : hh) - 1 - textH) / 2;
    for (const l of lines) {
      by += l.size * MM * 0.95;
      const w = measure(l.s, l.size, l.font);
      let x = tx0;
      if (center || h.align === 'center') x = x0 + (cw - w) / 2;
      else if (h.align === 'right' || (textBelow && h.logoPos === 'right')) x = (textBelow ? x1 - (dateOn ? dateW + 4 : 0) : tx1) - w;
      out.push({ t: 'text', s: l.s, x, y: by, size: l.size, font: l.font, c: h.color });
      by += l.size * MM * 0.2;
    }
    if (h.rule) out.push({ t: 'line', x1: x0, y1: y0 + hh, x2: x1, y2: y0 + hh, c: st.accent, w: 0.35 });
    top = y0 + hh + 3;
  }

  let bottom = y1;
  const f = st.footer;
  if (f.text && (s === 'front' || st.back.footer)) {
    const fs = +f.size;
    const txt = fitText(measure, f.text, fs, 'sans', cw);
    const w = measure(txt, fs, 'sans');
    const x = f.align === 'left' ? x0 : f.align === 'right' ? x1 - w : x0 + (cw - w) / 2;
    out.push({ t: 'text', s: txt, x, y: y1 - 0.5, size: fs, font: 'sans', c: f.color });
    bottom = y1 - fs * MM - 3;
  }

  if (st.watermark.on && st.logo && st.logo.src) {
    const ww = cw * (+st.watermark.size / 100);
    const wh = ww * st.logo.h / st.logo.w;
    const ah = bottom - top;
    const sc = wh > ah * 0.8 ? (ah * 0.8) / wh : 1;
    out.push({ t: 'image', key: 'logo', src: st.logo.src, x: x0 + (cw - ww * sc) / 2, y: top + (ah - wh * sc) / 2, w: ww * sc, h: wh * sc, alpha: +st.watermark.opacity });
  }

  const sp = Math.max(2, +p.spacing || 7);
  const ah = bottom - top;
  const hLines = (fromX, toX, yA, yB) => {
    const ys = [];
    for (let y = yA + sp; y <= yB + 0.01; y += sp) ys.push(y);
    ys.forEach(y => out.push({ t: 'line', x1: fromX, y1: y, x2: toX, y2: y, c: lc, w: lw }));
    return ys;
  };
  const dotR = Math.max(0.1, (+p.dot || 0.5) / 2);
  const fillArea = (kind, bx, by, bw, bh) => {
    if (bw <= 0 || bh <= 0 || kind === 'none') return;
    if (kind === 'dots') return dotsIn(bx, by, bw, bh);
    if (kind === 'grid') {
      for (let x = bx; x <= bx + bw + 0.01; x += sp) out.push({ t: 'line', x1: x, y1: by, x2: x, y2: by + bh, c: lc, w: lw });
      for (let y = by; y <= by + bh + 0.01; y += sp) out.push({ t: 'line', x1: bx, y1: y, x2: bx + bw, y2: y, c: lc, w: lw });
      return;
    }
    hLines(bx, bx + bw, by, by + bh);
  };
  const dotsIn = (bx, by, bw, bh) => {
    if (bw <= 0 || bh <= 0) return;
    const nx = Math.floor(bw / sp), ny = Math.floor(bh / sp);
    const gx = bx + (bw - nx * sp) / 2, gy = by + (bh - ny * sp) / 2;
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) out.push({ t: 'circle', cx: gx + i * sp, cy: gy + j * sp, r: dotR, fill: lc });
  };
  const symbol = (sym, cx, cy, c) => {
    const k = 1.1, w = 0.3;
    if (sym === 'dot') out.push({ t: 'circle', cx, cy, r: 0.7, fill: c });
    if (sym === 'cross') { out.push({ t: 'line', x1: cx - k, y1: cy - k, x2: cx + k, y2: cy + k, c, w }); out.push({ t: 'line', x1: cx - k, y1: cy + k, x2: cx + k, y2: cy - k, c, w }); }
    if (sym === 'gt') { out.push({ t: 'line', x1: cx - k, y1: cy - k, x2: cx + k, y2: cy, c, w }); out.push({ t: 'line', x1: cx + k, y1: cy, x2: cx - k, y2: cy + k, c, w }); }
    if (sym === 'lt') { out.push({ t: 'line', x1: cx + k, y1: cy - k, x2: cx - k, y2: cy, c, w }); out.push({ t: 'line', x1: cx - k, y1: cy, x2: cx + k, y2: cy + k, c, w }); }
    if (sym === 'ring') out.push({ t: 'circle', cx, cy, r: 1, stroke: c, sw: w });
    if (sym === 'dash') out.push({ t: 'line', x1: cx - k, y1: cy, x2: cx + k, y2: cy, c, w });
  };
  switch (p.type) {
    case 'lined': hLines(x0, x1, top, bottom); break;
    case 'grid': {
      const nx = Math.floor(cw / sp), ny = Math.floor(ah / sp);
      const gx = x0 + (cw - nx * sp) / 2, gy = top + (ah - ny * sp) / 2;
      for (let i = 0; i <= nx; i++) out.push({ t: 'line', x1: gx + i * sp, y1: gy, x2: gx + i * sp, y2: gy + ny * sp, c: lc, w: lw });
      for (let j = 0; j <= ny; j++) out.push({ t: 'line', x1: gx, y1: gy + j * sp, x2: gx + nx * sp, y2: gy + j * sp, c: lc, w: lw });
      break;
    }
    case 'dots': {
      const nx = Math.floor(cw / sp), ny = Math.floor(ah / sp);
      const gx = x0 + (cw - nx * sp) / 2, gy = top + (ah - ny * sp) / 2;
      const r = Math.max(0.1, (+p.dot || 0.5) / 2);
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) out.push({ t: 'circle', cx: gx + i * sp, cy: gy + j * sp, r, fill: lc });
      break;
    }
    case 'todo': {
      const box = Math.min(sp * 0.55, 4.2);
      hLines(x0 + box + 2.5, x1, top, bottom).forEach(y => {
        out.push({ t: 'rect', x: x0, y: y - sp / 2 - box / 2 - 0.4, w: box, h: box, stroke: st.accent, sw: 0.25 });
      });
      break;
    }
    case 'cornell':
    case 'cornell-dots': {
      const sumH = Math.max(ah * 0.2, sp * 3);
      const cueX = edge === 'right' ? x1 - cw * 0.28 : x0 + cw * 0.28;
      const ySum = bottom - sumH;
      // Bereiche frei füllbar: oben Notizen und Stichworte, unten Zusammenfassung
      const dotsType = p.type === 'cornell-dots';
      const fTop = p.top || (dotsType ? 'dots' : 'lines'), fBot = p.bottom || (dotsType ? 'dots' : 'none');
      if (fTop === 'dots' || fTop === 'grid') fillArea(fTop, x0, top, cw, ySum - top - 2); else fillArea(fTop, x0, top, cw, ySum - top);
      fillArea(fBot, x0, ySum + 6, cw, bottom - ySum - 6);
      out.push({ t: 'line', x1: cueX, y1: top, x2: cueX, y2: ySum, c: st.accent, w: 0.3 });
      out.push({ t: 'line', x1: x0, y1: ySum, x2: x1, y2: ySum, c: st.accent, w: 0.3 });
      out.push({ t: 'text', s: 'Zusammenfassung', x: x0, y: ySum + 4, size: 6.5, font: 'sans', c: st.accent });
      break;
    }
    case 'meeting': {
      let y = top;
      ['Thema', 'Teilnehmer', 'Ziel'].forEach(l => {
        y += sp;
        out.push({ t: 'text', s: l, x: x0, y: y - 1.2, size: 6.5, font: 'sans', c: st.accent });
        out.push({ t: 'line', x1: x0 + 20, y1: y, x2: x1, y2: y, c: lc, w: lw });
      });
      y += sp * 0.6;
      out.push({ t: 'line', x1: x0, y1: y, x2: x1, y2: y, c: st.accent, w: 0.3 });
      const actH = Math.max(sp * 4, ah * 0.25);
      const yAct = bottom - actH;
      hLines(x0, x1, y, yAct - sp * 0.4);
      out.push({ t: 'line', x1: x0, y1: yAct, x2: x1, y2: yAct, c: st.accent, w: 0.3 });
      out.push({ t: 'text', s: 'Nächste Schritte', x: x0, y: yAct + 4, size: 6.5, font: 'sans', c: st.accent });
      const box = Math.min(sp * 0.5, 3.6);
      for (let yy = yAct + 5 + sp; yy <= bottom + 0.01; yy += sp) {
        out.push({ t: 'rect', x: x0, y: yy - sp / 2 - box / 2 - 0.4, w: box, h: box, stroke: st.accent, sw: 0.25 });
        out.push({ t: 'line', x1: x0 + box + 2.5, y1: yy, x2: x1, y2: yy, c: lc, w: lw });
      }
      break;
    }

    case 'bujo-daily': {
      const legH = 13;
      dotsIn(x0, top, cw, ah - legH - 2);
      const ly = bottom - legH;
      out.push({ t: 'line', x1: x0, y1: ly, x2: x1, y2: ly, c: lc, w: 0.15 });
      const keys = [['dot', 'Aufgabe'], ['cross', 'Erledigt'], ['gt', 'Verschoben'], ['lt', 'Geplant'], ['ring', 'Termin'], ['dash', 'Notiz']];
      const cols = cw > 110 ? 6 : 3, colW = cw / cols;
      keys.forEach(([sym, label], i) => {
        const cx = x0 + (i % cols) * colW + 1.5, cy = ly + 4.5 + Math.floor(i / cols) * 5;
        symbol(sym, cx, cy, st.accent);
        out.push({ t: 'text', s: label, x: cx + 3, y: cy + 0.9, size: 6.5, font: 'sans', c: h.color });
      });
      break;
    }
    case 'bujo-week': {
      const days = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag', 'Notizen'];
      const twoCol = cw > 120;
      const rows = twoCol ? 4 : 7, colW = twoCol ? (cw - 4) / 2 : cw;
      const boxH = ah / rows;
      const list = twoCol ? days : days.slice(0, 7);
      list.forEach((d, i) => {
        const c = twoCol ? Math.floor(i / 4) : 0, r = twoCol ? i % 4 : i;
        const bx = x0 + c * (colW + 4), by = top + r * boxH;
        out.push({ t: 'line', x1: bx, y1: by, x2: bx + colW, y2: by, c: st.accent, w: 0.3 });
        out.push({ t: 'text', s: d, x: bx, y: by + 3.6, size: 7, font: 'sans-b', c: st.accent });
        dotsIn(bx, by + 5, colW, boxH - 6);
      });
      break;
    }
    case 'bujo-month': {
      const rowH = p.fit ? (ah - 1) / 31 : Math.min(sp, (ah - 1) / 31);
      const fs = Math.min(7, rowH * 0.62 / MM);
      const listW = Math.min(cw * 0.45, 60);
      const numW = 6, wdW = 6;
      for (let d = 1; d <= 31; d++) {
        const y = top + d * rowH;
        const ns = String(d), nw = measure(ns, fs, 'sans');
        out.push({ t: 'text', s: ns, x: x0 + numW - 1 - nw, y: y - rowH * 0.28, size: fs, font: 'sans', c: h.color });
        out.push({ t: 'line', x1: x0 + numW + wdW, y1: y, x2: x0 + listW, y2: y, c: lc, w: lw });
      }
      out.push({ t: 'line', x1: x0 + numW + wdW - 0.5, y1: top, x2: x0 + numW + wdW - 0.5, y2: top + 31 * rowH, c: st.accent, w: 0.3 });
      const rx = x0 + listW + 5;
      if (x1 - rx > 15) {
        out.push({ t: 'text', s: 'Aufgaben', x: rx, y: top + 3.6, size: 7, font: 'sans-b', c: st.accent });
        dotsIn(rx, top + 5, x1 - rx, ah - 5);
      }
      break;
    }
    case 'bujo-habits': {
      let days = 31;
      let nameW = cw * 0.3;
      let colW = (cw - nameW) / days;
      if (colW < 2.4) { days = 16; colW = (cw - nameW) / days; }
      const rowH = Math.max(4, sp);
      const hdr = 5;
      const fs = Math.min(5.5, colW * 0.75 / MM);
      for (let d = 1; d <= days; d++) {
        const ns = String(d), nw = measure(ns, fs, 'sans');
        out.push({ t: 'text', s: ns, x: x0 + nameW + (d - 0.5) * colW - nw / 2, y: top + hdr - 1.3, size: fs, font: 'sans', c: h.color });
      }
      out.push({ t: 'text', s: 'Gewohnheit', x: x0, y: top + hdr - 1.3, size: 6.5, font: 'sans-b', c: st.accent });
      const nRows = Math.floor((ah - hdr) / rowH);
      const gy0 = top + hdr, gy1 = gy0 + nRows * rowH;
      for (let r = 0; r <= nRows; r++) out.push({ t: 'line', x1: x0, y1: gy0 + r * rowH, x2: x1, y2: gy0 + r * rowH, c: r === 0 ? st.accent : lc, w: r === 0 ? 0.3 : lw });
      for (let d = 0; d <= days; d++) out.push({ t: 'line', x1: x0 + nameW + d * colW, y1: gy0, x2: x0 + nameW + d * colW, y2: gy1, c: lc, w: lw });
      if (days < 31) out.push({ t: 'text', s: 'Tage 1 bis 16, Rückseite für den Rest des Monats', x: x0, y: gy1 + 3.5, size: 5.5, font: 'sans', c: h.color });
      break;
    }
    case 'bujo-future': {
      const twoCol = cw > 95;
      const cols = twoCol ? 2 : 1, rows = twoCol ? 3 : 6;
      const gap = 4, bwid = (cw - gap * (cols - 1)) / cols, bh = (ah - gap * (rows - 1)) / rows;
      for (let i = 0; i < cols * rows; i++) {
        const c = i % cols, r = Math.floor(i / cols);
        const bx = x0 + c * (bwid + gap), by = top + r * (bh + gap);
        out.push({ t: 'rect', x: bx, y: by, w: bwid, h: bh, stroke: lc, sw: 0.2 });
        out.push({ t: 'text', s: 'Monat', x: bx + 2, y: by + 4, size: 6, font: 'sans', c: st.accent });
        out.push({ t: 'line', x1: bx + 11, y1: by + 4.4, x2: bx + Math.min(bwid - 2, 40), y2: by + 4.4, c: lc, w: 0.2 });
        dotsIn(bx + 1, by + 6.5, bwid - 2, bh - 7.5);
      }
      break;
    }
    default: break;
  }
  if (p.marginLine && ['lined', 'todo', 'grid'].includes(p.type)) {
    const mx = edge === 'right' ? x1 - +p.marginPos : x0 + +p.marginPos;
    out.push({ t: 'line', x1: mx, y1: top, x2: mx, y2: bottom, c: p.marginColor, w: 0.3 });
  }
  if (h.font === 'brand') out.forEach(it => { if (it.t === 'text') it.font = it.font.endsWith('-b') ? 'brand-b' : 'brand'; });
  return { W, H, items: out, edge, box: { x0, x1, y0, y1 } };
}

export function holeShapes(st, sc) {
  const n = holeCount(st), pitch = +st.holes.pitch, e = +st.holes.edge, r = +st.holes.head / 2, sw = +st.holes.slot;
  const L = sc.edge === 'top' ? sc.W : sc.H;
  const start = (L - (n - 1) * pitch) / 2;
  const list = [];
  for (let i = 0; i < n; i++) {
    const a = start + i * pitch;
    if (sc.edge === 'left') list.push({ cx: e, cy: a, slot: [0, a - sw / 2, e, sw] });
    if (sc.edge === 'right') list.push({ cx: sc.W - e, cy: a, slot: [sc.W - e, a - sw / 2, e, sw] });
    if (sc.edge === 'top') list.push({ cx: a, cy: e, slot: [a - sw / 2, 0, sw, e] });
  }
  return { r, list, n };
}

/* Atoma-Schnitt: schmaler Hals von der Kante, runder Kopf innen (Pilzform), als SVG-Pfad */
export function holePaths(st, sc) {
  const L = sc.edge === 'top' ? sc.W : sc.H;
  const P = (u, v) => sc.edge === 'left' ? [u, v] : sc.edge === 'right' ? [sc.W - u, v] : [v, u];
  const f = ([x, y]) => `${r3(x)} ${r3(y)}`;
  const n = holeCount(st);
  const b = st.bind || 'atoma';
  const out = [];
  const circle = (u, v, r) => { const [x, y] = P(u, v); out.push(`M${r3(x - r)} ${r3(y)} a${r3(r)} ${r3(r)} 0 1 0 ${r3(2 * r)} 0 a${r3(r)} ${r3(r)} 0 1 0 ${r3(-2 * r)} 0Z`); };
  const rect = (u0, v0, du, dv) => { const pts = [P(u0, v0), P(u0 + du, v0), P(u0 + du, v0 + dv), P(u0, v0 + dv)]; out.push('M' + pts.map(f).join(' L') + 'Z'); };
  if (b === 'atoma') {
    const pitch = +st.holes.pitch, e = +st.holes.edge, r = +st.holes.head / 2;
    const hs = Math.min(+st.holes.slot, r * 1.9) / 2;
    const start = (L - (n - 1) * pitch) / 2;
    const xj = e - Math.sqrt(Math.max(0, r * r - hs * hs));
    const sweep = sc.edge === 'left' ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const a = start + i * pitch;
      out.push(`M${f(P(0, a - hs))} L${f(P(xj, a - hs))} A${r3(r)} ${r3(r)} 0 1 ${sweep} ${f(P(xj, a + hs))} L${f(P(0, a + hs))}`);
    }
  } else if (b === 'wire') {
    const pitch = wirePitch(st), w = st.holes.wire === '2:1' ? 5 : 3.5, h = st.holes.wire === '2:1' ? 4 : 3.5;
    const start = (L - (n - 1) * pitch) / 2;
    for (let i = 0; i < n; i++) rect(4.5 - h / 2, start + i * pitch - w / 2, h, w);
  } else if (b === 'iso2' || b === 'iso4') {
    const c = L / 2, pos = n === 4 ? [c - 120, c - 40, c + 40, c + 120] : [c - 40, c + 40];
    pos.forEach(v => circle(12, v, 3));
  }
  return out;
}

/* ---------- SVG ---------- */
export const FAMILY = {
  brand: 'Helvetica, Arial, "Liberation Sans", sans-serif',
  sans: 'Helvetica, Arial, "Liberation Sans", sans-serif',
  serif: '"Times New Roman", Times, "Liberation Serif", serif',
  mono: '"Courier New", Courier, "Liberation Mono", monospace'
};
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const r3 = v => Math.round(v * 1000) / 1000;

function itemsToSvg(items) {
  return items.map(it => {
    switch (it.t) {
      case 'rect': return `<rect x="${r3(it.x)}" y="${r3(it.y)}" width="${r3(it.w)}" height="${r3(it.h)}" fill="${it.fill || 'none'}"${it.stroke ? ` stroke="${it.stroke}" stroke-width="${it.sw || 0.2}"` : ''}/>`;
      case 'line': return `<line x1="${r3(it.x1)}" y1="${r3(it.y1)}" x2="${r3(it.x2)}" y2="${r3(it.y2)}" stroke="${it.c}" stroke-width="${it.w}"/>`;
      case 'circle': return `<circle cx="${r3(it.cx)}" cy="${r3(it.cy)}" r="${r3(it.r)}" fill="${it.fill || 'none'}"${it.stroke ? ` stroke="${it.stroke}" stroke-width="${it.sw || 0.2}"` : ''}/>`;
      case 'text': {
        if (it.d) return `<path d="${it.d}" fill="${it.c}"/>`;
        const fam = it.font.replace('-b', ''), bold = it.font.endsWith('-b');
        return `<text x="${r3(it.x)}" y="${r3(it.y)}" font-size="${r3(it.size * MM)}" font-family="${esc(FAMILY[fam])}"${bold ? ' font-weight="bold"' : ''} fill="${it.c}" xml:space="preserve">${esc(it.s)}</text>`;
      }
      case 'image': return `<image href="${it.src}" x="${r3(it.x)}" y="${r3(it.y)}" width="${r3(it.w)}" height="${r3(it.h)}" preserveAspectRatio="none"${it.alpha != null ? ` opacity="${it.alpha}"` : ''}/>`;
    }
    return '';
  }).join('');
}

let clipSeq = 0;
/* Papierstruktur für die Vorschau: Körnung mit Licht (feDiffuseLighting), Fasern, Einschlüsse. Einheiten in mm. */
function paperTexture(kind, id, x, y, w, h) {
  const grain = (fid, freq, oct, scale, seed) => `<filter id="${fid}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="${oct}" seed="${seed}" stitchTiles="stitch"/><feDiffuseLighting lighting-color="#ffffff" surfaceScale="${scale}"><feDistantLight azimuth="135" elevation="58"/></feDiffuseLighting><feColorMatrix type="saturate" values="0"/></filter>`;
  const rect = (fid, op) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" filter="url(#${fid})" opacity="${op}"/>`;
  if (kind === 'satin') {
    return `<defs>${grain(id + 'g', 5, 2, 0.3, 3)}<linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset=".45" stop-color="#fff" stop-opacity=".55"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>${rect(id + 'g', 0.05)}<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id}s)"/>`;
  }
  if (kind === 'speck') {
    return `<defs>${grain(id + 'g', 4.2, 3, 0.55, 11)}<filter id="${id}p" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="2.4" numOctaves="1" seed="5" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0.42  0 0 0 0 0.38  0 0 0 0 0.33  0 0 0 -34 10.6"/></filter></defs>${rect(id + 'g', 0.1)}${rect(id + 'p', 0.7)}`;
  }
  if (kind === 'fiber') {
    return `<defs>${grain(id + 'g', 3.2, 3, 0.8, 21)}<filter id="${id}f" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.04 1.6" numOctaves="2" seed="9" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0.70  0 0 0 0 0.62  0 0 0 0 0.48  0 0 0 5 -2.9"/></filter></defs>${rect(id + 'g', 0.12)}${rect(id + 'f', 0.32)}`;
  }
  return '';
}
/* opts: {bleed:bool, guides:bool, holes:bool, measure:fn} */
export function renderSvg(st, s, opts = {}) {
  const bleed = opts.bleed ? +st.print.bleed : 0;
  const sc = buildScene(st, s, bleed, opts.measure);
  if (opts.textPath) sc.items.forEach(it => { if (it.t === 'text' && it.font.startsWith('brand')) it.d = opts.textPath(it); });
  const { W, H } = sc;
  const TW = W + 2 * bleed, TH = H + 2 * bleed;
  // eindeutige ID: mehrere Vorschauen auf einer Seite dürfen sich den Zuschnitt nicht teilen
  const cid = 'clip' + (++clipSeq);
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-bleed} ${-bleed} ${TW} ${TH}" width="${TW}mm" height="${TH}mm">`;
  svg += `<defs><clipPath id="${cid}"><rect x="${-bleed}" y="${-bleed}" width="${TW}" height="${TH}"/></clipPath></defs>`;
  // cutHoles: Löcher als echte Aussparung (Maske), dahinter scheint der Hintergrund durch
  const cut = opts.cutHoles && opts.guides && opts.holes && st.bind !== 'glue' && st.bind !== 'none';
  const mid = 'cut' + clipSeq;
  if (cut) svg += `<defs><mask id="${mid}" maskUnits="userSpaceOnUse" x="${-bleed - 20}" y="${-bleed - 20}" width="${TW + 40}" height="${TH + 40}"><rect x="${-bleed - 20}" y="${-bleed - 20}" width="${TW + 40}" height="${TH + 40}" fill="#fff"/>${holePaths(st, sc).map(d => `<path d="${d}" fill="#000"/>`).join('')}</mask></defs><g mask="url(#${mid})">`;
  // Papier nur für die Vorschau: Farbton und feine Struktur (nicht im PDF)
  const pp = opts.paper || {};
  svg += `<rect x="${-bleed}" y="${-bleed}" width="${TW}" height="${TH}" fill="${pp.tone || '#fff'}"/>`;
  if (pp.texture) svg += paperTexture(pp.texture, 'tx' + clipSeq, -bleed, -bleed, TW, TH);
  svg += `<g clip-path="url(#${cid})">${itemsToSvg(sc.items)}</g>`;
  if (cut) svg += '</g>';
  if (opts.guides) {
    if (bleed) svg += `<rect x="0" y="0" width="${W}" height="${H}" fill="none" stroke="#e5484d" stroke-width="0.25" stroke-dasharray="1.5 1"/>`;
    if (opts.holes && !cut) {
      const z = +st.holeZone;
      const zr = { left: [0, 0, z, H], right: [W - z, 0, z, H], top: [0, 0, W, z] }[sc.edge];
      if (opts.zoneTint !== false) svg += `<rect x="${zr[0]}" y="${zr[1]}" width="${zr[2]}" height="${zr[3]}" fill="#2f80ed" fill-opacity="0.06"/>`;
      if (st.bind === 'glue') {
        const g = 3, gr = { left: [0, 0, g, H], right: [W - g, 0, g, H], top: [0, 0, W, g] }[sc.edge];
        svg += `<rect x="${gr[0]}" y="${gr[1]}" width="${gr[2]}" height="${gr[3]}" fill="#c3c9d1"/>`;
      }
      svg += `<g fill="${opts.holeFill || '#eef0f3'}" stroke="#aab2bb" stroke-width="0.15">`;
      holePaths(st, sc).forEach(d => { svg += `<path d="${d}"/>`; });
      svg += '</g>';
    }
  }
  return { svg: svg + '</svg>', sc };
}

/* ---------- Teil-Link: Design ohne Logo, komprimiert in der URL-Raute ---------- */
function b64url(u8) {
  let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64url(s) {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u;
}
async function pipe(u8, stream) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer()); }

export async function encodeShare(design) {
  const d = clone(design); d.logo = null; d.decor = null;   // Bilder nicht in den Link, sie kommen über ref neu
  (d.pages || []).forEach(p => { if (p.decorMode === 'own') p.decorMode = ''; p.decor = null; });
  const raw = new TextEncoder().encode(JSON.stringify(d));
  return b64url(await pipe(raw, new CompressionStream('deflate-raw')));
}
export async function decodeShare(token) {
  if (!token || token.length > 20000) throw new Error('Link zu lang');
  const raw = await pipe(unb64url(token), new DecompressionStream('deflate-raw'));
  if (raw.length > 200000) throw new Error('Link zu groß');
  return sanitize(JSON.parse(new TextDecoder().decode(raw)));
}

/* ---------- Rezepte: fertige Blöcke nach bewährten Mustern ---------- */
const PAT = {
  lined: { type: 'lined', spacing: 7, color: '#b9c2cc', weight: 0.2 },
  dots: { type: 'dots', spacing: 5, color: '#9aa4ae', dot: 0.5 },
  grid: { type: 'grid', spacing: 5, color: '#c9d1da', weight: 0.15 },
  todo: { type: 'todo', spacing: 8, color: '#b9c2cc', weight: 0.2 },
  meeting: { type: 'meeting', spacing: 7, color: '#b9c2cc', weight: 0.2 },
  cornell: { type: 'cornell', spacing: 7, color: '#b9c2cc', weight: 0.2 },
  'cornell-dots': { type: 'cornell-dots', spacing: 5, color: '#9aa4ae', dot: 0.5 },
  cover: { type: 'cover' },
  'bujo-daily': { type: 'bujo-daily', spacing: 5, color: '#9aa4ae', dot: 0.5 },
  'bujo-week': { type: 'bujo-week', spacing: 5, color: '#9aa4ae', dot: 0.5 },
  'bujo-month': { type: 'bujo-month', spacing: 5, color: '#b9c2cc', weight: 0.15, dot: 0.5 },
  'bujo-habits': { type: 'bujo-habits', spacing: 6, color: '#c9d1da', weight: 0.15 },
  'bujo-future': { type: 'bujo-future', spacing: 5, color: '#9aa4ae', dot: 0.5 },
  blank: { type: 'blank' }
};
export const patternFor = type => clone(PAT[type] || { type });
const pg = (count, type, header = true) => ({ name: '', count, header: type === 'cover' ? false : header, pattern: patternFor(type) });
const RING = { bind: 'atoma', binding: 'left', holeZone: 13, back: { on: true } };
/* Standardumfang wie bei Atoma-Notizbüchern: A4 und A5 mit 144 Seiten (72 Blatt), A6 mit 120 Seiten (60 Blatt) */
export const STANDARD_SHEETS = { A4: 72, A5: 72, A6: 60, A7: 50, DL: 60, Q100: 50, custom: 72 };
export const RECIPES = [
  { id: 'notizblock', short: 'Liniert + kariert', name: 'Notizbuch', desc: 'Liniert und kariert, das Allround-Buch fürs Büro', set: { format: 'A5', ...RING, header: { dateLabel: 'Datum', rule: true } }, pages: [pg(1, 'cover'), pg(47, 'lined'), pg(24, 'grid')] },
  { id: 'meeting', short: 'Besprechung + Notizen', name: 'Meeting-Buch', desc: 'Besprechungsseiten mit Thema, Teilnehmern und nächsten Schritten, dazu freie Notizseiten', set: { format: 'A5', ...RING, header: { dateLabel: 'Datum', rule: true } }, pages: [pg(1, 'cover'), pg(47, 'meeting'), pg(24, 'lined')] },
  { id: 'projekt', short: 'Meilensteine, To-dos, Skizzen', name: 'Projektbuch', desc: 'Meilensteine, To-do-Listen und Punktraster für Skizzen', set: { format: 'A5', ...RING, header: { dateLabel: 'Datum', rule: true } }, pages: [pg(1, 'cover'), pg(2, 'bujo-future'), pg(23, 'todo'), pg(46, 'dots')] },
  { id: 'todo', short: 'To-dos + Notizen', name: 'To-do-Block', desc: 'A6 für den Schreibtisch: Aufgaben mit Kästchen und Platz für Notizen', set: { format: 'A6', ...RING, header: { dateLabel: '', rule: true } }, pages: [pg(40, 'todo'), pg(20, 'lined')] },
  { id: 'ideen', short: 'Punktraster', name: 'Ideenbuch', desc: 'Punktraster für Skizzen und Mindmaps, mit Deckblatt', set: { format: 'A5', ...RING, header: { dateLabel: '', rule: false } }, pages: [pg(1, 'cover'), pg(71, 'dots')] },
  { id: 'bujo', short: 'Monate, Tracker, Tage', name: 'Bullet Journal', desc: 'Future Log, 12 Monate, Habit-Tracker und Tagesseiten mit Legende', set: { format: 'A5', ...RING, header: { dateLabel: 'Datum', rule: false } }, pages: [pg(1, 'cover'), pg(2, 'bujo-future'), pg(12, 'bujo-month'), pg(12, 'bujo-habits'), pg(45, 'bujo-daily')] },
  { id: 'woche', short: '12 Monate, 52 Wochen', name: 'Jahresplaner', desc: '12 Monatsübersichten, 52 Wochen und Notizseiten', set: { format: 'A5', ...RING, header: { dateLabel: 'Woche', rule: false } }, pages: [pg(1, 'cover'), pg(12, 'bujo-month'), pg(52, 'bujo-week'), pg(7, 'lined')] },
  { id: 'lernen', short: 'Cornell + kariert', name: 'Lernbuch', desc: 'A4 mit Cornell-Methode und Karopapier für Rechnungen', set: { format: 'A4', ...RING, header: { dateLabel: 'Datum', rule: true } }, pages: [pg(1, 'cover'), pg(47, 'cornell'), pg(24, 'grid')] },
  { id: 'frei', short: 'Frei wählbar', name: 'Selbst zusammenstellen', desc: 'Liniert als Start, Seiten frei wählen', set: { format: 'A5', ...RING }, pages: [pg(72, 'lined')] }
];
/* Umfang anpassen: Inhaltsseiten anteilig auf eine Gesamtzahl bringen, Deckblatt bleibt, feste Zählungen (12 Monate, 52 Wochen) bleiben, wenn möglich */
const FIXED = { 'bujo-month': 12, 'bujo-week': 52, 'bujo-future': 2, 'bujo-habits': 12 };
export function scaleBlock(d, total) {
  const pages = d.pages;
  const covers = pages.filter(p => p.pattern.type === 'cover').reduce((a, p) => a + p.count, 0);
  const fixed = pages.filter(p => FIXED[p.pattern.type]);
  const flex = pages.filter(p => p.pattern.type !== 'cover' && !FIXED[p.pattern.type]);
  let fixedSum = fixed.reduce((a, p) => a + p.count, 0);
  let room = total - covers - fixedSum;
  if (flex.length && room < flex.length * 2) {              // feste Zählungen haben Vorrang, notfalls wird der Block dicker
    flex.forEach(p => { p.count = 2; });
    return d;
  }
  if (!flex.length) {                                        // nur feste Seiten: anteilig
    const all = pages.filter(p => p.pattern.type !== 'cover');
    const cur = all.reduce((a, p) => a + p.count, 0) || 1;
    all.forEach(p => { p.count = Math.max(1, Math.round(p.count * (total - covers) / cur)); });
  } else {
    const cur = flex.reduce((a, p) => a + p.count, 0) || 1;
    flex.forEach(p => { p.count = Math.max(1, Math.round(p.count * room / cur)); });
  }
  const sum = pages.reduce((a, p) => a + p.count, 0), diff = total - sum;
  const big = pages.filter(p => p.pattern.type !== 'cover').sort((a, b) => b.count - a.count)[0];
  if (big) big.count = Math.max(1, big.count + diff);
  return d;
}
/* Rezept auf ein Design anwenden: Marke bleibt, Format, Bindung und Seiten kommen aus dem Rezept */
export function applyRecipe(st, id) {
  const r = RECIPES.find(x => x.id === id);
  if (!r) return st;
  const logo = st.logo;
  const out = sanitize(Object.assign(merge(st, r.set), { pages: clone(r.pages), recipe: id })).design;
  out.logo = logo; out.recipe = id;
  return scaleBlock(out, STANDARD_SHEETS[out.format] || 72);
}

/* Positionen der Bindung entlang der Kante (für Mockups): {edge, list:[mm], kind} */
export function bindingMarks(st, s = 'front') {
  const { W, H } = pageSize(st);
  const edge = bindEdge(st, s);
  const L = edge === 'top' ? W : H;
  const b = st.bind || 'atoma';
  const n = holeCount(st);
  let list = [];
  if (b === 'atoma') { const p = +st.holes.pitch, a = (L - (n - 1) * p) / 2; list = [...Array(n)].map((_, i) => a + i * p); }
  if (b === 'wire') { const p = st.holes.wire === '2:1' ? 12.7 : 8.467, a = (L - (n - 1) * p) / 2; list = [...Array(n)].map((_, i) => a + i * p); }
  if (b === 'iso2' || b === 'iso4') { const c = L / 2; list = n === 4 ? [c - 120, c - 40, c + 40, c + 120] : [c - 40, c + 40]; }
  return { edge, W, H, list, kind: b };
}

/* Größte sinnvolle Logohöhe für das Format (für den Regler im Assistenten) */
export function logoMaxH(st) {
  if (!st.logo) return 30;
  const { W } = pageSize(st);
  const cw = W - Math.max(+st.margin, st.bind === 'none' ? 0 : +st.holeZone) - +st.margin;
  return Math.max(5, Math.min(40, cw * 0.9 * st.logo.h / st.logo.w));
}

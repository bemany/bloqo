/* Website-Schriften: laden (über /api/font), messen und als Vektorpfad zeichnen. Braucht vendor/opentype.min.js */
import { MM } from './engine.js';
const cache = new Map(); // "Family|700" -> Promise<Font|null>
export function loadFont(family, weight = 400) {
  const key = family + '|' + weight;
  if (!cache.has(key)) cache.set(key, fetch(`/api/font?family=${encodeURIComponent(family)}&weight=${weight}`)
    .then(r => r.ok ? r.arrayBuffer() : null).then(b => b ? window.opentype.parse(b) : null).catch(() => null));
  return cache.get(key);
}
/* Vorschau im UI: Schrift als FontFace registrieren (kein CSS nötig, CSP-tauglich) */
const faces = new Map();
export function previewFace(family) {
  if (!faces.has(family)) faces.set(family, fetch(`/api/font?family=${encodeURIComponent(family)}&weight=400`)
    .then(r => r.ok && /font|octet/.test(r.headers.get('content-type') || '') ? r.arrayBuffer() : null)
    .then(b => { if (!b) return null; const f = new FontFace('bq-' + family, b); document.fonts.add(f); return f.load(); })
    .catch(() => null));
  return faces.get(family);
}
let fonts = { family: null, regular: null, bold: null };
/* Schriften des Designs laden; liefert true, wenn die Schrift verfügbar ist */
export async function ensureFonts(st) {
  const fam = st.brandFont && st.brandFont.family;
  if (!fam) { fonts = { family: null, regular: null, bold: null }; return false; }
  if (fonts.family === fam && fonts.regular) return true;
  const [regular, bold] = await Promise.all([loadFont(fam, 400), loadFont(fam, 700)]);
  fonts = { family: fam, regular, bold: bold || regular };
  return !!regular;
}
export const fontReady = () => !!fonts.regular;
const pick = font => font === 'brand-b' ? fonts.bold : font === 'brand' ? fonts.regular : null;
/* Messfunktion: Website-Schrift genau, sonst die übergebene */
export function measureWith(base) {
  return (s, sizePt, font) => {
    const f = pick(font);
    return f ? f.getAdvanceWidth(s, sizePt * MM) : base(s, sizePt, font.replace('brand', 'sans'));
  };
}
/* Text als SVG-Pfad (mm), oder null */
export function textPath(it) {
  const f = pick(it.font);
  return f ? f.getPath(it.s, it.x, it.y, it.size * MM).toPathData(3) : null;
}

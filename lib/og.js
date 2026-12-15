/* Vorschaubild (1200 × 630) für geteilte Designs als SVG: links Titel und Bloqo, rechts die Seite als Block mit Ringen.
   Läuft im Worker (gerastert mit resvg) und im Browser (zum Testen). Speichert nichts. */
import { renderSvg, pageDesign, bindingMarks, pageSize, BINDINGS } from '../public/engine.js';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const BG = '#ebe8e1', INK = '#16233a', MUTE = '#5f6673', CORAL = '#ff6b4a';

/* Zeilenumbruch nach geschätzter Breite (Durchschnittsbreite je Zeichen in em) */
function wrap(text, size, maxW, maxLines = 2) {
  const words = String(text).split(/\s+/).filter(Boolean), lines = [];
  const w = s => s.length * size * 0.56;
  let cur = '';
  for (const word of words) {
    const t = cur ? cur + ' ' + word : word;
    if (w(t) <= maxW || !cur) cur = t; else { lines.push(cur); cur = word; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + ' …'; }
  return lines;
}

const ICON = `<g><defs><mask id="og-bq"><rect width="120" height="120" rx="28" fill="#fff"/><rect x="-2" y="28" width="20" height="8" fill="#000"/><circle cx="19" cy="32" r="8.5" fill="#000"/><rect x="-2" y="56" width="20" height="8" fill="#000"/><circle cx="19" cy="60" r="8.5" fill="#000"/><rect x="-2" y="84" width="20" height="8" fill="#000"/><circle cx="19" cy="88" r="8.5" fill="#000"/></mask></defs><rect width="120" height="120" rx="28" fill="${INK}" mask="url(#og-bq)"/><line x1="52" y1="27" x2="52" y2="91" stroke="#f6f1e7" stroke-width="14" stroke-linecap="round"/><circle cx="73" cy="70" r="20" fill="none" stroke="#f6f1e7" stroke-width="14"/><circle cx="73" cy="70" r="6" fill="${CORAL}"/></g>`;

export function ogSvg(d, { title, site, recolor } = {}) {
  const idx = Math.max(0, d.pages.findIndex(p => p.pattern.type !== 'cover'));
  const { W, H } = pageSize(d);
  // Seite: Höhe 500 px, bei Querformat Breite begrenzen
  const s = Math.min(500 / H, 470 / W), pw = W * s, ph = H * s;
  const px = 1200 - 90 - pw, py = (630 - ph) / 2;
  const page = renderSvg(pageDesign(d, idx), 'front', { guides: true, holes: d.bind !== 'glue', cutHoles: true, zoneTint: false, holeFill: BG }).svg
    .replace(/width="[\d.]+mm" height="[\d.]+mm"/, `x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${pw.toFixed(1)}" height="${ph.toFixed(1)}"`);
  // Helle Logos wie im Designer dunkel einfärben (Form behalten, Farbe ersetzen)
  let pageR = page;
  if (recolor && d.logo && d.logo.src) {
    const at = pageR.indexOf(`<image href="${d.logo.src}"`);
    if (at >= 0) { const end = pageR.indexOf('/>', at) + 2; pageR = pageR.slice(0, at) + `<g filter="url(#og-recolor)">` + pageR.slice(at, end) + '</g>' + pageR.slice(end); }
  }
  // SVG-Logos direkt einbetten statt als Bild, damit Texte im Logo die geladenen Schriften nutzen
  const page2 = pageR.replace(/<image href="data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)" x="([\d.-]+)" y="([\d.-]+)" width="([\d.]+)" height="([\d.]+)"([^>]*)\/>/g, (all, b64, x, y, w, h, rest) => {
    try {
      const raw = new TextDecoder().decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
      const root = (raw.match(/<svg\b([^>]*)>/i) || [])[1] || '';
      const vb = (root.match(/viewBox="([^"]+)"/i) || [])[1] || ((/width="([\d.]+)"/.exec(root) && /height="([\d.]+)"/.exec(root)) ? `0 0 ${/width="([\d.]+)"/.exec(root)[1]} ${/height="([\d.]+)"/.exec(root)[1]}` : '');
      const inner = raw.replace(/^[\s\S]*?<svg\b[^>]*>/i, '').replace(/<\/svg>\s*$/i, '');
      if (!vb || /<svg\b/i.test(inner)) return all;
      // Darstellungsattribute der Wurzel (fill, stroke, …) mitnehmen, Maße und Namensraum nicht
      const keep = root.replace(/\s(xmlns(:\w+)?|width|height|x|y|viewBox|preserveAspectRatio|version|class|style|id)="[^"]*"/gi, '');
      const opa = (rest.match(/opacity="([\d.]+)"/) || [])[1];
      return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${vb}" preserveAspectRatio="none"${keep}>${opa ? `<g opacity="${opa}">${inner}</g>` : inner}</svg>`;
    } catch (e) { return all; }
  });
  // Ringe (Atoma, Spirale) als silberne Bügel über der Kante
  const m = bindingMarks(d, 'front');
  let rings = '';
  if (m && m.list && (m.kind === 'atoma' || m.kind === 'wire')) {
    for (const v of m.list) {
      if (m.edge === 'left') rings += `<rect x="${(px - 16).toFixed(1)}" y="${(py + v * s - 6).toFixed(1)}" width="34" height="12" rx="6" fill="url(#og-silver)" stroke="#9aa1ab" stroke-width=".8"/>`;
      else if (m.edge === 'top') rings += `<rect x="${(px + v * s - 6).toFixed(1)}" y="${(py - 16).toFixed(1)}" width="12" height="34" rx="6" fill="url(#og-silver2)" stroke="#9aa1ab" stroke-width=".8"/>`;
    }
  }
  const stack = [3, 6].map(o => `<rect x="${(px + o).toFixed(1)}" y="${(py + o).toFixed(1)}" width="${pw.toFixed(1)}" height="${ph.toFixed(1)}" fill="#fbfaf7" stroke="#e2ded4" stroke-width="1"/>`).reverse().join('');
  const shadow = `<rect x="${(px + 10).toFixed(1)}" y="${(py + 26).toFixed(1)}" width="${pw.toFixed(1)}" height="${ph.toFixed(1)}" fill="#16233a" opacity=".22" filter="url(#og-blur)"/>`;

  const name = (title || d.header.title || site || 'Euer Notizblock').trim();
  const lines = wrap(name, 64, 520);
  const sheets = d.pages.reduce((a, p) => a + p.count, 0);
  const bind = (BINDINGS[d.bind] || {}).name || '';
  const sub = `${d.format === 'custom' ? 'Eigenes Format' : d.format} · ${sheets} Blatt · ${/Atoma/.test(bind) ? 'Atoma-Lochung' : bind.replace(/\s*\(.*\)/, '')}`;
  let y = 330 - (lines.length - 1) * 36;
  const titleSvg = lines.map((l, i) => `<text x="80" y="${y + i * 72}" font-family="Noto Sans" font-weight="bold" font-size="64" fill="${INK}" letter-spacing="-1.5">${esc(l)}</text>`).join('');
  const subY = y + (lines.length - 1) * 72 + 62;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs>
<linearGradient id="og-silver" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#cfd4db"/><stop offset=".7" stop-color="#aab1bb"/><stop offset="1" stop-color="#e9ecef"/></linearGradient>
<linearGradient id="og-silver2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#cfd4db"/><stop offset=".7" stop-color="#aab1bb"/><stop offset="1" stop-color="#e9ecef"/></linearGradient>
${recolor ? `<filter id="og-recolor" color-interpolation-filters="sRGB"><feFlood flood-color="${recolor}"/><feComposite in2="SourceAlpha" operator="in"/></filter>` : ''}
<filter id="og-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="18"/></filter>
</defs>
<rect width="1200" height="630" fill="${BG}"/>
<g transform="translate(80 92) scale(.47)">${ICON}</g>
<text x="148" y="130" font-family="Noto Sans" font-weight="bold" font-size="34" fill="${INK}">bloqo</text>
<rect x="80" y="${y - 118}" width="${(sub.length * 10.6 + 54).toFixed(0)}" height="44" rx="22" fill="#fff"/>
<circle cx="104" cy="${y - 96}" r="6" fill="${CORAL}"/>
<text x="120" y="${y - 88}" font-family="Noto Sans" font-weight="bold" font-size="21" fill="#2f3b4f">${esc(sub)}</text>
${titleSvg}
<text x="80" y="${subY}" font-family="Noto Sans" font-size="25" fill="${MUTE}">Ansehen, anpassen und drucken lassen.</text>
<text x="80" y="560" font-family="Noto Sans" font-weight="bold" font-size="22" fill="${INK}">bloqo.de</text>
${shadow}${stack}${page2}${rings}
</svg>`;
}

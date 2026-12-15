/* Marken-Erkennung: lädt eine öffentliche Website und sucht Logo, Farben und Schriften.
   Läuft als Cloudflare Pages Function, speichert nichts. */

// Browser-ähnliche Kennung: viele Seiten sperren unbekannte Abrufer
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const MAX_HTML = 1_500_000, MAX_CSS = 600_000, MAX_IMG = 3_000_000;

export class BrandError extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }

/* Nur öffentliche http(s)-Adressen, keine IP-Literale aus privaten Netzen */
export function normalizeUrl(input) {
  let s = String(input || '').trim();
  if (!s) throw new BrandError('Bitte eine Website angeben.');
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  let u;
  try { u = new URL(s); } catch { throw new BrandError('Das ist keine gültige Adresse.'); }
  if (!/^https?:$/.test(u.protocol)) throw new BrandError('Nur http und https sind erlaubt.');
  if (u.username || u.password) throw new BrandError('Adressen mit Zugangsdaten sind nicht erlaubt.');
  if (u.port && !['80', '443'].includes(u.port)) throw new BrandError('Nur Standard-Ports sind erlaubt.');
  const h = u.hostname.toLowerCase().replace(/\.$/, '');
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal') || !h.includes('.')) throw new BrandError('Nur öffentliche Websites sind erlaubt.');
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) {
    const [a, b] = h.split('.').map(Number);
    if (a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224) throw new BrandError('Nur öffentliche Websites sind erlaubt.');
  }
  if (h.startsWith('[') || h.includes(':')) throw new BrandError('IPv6-Adressen sind nicht erlaubt.');
  return u;
}

async function readLimited(res, max) {
  const reader = res.body && res.body.getReader();
  if (!reader) return new Uint8Array(0);
  const chunks = []; let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > max) { try { await reader.cancel(); } catch {} break; }
    chunks.push(value);
  }
  const out = new Uint8Array(Math.min(n, max)); let o = 0;
  for (const c of chunks) { const take = Math.min(c.length, out.length - o); out.set(c.subarray(0, take), o); o += take; if (o >= out.length) break; }
  return out;
}

async function get(url, accept, max, timeoutMs = 8000) {
  let target = normalizeUrl(url.toString());
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    for (let redirects = 0; ; redirects++) {
      const res = await fetch(target.href, { headers: { 'User-Agent': UA, 'Accept': accept, 'Accept-Language': 'de-DE,de;q=0.9,en;q=0.8' }, redirect: 'manual', signal: ctl.signal });
      if (![301, 302, 303, 307, 308].includes(res.status)) {
        const body = await readLimited(res, max);
        return { ok: res.ok, status: res.status, type: (res.headers.get('content-type') || '').toLowerCase(), body, url: target.href };
      }
      await res.body?.cancel();
      const location = res.headers.get('location');
      if (!location || redirects >= 5) throw new BrandError('Ungültige oder zu viele Weiterleitungen.', 502);
      const next = new URL(location, target);
      if (!['http:', 'https:'].includes(next.protocol)) throw new BrandError('Nur http und https sind erlaubt.');
      target = normalizeUrl(next.href);
    }
  } catch (e) {
    if (e instanceof BrandError) throw e;
    throw new BrandError(e.name === 'AbortError' ? 'Die Website antwortet nicht rechtzeitig.' : 'Die Website konnte nicht geladen werden.', 502);
  } finally { clearTimeout(t); }
}

/* ---------- Bildgröße aus den Kopfdaten ---------- */
export function imageInfo(u8, ctype) {
  const b = u8;
  const be16 = i => (b[i] << 8) | b[i + 1], le16 = i => b[i] | (b[i + 1] << 8), be32 = i => ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
  if (b[0] === 0x89 && b[1] === 0x50) return { type: 'image/png', w: be32(16), h: be32(20) };
  if (b[0] === 0x47 && b[1] === 0x49) return { type: 'image/gif', w: le16(6), h: le16(8) };
  if (b[0] === 0xFF && b[1] === 0xD8) {
    let i = 2;
    while (i < b.length - 9) {
      if (b[i] !== 0xFF) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xC0 && m <= 0xCF && ![0xC4, 0xC8, 0xCC].includes(m)) return { type: 'image/jpeg', w: be16(i + 7), h: be16(i + 5) };
      i += 2 + be16(i + 2);
    }
    return { type: 'image/jpeg', w: 0, h: 0 };
  }
  if (b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45) {
    const fmt = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (fmt === 'VP8X') return { type: 'image/webp', w: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), h: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
    if (fmt === 'VP8 ') return { type: 'image/webp', w: le16(26) & 0x3fff, h: le16(28) & 0x3fff };
    if (fmt === 'VP8L') { const v = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24); return { type: 'image/webp', w: 1 + (v & 0x3fff), h: 1 + ((v >> 14) & 0x3fff) }; }
  }
  const head = new TextDecoder().decode(b.subarray(0, Math.min(b.length, 4000)));
  if (/<svg[\s>]/i.test(head) || ctype.includes('svg')) {
    const tag = (head.match(/<svg[^>]*>/i) || [''])[0];
    const vb = tag.match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
    const w = parseFloat((tag.match(/\swidth\s*=\s*["']?([\d.]+)/i) || [])[1]);
    const h = parseFloat((tag.match(/\sheight\s*=\s*["']?([\d.]+)/i) || [])[1]);
    return { type: 'image/svg+xml', w: vb ? +vb[1] : (w || 300), h: vb ? +vb[2] : (h || 150) };
  }
  return null;
}

export async function fetchImage(urlStr) {
  const u = normalizeUrl(urlStr);
  const r = await get(u, 'image/svg+xml,image/png,image/webp,image/jpeg,image/gif;q=0.9,*/*;q=0.5', MAX_IMG);
  if (!r.ok) throw new BrandError('Bild nicht gefunden (' + r.status + ').', 404);
  if (r.body.length >= MAX_IMG) throw new BrandError('Bild ist zu groß.', 413);
  const info = imageInfo(r.body, r.type);
  if (!info) throw new BrandError('Das ist kein unterstütztes Bild (PNG, JPG, WebP, GIF, SVG).', 415);
  if (info.type === 'image/svg+xml') {
    // Skripte und externe Verweise aus SVG entfernen
    let t = new TextDecoder().decode(r.body);
    t = t.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, '').replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '');
    return { ...info, body: new TextEncoder().encode(t) };
  }
  return { ...info, body: r.body };
}

/* ---------- HTML und CSS auswerten ---------- */
const attr = (tag, name) => {
  const m = tag.match(new RegExp('\\s' + name + '\\s*=\\s*("([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i'));
  return m ? (m[2] ?? m[3] ?? m[4] ?? '').trim() : null;
};
const decodeEnt = s => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

const GENERIC = new Set(['inherit', 'initial', 'unset', 'sans-serif', 'serif', 'monospace', 'cursive', 'fantasy', 'system-ui', '-apple-system', 'blinkmacsystemfont', 'segoe ui', 'roboto', 'helvetica neue', 'arial', 'helvetica', 'noto sans', 'ui-sans-serif', 'ui-serif', 'ui-monospace', 'apple color emoji', 'segoe ui emoji', 'segoe ui symbol', 'noto color emoji', 'var', 'liberation sans', 'oxygen', 'ubuntu', 'cantarell', 'fira sans', 'droid sans', 'sfmono-regular', 'menlo', 'monaco', 'consolas', 'courier new', 'times new roman', 'georgia', 'emoji', 'math', 'fangsong']);
const ICONFONT = /icon|awesome|woocommerce|dashicons|glyph|eicons|^fa[-\s]|material symbols|swiper|slick|revicons|elementor|star|webfont|fontello|icomoon|ionicons|feather|lucide|tinvwl|xing|circular|social|brands|fallback/i;
export function fontCategory(name) {
  const n = name.toLowerCase();
  if (/mono|code|courier|consol|menlo/.test(n)) return 'mono';
  if (/serif|garamond|times|georgia|playfair|merriweather|lora|baskerville|didot|bodoni|caslon|crimson|libre bask|cormorant|spectral|domine|prata|dm serif|bitter|slab|noto serif|source serif|pt serif|tiempos|freight|canela|recoleta/.test(n) && !/sans/.test(n)) return 'serif';
  return 'sans';
}

function hexOf(r, g, b) { return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
function hsl(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  const s = mx === mn ? 0 : l > 0.5 ? (mx - mn) / (2 - mx - mn) : (mx - mn) / (mx + mn);
  return { s, l };
}

const FRAMEWORK = new Set(['#007bff', '#6610f2', '#6f42c1', '#e83e8c', '#dc3545', '#fd7e14', '#ffc107', '#28a745', '#20c997', '#17a2b8', '#6c757d', '#343a40', '#0d6efd', '#198754', '#0dcaf0', '#0a58ca', '#cf2e2e', '#ff6900', '#fcb900', '#7bdcb5', '#00d084', '#8ed1fc', '#0693e3', '#abb8c3', '#9b51e0', '#f78da7', '#0073aa', '#00a0d2', '#2271b1', '#72aee6', '#d63638', '#00a32a', '#dba617', '#007cba', '#006ba1', '#005a87', '#4285f4', '#1877f2', '#1da1f2', '#0a66c2', '#25d366', '#ff0000', '#e60023']);
function collectColors(css, counts, weight) {
  const add = (hex, w) => { counts[hex] = (counts[hex] || 0) + w; };
  // Brand-Variablen zählen mehr
  for (const m of css.matchAll(/--[\w-]*(primary|brand|accent|main|theme|corporate)[\w-]*\s*:\s*(#[0-9a-f]{3,8}\b|rgba?\([^)]*\))/gi)) {
    const h = toHex(m[2]); if (h) add(h, 25 * weight);
  }
  for (const m of css.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)) { const h = toHex('#' + m[1]); if (h) add(h, weight); }
  for (const m of css.matchAll(/rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})(?:[\s,/]+([\d.]+%?))?\s*\)/gi)) {
    if (m[4] && parseFloat(m[4]) < (m[4].endsWith('%') ? 60 : 0.6)) continue;
    add(hexOf(+m[1], +m[2], +m[3]), weight);
  }
}
function toHex(v) {
  v = v.trim().toLowerCase();
  let m = v.match(/^#([0-9a-f]{3})$/); if (m) return '#' + m[1].split('').map(c => c + c).join('');
  m = v.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/); if (m) return '#' + m[1];
  m = v.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/); if (m) return hexOf(+m[1], +m[2], +m[3]);
  return null;
}

function collectFonts(css, counts, weight) {
  for (const m of css.matchAll(/font-family\s*:\s*([^;}{]+)/gi)) {
    const first = m[1].split(',')[0].replace(/!important/i, '').trim().replace(/^["']|["']$/g, '').split(':')[0].trim();
    if (!first || first.startsWith('var(') || GENERIC.has(first.toLowerCase()) || first.length > 40 || ICONFONT.test(first)) continue;
    counts[first] = (counts[first] || 0) + weight;
  }
}

export async function extractBrand(input) {
  const base = normalizeUrl(input);
  const page = await get(base, 'text/html,application/xhtml+xml', MAX_HTML);
  if (!page.ok) throw new BrandError('Die Website antwortet mit Fehler ' + page.status + '.', 502);
  if (page.type && !page.type.includes('html')) throw new BrandError('Unter dieser Adresse liegt keine Webseite.', 415);
  const html = new TextDecoder().decode(page.body);
  const pageUrl = new URL(page.url);
  const abs = s => { try { const u = new URL(decodeEnt(s), pageUrl); return /^https?:$/.test(u.protocol) ? u.toString() : null; } catch { return null; } };

  const title = decodeEnt(((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').replace(/\s+/g, ' ').trim()).slice(0, 120);
  const metas = [...html.matchAll(/<meta\b[^>]*>/gi)].map(m => m[0]);
  const meta = key => { const t = metas.find(x => (attr(x, 'property') || attr(x, 'name') || '').toLowerCase() === key); return t ? decodeEnt(attr(t, 'content') || '') : null; };
  const siteName = meta('og:site_name') || meta('application-name') || title.split(/\s[|\-–·:]\s/)[0] || pageUrl.hostname.replace(/^www\./, '');
  const looksDomain = n => !n || /\.[a-z]{2,}$/i.test(n) || /^(home|start|startseite|index|willkommen)$/i.test(n);
  // Name: der Teil aus Titel oder Metadaten, der zur Domain passt (z. B. "Ecommerce CRO · Further Labs" -> "Further Labs")
  const norm = x => String(x || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const hostCore = norm(pageUrl.hostname.replace(/^www\./, '').split('.')[0]);
  const nameCands = [meta('og:site_name'), meta('application-name'), ...title.split(/\s[|\-–—·:•]\s/)].map(x => (x || '').trim()).filter(x => x && x.length <= 40);
  const match = nameCands.find(x => norm(x) && (hostCore.includes(norm(x)) || norm(x).includes(hostCore)));
  let niceName = match || siteName;
  if (looksDomain(niceName)) { const t0 = title.split(/\s[|\-–—·:]\s/)[0].trim(); niceName = !looksDomain(t0) && t0.length <= 40 ? t0 : pageUrl.hostname.replace(/^www\./, '').split('.')[0].replace(/^./, c => c.toUpperCase()); }
  const description = (meta('description') || meta('og:description') || '').slice(0, 200);

  /* Logo-Kandidaten */
  const cands = new Map();
  const addC = (url, score, source) => { if (!url || /^data:/.test(url)) return; const c = cands.get(url); if (!c || c.score < score) cands.set(url, { url, score, source }); };
  const headerEnd = (() => { const i = html.search(/<\/header>/i); return i > 0 ? i : Math.min(html.length, 15000); })();
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    const src = attr(tag, 'src') || (attr(tag, 'srcset') || '').split(',')[0].trim().split(/\s+/)[0] || attr(tag, 'data-src');
    if (!src) continue;
    const hay = (src + ' ' + (attr(tag, 'alt') || '') + ' ' + (attr(tag, 'class') || '') + ' ' + (attr(tag, 'id') || '')).toLowerCase();
    let score = 0;
    if (/logo/.test(hay)) score += 6;
    if (/brand|wordmark|signet/.test(hay)) score += 3;
    if (siteName && (attr(tag, 'alt') || '').toLowerCase().includes(siteName.toLowerCase().slice(0, 12))) score += 2;
    if (m.index < headerEnd) score += 2;
    if (/\.svg(\?|$)/i.test(src)) score += 2;
    if (/sprite|icon-|avatar|banner|hero|slider|partner|client|kunde|button|btn|cta|seminar|badge|signatur|unterschrift|award|siegel|trust|review|bewertung|team|portrait/.test(hay)) score -= 4;
    if (score >= 4) addC(abs(src), score, 'Bild auf der Seite');
  }
  // Logo in <a class="logo"><img></a> oder Bild in einem Element mit "logo"
  for (const m of html.matchAll(/<(?:a|div|span|figure)\b[^>]*(?:class|id)\s*=\s*["'][^"']*logo[^"']*["'][^>]*>\s*(?:<picture[^>]*>[\s\S]{0,400}?)?<img\b[^>]*>/gi)) {
    const img = m[0].match(/<img\b[^>]*>/i)[0];
    const src = attr(img, 'src'); if (src) addC(abs(src), 9, 'Bild im Logo-Bereich');
  }
  const og = meta('og:image'); if (og) addC(abs(og), 0, 'Vorschaubild (og:image)');
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = m[0], rel = (attr(tag, 'rel') || '').toLowerCase(), href = attr(tag, 'href');
    if (!href) continue;
    if (rel.includes('apple-touch-icon')) addC(abs(href), 3, 'App-Symbol');
    else if (rel.split(/\s+/).includes('icon') && !/\.ico(\?|$)/i.test(href)) addC(abs(href), (attr(tag, 'type') || '').includes('svg') || /\.svg/i.test(href) ? 3 : 1, 'Favicon');
  }
  // Inline-SVG mit "logo"
  const inlineSvgs = [];
  for (const m of html.matchAll(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi)) {
    const s = m[0]; const tag = s.match(/<svg\b[^>]*>/i)[0];
    const ctx = html.slice(Math.max(0, m.index - 300), m.index).toLowerCase();
    if ((/logo/i.test(tag) || /logo/.test(ctx.slice(-200))) && s.length < 60000 && inlineSvgs.length < 2) inlineSvgs.push({ svg: s, score: m.index < headerEnd ? 8 : 5 });
  }

  /* Dekorative Grafiken (Skyline, Wellen, Muster): große Inline-SVGs oder Bilder, keine Icons, keine Logos */
  const graphics = [];
  const DECOR = /illustration|skyline|decor|pattern|background|bg-|wave|shape|hero-art|ornament|silhouette/i;
  for (const m of html.matchAll(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi)) {
    const sv = m[0], tag = sv.match(/<svg\b[^>]*>/i)[0];
    if (/logo/i.test(tag) || sv.length < 400 || sv.length > 120000) continue;
    const vb = tag.match(/viewBox\s*=\s*["'][-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
    const w = vb ? +vb[1] : 0, h = vb ? +vb[2] : 0;
    if (!w || !h || w < 300) continue;
    if (DECOR.test(tag) || (w / h >= 2.2 && sv.length > 1500)) graphics.push({ inline: sv, w, h });
    if (graphics.length >= 3) break;
  }
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    if (graphics.length >= 4) break;
    const tag = m[0], src = attr(tag, 'src'), hay = (src + ' ' + (attr(tag, 'class') || '') + ' ' + (attr(tag, 'alt') || '')).toLowerCase();
    if (src && DECOR.test(hay) && !/logo|avatar|portrait|team/.test(hay)) { const u = abs(src); if (u) graphics.push({ url: u }); }
  }

  /* CSS */
  const colorCounts = {}, fontCounts = {};
  const styles = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(m => m[1]).join('\n');
  const inlineStyles = [...html.matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)].map(m => m[1]).join(';');
  collectColors(styles + inlineStyles, colorCounts, 1);
  collectFonts(styles + inlineStyles, fontCounts, 1);
  const theme = meta('theme-color'); if (theme && toHex(theme)) colorCounts[toHex(theme)] = (colorCounts[toHex(theme)] || 0) + 40;
  const googleFonts = [];
  const sheetUrls = [];
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = m[0], rel = (attr(tag, 'rel') || '').toLowerCase(), href = attr(tag, 'href');
    if (!href) continue;
    if (/fonts\.googleapis\.com/.test(href)) {
      for (const fm of decodeEnt(href).matchAll(/family=([^&:]+)/g)) googleFonts.push(decodeURIComponent(fm[1].replace(/\+/g, ' ')));
      continue;
    }
    if (rel.includes('stylesheet') && sheetUrls.length < 4) { const u = abs(href); if (u) sheetUrls.push(u); }
  }
  const sheets = await Promise.all(sheetUrls.map(u => get(new URL(u), 'text/css,*/*;q=0.1', MAX_CSS, 6000).catch(() => null)));
  for (const s of sheets) {
    if (!s || !s.ok) continue;
    const css = new TextDecoder().decode(s.body);
    collectColors(css, colorCounts, 1);
    collectFonts(css, fontCounts, 1);
    for (const fm of css.matchAll(/@import\s+url\(["']?([^"')]*fonts\.googleapis\.com[^"')]*)/gi)) for (const f of fm[1].matchAll(/family=([^&:]+)/g)) googleFonts.push(decodeURIComponent(f[1].replace(/\+/g, ' ')));
  }
  for (const g of googleFonts) { const n = g.split(':')[0].trim(); if (n && !ICONFONT.test(n)) fontCounts[n] = (fontCounts[n] || 0) + 30; }
  // gleiche Namen in anderer Schreibweise zusammenfassen
  for (const k of Object.keys(fontCounts)) { const lk = Object.keys(fontCounts).find(o => o !== k && o.toLowerCase() === k.toLowerCase()); if (lk && fontCounts[lk] >= fontCounts[k]) { fontCounts[lk] += fontCounts[k]; delete fontCounts[k]; } }

  /* Farben ordnen */
  for (const k of Object.keys(colorCounts)) if (FRAMEWORK.has(k)) delete colorCounts[k];
  const all = Object.entries(colorCounts).map(([hex, n]) => ({ hex, n, ...hsl(hex) }));
  const accents = all.filter(c => c.s > 0.22 && c.l > 0.15 && c.l < 0.82).sort((a, b) => b.n - a.n);
  const darks = all.filter(c => c.l < 0.3).sort((a, b) => b.n - a.n);
  const palette = [];
  for (const c of accents) { if (palette.length >= 6) break; if (!palette.some(p => near(p.hex, c.hex))) palette.push({ hex: c.hex, role: 'Akzent' }); }
  for (const c of darks) { if (palette.filter(p => p.role === 'Text').length >= 2) break; if (!palette.some(p => near(p.hex, c.hex))) palette.push({ hex: c.hex, role: 'Text' }); }

  const fonts = Object.entries(fontCounts).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name]) => ({ name, category: fontCategory(name) }));

  const logos = [...cands.values()].sort((a, b) => b.score - a.score).slice(0, 6);
  return {
    url: pageUrl.toString(), name: niceName, title, description,
    logos, inlineSvgs: inlineSvgs.sort((a, b) => b.score - a.score).map(x => x.svg), graphics,
    colors: palette, fonts,
    suggestion: {
      accent: palette.find(p => p.role === 'Akzent')?.hex || null,
      text: palette.find(p => p.role === 'Text')?.hex || palette.find(p => p.role === 'Akzent')?.hex || null,
      font: fonts[0]?.category || 'sans', fontName: fonts[0]?.name || null,
      title: niceName, footer: pageUrl.hostname.replace(/^www\./, '')
    }
  };
}
function near(a, b) {
  const p = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
  const [x, y] = [p(a), p(b)];
  return Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2]) < 40;
}

/* Prüft Logo-Kandidaten der Reihe nach und liefert die ersten brauchbaren mit Maßen */
export async function resolveLogos(brand, max = 6) {
  const out = [];
  for (const svg of brand.inlineSvgs || []) {
    let t = svg.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, '');
    if (!/xmlns=/.test(t)) t = t.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    const info = imageInfo(new TextEncoder().encode(t), 'image/svg+xml');
    if (info && info.w > 0) out.push({ inline: t, w: info.w, h: info.h, type: 'image/svg+xml', source: 'SVG im Seitenkopf', score: 8 });
  }
  const tried = await Promise.all(brand.logos.slice(0, 8).map(c => fetchImage(c.url).then(img => ({ c, img })).catch(() => null)));
  const key = u => u.replace(/[?#].*$/, '').replace(/[-_/]\d{2,4}x\d{2,4}(?=\.|$|\/)/g, '').replace(/\/(sm|md|lg|xl)(2x)?$/i, '');
  const byKey = new Map();
  for (const t of tried) {
    if (!t || !t.img.w || !t.img.h) continue;
    if (t.img.w < 24 && t.img.h < 24) continue;
    const item = { url: t.c.url, w: t.img.w, h: t.img.h, type: t.img.type, source: t.c.source, score: t.c.score, bytes: t.img.body.length };
    const k = key(t.c.url), prev = byKey.get(k);
    // gleiches Bild in mehreren Größen: die größte behalten, bessere Bewertung übernehmen
    if (!prev || item.w * item.h > prev.w * prev.h) byKey.set(k, Object.assign(item, { score: Math.max(item.score, prev ? prev.score : 0) }));
  }
  let list = [...byKey.values()];
  if (list.some(l => !/og:image/.test(l.source))) list = list.filter(l => !/og:image/.test(l.source));
  list.sort((a, b) => b.score - a.score || (b.w * b.h) - (a.w * a.h));
  out.push(...list);
  return out.slice(0, max);
}

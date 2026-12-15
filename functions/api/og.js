/* Vorschaubild (PNG 1200 × 630) für geteilte Designs: GET /api/og?d=<Design aus dem Teilen-Link>
   Das Design steckt komplett in der Adresse. Logo und Schrift werden wie im Designer neu geholt. Gespeichert wird nichts,
   das fertige Bild darf nur im CDN-Cache liegen (gleiche Adresse = gleiches Bild). */
import { initWasm, Resvg } from '../../lib/resvg/index.mjs';
import wasmModule from '../../lib/resvg/index_bg.wasm';
import { decodeShare, FAMILY } from '../../public/engine.js';
import { extractBrand, resolveLogos, fetchImage } from '../../lib/brand.js';
import { ogSvg } from '../../lib/og.js';

let ready = null;
const fontCache = new Map();
async function googleFont(family, weight) {
  const key = family + '|' + weight;
  if (!fontCache.has(key)) fontCache.set(key, (async () => {
    const css = await fetch(`https://fonts.googleapis.com/css?family=${encodeURIComponent(family)}:${weight}`, { headers: { 'User-Agent': 'Mozilla/4.0' }, cf: { cacheTtl: 2592000, cacheEverything: true } });
    if (!css.ok) return null;
    const m = (await css.text()).match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.ttf)\)/);
    if (!m) return null;
    const r = await fetch(m[1], { cf: { cacheTtl: 2592000, cacheEverything: true } });
    return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
  })().catch(() => null));
  return fontCache.get(key);
}
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };

/* Helligkeit eines SVG-Logos grob schätzen: nur helle Farben (oder gar keine) = helles Logo */
function svgIsLight(t) {
  const cols = [...t.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)].map(m => m[1].length === 3 ? m[1].split('').map(c => c + c).join('') : m[1]);
  const named = /(fill|stroke|color)\s*[:=]\s*"?\s*(white|#fff\b)/i.test(t);
  if (!cols.length) return named;
  const lum = h => { const [r, g, b] = [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  return cols.every(c => lum(c) > 0.78);
}
const dataUrl = (type, u8) => `data:${type};base64,${b64(u8)}`;

/* Logo und dezente Grafik wie im Designer von der Website holen; gibt die Einfärbefarbe für helle Logos zurück */
async function restoreBrand(design) {
  const rf = design.ref;
  if (!rf || !rf.site) return '';
  let light = false, brand = null;
  const getBrand = async () => brand || (brand = await extractBrand(rf.site));
  try {
    if (rf.logo && !rf.logo.startsWith('inline:')) {
      const img = await fetchImage(rf.logo);
      if (img && img.w && img.h) { design.logo = { src: dataUrl(img.type, img.body), w: img.w, h: img.h }; if (img.type === 'image/svg+xml') light = svgIsLight(new TextDecoder().decode(img.body)); }
    } else if (rf.logo) {
      const list = await resolveLogos(await getBrand());
      const l = list[+rf.logo.slice(7)];
      if (l && l.inline) { design.logo = { src: dataUrl('image/svg+xml', new TextEncoder().encode(l.inline)), w: l.w, h: l.h }; light = svgIsLight(l.inline); }
    }
  } catch (e) { /* ohne Logo weiter */ }
  try {
    if (rf.decor >= 0) {
      const g = ((await getBrand()).graphics || []).slice(0, 3)[rf.decor];
      const color = design.header.color || '#16233a';
      if (g && g.inline) {
        let t = g.inline.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, '');
        if (!/xmlns=/.test(t)) t = t.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
        t = t.replace(/currentColor/g, color).replace(/\sclass\s*=\s*"[^"]*"/gi, '');
        const lineArt = /fill-none|fill="none"/i.test(g.inline) || !/\sfill="(?!none)/i.test(g.inline);
        t = t.replace(/<svg\b([^>]*)>/i, (m, a) => `<svg${a.replace(/\s(width|height|preserveAspectRatio)="[^"]*"/gi, '')} width="${g.w}" height="${g.h}" ${lineArt ? `fill="none" stroke="${color}"` : `fill="${color}"`}>`);
        design.decor = { src: dataUrl('image/svg+xml', new TextEncoder().encode(t)), w: g.w, h: g.h, opacity: 0.22, pos: rf.decorPos };
      } else if (g && g.url) {
        const img = await fetchImage(g.url);
        if (img) design.decor = { src: dataUrl(img.type, img.body), w: img.w, h: img.h, opacity: 0.22, pos: rf.decorPos };
      }
    }
  } catch (e) { /* ohne Grafik weiter */ }
  return rf.recolor || (light ? (design.header.color || '#16233a') : '');
}

export async function onRequest({ request, waitUntil }) {
  const url = new URL(request.url);
  const cache = caches.default;
  const hit = await cache.match(request);
  if (hit) return hit;
  let design;
  try { design = (await decodeShare(url.searchParams.get('d') || '')).design; }
  catch (e) { return Response.redirect(new URL('/img/og-app.png', url).toString(), 302); }
  if (!ready) ready = initWasm(wasmModule);
  await ready;
  const recolor = await restoreBrand(design);
  if (design.header.useLogo === false) design.logo = null;
  const fonts = [await googleFont('Noto Sans', 400), await googleFont('Noto Sans', 700)];
  const fam = design.brandFont && design.brandFont.family;
  const brandFamily = FAMILY.brand;
  if (fam && /^[A-Za-z0-9 ]{2,50}$/.test(fam)) {
    const [r, b] = [await googleFont(fam, 400), await googleFont(fam, 700)];
    if (r) { fonts.push(r); if (b) fonts.push(b); FAMILY.brand = `"${fam}", "Noto Sans", sans-serif`; }
  }
  let png;
  try {
    const site = design.ref && design.ref.site ? design.ref.site.replace(/^https?:\/\//, '').replace(/\/.*$/, '') : '';
    const svg = ogSvg(design, { site, recolor });
    const r = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 }, font: { fontBuffers: fonts.filter(Boolean), loadSystemFonts: false, defaultFontFamily: 'Noto Sans', sansSerifFamily: 'Noto Sans', serifFamily: 'Noto Sans' } });
    png = r.render().asPng();
  } finally { FAMILY.brand = brandFamily; }
  const res = new Response(png, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=604800, immutable' } });
  waitUntil(cache.put(request, res.clone()));
  return res;
}

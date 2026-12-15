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

async function restoreLogo(design) {
  const rf = design.ref;
  if (!rf || !rf.site || !rf.logo) return;
  try {
    if (!rf.logo.startsWith('inline:')) {
      const img = await fetchImage(rf.logo);
      if (img && img.w && img.h) design.logo = { src: `data:${img.type};base64,${b64(img.body)}`, w: img.w, h: img.h };
      return;
    }
    const brand = await extractBrand(rf.site);
    const list = await resolveLogos(brand);
    const l = list[+rf.logo.slice(7)];
    if (l && l.inline) design.logo = { src: `data:image/svg+xml;base64,${b64(new TextEncoder().encode(l.inline))}`, w: l.w, h: l.h };
    else if (l && l.url) { const img = await fetchImage(l.url); if (img) design.logo = { src: `data:${img.type};base64,${b64(img.body)}`, w: img.w, h: img.h }; }
  } catch (e) { /* ohne Logo weiter */ }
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
  await restoreLogo(design);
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
    const svg = ogSvg(design, { site });
    const r = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 }, font: { fontBuffers: fonts.filter(Boolean), loadSystemFonts: false, defaultFontFamily: 'Noto Sans', sansSerifFamily: 'Noto Sans', serifFamily: 'Noto Sans' } });
    png = r.render().asPng();
  } finally { FAMILY.brand = brandFamily; }
  const res = new Response(png, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=604800, immutable' } });
  waitUntil(cache.put(request, res.clone()));
  return res;
}

import { extractBrand, resolveLogos, BrandError } from '../../lib/brand.js';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
const json = (obj, status = 200, extra = {}) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff', ...CORS, ...extra } });

export async function onRequest({ request }) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method !== 'GET') return json({ error: 'Nur GET' }, 405, { Allow: 'GET, OPTIONS' });
  const url = new URL(request.url).searchParams.get('url');
  try {
    const brand = await extractBrand(url);
    const logos = await resolveLogos(brand);
    const { inlineSvgs, logos: _c, graphics, ...rest } = brand;
    // Grafiken: Inline-SVGs von Skripten befreien
    rest.graphics = (graphics || []).map(g => g.inline ? { inline: g.inline.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, ''), w: g.w, h: g.h } : g);
    return json({ ...rest, logos }, 200, { 'Cache-Control': 'public, max-age=600' });
  } catch (e) {
    const status = e instanceof BrandError ? e.status : 500;
    return json({ error: e instanceof BrandError ? e.message : 'Unerwarteter Fehler bei der Analyse.' }, status);
  }
}

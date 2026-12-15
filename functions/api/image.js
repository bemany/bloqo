import { fetchImage, BrandError } from '../../lib/brand.js';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS' };

export async function onRequest({ request }) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method !== 'GET') return new Response('Nur GET', { status: 405, headers: { Allow: 'GET, OPTIONS', ...CORS } });
  const url = new URL(request.url).searchParams.get('url');
  try {
    const img = await fetchImage(url);
    return new Response(img.body, { headers: {
      'Content-Type': img.type, 'Cache-Control': 'public, max-age=86400',
      'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      'X-Image-Width': String(img.w), 'X-Image-Height': String(img.h), 'Access-Control-Expose-Headers': 'X-Image-Width, X-Image-Height', ...CORS
    } });
  } catch (e) {
    const status = e instanceof BrandError ? e.status : 500;
    return new Response(e instanceof BrandError ? e.message : 'Fehler', { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', ...CORS } });
  }
}

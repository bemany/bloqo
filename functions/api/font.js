/* Freie Schrift von Google Fonts als TTF (nur offene Lizenzen, z. B. OFL). Speichert nichts.
   GET /api/font?family=Manrope&weight=700 */
const CORS = { 'Access-Control-Allow-Origin': '*' };
export async function onRequest({ request }) {
  const u = new URL(request.url);
  const family = (u.searchParams.get('family') || '').trim();
  const weight = Math.min(900, Math.max(100, Math.round((+u.searchParams.get('weight') || 400) / 100) * 100));
  if (!/^[A-Za-z0-9 ]{2,50}$/.test(family)) return new Response('Ungültiger Schriftname', { status: 400, headers: CORS });
  // Alte Browserkennung: Google liefert dann TrueType statt WOFF2
  const css = await fetch(`https://fonts.googleapis.com/css?family=${encodeURIComponent(family)}:${weight}`, { headers: { 'User-Agent': 'Mozilla/4.0' } });
  if (!css.ok) return new Response('Schrift nicht frei verfügbar', { status: 404, headers: CORS });
  const m = (await css.text()).match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.ttf)\)/);
  if (!m) return new Response('Schrift nicht frei verfügbar', { status: 404, headers: CORS });
  const ttf = await fetch(m[1]);
  if (!ttf.ok) return new Response('Schrift nicht ladbar', { status: 502, headers: CORS });
  const body = await ttf.arrayBuffer();
  if (body.byteLength > 3_000_000) return new Response('Schrift zu groß', { status: 413, headers: CORS });
  return new Response(body, { headers: { 'Content-Type': 'font/ttf', 'Cache-Control': 'public, max-age=2592000', 'X-Content-Type-Options': 'nosniff', ...CORS } });
}

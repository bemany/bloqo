/* Teilen-Link mit Vorschaubild: /s/<Design>?o=<Papier.Anzahl>
   Messenger und soziale Netzwerke lesen die OG-Angaben, Menschen landen sofort im Designer (#d=…). Gespeichert wird nichts. */
import { decodeShare } from '../../public/engine.js';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function onRequest({ request, params, env }) {
  const url = new URL(request.url);
  let token = String(params.token || '');
  let o = /^[a-z0-9]{1,30}\.\d{1,3}$/.test(url.searchParams.get('o') || '') ? url.searchParams.get('o') : '';
  let m = url.searchParams.get('m') === 'p' ? 'p' : '';
  // Kurzlink: ID im KV nachschlagen
  if (/^[0-9A-Za-z]{8}$/.test(token)) {
    const rec = env.LINKS ? await env.LINKS.get(token, 'json') : null;
    if (!rec) return new Response('Dieser Link ist abgelaufen oder unbekannt. Designs bleiben ein Jahr gespeichert.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    token = rec.d; o = rec.o || o; m = rec.m === 'p' ? 'p' : m;
  }
  let title = 'Notizblock mit eigenem Logo', desc = 'Gestaltet mit Bloqo. Öffnen, anpassen und drucken lassen.';
  try {
    const d = (await decodeShare(token)).design;
    const site = d.ref && d.ref.site ? d.ref.site.replace(/^https?:\/\//, '').replace(/\/.*$/, '') : '';
    const name = (d.header.title || site || '').trim();
    const sheets = d.pages.reduce((a, p) => a + p.count, 0);
    if (name) title = `Notizblock für ${name}`;
    desc = `${d.format} · ${sheets} Blatt · gestaltet mit Bloqo. Öffnen, anpassen und drucken lassen.`;
  } catch (e) { return Response.redirect(new URL('/app/', url).toString(), 302); }
  // Privatmodus-Links öffnen /privat/, Bilder lädt jede Person selbst hoch
  const app = `${m === 'p' ? '/privat/' : '/app/'}#d=${token}${o ? '&o=' + o : ''}`;
  const img = `${url.origin}/api/og?d=${token}&v=2`; // v erhöhen, wenn sich das Bild ändert (Caches)
  const html = `<!doctype html><html lang="de"><head><meta charset="utf-8">
<title>${esc(title)} · Bloqo</title>
<meta name="robots" content="noindex">
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Bloqo">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url.toString())}">
<meta property="og:image" content="${esc(img)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(img)}">
<meta http-equiv="refresh" content="0;url=${esc(app)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
</head><body style="font-family:system-ui;background:#ebe8e1;color:#16233a;display:grid;place-items:center;min-height:90vh">
<p>Design wird geöffnet … <a href="${esc(app)}">Weiter zum Designer</a></p></body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' } });
}

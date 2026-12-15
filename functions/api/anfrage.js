/* Druckanfrage per Mail über Resend. Speichert nichts.
   Umgebungsvariablen (Cloudflare Pages, Secrets): RESEND_API_KEY, ANFRAGE_TO, ANFRAGE_FROM (verifizierte Absenderadresse). */

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').slice(0, max).trim();

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return json({ error: 'Nur POST' }, 405);
  // nur von der eigenen Seite
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: 'Nicht erlaubt' }, 403);
  if (+(request.headers.get('content-length') || 0) > 20000) return json({ error: 'Anfrage zu groß' }, 413);
  if (!env.RESEND_API_KEY || !env.ANFRAGE_TO || !env.ANFRAGE_FROM) return json({ error: 'Anfragen sind noch nicht eingerichtet.', setup: false }, 503);
  let b;
  try { b = await request.json(); } catch { return json({ error: 'Ungültige Anfrage' }, 400); }
  if (b.website) return json({ ok: true }); // Honigtopf für Bots
  const name = clean(b.name, 100), email = clean(b.email, 200), note = clean(b.note, 2000);
  const summary = clean(b.summary, 3000), link = clean(b.link, 12000);
  if (!name) return json({ error: 'Bitte einen Namen angeben.' }, 400);
  if (!/^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i.test(email)) return json({ error: 'Bitte eine gültige E-Mail-Adresse angeben.' }, 400);
  const host = new URL(request.url).host;
  if (link && !link.startsWith(`https://${host}/app/#`) && !link.startsWith(`http://${host}/app/#`)) return json({ error: 'Ungültiger Design-Link.' }, 400);
  const text = `Neue Druckanfrage über ${host}\n\nName: ${name}\nE-Mail: ${email}\n\n${summary}\n\nNachricht:\n${note || '(keine)'}\n\nDesign-Link:\n${link || '(keiner)'}\n`;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.ANFRAGE_FROM, to: [env.ANFRAGE_TO], reply_to: email, subject: `Druckanfrage: ${name}`, text })
  });
  if (!res.ok) return json({ error: 'Senden fehlgeschlagen, bitte später noch einmal.' }, 502);
  return json({ ok: true });
}

/* Kurzlinks für geteilte Designs: POST /api/kurz {d, o} → {url: https://bloqo.de/s/<id>}
   Gespeichert wird nur das Design aus dem Link (Cloudflare KV, Bindung LINKS), ein Jahr lang, dann löscht KV es selbst.
   Gleiches Design ergibt dieselbe ID. Keine IP-Adressen, kein Konto. Ohne KV-Bindung: 503, der Designer nimmt dann den langen Link. */
import { decodeShare } from '../../public/engine.js';
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const TTL = 365 * 24 * 3600;
const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return json({ error: 'Nur POST' }, 405);
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: 'Nicht erlaubt' }, 403);
  if (!env.LINKS) return json({ error: 'Kurzlinks sind noch nicht eingerichtet.' }, 503);
  let b;
  try { b = await request.json(); } catch { return json({ error: 'Ungültige Anfrage' }, 400); }
  const d = String(b.d || ''), o = /^[a-z0-9]{1,30}\.\d{1,3}$/.test(b.o || '') ? b.o : '', m = b.m === 'p' ? 'p' : '';
  if (!d || d.length > 20000 || !/^[A-Za-z0-9_-]+$/.test(d)) return json({ error: 'Ungültiges Design' }, 400);
  try { await decodeShare(d); } catch { return json({ error: 'Ungültiges Design' }, 400); }
  // ID aus dem Inhalt: 8 Zeichen Base62 aus SHA-256
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(d + '|' + o + '|' + m)));
  let n = 0n; for (let i = 0; i < 8; i++) n = (n << 8n) | BigInt(h[i]);
  let id = ''; for (let i = 0; i < 8; i++) { id += B62[Number(n % 62n)]; n /= 62n; }
  await env.LINKS.put(id, JSON.stringify({ d, o, m }), { expirationTtl: TTL });
  return json({ url: `${new URL(request.url).origin}/s/${id}` });
}

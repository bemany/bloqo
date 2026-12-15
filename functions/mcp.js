/* Öffentlicher MCP-Server (Streamable HTTP, zustandslos, ohne Anmeldung).
   Erstellt Notizblatt-Designs, rendert Vorschauen als SVG und liest Marken von Websites.
   Es wird nichts gespeichert: Jede Anfrage steht für sich. */
import { DEFAULTS, PRESETS, ENUMS, merge, sanitize, renderSvg, encodeShare, pageSize, holeCount, pageDesign, PATTERN_NAMES, BINDINGS, RECIPES, applyRecipe } from '../public/engine.js';
import { PAPERS, quote, TIERS, BIND_COST } from '../public/pricing.js';
import { extractBrand, resolveLogos, fetchImage, BrandError } from '../lib/brand.js';

const SERVER = { name: 'bloqo', title: 'Bloqo', version: '1.0.0' };
const VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Authorization',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id'
};

const INSTRUCTIONS = `Gestaltet eigene Notizblöcke mit Logo (z. B. Firmengeschenke): Ringbuch mit Atoma- oder Discbound-System, Spirale, Abheftlochung, Abreißblock oder lose Blätter. Nichts wird gespeichert.
Ablauf: Optional extract_brand mit der Website der Firma, dann create_design mit recipe (z. B. notizblock, meeting, bujo), Farben und logo_url. Wenn ein Logo genutzt wird, header.title leer lassen, das Logo zeigt den Namen.
create_design liefert einen Link zur Web-App, dort öffnet sich das Design und lässt sich als druckfertiges PDF exportieren.
render_preview zeigt eine Seite als SVG. Löcher und Leimrand werden nie gedruckt, gebunden wird nach dem Druck.`;

const designSchema = {
  type: 'object',
  description: 'Teil-Design. Nur die Felder angeben, die sich ändern. Alle Felder und Grenzen liefert get_design_options. Beispiel: {"format":"A5","pattern":{"type":"dots","spacing":5},"header":{"title":"ACME GmbH","subtitle":"Notizen"},"accent":"#c8102e","footer":{"text":"acme.de"}}',
  additionalProperties: true
};

const TOOLS = [
  {
    name: 'list_presets',
    title: 'Vorlagen auflisten',
    description: 'Listet die Rezepte (fertige Blöcke wie Notizblock, Meeting-Block, Bullet Journal) und die Lineatur-Vorlagen.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false }
  },
  {
    name: 'get_design_options',
    title: 'Design-Optionen',
    description: 'Beschreibt alle Felder eines Designs mit Standardwerten, erlaubten Werten und Bedeutung.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false }
  },
  {
    name: 'extract_brand',
    title: 'Marke von Website lesen',
    description: 'Lädt eine öffentliche Website und liefert Firmenname, Logo-Kandidaten (als URL mit Maßen), Farbpalette und Schriften. Das Ergebnis enthält passende Argumente für create_design.',
    inputSchema: { type: 'object', properties: { url: { type: 'string', description: 'Website, z. B. "bemany.de" oder "https://www.example.com"' } }, required: ['url'], additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: true }
  },
  {
    name: 'create_design',
    title: 'Design erstellen',
    description: 'Erstellt ein vollständiges, geprüftes Design aus Vorlage und Änderungen. Liefert das Design als JSON (für den Import in der App), einen Link, der die App mit diesem Design öffnet, und Hinweise. Das Logo wird über logo_url eingebunden und beim Öffnen des Links geladen.',
    inputSchema: {
      type: 'object',
      properties: {
        recipe: { type: 'string', enum: RECIPES.map(r => r.id), description: 'Fertiger Block nach bewährtem Muster: ' + RECIPES.map(r => `${r.id} (${r.name}: ${r.desc})`).join('; ') },
        preset: { type: 'string', enum: Object.keys(PRESETS), description: 'Optionale Lineatur-Vorlage für den ersten Baustein' },
        design: designSchema,
        base_design: { type: 'object', description: 'Optional: ein vorhandenes Design (z. B. aus der App heruntergeladen), auf das preset und design angewendet werden', additionalProperties: true },
        logo_url: { type: 'string', description: 'Optional: öffentliche Bild-URL des Logos (PNG, JPG, WebP, GIF, SVG), z. B. aus extract_brand' },
        include_preview: { type: 'boolean', description: 'Zusätzlich die Vorderseite als SVG zurückgeben', default: false }
      },
      additionalProperties: false
    },
    annotations: { readOnlyHint: true, openWorldHint: true }
  },
  {
    name: 'price_quote',
    title: 'Richtpreis für Druck und Bindung',
    description: 'Berechnet einen Richtpreis für gedruckte und gebundene Notizblöcke (privater Hobby-Service auf Anfrage): Atoma-Lochung, Abheftlochung, Abreißblock oder lose. Mit Mengenrabatt, Versand in Deutschland und Aufschlüsselung.',
    inputSchema: { type: 'object', properties: {
      format: { type: 'string', enum: ['A4', 'A5', 'A6', 'A7', 'DL', 'Q100'], default: 'A5' },
      bind: { type: 'string', enum: Object.keys(BIND_COST), default: 'atoma' },
      blocks: { type: 'integer', minimum: 1, description: 'Anzahl Blöcke (wichtig für den Abreißblock)' },
      paper: { type: 'string', enum: Object.keys(PAPERS), default: 'premium100' },
      sheets: { type: 'integer', minimum: 1, description: 'Gesamtzahl der Blätter (alle Blöcke zusammen)' },
      cover_sheets: { type: 'integer', minimum: 0, default: 0, description: 'Davon Deckblätter auf Karton' },
      duplex: { type: 'boolean', default: true },
      shipping: { type: 'boolean', default: true }
    }, required: ['sheets'], additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false }
  },
  {
    name: 'render_preview',
    title: 'Vorschau als SVG',
    description: 'Rendert Vorder- oder Rückseite eines Designs als SVG in Millimetern (Endformat). Optional mit eingeblendeten Löchern.',
    inputSchema: {
      type: 'object',
      properties: {
        design: designSchema,
        side: { type: 'string', enum: ['front', 'back'], default: 'front' },
        page_index: { type: 'integer', minimum: 0, default: 0, description: 'Welcher Baustein aus design.pages (0 = erster)' },
        logo_url: { type: 'string', description: 'Optional: Logo-URL, wird in die Vorschau eingebettet' },
        show_holes: { type: 'boolean', default: false, description: 'Löcher als Orientierung einblenden (werden nie gedruckt)' }
      },
      required: ['design'],
      additionalProperties: false
    },
    annotations: { readOnlyHint: true, openWorldHint: true }
  }
];

const FIELD_DOCS = {
  name: 'Name des Designs (Dateiname beim Export)',
  format: 'A4, A5, A6, A7, DL (99 x 210), Q100 (100 x 100) oder custom (dann customW/customH in mm).',
  orientation: 'portrait oder landscape',
  bind: 'Bindung: atoma (Pilzschnitte, Atoma und Discbound), wire (Spirale), iso2 und iso4 (Abheftlochung), glue (Abreißblock, oben verleimt, meist einseitig), none (lose). Passende Werte für holeZone und back.on mit setzen: atoma 13, wire 12, iso 20, glue 7, none 0.',
  binding: 'Bindekante: left (Rückseite rechts) oder top',
  holeZone: 'Freier Rand für die Löcher in mm',
  margin: 'Rand an den übrigen Seiten in mm',
  pattern: 'type: lined | grid | dots | todo | cornell | meeting | bujo-daily (Punktraster mit Zeichen-Legende) | bujo-week (7 Tagesfelder) | bujo-month (Tage 1 bis 31 plus Aufgaben) | bujo-habits (Habit-Tracker) | bujo-future (6 Monatsfelder) | blank; spacing in mm; color #rrggbb; weight Linienstärke mm; dot Punktgröße mm; marginLine/marginPos/marginColor für eine senkrechte Randlinie',
  header: 'Kopf nur auf der Vorderseite: on, title, subtitle, font (sans|serif|mono, PDF nutzt Helvetica/Times/Courier), bold, titleSize/subSize in pt, color, align (left|center|right), logoPos (left|right), logoW mm, height mm, dateLabel (leer = kein Datumsfeld), rule (Trennlinie)',
  footer: 'text (leer = aus), size pt, align, color',
  accent: 'Akzentfarbe #rrggbb (Trennlinie, Kästchen, Farbkante)',
  band: 'Farbkante: pos none | binding | outer | top, width mm',
  bg: 'Papierton #rrggbb (#ffffff = weiß)',
  watermark: 'Logo als Wasserzeichen: on, opacity 0 bis 1, size Prozent der Breite',
  back: 'Rückseite: on (Lineatur gespiegelt), footer (Fußzeile auch hinten)',
  print: 'bleed Beschnitt mm, marks Schnittmarken',
  pages: 'Aufbau des Blocks als Liste von Bausteinen, z. B. [{"name":"","count":1,"header":false,"pattern":{"type":"cover"}},{"count":12,"pattern":{"type":"bujo-month"}},{"count":40,"pattern":{"type":"bujo-daily","spacing":5}}]. Jeder Baustein: count 1 bis 500, header true/false, pattern wie oben (type cover = Deckblatt mit großem Logo und Titel). Höchstens 12 Bausteine.',
  holes: 'Nur Vorschau: für atoma autoCount, count, pitch (Abstand mm), edge, head, slot; für wire die Teilung wire 3:1 oder 2:1'
};

function origin(request) { const u = new URL(request.url); return u.origin; }

async function appLink(request, design, logoUrl) {
  const token = await encodeShare(design);
  let link = `${origin(request)}/app/#d=${token}`;
  if (logoUrl) link += '&logo=' + encodeURIComponent(logoUrl);
  return link;
}

function summarize(d) {
  const { W, H } = pageSize(d);
  const pt0 = PATTERN_NAMES[d.pages[0].pattern.type];
  const pt = 'erster Baustein ' + pt0 + (d.pages[0].pattern.type !== 'blank' ? ` ${d.pages[0].pattern.spacing} mm` : '');
  const blk = d.pages.map(p => `${p.count} × ${p.name || PATTERN_NAMES[p.pattern.type]}`).join(', ');
  return `${d.format === 'custom' ? `${W} x ${H} mm` : d.format} ${d.orientation === 'landscape' ? 'quer' : 'hoch'}, Block: ${blk}, ${pt}, Bindung ${BINDINGS[d.bind].name}${d.bind !== 'none' ? ` ${d.binding === 'top' ? 'oben' : 'links'}` : ''}${holeCount(d) ? ` (${holeCount(d)} Löcher)` : ''}, Kopf: ${d.header.on ? `"${d.header.title}"` : 'aus'}, Akzent ${d.accent}${d.back.on ? ', mit Rückseite' : ''}`;
}

async function logoForPreview(url) {
  const img = await fetchImage(url);
  if (img.body.length > 600000) throw new BrandError('Logo ist für die Vorschau zu groß (max. 600 KB).', 413);
  let s = ''; for (let i = 0; i < img.body.length; i += 0x8000) s += String.fromCharCode.apply(null, img.body.subarray(i, i + 0x8000));
  return { src: `data:${img.type};base64,${btoa(s)}`, w: img.w || 300, h: img.h || 150 };
}

function buildDesign(args) {
  let base = args.base_design && typeof args.base_design === 'object' ? sanitize(args.base_design).design : DEFAULTS;
  if (args.recipe) {
    if (!RECIPES.some(r => r.id === args.recipe)) throw new BrandError(`Unbekanntes Rezept "${args.recipe}". Verfügbar: ${RECIPES.map(r => r.id).join(', ')}`);
    base = applyRecipe(base, args.recipe);
  }
  if (args.preset) {
    if (!PRESETS[args.preset]) throw new BrandError(`Unbekannte Vorlage "${args.preset}". Verfügbar: ${Object.keys(PRESETS).join(', ')}`);
    base = merge(base, PRESETS[args.preset].v);
  }
  const partial = args.design && typeof args.design === 'object' ? { ...args.design } : {};
  delete partial.logo;
  return sanitize(partial, base);
}

const text = t => ({ type: 'text', text: t });

async function callTool(name, args, request) {
  args = args || {};
  switch (name) {
    case 'list_presets':
      return { content: [text('Rezepte (ganze Blöcke, Parameter recipe):\n' + RECIPES.map(r => `- ${r.id}: ${r.name}, ${r.desc}`).join('\n') + '\n\nLineatur-Vorlagen (Parameter preset):\n' + Object.entries(PRESETS).map(([k, p]) => `- ${k}: ${p.d}`).join('\n'))] };

    case 'get_design_options':
      return { content: [text(JSON.stringify({ felder: FIELD_DOCS, erlaubteWerte: ENUMS, standard: { ...DEFAULTS, logo: null } }, null, 2))] };

    case 'extract_brand': {
      const brand = await extractBrand(args.url);
      const logos = (await resolveLogos(brand)).filter(l => l.url).map(l => ({ url: l.url, width: l.w, height: l.h, type: l.type, source: l.source }));
      const s = brand.suggestion;
      const suggested = {
        logo_url: logos[0]?.url,
        design: {
          name: `Notizblatt ${brand.name}`.slice(0, 80),
          accent: s.accent || undefined,
          header: { title: logos.length ? '' : s.title, subtitle: '', font: s.font, color: s.text || s.accent || undefined },
          footer: { text: s.footer }
        }
      };
      const out = { name: brand.name, url: brand.url, description: brand.description, logos, colors: brand.colors, fonts: brand.fonts, hinweis: 'Schriften: Das PDF nutzt Helvetica, Times oder Courier. Die erkannte Schrift wird ihrer Art nach zugeordnet (sans, serif, mono).', create_design_vorschlag: suggested };
      return { content: [text(JSON.stringify(out, null, 2))], structuredContent: out };
    }

    case 'create_design': {
      const { design, warnings } = buildDesign(args);
      if (args.logo_url) await fetchImage(args.logo_url).catch(e => { throw new BrandError('logo_url: ' + e.message); });
      const link = await appLink(request, design, args.logo_url);
      const content = [
        text(`Design erstellt: ${summarize(design)}.\n\nIn der App öffnen und als PDF exportieren:\n${link}${args.logo_url ? '\n\nDas Logo wird beim Öffnen des Links geladen.' : ''}${warnings.length ? '\n\nHinweise:\n- ' + warnings.join('\n- ') : ''}`),
        text('Design als JSON (in der App über "Design laden" importierbar):\n' + JSON.stringify({ app: 'atoma-notizblatt', ...design }, null, 2))
      ];
      if (args.include_preview) {
        const d2 = args.logo_url ? { ...design, logo: await logoForPreview(args.logo_url) } : design;
        content.push({ type: 'resource', resource: { uri: 'atoma://preview/front.svg', mimeType: 'image/svg+xml', text: renderSvg(pageDesign(d2, 0), 'front').svg } });
      }
      return { content, structuredContent: { link, design, warnings } };
    }

    case 'price_quote': {
      const q = quote({ format: args.format, paper: args.paper, bind: args.bind, blocks: args.blocks, sheets: args.sheets, coverSheets: args.cover_sheets, duplex: args.duplex !== false, shipping: args.shipping !== false });
      const papers = Object.entries(PAPERS).map(([k, p]) => `${k}: ${p.name}, ${p.desc}`).join('\n');
      return { content: [text(`Richtpreis: ${q.total.toFixed(2)} € netto, ${q.gross.toFixed(2)} € inkl. 19 % USt (${q.sheets} Blatt ${q.format}, ${q.paper}, ${q.bindLabel}, ${q.duplex ? 'beidseitig' : 'einseitig'}, Versand ${q.shipping.eur.toFixed(2)} € als ${q.shipping.name}). Pro Blatt ${q.perSheet.toFixed(2)} €, Aufschlag ${q.markupPct} % (${q.tier}). Mengenrabatt: Aufschlag ${TIERS.map(t => `${t.label} ${Math.round(t.markup * 100)} %`).join(', ')}. Alle Preise netto zzgl. 19 % USt. Bestellung nur auf Anfrage über die App (Schritt Fertig).\n\nPapiere:\n${papers}`)], structuredContent: q };
    }

    case 'render_preview': {
      const { design, warnings } = sanitize(args.design);
      if (args.logo_url) design.logo = await logoForPreview(args.logo_url);
      const side = args.side === 'back' ? 'back' : 'front';
      const pi = Math.min(Math.max(0, Math.round(+args.page_index || 0)), design.pages.length - 1);
      const svg = renderSvg(pageDesign(design, pi), side, { guides: !!args.show_holes, holes: !!args.show_holes }).svg;
      return {
        content: [
          text(`${side === 'back' ? 'Rückseite' : 'Vorderseite'}: ${summarize(design)}${warnings.length ? '\nHinweise: ' + warnings.join('; ') : ''}`),
          { type: 'resource', resource: { uri: `atoma://preview/${side}.svg`, mimeType: 'image/svg+xml', text: svg } }
        ]
      };
    }
  }
  return null;
}

async function handle(msg, request) {
  const isReq = msg && msg.id !== undefined && msg.id !== null;
  const reply = (result) => ({ jsonrpc: '2.0', id: msg.id, result });
  const fail = (code, message) => ({ jsonrpc: '2.0', id: isReq ? msg.id : null, error: { code, message } });
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return fail(-32600, 'Invalid Request');
  if (!isReq) return null; // Benachrichtigungen (z. B. notifications/initialized) brauchen keine Antwort

  switch (msg.method) {
    case 'initialize': {
      const want = msg.params && msg.params.protocolVersion;
      return reply({
        protocolVersion: VERSIONS.includes(want) ? want : VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER,
        instructions: INSTRUCTIONS
      });
    }
    case 'ping': return reply({});
    case 'tools/list': return reply({ tools: TOOLS });
    case 'tools/call': {
      const p = msg.params || {};
      if (!TOOLS.some(t => t.name === p.name)) return fail(-32602, `Unbekanntes Werkzeug: ${p.name}`);
      try {
        return reply(await callTool(p.name, p.arguments, request));
      } catch (e) {
        return reply({ isError: true, content: [text(e instanceof BrandError ? e.message : 'Fehler: ' + (e && e.message || e))] });
      }
    }
    case 'resources/list': return reply({ resources: [] });
    case 'prompts/list': return reply({ prompts: [] });
    default: return fail(-32601, `Methode nicht gefunden: ${msg.method}`);
  }
}

const jsonRes = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...CORS } });

export async function onRequest({ request }) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method === 'GET') {
    const accept = request.headers.get('accept') || '';
    if (accept.includes('text/event-stream')) return new Response(null, { status: 405, headers: { Allow: 'POST, OPTIONS', ...CORS } });
    return jsonRes({ name: SERVER.title, transport: 'streamable-http', endpoint: new URL(request.url).pathname, auth: 'keine', tools: TOOLS.map(t => t.name), info: 'MCP-Client mit dieser URL verbinden. Es wird nichts gespeichert.' });
  }
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST, GET, OPTIONS', ...CORS } });

  const len = +(request.headers.get('content-length') || 0);
  if (len > 2_000_000) return jsonRes({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Anfrage zu groß' } }, 413);
  let body;
  try { body = await request.json(); } catch { return jsonRes({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400); }

  if (Array.isArray(body)) {
    if (!body.length || body.length > 20) return jsonRes({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } }, 400);
    const out = (await Promise.all(body.map(m => handle(m, request)))).filter(Boolean);
    return out.length ? jsonRes(out) : new Response(null, { status: 202, headers: CORS });
  }
  const out = await handle(body, request);
  return out ? jsonRes(out) : new Response(null, { status: 202, headers: CORS });
}

/* Marke im Browser: Logo laden, auswerten, sortieren und auf ein Design anwenden.
   Die Website selbst liest /api/brand (Cloudflare Function), Bilder kommen über /api/image. */

export const blobToDataUrl = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
export function svgToDataUrl(svg) {
  const bytes = new TextEncoder().encode(svg); let s = '';
  bytes.forEach(b => { s += String.fromCharCode(b); });
  return 'data:image/svg+xml;base64,' + btoa(s);
}

/* Bild auf höchstens 1600 px bringen, als PNG; SVG und kleine Bilder werden hochgerechnet */
export function normalizeLogo(dataUrl, hint) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let vb = null;
      if (!img.naturalWidth && /^data:image\/svg\+xml/.test(dataUrl)) { try { const t = dataUrl.includes(';base64,') ? atob(dataUrl.split(',')[1]) : decodeURIComponent(dataUrl.split(',')[1]); const m = t.match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i); if (m) vb = [+m[1], +m[2]]; } catch (e) {} }
      const w = img.naturalWidth || (vb && vb[0]) || (hint && hint.w) || 800, h = img.naturalHeight || (vb && vb[1]) || (hint && hint.h) || 400;
      const scale = 1600 / Math.max(w, h);
      const s = Math.max(w, h) < 800 || scale < 1 ? scale : 1;
      const cw = Math.max(1, Math.round(w * s)), ch = Math.max(1, Math.round(h * s));
      const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      c.getContext('2d').drawImage(img, 0, 0, cw, ch);
      resolve({ src: c.toDataURL('image/png'), w: cw, h: ch });
    };
    img.onerror = () => reject(new Error('Bild nicht lesbar'));
    img.src = dataUrl;
  });
}

/* Logo auswerten: hell, Foto, weiße Anteile, Hauptfarbe, dunkelste Farbe */
export function analyzeLogo(dataUrl) {
  return new Promise(res => {
    const img = new Image();
    img.onload = () => {
      const k = 96 / Math.max(img.naturalWidth || 96, img.naturalHeight || 96, 1);
      const w = Math.max(1, Math.round((img.naturalWidth || 96) * k)), h = Math.max(1, Math.round((img.naturalHeight || 96) * k));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, w, h);
      let d; try { d = ctx.getImageData(0, 0, w, h).data; } catch (e) { res({}); return; }
      let n = 0, lum = 0, white = 0, dark = null, darkL = 1;
      const buckets = {}, seen = new Set();
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 128) continue;
        const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, sat = mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1));
        const L0 = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        n++; lum += L0; if (L0 > 0.93) white++;
        seen.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4));
        if (l < darkL && l < 0.35) { darkL = l; dark = [d[i], d[i + 1], d[i + 2]]; }
        if (sat > 0.35 && l > 0.18 && l < 0.82) {
          let hue = 0; const dd = mx - mn;
          if (mx === r) hue = ((g - b) / dd) % 6; else if (mx === g) hue = (b - r) / dd + 2; else hue = (r - g) / dd + 4;
          const key = Math.round(((hue * 60 + 360) % 360) / 20);
          const bk = buckets[key] || (buckets[key] = { n: 0, r: 0, g: 0, b: 0 });
          bk.n++; bk.r += d[i]; bk.g += d[i + 1]; bk.b += d[i + 2];
        }
      }
      const hex = c3 => '#' + c3.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
      const top = Object.values(buckets).sort((x, y) => y.n - x.n)[0];
      res({
        light: n > 0 && lum / n > 0.86,
        whiteShare: n ? white / n : 0,
        photo: n / (w * h) > 0.96 && seen.size > 900,
        accent: top && top.n > n * 0.06 ? hex([top.r / top.n, top.g / top.n, top.b / top.n]) : null,
        dark: dark ? hex(dark) : null,
        aspect: (img.naturalWidth || 1) / (img.naturalHeight || 1)
      });
    };
    img.onerror = () => res({ broken: true });
    img.src = dataUrl;
  });
}

export async function candidateData(l) {
  if (l.data) return l.data;
  if (l.inline) return (l.data = svgToDataUrl(l.inline));
  const r = await fetch('/api/image?url=' + encodeURIComponent(l.url));
  if (!r.ok) throw new Error('Bild nicht ladbar');
  return (l.data = await blobToDataUrl(await r.blob()));
}

/* Website lesen, Logos laden, auswerten und sortieren */
export async function fetchBrand(url) {
  const res = await fetch('/api/brand?url=' + encodeURIComponent(url.trim()));
  const data = await res.json().catch(() => ({ error: 'Antwort nicht lesbar' }));
  if (!res.ok || data.error) {
    const msg = data.error || 'Fehler ' + res.status;
    const e = new Error(/403|401|429|nicht geladen|antwortet/.test(msg) ? 'Diese Website lässt sich nicht automatisch lesen. Ladet das Logo einfach hoch.' : msg);
    throw e;
  }
  await Promise.all(data.logos.map(async l => { try { l.info = await analyzeLogo(await candidateData(l)); } catch (e) { l.info = { broken: true }; } }));
  data.logos = data.logos.filter(l => !l.info.broken).map(l => Object.assign(l, {
    rank: (l.score || 0) - (l.info.light ? 2 : 0) - (l.info.photo ? 15 : 0) - (l.info.whiteShare > 0.05 ? 3 : 0)
      + (l.info.dark ? 1 : 0) - (l.info.aspect > 4 && l.info.accent && l.info.dark ? 2 : 0)
      + Math.min(3, Math.log2(Math.max(1, l.w * l.h / 20000)))
  })).sort((a, b) => b.rank - a.rank);
  data.best = data.logos.find(l => !l.info.photo) || data.logos[0] || null;
  return data;
}

/* Helles Logo (für dunkle Websites) für weißes Papier dunkel einfärben, Transparenz bleibt */
export function recolorLogo(dataUrl, hex) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
      const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
      ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = hex; ctx.fillRect(0, 0, c.width, c.height);
      res(c.toDataURL('image/png'));
    };
    img.onerror = rej; img.src = dataUrl;
  });
}
/* Logo und Farben auf ein Design anwenden; der Name steht nicht doppelt neben dem Logo */
export async function applyLogo(st, l, brand) {
  st.logo = await normalizeLogo(await candidateData(l), l);
  if (l.info && l.info.light) {
    const dark = (brand && (brand.colors.find(c => c.role === 'Text') || {}).hex) || '#16233a';
    st.logo = Object.assign(st.logo, { src: await recolorLogo(st.logo.src, dark) });
    l.recolored = true; l.recolorHex = dark;
  }
  st.header.on = true;
  st.header.title = '';
  st.header.subtitle = '';
  const inf = l.info || {};
  const pal = brand ? brand.colors : [];
  st.accent = printable(inf.accent || (pal.find(c => c.role === 'Akzent') || {}).hex || st.accent);
  st.header.color = inf.dark || (pal.find(c => c.role === 'Text') || {}).hex || '#1d232b';
}
export function applySiteInfo(st, brand) {
  const s = brand.suggestion || {};
  if (s.footer) st.footer.text = s.footer;
  st.name = ('Notizblock ' + (brand.name || '')).trim().slice(0, 80);
  st.header.font = s.font || 'sans';
  if (!st.logo) { st.header.title = (brand.name || '').slice(0, 120); if (s.accent) st.accent = s.accent; if (s.text) st.header.color = s.text; }
}
/* Mögliche Akzentfarben: Logo zuerst, dann Website */
export function accentChoices(brand) {
  if (!brand) return [];
  return [...new Set([brand.picked && brand.picked.info && brand.picked.info.accent, ...brand.colors.filter(c => c.role === 'Akzent').map(c => c.hex), '#1d232b'].filter(Boolean))].slice(0, 7);
}

/* Farbschemata aus Website und Logo: Akzent, Textfarbe, Linienfarbe */
const hx = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
const toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const tint = (h, k) => toHex(hx(h).map(v => v + (255 - v) * k));   // k=0.7: 70 % zu Weiß
const lumOf = h => { const [r, g, b] = hx(h).map(v => v / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/* Druckfest: Akzent mit mindestens 3:1 Kontrast zu Weiß und ohne Neon, Linien sichtbar aber zurückhaltend */
const relLum = h => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; const [r, g, b] = hx(h); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
export const contrastWhite = h => 1.05 / (relLum(h) + 0.05);
function toHsl(h) { let [r, g, b] = hx(h).map(v => v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let hh = 0, ss = 0; const l = (mx + mn) / 2; if (mx !== mn) { const d = mx - mn; ss = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh /= 6; } return [hh, ss, l]; }
function fromHsl(hh, ss, l) { const f = n => { const k = (n + hh * 12) % 12, a = ss * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return toHex([f(0), f(8), f(4)].map(v => v * 255)); }
export function printable(h) {
  let [hh, ss, l] = toHsl(h);
  if (ss > 0.85 && l > 0.45) ss = 0.85;                      // Neon zähmen (CMYK)
  let out = fromHsl(hh, ss, l);
  while (contrastWhite(out) < 3 && l > 0.05) { l -= 0.03; out = fromHsl(hh, ss, l); }
  return out;
}
export function printableLine(h) {                            // Linienfarbe: Helligkeit etwa 78 %
  const [hh, ss] = toHsl(h);
  return fromHsl(hh, Math.min(ss, 0.35), 0.78);
}
export const PRINT_PALETTE = ['#16233a', '#1f3a5f', '#2f5a8f', '#0e7490', '#0f766e', '#15803d', '#4d7c0f', '#a16207', '#c2410c', '#b91c1c', '#9f1239', '#be185d', '#7e22ce', '#4338ca', '#475569', '#1d232b'];

export function colorSchemes(brand, logoInfo) {
  const site = brand ? brand.colors.filter(c => c.role === 'Akzent').map(c => c.hex) : [];
  const siteDark = brand ? (brand.colors.find(c => c.role === 'Text') || {}).hex : null;
  const primary = (logoInfo && logoInfo.accent) || site[0] || '#2f5a8f';
  const second = site.find(h => h !== primary && Math.abs(lumOf(h) - lumOf(primary)) > 0.05) || site[1] || null;
  const dark = (logoInfo && logoInfo.dark) || (siteDark && lumOf(siteDark) < 0.25 ? siteDark : '#1d232b');
  const p1 = printable(primary), p2 = second && printable(second);
  const list = [
    { id: 'marke', name: 'Markenfarbe', accent: p1, text: dark, line: '#bcc3cb' },
    { id: 'getoent', name: 'Getönte Linien', accent: p1, text: dark, line: printableLine(p1) },
    p2 && p2 !== p1 && { id: 'zweit', name: 'Zweitfarbe', accent: p2, text: dark, line: printableLine(p2) },
    { id: 'schlicht', name: 'Schlicht', accent: dark, text: dark, line: '#bcc3cb' }
  ].filter(Boolean);
  return list;
}
export function applyScheme(st, sc) {
  st.accent = sc.accent; st.header.color = sc.text; st.footer.color = tint(sc.text, 0.45);
  st.scheme = sc.id;
  for (const p of st.pages) if (p.pattern.type !== 'cover') p.pattern.color = sc.line;
}

/* Schemata ohne Marke */
export const PRESET_SCHEMES = [
  { id: 'navy', name: 'Navy', accent: '#1f3a5f', text: '#16233a', line: '#b9c2cc' },
  { id: 'petrol', name: 'Petrol', accent: '#0f766e', text: '#123c38', line: '#b5d6d2' },
  { id: 'bordeaux', name: 'Bordeaux', accent: '#9f1239', text: '#3b0d1c', line: '#e3c3cc' },
  { id: 'koralle', name: 'Koralle', accent: '#ff6b4a', text: '#16233a', line: '#f3cfc6' },
  { id: 'schlicht', name: 'Schlicht', accent: '#1d232b', text: '#1d232b', line: '#c4c8ce' }
];

/* Hintergrundgrafik aufbereiten: Strichfarbe setzen (Farbe kommt oft nur aus dem CSS der Website) und als PNG rastern */
export async function prepareGraphic(g, color) {
  let url;
  if (g.inline) {
    let t = g.inline;
    if (!/xmlns=/.test(t)) t = t.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    t = t.replace(/currentColor/g, color).replace(/\sclass\s*=\s*"[^"]*"/gi, '');
    const lineArt = /fill-none|fill="none"/i.test(g.inline) || !/\sfill="(?!none)/i.test(g.inline);
    t = t.replace(/<svg\b([^>]*)>/i, (m, a) => `<svg${a.replace(/\s(width|height|preserveAspectRatio)="[^"]*"/gi, '')} width="${g.w}" height="${g.h}" ${lineArt ? `fill="none" stroke="${color}"` : `fill="${color}"`}>`);
    url = svgToDataUrl(t);
  } else {
    const r = await fetch('/api/image?url=' + encodeURIComponent(g.url));
    if (!r.ok) throw new Error('Grafik nicht ladbar');
    url = await blobToDataUrl(await r.blob());
  }
  return await new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const w0 = img.naturalWidth || g.w || 1200, h0 = img.naturalHeight || g.h || 360, k = 2400 / w0;
      const c = document.createElement('canvas'); c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      res({ src: c.toDataURL('image/png'), w: c.width, h: c.height });
    };
    img.onerror = () => rej(new Error('Grafik nicht lesbar'));
    img.src = url;
  });
}

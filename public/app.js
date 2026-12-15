/* Atoma Notizblatt Designer
   Alles läuft im Browser. Zwischenstand liegt im localStorage dieses Browsers,
   Sicherung und Weitergabe über JSON-Download und Import. */
(function () {
  'use strict';

  const STORE_KEY = 'atoma-notiz-design-v1';
  const FORMATS = {
    A4: [210, 297], A5: [148, 210], A6: [105, 148], A7: [74, 105]
  };

  /* ---------- Standarddesign ---------- */
  const DEFAULTS = {
    v: 1,
    name: 'Mein Notizblatt',
    format: 'A5', customW: 148, customH: 210, orientation: 'portrait',
    binding: 'left', holeZone: 13, margin: 8,
    pattern: { type: 'lined', spacing: 7, color: '#b9c2cc', weight: 0.2, dot: 0.5, marginLine: false, marginPos: 20, marginColor: '#e0a3a3' },
    header: {
      on: true, height: 18, title: 'Firmenname', subtitle: 'Notizen', font: 'sans', bold: true,
      titleSize: 13, subSize: 8, color: '#1f3a5f', align: 'left', logoPos: 'left', logoW: 22,
      dateLabel: 'Datum', rule: true
    },
    logo: null, // {src, w, h}
    footer: { text: 'www.beispiel.de', size: 7, align: 'center', color: '#8a94a0' },
    accent: '#1f3a5f',
    band: { pos: 'none', width: 4 },
    bg: '#ffffff',
    watermark: { on: false, opacity: 0.07, size: 60 },
    back: { on: true, footer: false },
    print: { bleed: 3, marks: true },
    holes: { autoCount: true, count: 8, pitch: 25.4, edge: 6, head: 6, slot: 3 }
  };

  const PRESETS = {
    'Klassisch liniert': { pattern: { type: 'lined', spacing: 7, color: '#b9c2cc', weight: 0.2, marginLine: false }, band: { pos: 'none', width: 4 }, header: { align: 'left', rule: true } },
    'Punktraster': { pattern: { type: 'dots', spacing: 5, color: '#9aa4ae', dot: 0.5 }, band: { pos: 'binding', width: 4 }, header: { align: 'left', rule: false } },
    'Kariert': { pattern: { type: 'grid', spacing: 5, color: '#c9d1da', weight: 0.15 }, band: { pos: 'none', width: 4 }, header: { align: 'left', rule: true } },
    'To-do': { pattern: { type: 'todo', spacing: 8, color: '#b9c2cc', weight: 0.2 }, band: { pos: 'outer', width: 3 }, header: { align: 'left', rule: true } },
    'Cornell': { pattern: { type: 'cornell', spacing: 7, color: '#b9c2cc', weight: 0.2 }, band: { pos: 'none', width: 4 }, header: { align: 'left', rule: true } },
    'Meeting': { pattern: { type: 'meeting', spacing: 7, color: '#b9c2cc', weight: 0.2 }, band: { pos: 'top', width: 5 }, header: { align: 'left', rule: true } },
    'Leer mit Logo': { pattern: { type: 'blank' }, watermark: { on: true, opacity: 0.06, size: 60 }, band: { pos: 'none', width: 4 }, header: { rule: false } }
  };

  /* ---------- Zustand ---------- */
  let state = load() || clone(DEFAULTS);
  let side = 'front';

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function merge(base, over) {
    const out = clone(base);
    for (const k in over) {
      if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base[k] && typeof base[k] === 'object') out[k] = merge(base[k], over[k]);
      else out[k] = over[k];
    }
    return out;
  }
  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return null;
      return merge(DEFAULTS, JSON.parse(raw));
    } catch (e) { return null; }
  }
  let saveTimer;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const el = document.getElementById('savestate');
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify(state));
        el.textContent = 'Im Browser zwischengespeichert';
      } catch (e) {
        try {
          const s = clone(state); s.logo = null;
          localStorage.setItem(STORE_KEY, JSON.stringify(s));
          el.textContent = 'Logo zu groß für den Zwischenspeicher, bitte Design herunterladen';
        } catch (e2) { el.textContent = 'Zwischenspeichern nicht möglich'; }
      }
    }, 300);
  }
  const get = (path) => path.split('.').reduce((o, k) => o && o[k], state);
  const set = (path, val) => {
    const ks = path.split('.'); let o = state;
    for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]];
    o[ks[ks.length - 1]] = val;
  };

  /* ---------- Geometrie ---------- */
  function pageSize(st) {
    let [w, h] = st.format === 'custom' ? [+st.customW || 100, +st.customH || 150] : FORMATS[st.format];
    if (st.orientation === 'landscape') [w, h] = [Math.max(w, h), Math.min(w, h)];
    else [w, h] = [Math.min(w, h), Math.max(w, h)];
    return { W: w, H: h };
  }
  function bindEdge(st, s) {
    if (st.binding === 'top') return 'top';
    return s === 'back' ? 'right' : 'left';
  }
  function holeCount(st) {
    const { W, H } = pageSize(st);
    const L = st.binding === 'top' ? W : H;
    if (!st.holes.autoCount) return Math.max(1, Math.round(st.holes.count));
    return Math.max(2, Math.floor((L - 30) / (+st.holes.pitch || 25.4)) + 1);
  }

  /* ---------- Textmessung (Arial/Liberation entsprechen Helvetica in der Breite) ---------- */
  const mctx = document.createElement('canvas').getContext('2d');
  const FAMILY = {
    sans: 'Helvetica, Arial, "Liberation Sans", sans-serif',
    serif: '"Times New Roman", Times, "Liberation Serif", serif',
    mono: '"Courier New", Courier, "Liberation Mono", monospace'
  };
  const MM = 25.4 / 72;
  function textW(s, sizePt, font) {
    const fam = font.replace('-b', ''), bold = font.endsWith('-b');
    mctx.font = `${bold ? 'bold ' : ''}100px ${FAMILY[fam]}`;
    return mctx.measureText(s).width / 100 * sizePt * MM;
  }
  function fitText(s, sizePt, font, maxW) {
    if (textW(s, sizePt, font) <= maxW) return s;
    let t = s;
    while (t.length > 1 && textW(t + '…', sizePt, font) > maxW) t = t.slice(0, -1);
    return t + '…';
  }

  /* ---------- Szene bauen (mm, Ursprung oben links im Endformat) ---------- */
  function buildScene(st, s, bleed) {
    const { W, H } = pageSize(st);
    const out = [];
    const edge = bindEdge(st, s);
    const hz = +st.holeZone, m = +st.margin;
    const p = st.pattern;
    const lc = p.color, lw = +p.weight || 0.2;

    // Hintergrund
    if (st.bg && st.bg.toLowerCase() !== '#ffffff') out.push({ t: 'rect', x: -bleed, y: -bleed, w: W + 2 * bleed, h: H + 2 * bleed, fill: st.bg });

    // Farbkante
    const bw = +st.band.width;
    if (st.band.pos !== 'none' && bw > 0) {
      let pos = st.band.pos;
      if (pos === 'binding') pos = edge; else if (pos === 'outer') pos = { left: 'right', right: 'left', top: 'bottom' }[edge];
      const r = {
        left: [-bleed, -bleed, bw + bleed, H + 2 * bleed], right: [W - bw, -bleed, bw + bleed, H + 2 * bleed],
        top: [-bleed, -bleed, W + 2 * bleed, bw + bleed], bottom: [-bleed, H - bw, W + 2 * bleed, bw + bleed]
      }[pos];
      out.push({ t: 'rect', x: r[0], y: r[1], w: r[2], h: r[3], fill: st.accent });
    }

    // Inhaltsbereich
    let x0 = m, x1 = W - m, y0 = m, y1 = H - m;
    if (edge === 'left') x0 = Math.max(m, hz);
    if (edge === 'right') x1 = W - Math.max(m, hz);
    if (edge === 'top') y0 = Math.max(m, hz);
    // Farbkante nicht überdecken
    if (st.band.pos !== 'none' && bw > 0) {
      let pos = st.band.pos;
      if (pos === 'binding') pos = edge; else if (pos === 'outer') pos = { left: 'right', right: 'left', top: 'bottom' }[edge];
      if (pos === 'left') x0 = Math.max(x0, bw + 3);
      if (pos === 'right') x1 = Math.min(x1, W - bw - 3);
      if (pos === 'top') y0 = Math.max(y0, bw + 3);
      if (pos === 'bottom') y1 = Math.min(y1, H - bw - 3);
    }
    const cw = x1 - x0;

    // Kopf (nur Vorderseite)
    const h = st.header;
    let top = y0;
    if (s === 'front' && h.on) {
      const hh = +h.height;
      const tf = h.font + (h.bold ? '-b' : '');
      const sf = h.font;
      let tx0 = x0, tx1 = x1;
      if (st.logo && st.logo.src) {
        const maxH = hh - 3, maxW = +h.logoW;
        let lw2 = maxW, lh2 = lw2 * st.logo.h / st.logo.w;
        if (lh2 > maxH) { lh2 = maxH; lw2 = lh2 * st.logo.w / st.logo.h; }
        const ly = y0 + (hh - 1 - lh2) / 2;
        const lx = h.logoPos === 'right' ? x1 - lw2 : x0;
        out.push({ t: 'image', key: 'logo', src: st.logo.src, x: lx, y: ly, w: lw2, h: lh2 });
        if (h.logoPos === 'right') tx1 = lx - 4; else tx0 = lx + lw2 + 4;
      }
      // Datumsfeld
      let dateW = 0;
      if (h.dateLabel && h.align !== 'right') {
        const ds = 7, lab = h.dateLabel + ':';
        const labW = textW(lab, ds, 'sans');
        dateW = labW + 2 + 26;
        const dxEnd = h.logoPos === 'right' && st.logo && st.logo.src ? tx1 : x1;
        const by = y0 + hh - 3;
        out.push({ t: 'text', s: lab, x: dxEnd - dateW, y: by, size: ds, font: 'sans', c: h.color });
        out.push({ t: 'line', x1: dxEnd - 26, y1: by + 0.6, x2: dxEnd, y2: by + 0.6, c: lc, w: 0.2 });
        if (dxEnd === tx1) tx1 -= dateW + 4; else tx1 = Math.min(tx1, dxEnd - dateW - 4);
      }
      const avail = Math.max(10, tx1 - tx0);
      const lines = [];
      if (h.title) lines.push({ s: fitText(h.title, +h.titleSize, tf, avail), size: +h.titleSize, font: tf });
      if (h.subtitle) lines.push({ s: fitText(h.subtitle, +h.subSize, sf, avail), size: +h.subSize, font: sf });
      const totalH = lines.reduce((a, l) => a + l.size * MM * 1.15, 0);
      let by = y0 + (hh - 1 - totalH) / 2;
      for (const l of lines) {
        by += l.size * MM * 0.95;
        const w = textW(l.s, l.size, l.font);
        let x = tx0;
        if (h.align === 'center') x = x0 + (cw - w) / 2;
        if (h.align === 'right') x = tx1 - w;
        out.push({ t: 'text', s: l.s, x, y: by, size: l.size, font: l.font, c: h.color });
        by += l.size * MM * 0.2;
      }
      if (h.rule) out.push({ t: 'line', x1: x0, y1: y0 + hh, x2: x1, y2: y0 + hh, c: st.accent, w: 0.35 });
      top = y0 + hh + 3;
    }

    // Fuß
    let bottom = y1;
    const f = st.footer;
    const showFooter = f.text && (s === 'front' || st.back.footer);
    if (showFooter) {
      const fs = +f.size, w = textW(f.text, fs, 'sans');
      const x = f.align === 'left' ? x0 : f.align === 'right' ? x1 - w : x0 + (cw - w) / 2;
      out.push({ t: 'text', s: fitText(f.text, fs, 'sans', cw), x, y: y1 - 0.5, size: fs, font: 'sans', c: f.color });
      bottom = y1 - fs * MM - 3;
    }

    // Wasserzeichen
    if (st.watermark.on && st.logo && st.logo.src) {
      const ww = cw * (+st.watermark.size / 100);
      const wh = ww * st.logo.h / st.logo.w;
      const ah = bottom - top;
      const sc = wh > ah * 0.8 ? (ah * 0.8) / wh : 1;
      out.push({ t: 'image', key: 'logo', src: st.logo.src, x: x0 + (cw - ww * sc) / 2, y: top + (ah - wh * sc) / 2, w: ww * sc, h: wh * sc, alpha: +st.watermark.opacity });
    }

    // Muster
    const sp = Math.max(2, +p.spacing || 7);
    const ah = bottom - top;
    const hLines = (fromX, toX, yA, yB) => {
      const ys = [];
      for (let y = yA + sp; y <= yB + 0.01; y += sp) ys.push(y);
      ys.forEach(y => out.push({ t: 'line', x1: fromX, y1: y, x2: toX, y2: y, c: lc, w: lw }));
      return ys;
    };
    switch (p.type) {
      case 'lined': {
        hLines(x0, x1, top, bottom);
        break;
      }
      case 'grid': {
        const nx = Math.floor(cw / sp), ny = Math.floor(ah / sp);
        const gx = x0 + (cw - nx * sp) / 2, gy = top + (ah - ny * sp) / 2;
        for (let i = 0; i <= nx; i++) out.push({ t: 'line', x1: gx + i * sp, y1: gy, x2: gx + i * sp, y2: gy + ny * sp, c: lc, w: lw });
        for (let j = 0; j <= ny; j++) out.push({ t: 'line', x1: gx, y1: gy + j * sp, x2: gx + nx * sp, y2: gy + j * sp, c: lc, w: lw });
        break;
      }
      case 'dots': {
        const nx = Math.floor(cw / sp), ny = Math.floor(ah / sp);
        const gx = x0 + (cw - nx * sp) / 2, gy = top + (ah - ny * sp) / 2;
        const r = Math.max(0.1, (+p.dot || 0.5) / 2);
        for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) out.push({ t: 'circle', cx: gx + i * sp, cy: gy + j * sp, r, fill: lc });
        break;
      }
      case 'todo': {
        const box = Math.min(sp * 0.55, 4.2);
        const lx = x0 + box + 2.5;
        hLines(lx, x1, top, bottom).forEach(y => {
          out.push({ t: 'rect', x: x0, y: y - sp / 2 - box / 2 - 0.4, w: box, h: box, stroke: st.accent, sw: 0.25 });
        });
        break;
      }
      case 'cornell': {
        const sumH = Math.max(ah * 0.2, sp * 3);
        const cueX = (edge === 'right') ? x1 - cw * 0.28 : x0 + cw * 0.28;
        const ySum = bottom - sumH;
        hLines(x0, x1, top, ySum);
        out.push({ t: 'line', x1: cueX, y1: top, x2: cueX, y2: ySum, c: st.accent, w: 0.3 });
        out.push({ t: 'line', x1: x0, y1: ySum, x2: x1, y2: ySum, c: st.accent, w: 0.3 });
        out.push({ t: 'text', s: 'Zusammenfassung', x: x0, y: ySum + 4, size: 6.5, font: 'sans', c: st.accent });
        break;
      }
      case 'meeting': {
        const labels = ['Thema', 'Teilnehmer', 'Ziel'];
        let y = top;
        labels.forEach(l => {
          y += sp;
          out.push({ t: 'text', s: l, x: x0, y: y - 1.2, size: 6.5, font: 'sans', c: st.accent });
          out.push({ t: 'line', x1: x0 + 20, y1: y, x2: x1, y2: y, c: lc, w: lw });
        });
        y += sp * 0.6;
        out.push({ t: 'line', x1: x0, y1: y, x2: x1, y2: y, c: st.accent, w: 0.3 });
        const actH = Math.max(sp * 4, ah * 0.25);
        const yAct = bottom - actH;
        hLines(x0, x1, y, yAct - sp * 0.4);
        out.push({ t: 'line', x1: x0, y1: yAct, x2: x1, y2: yAct, c: st.accent, w: 0.3 });
        out.push({ t: 'text', s: 'Nächste Schritte', x: x0, y: yAct + 4, size: 6.5, font: 'sans', c: st.accent });
        const box = Math.min(sp * 0.5, 3.6);
        for (let yy = yAct + 5 + sp; yy <= bottom + 0.01; yy += sp) {
          out.push({ t: 'rect', x: x0, y: yy - sp / 2 - box / 2 - 0.4, w: box, h: box, stroke: st.accent, sw: 0.25 });
          out.push({ t: 'line', x1: x0 + box + 2.5, y1: yy, x2: x1, y2: yy, c: lc, w: lw });
        }
        break;
      }
      default: break;
    }
    if (p.marginLine && ['lined', 'todo', 'grid'].includes(p.type)) {
      const mx = edge === 'right' ? x1 - +p.marginPos : x0 + +p.marginPos;
      out.push({ t: 'line', x1: mx, y1: top, x2: mx, y2: bottom, c: p.marginColor, w: 0.3 });
    }
    return { W, H, items: out, edge, box: { x0, x1, y0, y1 } };
  }

  /* ---------- Löcher (nur Vorschau) ---------- */
  function holeShapes(st, sc) {
    const n = holeCount(st), pitch = +st.holes.pitch, e = +st.holes.edge, r = +st.holes.head / 2, sw = +st.holes.slot;
    const L = sc.edge === 'top' ? sc.W : sc.H;
    const start = (L - (n - 1) * pitch) / 2;
    const res = [];
    for (let i = 0; i < n; i++) {
      const a = start + i * pitch;
      if (sc.edge === 'left') res.push({ cx: e, cy: a, slot: [0, a - sw / 2, e, sw] });
      if (sc.edge === 'right') res.push({ cx: sc.W - e, cy: a, slot: [sc.W - e, a - sw / 2, e, sw] });
      if (sc.edge === 'top') res.push({ cx: a, cy: e, slot: [a - sw / 2, 0, sw, e] });
    }
    return { r, list: res, n, start };
  }

  /* ---------- SVG ---------- */
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function itemsToSvg(items) {
    return items.map(it => {
      switch (it.t) {
        case 'rect': return `<rect x="${it.x}" y="${it.y}" width="${it.w}" height="${it.h}" fill="${it.fill || 'none'}"${it.stroke ? ` stroke="${it.stroke}" stroke-width="${it.sw || 0.2}"` : ''}/>`;
        case 'line': return `<line x1="${it.x1}" y1="${it.y1}" x2="${it.x2}" y2="${it.y2}" stroke="${it.c}" stroke-width="${it.w}"/>`;
        case 'circle': return `<circle cx="${it.cx}" cy="${it.cy}" r="${it.r}" fill="${it.fill || 'none'}"${it.stroke ? ` stroke="${it.stroke}" stroke-width="${it.sw}"` : ''}/>`;
        case 'text': {
          const fam = it.font.replace('-b', ''), bold = it.font.endsWith('-b');
          return `<text x="${it.x}" y="${it.y}" font-size="${it.size * MM}" font-family='${FAMILY[fam]}'${bold ? ' font-weight="bold"' : ''} fill="${it.c}" xml:space="preserve">${esc(it.s)}</text>`;
        }
        case 'image': return `<image href="${it.src}" x="${it.x}" y="${it.y}" width="${it.w}" height="${it.h}" preserveAspectRatio="none"${it.alpha != null ? ` opacity="${it.alpha}"` : ''}/>`;
      }
      return '';
    }).join('');
  }
  function renderSvg(st, s, opts) {
    const bleed = opts.bleed ? +st.print.bleed : 0;
    const sc = buildScene(st, s, bleed);
    const { W, H } = sc;
    const vb = `${-bleed} ${-bleed} ${W + 2 * bleed} ${H + 2 * bleed}`;
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${W + 2 * bleed}mm" height="${H + 2 * bleed}mm">`;
    svg += `<defs><clipPath id="clip"><rect x="${-bleed}" y="${-bleed}" width="${W + 2 * bleed}" height="${H + 2 * bleed}"/></clipPath></defs>`;
    svg += `<rect x="${-bleed}" y="${-bleed}" width="${W + 2 * bleed}" height="${H + 2 * bleed}" fill="#fff"/>`;
    svg += `<g clip-path="url(#clip)">${itemsToSvg(sc.items)}</g>`;
    if (opts.guides) {
      if (bleed) svg += `<rect x="0" y="0" width="${W}" height="${H}" fill="none" stroke="#e5484d" stroke-width="0.25" stroke-dasharray="1.5 1"/>`;
      const z = +st.holeZone;
      const zr = { left: [0, 0, z, H], right: [W - z, 0, z, H], top: [0, 0, W, z] }[sc.edge];
      if (opts.holes) {
        svg += `<rect x="${zr[0]}" y="${zr[1]}" width="${zr[2]}" height="${zr[3]}" fill="#2f80ed" fill-opacity="0.06"/>`;
        const hs = holeShapes(st, sc);
        svg += '<g fill="#3a4350" fill-opacity="0.82">';
        hs.list.forEach(hh => {
          svg += `<circle cx="${hh.cx}" cy="${hh.cy}" r="${hs.r}"/><rect x="${hh.slot[0]}" y="${hh.slot[1]}" width="${hh.slot[2]}" height="${hh.slot[3]}"/>`;
        });
        svg += '</g>';
      }
    }
    svg += '</svg>';
    return { svg, sc };
  }

  /* ---------- PDF ---------- */
  function paintItems(pt, items, ox, oy) {
    for (const it of items) {
      switch (it.t) {
        case 'rect': pt.rect(it.x + ox, it.y + oy, it.w, it.h, it.fill, it.stroke, it.sw); break;
        case 'line': pt.line(it.x1 + ox, it.y1 + oy, it.x2 + ox, it.y2 + oy, it.c, it.w); break;
        case 'circle': pt.circle(it.cx + ox, it.cy + oy, it.r, it.fill, it.stroke, it.sw); break;
        case 'text': pt.text(it.s, it.x + ox, it.y + oy, it.size, it.font, it.c); break;
        case 'image':
          pt.save(); if (it.alpha != null) pt.alpha(it.alpha);
          pt.image(it.key, it.src, it.x + ox, it.y + oy, it.w, it.h); pt.restore(); break;
      }
    }
  }
  function cropMarks(pt, x, y, w, h, off, len) {
    const c = '#000000', lw = 0.1;
    [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].forEach(([cx, cy]) => {
      const sx = cx === x ? -1 : 1, sy = cy === y ? -1 : 1;
      pt.line(cx + sx * off, cy, cx + sx * (off + len), cy, c, lw);
      pt.line(cx, cy + sy * off, cx, cy + sy * (off + len), c, lw);
    });
  }
  function sides(st) { return st.back.on ? ['front', 'back'] : ['front']; }

  async function exportPrintPdf() {
    const st = state, bleed = +st.print.bleed, slug = st.print.marks ? 8 : 0;
    const doc = new MiniPDF(st.name);
    for (const s of sides(st)) {
      const sc = buildScene(st, s, bleed);
      const pw = sc.W + 2 * (bleed + slug), ph = sc.H + 2 * (bleed + slug);
      const ox = bleed + slug, oy = bleed + slug;
      const pt = doc.painter(ph);
      pt.save(); pt.clipRect(ox - bleed, oy - bleed, sc.W + 2 * bleed, sc.H + 2 * bleed);
      paintItems(pt, sc.items, ox, oy);
      pt.restore();
      if (st.print.marks) cropMarks(pt, ox, oy, sc.W, sc.H, bleed + 1, 5);
      doc.addPage({ w: pw, h: ph, ops: pt.ops, trim: { x: ox, y: oy, w: sc.W, h: sc.H }, bleed: { x: ox - bleed, y: oy - bleed, w: sc.W + 2 * bleed, h: sc.H + 2 * bleed } });
    }
    download(await doc.build(), fileBase() + '_druckerei.pdf');
    toast(`PDF mit ${bleed} mm Beschnitt${st.print.marks ? ' und Schnittmarken' : ''} erstellt.`);
  }

  async function exportHomePdf() {
    const st = state;
    const { W, H } = pageSize(st);
    // beste Anordnung auf A4 hoch oder quer finden, 5 mm Druckrand
    // erst mit 5 mm Druckrand, sonst randlos (z. B. 2 × A5 auf A4)
    let best = null;
    for (const pr of [5, 0]) {
      for (const [aw, ah] of [[210, 297], [297, 210]]) {
        const nx = Math.floor((aw - 2 * pr + 0.6) / W), ny = Math.floor((ah - 2 * pr + 0.6) / H);
        if (nx * ny > 0 && (!best || nx * ny > best.n)) best = { aw, ah, nx, ny, n: nx * ny };
      }
    }
    if (!best) {
      // passt nicht mit Rand: randlos 1 pro Bogen
      best = { aw: W <= H ? 210 : 297, ah: W <= H ? 297 : 210, nx: 1, ny: 1, n: 1 };
    }
    const doc = new MiniPDF(st.name);
    for (const s of sides(st)) {
      const sc = buildScene(st, s, 0);
      const pt = doc.painter(best.ah);
      const gx = (best.aw - best.nx * W) / 2, gy = (best.ah - best.ny * H) / 2;
      for (let i = 0; i < best.nx; i++) for (let j = 0; j < best.ny; j++) {
        // Rückseite: beim Wenden über die lange Kante liegen Vorder- und Rückseite so aufeinander
        const portrait = best.aw < best.ah;
        const col = s === 'back' && portrait ? best.nx - 1 - i : i;
        const row = s === 'back' && !portrait ? best.ny - 1 - j : j;
        const ox = gx + col * W, oy = gy + row * H;
        pt.save(); pt.clipRect(ox, oy, W, H); paintItems(pt, sc.items, ox, oy); pt.restore();
      }
      // Schnittlinien außen
      const xs = [], ys = [];
      for (let i = 0; i <= best.nx; i++) xs.push(gx + i * W);
      for (let j = 0; j <= best.ny; j++) ys.push(gy + j * H);
      xs.forEach(x => { if (gy > 2) { pt.line(x, 0.5, x, gy - 1, '#999999', 0.1); pt.line(x, gy + best.ny * H + 1, x, best.ah - 0.5, '#999999', 0.1); } });
      ys.forEach(y => { if (gx > 2) { pt.line(0.5, y, gx - 1, y, '#999999', 0.1); pt.line(gx + best.nx * W + 1, y, best.aw - 0.5, y, '#999999', 0.1); } });
      doc.addPage({ w: best.aw, h: best.ah, ops: pt.ops });
    }
    download(await doc.build(), fileBase() + '_a4-bogen.pdf');
    const tight = (best.aw - best.nx * W) / 2 < 4 || (best.ah - best.ny * H) / 2 < 4;
    toast(`${best.n} Blatt pro A4-Bogen. Drucken in Originalgröße (100 %)${tight ? ', am besten randlos' : ''}${st.back.on ? ', beidseitig über die lange Kante' : ''}.`);
  }

  async function exportCalibration() {
    const st = state;
    const { W, H } = pageSize(st);
    const doc = new MiniPDF('Messblatt');
    const pt = doc.painter(H);
    const c = '#000000';
    const edge = st.binding === 'top' ? 'top' : 'left';
    const L = edge === 'top' ? W : H;
    // Lineal entlang der Bindekante, 20 mm innen
    for (let a = 0; a <= L; a++) {
      const len = a % 10 === 0 ? 5 : a % 5 === 0 ? 3.5 : 2;
      if (edge === 'left') pt.line(20, a, 20 + len, a, c, 0.12);
      else pt.line(a, 20, a, 20 + len, c, 0.12);
      if (a % 10 === 0 && a > 0 && a < L) {
        if (edge === 'left') pt.text(String(a), 26.5, a + 1, 6, 'sans', c);
        else pt.text(String(a), a - 1.5, 30, 6, 'sans', c);
      }
    }
    // Querlineal für den Abstand von der Kante
    for (let d = 0; d <= 20; d++) {
      const len = d % 5 === 0 ? 4 : 2;
      if (edge === 'left') pt.line(d, L / 2 - 30, d, L / 2 - 30 + len, c, 0.12);
      else pt.line(W / 2 + 30, d, W / 2 + 30 - len, d, c, 0.12);
    }
    const tx = edge === 'left' ? 40 : 15, ty = edge === 'left' ? 30 : 45;
    const lines = [
      'Messblatt für den Atoma Locher (' + (st.format === 'custom' ? `${W} x ${H} mm` : st.format) + ')',
      '1. In Originalgröße drucken (100 %, nicht anpassen).',
      '2. Mit dem Atoma Locher an der ' + (edge === 'left' ? 'linken' : 'oberen') + ' Kante lochen.',
      '3. Am Lineal ablesen: Mitte des ersten und letzten Lochs,',
      '    Anzahl der Löcher und Abstand der Lochmitte zur Kante.',
      '4. Werte im Designer unter "Löcher" eintragen.',
      '',
      'Abstand = (letztes Loch minus erstes Loch) geteilt durch (Anzahl minus 1)'
    ];
    lines.forEach((l, i) => pt.text(l, tx, ty + i * 5, 8, i === 0 ? 'sans-b' : 'sans', c));
    doc.addPage({ w: W, h: H, ops: pt.ops });
    download(await doc.build(), 'atoma_messblatt_' + (st.format === 'custom' ? 'eigen' : st.format) + '.pdf');
    toast('Messblatt erstellt. In Originalgröße drucken und lochen.');
  }

  function exportSvg() {
    const { svg } = renderSvg(state, side, { bleed: false, guides: false });
    download(new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n' + svg], { type: 'image/svg+xml' }), fileBase() + (side === 'back' ? '_rueckseite' : '') + '.svg');
  }

  /* ---------- Download / Import ---------- */
  function fileBase() {
    return (state.name || 'notizblatt').toLowerCase().replace(/[äöüß]/g, c => ({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' }[c])).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'notizblatt';
  }
  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function exportJson() {
    const data = Object.assign({ app: 'atoma-notizblatt' }, state);
    download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), fileBase() + '.json');
  }
  function importJson(file) {
    const r = new FileReader();
    r.onload = () => {
      try {
        const obj = JSON.parse(r.result);
        if (!obj || typeof obj !== 'object' || !obj.pattern) throw new Error('kein Design');
        delete obj.app;
        if (obj.logo && !(typeof obj.logo.src === 'string' && obj.logo.src.startsWith('data:image/'))) obj.logo = null;
        state = merge(DEFAULTS, obj);
        buildPanel(); update();
        toast('Design geladen.');
      } catch (e) { toast('Die Datei ist kein gültiges Design.'); }
    };
    r.readAsText(file);
  }

  /* ---------- Logo ---------- */
  function loadLogo(file) {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { toast('Logo ist zu groß (max. 8 MB).'); return; }
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        let w = img.naturalWidth || 800, h = img.naturalHeight || 400;
        const s = Math.min(1, 1600 / Math.max(w, h));
        // SVG ohne feste Größe hochskalieren
        const s2 = Math.max(w, h) < 800 ? 1600 / Math.max(w, h) : s;
        const cw = Math.round(w * s2), ch = Math.round(h * s2);
        const c = document.createElement('canvas'); c.width = cw; c.height = ch;
        c.getContext('2d').drawImage(img, 0, 0, cw, ch);
        state.logo = { src: c.toDataURL('image/png'), w: cw, h: ch };
        buildPanel(); update();
      };
      img.onerror = () => toast('Das Bild konnte nicht gelesen werden.');
      img.src = r.result;
    };
    r.readAsDataURL(file);
  }

  /* ---------- Bedienfeld ---------- */
  const SECTIONS = [
    {
      title: 'Format und Lochrand', open: true, fields: [
        { k: 'name', l: 'Name des Designs', type: 'text', full: true },
        { k: 'format', l: 'Format', type: 'select', opts: [['A4', 'A4'], ['A5', 'A5'], ['A6', 'A6'], ['A7', 'A7 (Locher nicht offiziell)'], ['custom', 'Eigenes Maß']] },
        { k: 'orientation', l: 'Ausrichtung', type: 'select', opts: [['portrait', 'Hochformat'], ['landscape', 'Querformat']] },
        { k: 'customW', l: 'Breite (mm)', type: 'number', step: 1, show: s => s.format === 'custom' },
        { k: 'customH', l: 'Höhe (mm)', type: 'number', step: 1, show: s => s.format === 'custom' },
        { k: 'binding', l: 'Lochung', type: 'select', opts: [['left', 'Links (Rückseite rechts)'], ['top', 'Oben (Kalender-Stil)']] },
        { k: 'holeZone', l: 'Lochrand frei (mm)', type: 'number', step: 0.5 },
        { k: 'margin', l: 'Rand sonst (mm)', type: 'number', step: 0.5 },
        { note: 'Im <b>Lochrand</b> wird nichts gedruckt außer Hintergrund und Farbkante. Er sollte etwas breiter sein als die Lochtiefe des Lochers.' }
      ]
    },
    {
      title: 'Vorlage', fields: [
        { k: '_preset', l: 'Stil übernehmen', type: 'preset', full: true }
      ]
    },
    {
      title: 'Lineatur', open: true, fields: [
        { k: 'pattern.type', l: 'Muster', type: 'select', full: true, opts: [['lined', 'Liniert'], ['grid', 'Kariert'], ['dots', 'Punktraster'], ['todo', 'To-do mit Kästchen'], ['cornell', 'Cornell'], ['meeting', 'Besprechung'], ['blank', 'Blanko']] },
        { k: 'pattern.spacing', l: 'Abstand (mm)', type: 'number', step: 0.5, show: s => s.pattern.type !== 'blank' },
        { k: 'pattern.color', l: 'Linienfarbe', type: 'color', show: s => s.pattern.type !== 'blank' },
        { k: 'pattern.weight', l: 'Linienstärke (mm)', type: 'number', step: 0.05, show: s => !['blank', 'dots'].includes(s.pattern.type) },
        { k: 'pattern.dot', l: 'Punktgröße (mm)', type: 'number', step: 0.1, show: s => s.pattern.type === 'dots' },
        { k: 'pattern.marginLine', l: 'Randlinie', type: 'check', show: s => ['lined', 'todo', 'grid'].includes(s.pattern.type) },
        { k: 'pattern.marginPos', l: 'Randlinie bei (mm)', type: 'number', step: 1, show: s => s.pattern.marginLine && ['lined', 'todo', 'grid'].includes(s.pattern.type) },
        { k: 'pattern.marginColor', l: 'Farbe Randlinie', type: 'color', show: s => s.pattern.marginLine && ['lined', 'todo', 'grid'].includes(s.pattern.type) }
      ]
    },
    {
      title: 'Kopfzeile und Logo', open: true, fields: [
        { k: 'header.on', l: 'Kopfzeile auf der Vorderseite', type: 'check', full: true },
        { k: '_logo', type: 'logo', show: s => s.header.on || s.watermark.on },
        { k: 'header.title', l: 'Titel', type: 'text', full: true, show: s => s.header.on },
        { k: 'header.subtitle', l: 'Untertitel', type: 'text', full: true, show: s => s.header.on },
        { k: 'header.font', l: 'Schrift', type: 'select', opts: [['sans', 'Helvetica'], ['serif', 'Times'], ['mono', 'Courier']], show: s => s.header.on },
        { k: 'header.bold', l: 'Titel fett', type: 'check', show: s => s.header.on },
        { k: 'header.titleSize', l: 'Titel (pt)', type: 'number', step: 0.5, show: s => s.header.on },
        { k: 'header.subSize', l: 'Untertitel (pt)', type: 'number', step: 0.5, show: s => s.header.on },
        { k: 'header.color', l: 'Textfarbe', type: 'color', show: s => s.header.on },
        { k: 'header.align', l: 'Ausrichtung', type: 'select', opts: [['left', 'Links'], ['center', 'Mitte'], ['right', 'Rechts']], show: s => s.header.on },
        { k: 'header.logoPos', l: 'Logo', type: 'select', opts: [['left', 'Links'], ['right', 'Rechts']], show: s => s.header.on && s.logo },
        { k: 'header.logoW', l: 'Logo max. Breite (mm)', type: 'number', step: 1, show: s => s.header.on && s.logo },
        { k: 'header.height', l: 'Höhe Kopf (mm)', type: 'number', step: 1, show: s => s.header.on },
        { k: 'header.dateLabel', l: 'Datumsfeld (leer = aus)', type: 'text', show: s => s.header.on },
        { k: 'header.rule', l: 'Trennlinie', type: 'check', show: s => s.header.on }
      ]
    },
    {
      title: 'Fußzeile', fields: [
        { k: 'footer.text', l: 'Text (leer = aus)', type: 'text', full: true },
        { k: 'footer.size', l: 'Größe (pt)', type: 'number', step: 0.5 },
        { k: 'footer.align', l: 'Ausrichtung', type: 'select', opts: [['left', 'Links'], ['center', 'Mitte'], ['right', 'Rechts']] },
        { k: 'footer.color', l: 'Farbe', type: 'color' },
        { k: 'back.footer', l: 'Auch auf der Rückseite', type: 'check' }
      ]
    },
    {
      title: 'Farben und Akzente', fields: [
        { k: 'accent', l: 'Akzentfarbe', type: 'color' },
        { k: 'bg', l: 'Papierton', type: 'color' },
        { k: 'band.pos', l: 'Farbkante', type: 'select', opts: [['none', 'Keine'], ['binding', 'An der Lochung'], ['outer', 'Außenkante'], ['top', 'Oben']] },
        { k: 'band.width', l: 'Breite Farbkante (mm)', type: 'number', step: 0.5, show: s => s.band.pos !== 'none' },
        { k: 'watermark.on', l: 'Logo als Wasserzeichen', type: 'check', full: true },
        { k: 'watermark.opacity', l: 'Deckkraft (0 bis 1)', type: 'number', step: 0.01, show: s => s.watermark.on },
        { k: 'watermark.size', l: 'Größe (% der Breite)', type: 'number', step: 5, show: s => s.watermark.on },
        { note: 'Farbkante und Papierton laufen in den Beschnitt. Für die Druckerei bitte PDF mit Beschnitt verwenden.' }
      ]
    },
    {
      title: 'Rückseite und Druck', fields: [
        { k: 'back.on', l: 'Rückseite mit Lineatur (gespiegelt)', type: 'check', full: true },
        { k: 'print.bleed', l: 'Beschnitt (mm)', type: 'number', step: 0.5 },
        { k: 'print.marks', l: 'Schnittmarken', type: 'check' },
        { note: 'Die Druckerei erhält ein PDF mit Endformat, Beschnitt und Schnittmarken. Text ist echte Schrift, Linien sind Vektoren.' }
      ]
    },
    {
      title: 'Löcher (nur Vorschau)', fields: [
        { k: 'holes.autoCount', l: 'Anzahl automatisch', type: 'check', full: true },
        { k: 'holes.count', l: 'Anzahl', type: 'number', step: 1, show: s => !s.holes.autoCount },
        { k: 'holes.pitch', l: 'Abstand Mitte zu Mitte (mm)', type: 'number', step: 0.1 },
        { k: 'holes.edge', l: 'Lochmitte von Kante (mm)', type: 'number', step: 0.1 },
        { k: 'holes.head', l: 'Lochdurchmesser (mm)', type: 'number', step: 0.1 },
        { k: 'holes.slot', l: 'Schlitzbreite (mm)', type: 'number', step: 0.1 },
        { note: 'Atoma veröffentlicht keine Lochmaße. Händler nennen 11 Ringe bei A4 und 8 bei A5. Die Werte hier sind Startwerte: <b>Messblatt</b> drucken (Menü Mehr), lochen, nachmessen und eintragen.' }
      ]
    }
  ];

  function buildPanel() {
    const panel = document.getElementById('panel');
    const openState = {};
    panel.querySelectorAll('details.sec').forEach(d => { openState[d.dataset.t] = d.open; });
    panel.innerHTML = '';
    for (const sec of SECTIONS) {
      const d = document.createElement('details');
      d.className = 'sec'; d.dataset.t = sec.title;
      d.open = sec.title in openState ? openState[sec.title] : !!sec.open;
      d.innerHTML = `<summary>${sec.title}</summary>`;
      const box = document.createElement('div'); box.className = 'fields';
      for (const f of sec.fields) {
        if (f.show && !f.show(state)) continue;
        if (f.note) { const n = document.createElement('div'); n.className = 'note'; n.innerHTML = f.note; box.appendChild(n); continue; }
        box.appendChild(field(f));
      }
      d.appendChild(box);
      panel.appendChild(d);
    }
  }

  function field(f) {
    if (f.type === 'logo') {
      const w = document.createElement('div'); w.className = 'logo-box';
      if (state.logo) {
        const img = document.createElement('img'); img.src = state.logo.src; img.alt = 'Logo'; w.appendChild(img);
      }
      const lab = document.createElement('label'); lab.className = 'filebtn';
      lab.style.border = '1px solid var(--line)'; lab.style.borderRadius = '7px'; lab.style.padding = '7px 12px';
      lab.textContent = state.logo ? 'Logo ersetzen' : 'Logo hochladen (PNG, JPG, SVG)';
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/png,image/jpeg,image/svg+xml,image/webp';
      inp.onchange = () => loadLogo(inp.files[0]);
      lab.appendChild(inp); w.appendChild(lab);
      if (state.logo) {
        const b = document.createElement('button'); b.textContent = 'Entfernen';
        b.onclick = () => { state.logo = null; buildPanel(); update(); };
        w.appendChild(b);
      }
      return w;
    }
    if (f.type === 'preset') {
      const w = document.createElement('label'); w.className = 'f full';
      w.innerHTML = `<span>${f.l}</span>`;
      const sel = document.createElement('select');
      sel.innerHTML = '<option value="">Vorlage wählen …</option>' + Object.keys(PRESETS).map(k => `<option>${k}</option>`).join('');
      sel.onchange = () => {
        if (!sel.value) return;
        state = merge(state, PRESETS[sel.value]);
        buildPanel(); update();
        toast(`Vorlage „${sel.value}“ übernommen. Texte und Logo bleiben.`);
      };
      w.appendChild(sel);
      return w;
    }
    const w = document.createElement('label');
    w.className = 'f' + (f.full ? ' full' : '') + (f.type === 'check' ? ' cb' : '');
    const v = get(f.k);
    let inp;
    if (f.type === 'select') {
      inp = document.createElement('select');
      inp.innerHTML = f.opts.map(([val, lab]) => `<option value="${val}"${String(v) === val ? ' selected' : ''}>${lab}</option>`).join('');
    } else {
      inp = document.createElement('input');
      inp.type = f.type === 'check' ? 'checkbox' : f.type;
      if (f.type === 'check') inp.checked = !!v;
      else inp.value = v == null ? '' : v;
      if (f.step) inp.step = f.step;
      if (f.type === 'number') inp.min = 0;
    }
    const structural = f.type === 'check' || f.type === 'select';
    const handler = () => {
      let val = f.type === 'check' ? inp.checked : inp.value;
      if (f.type === 'number') { val = parseFloat(String(val).replace(',', '.')); if (isNaN(val)) return; }
      set(f.k, val);
      if (structural) buildPanel();
      update();
    };
    inp.addEventListener(structural ? 'change' : 'input', handler);
    if (f.type === 'check') { w.appendChild(inp); w.insertAdjacentHTML('beforeend', `<span>${f.l}</span>`); }
    else { w.innerHTML = `<span>${f.l}</span>`; w.appendChild(inp); }
    return w;
  }

  /* ---------- Vorschau ---------- */
  function update() {
    const showHoles = document.getElementById('ov-holes').checked;
    const showBleed = document.getElementById('ov-bleed').checked;
    const { svg, sc } = renderSvg(state, side, { bleed: showBleed, guides: true, holes: showHoles });
    document.getElementById('preview').innerHTML = svg;
    const n = holeCount(state);
    document.getElementById('info').textContent = `${sc.W} × ${sc.H} mm · ${n} Löcher à ${state.holes.pitch} mm`;
    save();
  }

  let toastTimer;
  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 4500);
  }

  async function guard(fn) {
    try { await fn(); } catch (e) { console.error(e); toast('Export fehlgeschlagen: ' + (e && e.message ? e.message : e)); }
  }

  /* ---------- Start ---------- */
  document.getElementById('btn-pdf').onclick = () => guard(exportPrintPdf);
  document.getElementById('btn-pdf-home').onclick = () => guard(exportHomePdf);
  document.getElementById('btn-svg').onclick = () => guard(exportSvg);
  document.getElementById('btn-cal').onclick = () => guard(exportCalibration);
  document.getElementById('btn-save').onclick = exportJson;
  document.getElementById('file-import').onchange = e => { if (e.target.files[0]) importJson(e.target.files[0]); e.target.value = ''; };
  document.getElementById('btn-reset').onclick = () => {
    if (!confirm('Alle Einstellungen und das Logo in diesem Browser löschen?')) return;
    localStorage.removeItem(STORE_KEY); state = clone(DEFAULTS); buildPanel(); update();
  };
  document.querySelectorAll('.menu-body button, .menu-body input').forEach(b => b.addEventListener('click', () => { if (b.tagName === 'BUTTON') b.closest('details').open = false; }));
  document.querySelectorAll('.seg button').forEach(b => b.onclick = () => {
    side = b.dataset.side;
    document.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x === b));
    update();
  });
  document.getElementById('ov-holes').onchange = update;
  document.getElementById('ov-bleed').onchange = update;

  buildPanel();
  update();

  // für Tests
  window.__atoma = { get state() { return state; }, buildScene, exportPrintPdf, exportHomePdf, exportCalibration };
})();

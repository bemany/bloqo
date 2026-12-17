/* Kleiner PDF-Schreiber ohne Abhängigkeiten.
   Vektorlinien, Rechtecke, Kreise, Text in den PDF-Standardschriften, Bilder mit Transparenz.
   Maße kommen in Millimetern, intern wird in Punkt (1/72 Zoll) gerechnet. */
(function (global) {
  'use strict';
  const PT = 72 / 25.4;
  const enc = new TextEncoder();

  const FONTS = {
    'sans': 'Helvetica', 'sans-b': 'Helvetica-Bold',
    'serif': 'Times-Roman', 'serif-b': 'Times-Bold',
    'mono': 'Courier', 'mono-b': 'Courier-Bold'
  };
  const FONT_RES = { 'sans': 'F1', 'sans-b': 'F2', 'serif': 'F3', 'serif-b': 'F4', 'mono': 'F5', 'mono-b': 'F6' };

  const WINANSI_EXTRA = {
    0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87,
    0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A, 0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E,
    0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
    0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C, 0x017E: 0x9E, 0x0178: 0x9F
  };

  function pdfString(str) {
    let out = '(';
    for (const ch of String(str)) {
      let c = ch.codePointAt(0);
      if (WINANSI_EXTRA[c]) c = WINANSI_EXTRA[c];
      else if (c > 255 || (c >= 0x80 && c < 0xA0)) c = 0x3F; // ?
      if (c === 0x28 || c === 0x29 || c === 0x5C) out += '\\' + String.fromCharCode(c);
      else if (c < 32 || c > 126) out += '\\' + c.toString(8).padStart(3, '0');
      else out += String.fromCharCode(c);
    }
    return out + ')';
  }

  function n(v) { return (Math.round(v * 1000) / 1000).toString(); }

  function hexToRgb(hex) {
    const h = (hex || '#000000').replace('#', '');
    const v = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0');
    return [0, 2, 4].map(i => parseInt(v.substr(i, 2), 16) / 255);
  }

  async function deflate(u8) {
    if (typeof CompressionStream === 'undefined') return null;
    const cs = new CompressionStream('deflate');
    const stream = new Blob([u8]).stream().pipeThrough(cs);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  /* Bild (Data-URL) in RGB und Alpha zerlegen */
  async function decodeImage(dataUrl, maxPx) {
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i); i.onerror = rej; i.src = dataUrl;
    });
    let w = img.naturalWidth || 1000, h = img.naturalHeight || 1000;
    const s = Math.min(1, maxPx / Math.max(w, h));
    w = Math.max(1, Math.round(w * s)); h = Math.max(1, Math.round(h * s));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data;
    const rgb = new Uint8Array(w * h * 3), a = new Uint8Array(w * h);
    let opaque = true;
    for (let i = 0, j = 0, k = 0; i < d.length; i += 4, j += 3, k++) {
      const al = d[i + 3];
      // vormultiplizierte Kanten vermeiden: transparente Pixel weiß
      rgb[j] = al ? d[i] : 255; rgb[j + 1] = al ? d[i + 1] : 255; rgb[j + 2] = al ? d[i + 2] : 255;
      a[k] = al; if (al !== 255) opaque = false;
    }
    return { w, h, rgb, alpha: opaque ? null : a };
  }

  class MiniPDF {
    constructor(title) {
      this.title = title || 'Notizblatt';
      this.pages = [];
      this.images = new Map(); // key -> {name, data}
      this.alphas = new Map(); // ca -> name
    }
    imageName(key) {
      if (!this.images.has(key)) this.images.set(key, { name: 'Im' + (this.images.size + 1), src: null });
      return this.images.get(key).name;
    }
    setImageSource(key, dataUrl) { this.imageName(key); this.images.get(key).src = dataUrl; }
    gsName(alpha) {
      const k = n(alpha);
      if (!this.alphas.has(k)) this.alphas.set(k, 'GS' + (this.alphas.size + 1));
      return this.alphas.get(k);
    }

    /* page: {w,h in mm, trim:{x,y,w,h} mm (von oben links), bleed:{...}, ops: string} */
    addPage(p) { this.pages.push(p); }

    /* Hilfsobjekt für Zeichenbefehle mit Ursprung oben links in mm */
    painter(pageHmm) {
      const self = this;
      const ops = [];
      const X = x => n(x * PT), Y = y => n((pageHmm - y) * PT), L = v => n(v * PT);
      const color = (hex, stroke) => { const [r, g, b] = hexToRgb(hex); return `${n(r)} ${n(g)} ${n(b)} ${stroke ? 'RG' : 'rg'}`; };
      return {
        ops,
        save() { ops.push('q'); }, restore() { ops.push('Q'); },
        // Drehen um einen Punkt (mm), deg im Uhrzeigersinn wie auf dem Bildschirm
        rotate(deg, cx, cy) {
          const a = -deg * Math.PI / 180, c = Math.round(Math.cos(a) * 1e6) / 1e6, s = Math.round(Math.sin(a) * 1e6) / 1e6;
          const px = cx * PT, py = (pageHmm - cy) * PT;
          ops.push(`${n(c)} ${n(s)} ${n(-s)} ${n(c)} ${n(px - c * px + s * py)} ${n(py - s * px - c * py)} cm`);
        },
        clipRect(x, y, w, h) { ops.push(`${X(x)} ${Y(y + h)} ${L(w)} ${L(h)} re W n`); },
        alpha(a) { if (a < 1) ops.push(`/${self.gsName(a)} gs`); },
        line(x1, y1, x2, y2, col, wmm, dash) {
          ops.push(`${color(col, true)} ${L(wmm)} w 0 J ${dash ? `[${dash.map(L).join(' ')}] 0 d` : '[] 0 d'} ${X(x1)} ${Y(y1)} m ${X(x2)} ${Y(y2)} l S`);
        },
        rect(x, y, w, h, fill, stroke, wmm) {
          let s = '';
          if (fill) s += color(fill, false) + ' ';
          if (stroke) s += color(stroke, true) + ` ${L(wmm || 0.2)} w [] 0 d `;
          s += `${X(x)} ${Y(y + h)} ${L(w)} ${L(h)} re ` + (fill && stroke ? 'B' : fill ? 'f' : 'S');
          ops.push(s);
        },
        circle(cx, cy, r, fill, stroke, wmm) {
          const k = 0.5523 * r, x = cx, y = cy;
          let s = '';
          if (fill) s += color(fill, false) + ' ';
          if (stroke) s += color(stroke, true) + ` ${L(wmm || 0.2)} w [] 0 d `;
          s += `${X(x + r)} ${Y(y)} m `;
          s += `${X(x + r)} ${Y(y - k)} ${X(x + k)} ${Y(y - r)} ${X(x)} ${Y(y - r)} c `;
          s += `${X(x - k)} ${Y(y - r)} ${X(x - r)} ${Y(y - k)} ${X(x - r)} ${Y(y)} c `;
          s += `${X(x - r)} ${Y(y + k)} ${X(x - k)} ${Y(y + r)} ${X(x)} ${Y(y + r)} c `;
          s += `${X(x + k)} ${Y(y + r)} ${X(x + r)} ${Y(y + k)} ${X(x + r)} ${Y(y)} c `;
          s += fill && stroke ? 'B' : fill ? 'f' : 'S';
          ops.push(s);
        },
        text(str, x, yBase, sizePt, font, col) {
          ops.push(`BT /${FONT_RES[font] || 'F1'} ${n(sizePt)} Tf ${color(col, false)} 1 0 0 1 ${X(x)} ${Y(yBase)} Tm ${pdfString(str)} Tj ET`);
        },
        /* gefüllter Vektorpfad aus SVG-Pfaddaten (absolute M, L, C, Q, Z wie von opentype.js) */
        path(d, col, ox = 0, oy = 0) {
          const tok = d.match(/[MLCQZ]|-?[\d.]+(?:e-?\d+)?/gi) || [];
          let i = 0, cx = 0, cy = 0, out = color(col, false) + ' ';
          const num = () => parseFloat(tok[i++]);
          while (i < tok.length) {
            const c = tok[i++];
            if (c === 'M' || c === 'L') { cx = num() + ox; cy = num() + oy; out += `${X(cx)} ${Y(cy)} ${c === 'M' ? 'm' : 'l'} `; }
            else if (c === 'C') { const a = [num() + ox, num() + oy, num() + ox, num() + oy, num() + ox, num() + oy]; out += `${X(a[0])} ${Y(a[1])} ${X(a[2])} ${Y(a[3])} ${X(a[4])} ${Y(a[5])} c `; cx = a[4]; cy = a[5]; }
            else if (c === 'Q') { const qx = num() + ox, qy = num() + oy, ex = num() + ox, ey = num() + oy;
              out += `${X(cx + 2 / 3 * (qx - cx))} ${Y(cy + 2 / 3 * (qy - cy))} ${X(ex + 2 / 3 * (qx - ex))} ${Y(ey + 2 / 3 * (qy - ey))} ${X(ex)} ${Y(ey)} c `; cx = ex; cy = ey; }
            else if (c === 'Z' || c === 'z') out += 'h ';
          }
          ops.push(out + 'f');
        },
        image(key, dataUrl, x, y, w, h) {
          // je Bildinhalt ein eigenes Objekt: gleiche Rolle (z. B. Motiv) kann je Seite ein anderes Bild sein
          const k = key + ':' + dataUrl.length + ':' + dataUrl.slice(-64);
          self.setImageSource(k, dataUrl);
          ops.push(`q ${L(w)} 0 0 ${L(h)} ${X(x)} ${Y(y + h)} cm /${self.imageName(k)} Do Q`);
        }
      };
    }

    async build() {
      const objs = []; // index = obj number - 1, value = Uint8Array[] chunks
      const add = (parts) => { objs.push(parts); return objs.length; };
      const reserve = () => { objs.push(null); return objs.length; };
      const str = s => enc.encode(s);

      const catalogId = reserve();
      const pagesId = reserve();

      const fontIds = {};
      for (const [k, base] of Object.entries(FONTS)) {
        fontIds[k] = add([str(`<< /Type /Font /Subtype /Type1 /BaseFont /${base} /Encoding /WinAnsiEncoding >>`)]);
      }
      const gsIds = {};
      for (const [a, name] of this.alphas) {
        gsIds[name] = add([str(`<< /Type /ExtGState /ca ${a} /CA ${a} >>`)]);
      }
      const imgIds = {};
      for (const [, im] of this.images) {
        if (!im.src) continue;
        const d = await decodeImage(im.src, 2000);
        let smask = '';
        if (d.alpha) {
          const za = await deflate(d.alpha);
          const aid = add([str(`<< /Type /XObject /Subtype /Image /Width ${d.w} /Height ${d.h} /ColorSpace /DeviceGray /BitsPerComponent 8 ${za ? '/Filter /FlateDecode ' : ''}/Length ${(za || d.alpha).length} >>\nstream\n`), za || d.alpha, str('\nendstream')]);
          smask = `/SMask ${aid} 0 R `;
        }
        const z = await deflate(d.rgb);
        imgIds[im.name] = add([str(`<< /Type /XObject /Subtype /Image /Width ${d.w} /Height ${d.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 ${smask}${z ? '/Filter /FlateDecode ' : ''}/Length ${(z || d.rgb).length} >>\nstream\n`), z || d.rgb, str('\nendstream')]);
      }

      const fontDict = '<< ' + Object.keys(FONTS).map(k => `/${FONT_RES[k]} ${fontIds[k]} 0 R`).join(' ') + ' >>';
      const gsDict = Object.keys(gsIds).length ? '/ExtGState << ' + Object.entries(gsIds).map(([nm, id]) => `/${nm} ${id} 0 R`).join(' ') + ' >>' : '';
      const imDict = Object.keys(imgIds).length ? '/XObject << ' + Object.entries(imgIds).map(([nm, id]) => `/${nm} ${id} 0 R`).join(' ') + ' >>' : '';
      const resources = `<< /Font ${fontDict} ${gsDict} ${imDict} >>`;

      const pageIds = [];
      for (const p of this.pages) {
        const raw = str(p.ops.join('\n'));
        const z = await deflate(raw);
        const cid = add([str(`<< ${z ? '/Filter /FlateDecode ' : ''}/Length ${(z || raw).length} >>\nstream\n`), z || raw, str('\nendstream')]);
        const box = b => `[${n(b.x * PT)} ${n((p.h - b.y - b.h) * PT)} ${n((b.x + b.w) * PT)} ${n((p.h - b.y) * PT)}]`;
        let extra = '';
        if (p.trim) extra += ` /TrimBox ${box(p.trim)}`;
        if (p.bleed) extra += ` /BleedBox ${box(p.bleed)}`;
        pageIds.push(add([str(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${n(p.w * PT)} ${n(p.h * PT)}]${extra} /Resources ${resources} /Contents ${cid} 0 R >>`)]));
      }
      objs[pagesId - 1] = [str(`<< /Type /Pages /Kids [${pageIds.map(i => i + ' 0 R').join(' ')}] /Count ${pageIds.length} >>`)];
      const infoId = add([str(`<< /Title ${pdfString(this.title)} /Producer (Bloqo) >>`)]);
      objs[catalogId - 1] = [str(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`)];

      const chunks = [str('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')];
      let offset = chunks[0].length;
      const offsets = [];
      objs.forEach((parts, i) => {
        offsets.push(offset);
        const head = str(`${i + 1} 0 obj\n`), tail = str('\nendobj\n');
        chunks.push(head); offset += head.length;
        for (const p of parts) { chunks.push(p); offset += p.length; }
        chunks.push(tail); offset += tail.length;
      });
      let xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
      for (const o of offsets) xref += String(o).padStart(10, '0') + ' 00000 n \n';
      xref += `trailer\n<< /Size ${objs.length + 1} /Root ${catalogId} 0 R /Info ${infoId} 0 R >>\nstartxref\n${offset}\n%%EOF\n`;
      chunks.push(str(xref));
      return new Blob(chunks, { type: 'application/pdf' });
    }
  }

  global.MiniPDF = MiniPDF;
  global.PDF_PT = PT;
})(window);

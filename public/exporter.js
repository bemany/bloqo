/* PDF-Export für Assistent und Editor: Druckerei (alle Blätter, Beschnitt, Schnittmarken) und A4-Bögen */
import { pageSize, buildScene, pageDesign, sheetList } from './engine.js';

let TP = null;
function paintItems(pt, items, ox, oy) {
  for (const it of items) {
    if (it.t === 'text' && it.font.startsWith('brand')) { const d = TP && TP(it); if (d) { pt.path(d, it.c, ox, oy); continue; } it = Object.assign({}, it, { font: it.font.replace('brand', 'sans') }); }
    switch (it.t) {
      case 'rect': pt.rect(it.x + ox, it.y + oy, it.w, it.h, it.fill, it.stroke, it.sw); break;
      case 'line': pt.line(it.x1 + ox, it.y1 + oy, it.x2 + ox, it.y2 + oy, it.c, it.w); break;
      case 'circle': pt.circle(it.cx + ox, it.cy + oy, it.r, it.fill, it.stroke, it.sw); break;
      case 'text': pt.text(it.s, it.x + ox, it.y + oy, it.size, it.font, it.c); break;
      case 'image': pt.save(); if (it.alpha != null) pt.alpha(it.alpha); pt.image(it.key, it.src, it.x + ox, it.y + oy, it.w, it.h); pt.restore(); break;
    }
  }
}
function cropMarks(pt, x, y, w, h, off, len) {
  [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].forEach(([cx, cy]) => {
    const sx = cx === x ? -1 : 1, sy = cy === y ? -1 : 1;
    pt.line(cx + sx * off, cy, cx + sx * (off + len), cy, '#000000', 0.1);
    pt.line(cx, cy + sy * off, cx, cy + sy * (off + len), '#000000', 0.1);
  });
}
const sides = st => st.back.on ? ['front', 'back'] : ['front'];

export async function printPdf(st, measure, textPath) {
  TP = textPath || null;
  const bleed = +st.print.bleed, slug = st.print.marks ? 8 : 0;
  const doc = new MiniPDF(st.name);
  const cache = {};
  const scene = (i, s) => cache[i + s] || (cache[i + s] = buildScene(pageDesign(st, i), s, bleed, measure));
  for (const i of sheetList(st)) for (const s of sides(st)) {
    const sc = scene(i, s);
    const ox = bleed + slug, oy = bleed + slug;
    const pt = doc.painter(sc.H + 2 * (bleed + slug));
    pt.save(); pt.clipRect(ox - bleed, oy - bleed, sc.W + 2 * bleed, sc.H + 2 * bleed); paintItems(pt, sc.items, ox, oy); pt.restore();
    if (st.print.marks) cropMarks(pt, ox, oy, sc.W, sc.H, bleed + 1, 5);
    doc.addPage({ w: sc.W + 2 * (bleed + slug), h: sc.H + 2 * (bleed + slug), ops: pt.ops, trim: { x: ox, y: oy, w: sc.W, h: sc.H }, bleed: { x: ox - bleed, y: oy - bleed, w: sc.W + 2 * bleed, h: sc.H + 2 * bleed } });
  }
  return { blob: await doc.build(), pages: doc.pages.length };
}

export async function homePdf(st, measure, textPath) {
  TP = textPath || null;
  const { W, H } = pageSize(st);
  let best = null;
  for (const pr of [5, 0]) for (const [aw, ah] of [[210, 297], [297, 210]]) {
    const nx = Math.floor((aw - 2 * pr + 0.6) / W), ny = Math.floor((ah - 2 * pr + 0.6) / H);
    if (nx * ny > 0 && (!best || nx * ny > best.n)) best = { aw, ah, nx, ny, n: nx * ny };
  }
  if (!best) best = { aw: W <= H ? 210 : 297, ah: W <= H ? 297 : 210, nx: 1, ny: 1, n: 1 };
  const doc = new MiniPDF(st.name);
  const cache = {};
  const scene = (i, s) => cache[i + s] || (cache[i + s] = buildScene(pageDesign(st, i), s, 0, measure));
  const list = sheetList(st);
  const gx = (best.aw - best.nx * W) / 2, gy = (best.ah - best.ny * H) / 2, portrait = best.aw < best.ah;
  for (let c = 0; c < list.length; c += best.n) {
    const chunk = list.slice(c, c + best.n);
    for (const s of sides(st)) {
      const pt = doc.painter(best.ah);
      chunk.forEach((pi, k) => {
        const i = k % best.nx, j = Math.floor(k / best.nx);
        const col = s === 'back' && portrait ? best.nx - 1 - i : i, row = s === 'back' && !portrait ? best.ny - 1 - j : j;
        const ox = gx + col * W, oy = gy + row * H;
        pt.save(); pt.clipRect(ox, oy, W, H); paintItems(pt, scene(pi, s).items, ox, oy); pt.restore();
      });
      for (let i = 0; i <= best.nx; i++) { const x = gx + i * W; if (gy > 2) { pt.line(x, 0.5, x, gy - 1, '#999999', 0.1); pt.line(x, gy + best.ny * H + 1, x, best.ah - 0.5, '#999999', 0.1); } }
      for (let j = 0; j <= best.ny; j++) { const y = gy + j * H; if (gx > 2) { pt.line(0.5, y, gx - 1, y, '#999999', 0.1); pt.line(gx + best.nx * W + 1, y, best.aw - 0.5, y, '#999999', 0.1); } }
      doc.addPage({ w: best.aw, h: best.ah, ops: pt.ops });
    }
  }
  return { blob: await doc.build(), sheets: Math.ceil(list.length / best.n), perSheet: best.n, tight: gx < 4 || gy < 4 };
}

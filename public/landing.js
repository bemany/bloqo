import { PAPERS, quote, eur } from './pricing.js';
import { DEFAULTS, sanitize, applyRecipe, renderSvg, pageDesign, bindingMarks, RECIPES, PATTERN_NAMES } from './engine.js';
import { applyScheme } from './brandkit.js';
import { openZoom } from './zoom.js';

/* Direkteinstieg: Website eintragen, der Designer holt Logo und Farben sofort */
const form = document.getElementById('start');
form.addEventListener('submit', e => {
  e.preventDefault();
  const v = document.getElementById('start-site').value.trim();
  location.href = v ? '/app/#site=' + encodeURIComponent(v) : '/app/';
});

/* Preistabelle: netto pro Block im Standardumfang (A5 und A4 72 Blatt, A6 60 Blatt) */
const BLOCKS = [1, 5, 10, 25, 50];
const SHEETS = { A4: 72, A5: 72, A6: 60 };
let cur = { format: 'A5', bind: 'atoma' };
const perBlock = (format, paper, blocks, bind) =>
  quote({ format, paper, sheets: blocks * SHEETS[format], blocks, duplex: bind !== 'glue', bind, shipping: false }).goods / blocks;

function render(format = cur.format, bind = cur.bind) {
  cur = { format, bind };
  const papers = Object.entries(PAPERS).filter(([k]) => k !== 'karton250');
  const t = document.getElementById('price-table');
  t.innerHTML = `<thead><tr><th>Papier</th>${BLOCKS.map(b => `<th>${b} ${b === 1 ? 'Block' : 'Blöcke'}</th>`).join('')}</tr></thead><tbody>${papers.map(([k, p]) =>
    `<tr><td><b>${p.name}</b><small>${p.desc}</small></td>${BLOCKS.map((b, i) => `<td class="${i === BLOCKS.length - 1 ? 'best' : ''}">${eur(perBlock(format, k, b, bind))}</td>`).join('')}</tr>`).join('')}</tbody>`;
  document.getElementById('price-note').textContent =
    `Preise netto pro Block mit ${SHEETS[format]} Blatt (${SHEETS[format] * 2} Seiten), zzgl. 19 % USt und Versand. ${bind === 'glue' ? 'Abreißblock einseitig mit Graupappe.' : 'Beidseitig bedruckt.'} Ringe und Umschlag nicht enthalten.`;
  const low = perBlock('A5', 'premium100', 50, 'atoma');
  document.getElementById('from').innerHTML = `<span>A5, Premium-Papier, Atoma-Lochung</span><b>ab ${eur(low)}</b><span>netto pro Block mit 72 Blatt</span>`;
  document.querySelectorAll('#price-tabs button').forEach(b => b.classList.toggle('on', b.dataset.f === format));
  document.querySelectorAll('#bind-tabs button').forEach(b => b.classList.toggle('on', b.dataset.b === bind));
}
document.querySelectorAll('#price-tabs button').forEach(b => b.onclick = () => render(b.dataset.f, cur.bind));
document.querySelectorAll('#bind-tabs button').forEach(b => b.onclick = () => render(cur.format, b.dataset.b));
render('A5');

/* Kollektionen: Klick zoomt die echten Seiten der Kollektion aus der Karte, wie im Designer */
const DEMO = {
  nordwerk: { logo: { src: '/img/demo/nordwerk.svg', w: 360, h: 80 }, sc: { id: 'demo', accent: '#1d3557', text: '#1d3557', line: '#bcc3cb' } },
  lumen: { logo: { src: '/img/demo/lumen.svg', w: 330, h: 80 }, sc: { id: 'demo', accent: '#a5432a', text: '#5b2a1c', line: '#e3cfc8' } },
  kiel: { logo: { src: '/img/demo/kiel.svg', w: 300, h: 80 }, sc: { id: 'demo', accent: '#0f766e', text: '#134e4a', line: '#c4dcd9' } }
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function demoDesign(rid, brand) {
  const base = sanitize(JSON.parse(JSON.stringify(DEFAULTS))).design;
  base.logo = DEMO[brand].logo;
  base.footer.text = 'www.beispiel.de';
  const d = applyRecipe(base, rid);
  d.logo = DEMO[brand].logo;
  applyScheme(d, DEMO[brand].sc);
  return d;
}
function pageSvg(d, i) {
  const m = bindingMarks(d, 'front');
  return renderSvg(pageDesign(d, i), 'front', { guides: true, holes: d.bind !== 'glue', cutHoles: true, zoneTint: false, holeFill: '#fff' }).svg
    .replace(/width="[\d.]+mm" height="[\d.]+mm"/, `x="0" y="0" width="${m.W}" height="${m.H}"`);
}
document.querySelectorAll('.cards figure[data-r]').forEach(fig => {
  const open = () => {
    const r = RECIPES.find(x => x.id === fig.dataset.r);
    const d = demoDesign(r.id, fig.dataset.b);
    const sheets = d.pages.reduce((a, p) => a + p.count, 0);
    openZoom({
      title: r.name, sub: `${r.desc} · ${d.format} · ${sheets} Blatt`,
      pages: d.pages.map((p, i) => { const n = p.name || PATTERN_NAMES[p.pattern.type]; return { svg: pageSvg(d, i), label: `<b>${p.count}×</b> ${esc(n)}`, name: n, count: p.count }; }),
      actions: [{ label: 'Schließen' }, { label: 'Mit dieser Kollektion starten', primary: true, run: () => { location.href = '/app/#r=' + r.id; } }]
    }, fig);
  };
  fig.addEventListener('click', open);
  fig.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
});

/* Befehle und Adresse kopieren */
document.querySelectorAll('.code pre').forEach(pre => {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'copy'; b.textContent = 'Kopieren';
  b.onclick = async () => {
    const t = pre.querySelector('code').textContent;
    let ok = false;
    try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(t); ok = true; } } catch (e) { /* Fallback */ }
    if (!ok) { const r = document.createRange(); r.selectNodeContents(pre.querySelector('code')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); try { ok = document.execCommand('copy'); } catch (e) { ok = false; } }
    b.textContent = ok ? 'Kopiert ✓' : 'Markiert'; b.classList.toggle('ok', ok);
    setTimeout(() => { b.textContent = 'Kopieren'; b.classList.remove('ok'); }, 1800);
  };
  pre.append(b);
});

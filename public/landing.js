import { PAPERS, quote, eur } from './pricing.js';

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

import { priceTable, eur } from './pricing.js';
const BLOCKS = [1, 2, 5, 10, 20];
let cur = { format: 'A5', bind: 'atoma' };
function render(format = cur.format, bind = cur.bind) {
  cur = { format, bind };
  const rows = priceTable(format, BLOCKS, true, bind);
  const t = document.getElementById('price-table');
  t.innerHTML = `<thead><tr><th>Papier</th>${BLOCKS.map(b => `<th>${b} ${b === 1 ? 'Block' : 'Blöcke'}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr><td><b>${r.paper}</b><small>${r.desc}</small></td>${r.cells.map(c => `<td>${eur(c)}</td>`).join('')}</tr>`).join('')}</tbody>`;
  document.querySelectorAll('#price-tabs button').forEach(b => b.classList.toggle('on', b.dataset.f === format));
  document.querySelectorAll('#bind-tabs button').forEach(b => b.classList.toggle('on', b.dataset.b === bind));
}
document.querySelectorAll('#price-tabs button').forEach(b => b.onclick = () => render(b.dataset.f, cur.bind));
document.querySelectorAll('#bind-tabs button').forEach(b => b.onclick = () => render(cur.format, b.dataset.b));
render('A5');

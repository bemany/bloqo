/* Preisrechner für Druck und Lochung auf Anfrage (selbst gedruckt, Kosten plus Aufschlag).
   Alle Werte sind Annahmen und hier zentral anpassbar. Kosten und Preise netto in Euro,
   dazu 19 % Umsatzsteuer (vat, gross). */
export const VAT = 0.19;

export const PAPERS = {
  office80:  { name: 'Standard 80 g/m²', desc: 'Glattes Kopierpapier, weiß', tone: '#ffffff', texture: '', gsm: 80, eurPerA4: 0.012, perPunch: 6 },
  premium100:{ name: 'Premium 100 g/m²', desc: 'Satiniert, hochweiß, Füller-tauglich', tone: '#fcfdff', texture: 'satin', gsm: 100, eurPerA4: 0.035, perPunch: 5 },
  recycling100:{ name: 'Recycling 100 g/m²', desc: 'Blauer Engel, leicht naturweiß', tone: '#f1eee5', texture: 'speck', gsm: 100, eurPerA4: 0.03, perPunch: 5 },
  natur120:  { name: 'Naturpapier 120 g/m²', desc: 'Ungestrichen, cremeweiß, griffig', tone: '#f7f0df', texture: 'fiber', gsm: 120, eurPerA4: 0.09, perPunch: 4 },
  karton250: { name: 'Karton 250 g/m²', desc: 'Für Deckblatt und Register', gsm: 250, eurPerA4: 0.16, perPunch: 1 }
};

/* Wie viele Blätter des Formats aus einem A4-Bogen entstehen */
export const UP = { A4: 1, A5: 2, A6: 4, A7: 8, DL: 3, Q100: 4 };

export const COST = {
  printPerA4Side: 0.03,   // Toner und Verschleiß pro bedruckter A4-Seite (Lineatur, kleines Logo)
  hourly: 18,             // Stundensatz für Einrichten, Schneiden, Lochen, Packen
  setupMin: 15,           // pro Auftrag: Testdruck, Einrichten, Packen
  cutMinPer100: 2,        // Schneiden je 100 A4-Bögen (nur wenn mehrere Blätter pro Bogen)
  punchSecPerStroke: 12,  // Lochen je Hub mit dem Atoma Locher inkl. Ausrichten
  waste: 0.05,            // 5 % Ausschuss
  packaging: 1.2          // Umschlag, Karton, Füllmaterial
};

/* Versand Deutschland, Stand 2026 als Annahme */
export function shipping(grams) {
  if (grams <= 500) return { name: 'Großbrief', eur: 1.8 };
  if (grams <= 1000) return { name: 'Maxibrief', eur: 2.9 };
  if (grams <= 2000) return { name: 'Päckchen', eur: 4.99 };
  if (grams <= 5000) return { name: 'Paket bis 5 kg', eur: 7.69 };
  return { name: 'Paket bis 10 kg', eur: 10.49 };
}

/* Aufschlag sinkt mit der Menge (das ist der Mengenrabatt) */
export const TIERS = [
  { from: 1, markup: 0.35, label: 'ab 1 Blatt' },
  { from: 100, markup: 0.30, label: 'ab 100 Blatt' },
  { from: 250, markup: 0.25, label: 'ab 250 Blatt' },
  { from: 500, markup: 0.20, label: 'ab 500 Blatt' },
  { from: 1000, markup: 0.15, label: 'ab 1.000 Blatt' }
];
export const MIN_ORDER_SHEETS = 25;

/* Bindung im Hobby-Service: Lochen oder Leimen; Spirale macht der Copyshop */
export const BIND_COST = {
  atoma: { label: 'mit dem Atoma Locher gelocht' },
  iso2: { label: '2-fach gelocht', perStroke: 15, sec: 6 },
  iso4: { label: '4-fach gelocht', perStroke: 12, sec: 8 },
  glue: { label: 'oben verleimt mit Graupappe', setupMin: 20, minPerBlock: 3, eurPerBlock: 0.3 },
  wire: { label: 'ungebunden (Spiralbindung nicht im Service)' },
  none: { label: 'lose, ungebunden' }
};

const SHEET_MM = { A4: [210, 297], A5: [148, 210], A6: [105, 148], A7: [74, 105], DL: [99, 210], Q100: [100, 100] };

/* opts: {format, paper, sheets, duplex, shipping:true} */
export function quote(opts) {
  const format = SHEET_MM[opts.format] ? opts.format : 'A5';
  const paper = PAPERS[opts.paper] || PAPERS.premium100;
  const sheets = Math.max(MIN_ORDER_SHEETS, Math.round(+opts.sheets || 0));
  const duplex = !!opts.duplex;
  const up = UP[format];
  const a4 = Math.ceil(sheets * (1 + COST.waste) / up);
  const coverSheets = Math.min(sheets, Math.max(0, Math.round(+opts.coverSheets || 0)));
  const coverA4 = Math.ceil(coverSheets * (1 + COST.waste) / up);
  const material = (a4 - coverA4) * paper.eurPerA4 + coverA4 * PAPERS.karton250.eurPerA4;
  const print = a4 * COST.printPerA4Side * (duplex ? 2 : 1);
  const bind = BIND_COST[opts.bind] ? opts.bind : 'atoma';
  const blocks = Math.max(1, Math.round(+opts.blocks || Math.ceil(sheets / 50)));
  let strokes = 0, bindMin = 0, bindEur = 0;
  if (bind === 'atoma') { strokes = Math.ceil((sheets - coverSheets) / paper.perPunch) + coverSheets; bindMin = strokes * COST.punchSecPerStroke / 60; }
  if (bind === 'iso2' || bind === 'iso4') { strokes = Math.ceil(sheets / BIND_COST[bind].perStroke); bindMin = strokes * BIND_COST[bind].sec / 60; }
  if (bind === 'glue') { bindMin = BIND_COST.glue.setupMin + blocks * BIND_COST.glue.minPerBlock; bindEur = blocks * BIND_COST.glue.eurPerBlock; }
  const minutes = COST.setupMin + (up > 1 ? COST.cutMinPer100 * a4 / 100 : 0) + bindMin;
  const labor = minutes / 60 * COST.hourly;
  const [w, h] = SHEET_MM[format];
  const grams = ((sheets - coverSheets) * paper.gsm + coverSheets * 250) * (w / 1000) * (h / 1000) + 80 + (bind === 'glue' ? blocks * 900 * (w / 1000) * (h / 1000) : 0);
  const ship = opts.shipping === false ? { name: 'Abholung', eur: 0 } : shipping(grams);
  const cost = material + print + labor + bindEur + COST.packaging;
  const tier = [...TIERS].reverse().find(t => sheets >= t.from);
  const goods = cost * (1 + tier.markup);
  const total = goods + ship.eur;                 // netto
  const vat = total * VAT;
  const round = v => Math.round(v * 100) / 100;
  return {
    format, paper: paper.name, sheets, coverSheets, duplex, a4Sheets: a4, strokes, minutes: Math.round(minutes),
    bind, bindLabel: BIND_COST[bind].label,
    breakdown: { material: round(material + bindEur), print: round(print), labor: round(labor), packaging: COST.packaging, markup: round(goods - cost) },
    markupPct: Math.round(tier.markup * 100), tier: tier.label,
    goods: round(goods), perSheet: round(goods / sheets), per50: round(goods / sheets * 50),
    shipping: { ...ship, grams: Math.round(grams) }, total: round(total), vat: round(vat), gross: round(total + vat), vatRate: VAT
  };
}

export const eur = v => v.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });

/* Preistabelle: Preis pro Block à 50 Blatt je Format, Papier und Menge */
export function priceTable(format = 'A5', blocks = [1, 2, 5, 10, 20], duplex = true, bind = 'atoma') {
  return Object.entries(PAPERS).filter(([k]) => k !== 'karton250').map(([k, p]) => ({
    paper: p.name, desc: p.desc,
    cells: blocks.map(b => quote({ format, paper: k, sheets: b * 50, blocks: b, duplex: bind === 'glue' ? false : duplex, bind, shipping: false }).per50)
  }));
}

/* Große Ansicht: Seiten zoomen aus der Karte und liegen groß nebeneinander, Klick auf eine Seite öffnet das Karussell.
   Genutzt vom Designer und von der Startseite. Styles in zoom.css. */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function openZoom({ title, sub, pages, actions }, fromEl) {
  const ov = document.createElement('div'); ov.className = 'spread';
  ov.innerHTML = `<div class="spread-in"><div class="spread-head"><h2>${esc(title)}</h2><p>${esc(sub || '')}</p></div>
    <div class="spread-row">${pages.map(p => `<figure class="spread-page"><div class="sp">${p.svg}</div><figcaption>${p.label}</figcaption></figure>`).join('')}</div>
    <div class="spread-cta"></div></div>`;
  document.body.appendChild(ov);
  const n = pages.length, ar = 148 / 210;
  // Mobil höchstens zwei Seiten nebeneinander, dafür größer und in Zeilen
  const narrow = window.innerWidth < 720, cols = narrow ? Math.min(2, n) : n, rows = Math.ceil(n / cols);
  const maxH = narrow
    ? Math.min((window.innerHeight - 250) / rows - 34, (window.innerWidth - 40 - (cols - 1) * 18) / cols / ar)
    : Math.min(window.innerHeight * (n === 1 ? 0.72 : 0.58), (Math.min(window.innerWidth, 1400) - 80 - (n - 1) * 18) / n / ar);
  ov.querySelectorAll('.sp').forEach(el => { el.style.height = maxH + 'px'; el.style.width = (maxH * ar) + 'px'; });
  if (narrow) { const row = ov.querySelector('.spread-row'); row.style.flexWrap = 'wrap'; row.style.maxWidth = (cols * maxH * ar + (cols - 1) * 18 + 2) + 'px'; row.style.rowGap = '10px'; }
  const close = () => { ov.classList.add('out'); setTimeout(() => ov.remove(), 250); document.removeEventListener('keydown', esck); };
  // Einzelne Seite groß: fährt animiert in die Mitte, die anderen treten zurück
  let focus = -1;
  const figs = [...ov.querySelectorAll('.spread-page')];
  const nav = document.createElement('div'); nav.className = 'sp-nav'; nav.hidden = true;
  nav.innerHTML = '<button type="button" class="sp-prev" aria-label="Vorige Seite">‹</button><button type="button" class="sp-next" aria-label="Nächste Seite">›</button>';
  ov.appendChild(nav);
  // Karussell: gewählte Seite groß in der Mitte, Nachbarn kleiner links und rechts
  let home = null, homeF = null;
  // Verschiebung so, dass die Seite (nicht die ganze Figur samt Beschriftung) bei cx/cy landet; skaliert wird um die Figurmitte
  const place = (i, cx, cy, sc) => { const r = home[i], F = homeF[i], fx = F.left + F.width / 2, fy = F.top + F.height / 2; return `translate(${cx - fx - (r.left + r.width / 2 - fx) * sc}px, ${cy - fy - (r.top + r.height / 2 - fy) * sc}px) scale(${sc})`; };
  const focusOn = k => {
    if (n < 2) return;
    focus = k;
    ov.classList.toggle('focusing', k >= 0);
    // erst messen, wenn die Überschrift fixiert ist, sonst verschiebt sich die Reihe danach noch
    if (!home && k >= 0) { home = figs.map(f => f.querySelector('.sp').getBoundingClientRect()); homeF = figs.map(f => f.getBoundingClientRect()); }
    nav.hidden = k < 0;
    // Überschrift wechselt mit der Seite
    const hd = ov.querySelector('.spread-head');
    if (k < 0) { hd.querySelector('h2').textContent = title; hd.querySelector('p').textContent = sub || ''; }
    else { const pg = pages[k]; hd.querySelector('h2').textContent = pg.name || title; hd.querySelector('p').textContent = `${pg.count ? pg.count + '× im Block · ' : ''}Seite ${k + 1} von ${n}`; }
    if (k < 0) { figs.forEach(f => { f.style.transform = ''; f.style.opacity = ''; f.classList.remove('focus', 'side'); }); return; }
    // Platz unter der fixierten Überschrift (top 22px), damit Seite und Titel sich nie überlagern
    const topY = 22 + hd.offsetHeight + 18, botY = window.innerHeight - 20, midY = (topY + botY) / 2;
    const mob = window.innerWidth < 720;
    ov.classList.toggle('mob', mob);
    if (mob) {
      // Mobil: fokussierte Seite so groß wie möglich, die anderen klein in einer Reihe darunter
      const W = window.innerWidth, thH = Math.min(84, (botY - topY) * 0.14), rowY = botY - thH / 2;
      const areaB = botY - thH - 18, mY = (topY + areaB) / 2;
      const big = Math.min((areaB - topY) / home[k].height, (W - 32) / home[k].width);
      const others = figs.map((_, i) => i).filter(i => i !== k);
      const thW = thH * home[k].width / home[k].height, g = Math.min(10, (W - 24 - others.length * thW) / Math.max(1, others.length - 1));
      const rowW = others.length * thW + (others.length - 1) * g;
      figs.forEach((f, i) => {
        const r = home[i];
        let cx, cy, sc;
        if (i === k) { cx = W / 2; cy = mY; sc = big; }
        else { const j = others.indexOf(i); cx = (W - rowW) / 2 + thW / 2 + j * (thW + g); cy = rowY; sc = thH / r.height; }
        f.style.transform = place(i, cx, cy, sc);
        f.style.opacity = i === k ? 1 : 0.85;
        f.classList.toggle('focus', i === k); f.classList.toggle('side', i !== k);
      });
      nav.querySelector('.sp-prev').disabled = k === 0; nav.querySelector('.sp-next').disabled = k === n - 1;
      return;
    }
    const big = Math.min((botY - topY) / home[k].height, window.innerWidth * 0.5 / home[k].width);
    const bigW = home[k].width * big, side = big * 0.55, sideW = home[k].width * side, gap = 28;
    figs.forEach((f, i) => {
      const r = home[i], off = i - k;
      const sc = off === 0 ? big : Math.abs(off) === 1 ? side : side * 0.8;
      const cx = window.innerWidth / 2 + (off === 0 ? 0 : Math.sign(off) * (bigW / 2 + gap + sideW / 2 + (Math.abs(off) - 1) * (sideW + gap)));
      f.style.transform = place(i, cx, midY, sc);
      f.style.opacity = off === 0 ? 1 : Math.abs(off) === 1 ? 0.8 : 0;
      f.classList.toggle('focus', off === 0); f.classList.toggle('side', Math.abs(off) === 1);
    });
    nav.querySelector('.sp-prev').disabled = k === 0; nav.querySelector('.sp-next').disabled = k === n - 1;
  };
  figs.forEach((f, k) => { f.onclick = e => { e.stopPropagation(); focusOn(focus === k ? -1 : k); }; });
  window.addEventListener('resize', () => { if (focus >= 0) { const k = focus; figs.forEach(f => { f.style.transform = ''; }); home = null; homeF = null; requestAnimationFrame(() => focusOn(k)); } });
  nav.querySelector('.sp-prev').onclick = e => { e.stopPropagation(); if (focus > 0) focusOn(focus - 1); };
  nav.querySelector('.sp-next').onclick = e => { e.stopPropagation(); if (focus < n - 1) focusOn(focus + 1); };
  const esck = e => {
    if (e.key === 'Escape') { if (focus >= 0) focusOn(-1); else close(); }
    if (focus >= 0 && e.key === 'ArrowRight' && focus < n - 1) focusOn(focus + 1);
    if (focus >= 0 && e.key === 'ArrowLeft' && focus > 0) focusOn(focus - 1);
  };
  document.addEventListener('keydown', esck);
  // Wischen auf dem Handy blättert
  let tx = null;
  ov.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
  ov.addEventListener('touchend', e => {
    if (tx === null || focus < 0) return;
    const dx = e.changedTouches[0].clientX - tx; tx = null;
    if (Math.abs(dx) > 50) { if (dx < 0 && focus < n - 1) focusOn(focus + 1); else if (dx > 0 && focus > 0) focusOn(focus - 1); }
  }, { passive: true });
  const ctaBox = ov.querySelector('.spread-cta');
  actions.forEach(a => { const bt = document.createElement('button'); bt.type = 'button'; bt.className = a.primary ? 'primary big' : 'ghost'; bt.textContent = a.label; bt.onclick = () => { close(); if (a.run) a.run(); }; ctaBox.appendChild(bt); });
  ov.onclick = e => { if (focus >= 0) { focusOn(-1); return; } if (e.target === ov) close(); };
  if (!fromEl || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const src = (fromEl.querySelector('.mini') || fromEl).getBoundingClientRect();
  ov.querySelectorAll('.spread-page').forEach((pg, k) => {
    const dst = pg.querySelector('.sp').getBoundingClientRect();
    const sc = (src.height * 0.8) / dst.height;
    const dx = src.left + src.width / 2 - (dst.left + dst.width / 2), dy = src.top + src.height / 2 - (dst.top + dst.height / 2);
    pg.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${sc}) rotate(${(k - (n - 1) / 2) * 5}deg)`, opacity: 0.6 }, { transform: 'none', opacity: 1 }],
      { duration: 520, delay: k * 45, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
  });
}

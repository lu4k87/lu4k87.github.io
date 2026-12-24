// Bilder im Kapiteltext (tools/landing/kapitel.py) zeigen den Zustand der Seite: Ring, Platten und App-Bild spiegeln ihre Liste,
// der Live-Stand die Werteanzeige (app.js) und die sechs Winkel den Arm. Wann der Ring eines Geräts läuft: strecke.js
import { klemm, rad } from './hilfe.js';
const $$ = (s, e = document) => [...e.querySelectorAll(s)], werte = document.querySelector('.werte');

// ── Liste → Bild: Eintrag i der Liste gibt seinen Zustand an alle Teile .s<i> des Bildes ──
for (const bild of $$('[data-spiegel]')) {
  const quellen = $$(bild.dataset.spiegel);
  const zeige = () => quellen.forEach((q, i) => {
    const hier = q.matches('[aria-pressed="true"], a.stark, a:hover, a:focus-visible');
    for (const teil of $$('.s' + i, bild)) {
      teil.classList.toggle('hier', hier);
      for (const k of ['an', 'war', 'rot']) teil.classList.toggle(k, q.classList.contains(k));
    }
  });
  const beob = new MutationObserver(zeige);
  for (const q of quellen) {
    beob.observe(q, { attributes: true, attributeFilter: ['class', 'aria-pressed'] });
    for (const ev of ['pointerenter', 'pointerleave', 'focus', 'blur']) q.addEventListener(ev, zeige);
  }
  zeige();
}

// ── Werteanzeige → Live-Stand und Winkel im Kapitel, das gerade im Bild ist ──
if (werte) {
  const quelle = { wort: werte.querySelector('#w-zustand'), x: werte.querySelector('#w-x'), y: werte.querySelector('#w-y'), z: werte.querySelector('#w-z') };
  new MutationObserver(() => {
    const kap = document.getElementById(document.documentElement.dataset.kapitel), q = window.A?.arm?.q;
    if (!kap) return;
    for (const e of $$('[data-live]', kap)) {
      const t = quelle[e.dataset.live].textContent;
      if (e.textContent !== t) e.textContent = t;
    }
    if (!q) return;
    for (const e of $$('[data-winkel]', kap)) e.textContent = `${Math.round(q[e.dataset.winkel] / rad) || 0}°`.replace('-', '−');
    for (const e of $$('[data-bogen]', kap)) {
      const w = klemm(q[e.dataset.bogen] / rad, -180, 180) * 0.75; /* Bogen über 270 Grad für −180 bis 180 Grad, die Null steht oben */
      e.style.strokeDasharray = `${Math.abs(w)} 400`;
      e.style.strokeDashoffset = -(135 + Math.min(0, w));
    }
  }).observe(werte, { attributes: true, attributeFilter: ['data-zustand'], childList: true, subtree: true });
}

// Befehlsweg im Kapiteltext: Die Stücke des Rings leuchten nacheinander auf, solange der Arm fährt (Zustand der Werteanzeige, app.js)
// oder solange Grifftaste bzw. Kneifen gehalten ist: Dann sind Hand und Arm gekuppelt, auch wenn beide gerade stehen
const KUPPELT = ':is([data-halt=griff], [data-halt=kneifen])';
const werte = document.querySelector('.werte'), felder = document.querySelectorAll('.b-geraet:not(:has([data-regler]))');
if (werte) {
  const zeige = () => {
    for (const f of felder) f.classList.toggle('an', werte.dataset.zustand === 'faehrt' || !!f.querySelector(KUPPELT + '.gedrueckt'));
  };
  const beob = new MutationObserver(zeige);
  beob.observe(werte, { attributes: true, attributeFilter: ['data-zustand'] });
  for (const b of document.querySelectorAll('.b-geraet ' + KUPPELT)) beob.observe(b, { attributes: true, attributeFilter: ['class'] });
  zeige();
}
// Mixed Reality zeigt nur an: Dort leuchtet der Weg, solange die Einblendung zu sehen ist
for (const r of document.querySelectorAll('.b-geraet [data-regler]')) {
  const zeige = () => r.closest('.b-geraet').classList.toggle('an', +r.value > 0);
  r.addEventListener('input', zeige);
  zeige();
}

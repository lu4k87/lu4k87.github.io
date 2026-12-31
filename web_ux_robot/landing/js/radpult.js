// Befehle rund um den Ring (User 2026-12-25, Layout:D): In breiten Fenstern stehen zwei bis acht Befehlstasten links und rechts am Ring,
// der E-STOP allein darunter (User 2026-12-28, Tasten:A; Gestaltung css/pult.css). Schmal und ohne 3D bleibt die Reihenfolge aus dem HTML: Ring, darunter die Tasten.
export const BREIT = '(min-width: 900px) and (min-aspect-ratio: 1/1)';
const neu = (klasse) => Object.assign(document.createElement('div'), { className: klasse });

/** liefert die Funktion, die ein Kapitel umstellt (true) oder zurückstellt (false); null = Kapitel ohne passende Tasten */
function pult(b) {
  const inst = b.querySelector('.inst'), unten = b.querySelector('.unten'), rad = inst?.querySelector('.i-r');
  const platz = unten?.querySelector('.plaetze'); // Remote Control: Die zwei Geräte-Karten stehen anstelle des Rings
  if (!rad || !unten || unten.querySelector('input, .halten')) return null; // die Freigabe braucht eine breite Taste
  const alle = [...unten.querySelectorAll('.bedienung button')].filter((x) => !x.closest('.frage'));
  if (alle.length < 2 || alle.length > 8) return null;
  const stopp = alle.filter((x) => x.matches('.rot')), tasten = alle.filter((x) => !x.matches('.rot')), haende = [...unten.querySelectorAll('.haende > b')],
    zahlen = inst.querySelector('.i-z'), satz = b.querySelector('.satzbau > .fertig'), kopf = unten.querySelector('.s-k'), feld = unten.querySelector('.stapelfeld'),
    links = neu('rp l'), rechts = neu('rp r'), drunter = neu('rp u-reihe'), orte = [],
    /* zwei Controller: Im HTML wechseln sich linke und rechte Hand ab */
    istLinks = haende.length ? (i) => i % 2 === 0 : (i) => i < Math.floor(tasten.length / 2);
  /** an eine andere Stelle setzen; ein leerer Knoten merkt sich den alten Platz */
  const setze = (x, tu) => {
    if (!x) return;
    const platz = document.createComment('');
    x.before(platz);
    orte.push([x, platz]);
    tu(x);
  };
  return (an) => {
    const art = platz ? 'ersetzt' : 'radpult';
    if (an === inst.classList.contains(art)) return;
    inst.classList.toggle(art, an);
    unten.hidden = an;
    if (an && platz) {
      setze(kopf, (x) => inst.before(x));
      setze(platz, (x) => inst.before(x));
      setze(zahlen, (x) => inst.after(x));
    } else if (an) {
      haende.forEach((x, i) => setze(x, () => (i ? rechts : links).append(x)));
      tasten.forEach((x, i) => setze(x, () => (istLinks(i) ? links : rechts).append(x)));
      stopp.forEach((x) => setze(x, () => drunter.append(x)));
      rad.before(links);
      rad.after(rechts);
      if (stopp.length) rechts.after(drunter);
      setze(satz, (x) => links.before(x)); // Satz an die KI: rechts neben den Fragen, über „Ja, ausführen“ (css/anordnung.css)
      setze(zahlen, (x) => (satz ? b.querySelector('.ff').before(x) : inst.after(x)));
      setze(kopf, (x) => inst.before(x));
      setze(feld, (x) => unten.before(x));
    } else {
      for (const [x, platz] of orte.splice(0).reverse()) platz.replaceWith(x);
      links.remove();
      rechts.remove();
      drunter.remove();
    }
  };
}
/** danach = neu messen, wenn sich die Anordnung geändert hat */
export function radpulte(danach) {
  const breit = matchMedia(BREIT), P = [...document.querySelectorAll('.b-geraet')].map(pult).filter(Boolean),
    stelle = () => { for (const p of P) p(breit.matches && document.documentElement.classList.contains('live')); };
  breit.addEventListener('change', () => {
    stelle();
    danach();
  });
  stelle();
  return () => { for (const p of P) p(false); };
}

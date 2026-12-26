// Befehle rund um den Ring (User 2026-12-25, Layout:D): In breiten Fenstern stehen zwei bis acht Befehlstasten links und rechts am Ring, wie die Namen an der
// Wählscheibe der Übersicht. Schmal und ohne 3D bleibt die Reihenfolge aus dem HTML: Ring, darunter die Tasten.
import { klemm } from './hilfe.js';
export const BREIT = '(min-width: 900px) and (min-aspect-ratio: 1/1)';
const neu = (klasse) => Object.assign(document.createElement('div'), { className: klasse });

/** liefert die Funktion, die ein Kapitel umstellt (true) oder zurückstellt (false); null = Kapitel ohne passende Tasten */
function pult(b) {
  const inst = b.querySelector('.inst'), unten = b.querySelector('.unten'), rad = inst?.querySelector('.i-r');
  if (!rad || !unten || unten.querySelector('.haende, input, .halten')) return null; // die Freigabe braucht eine breite Taste
  const tasten = [...unten.querySelectorAll('.bedienung button')].filter((x) => !x.closest('.frage'));
  if (tasten.length < 2 || tasten.length > 8) return null;
  const zahlen = inst.querySelector('.i-z'), kopf = unten.querySelector('.s-k'), feld = unten.querySelector('.stapelfeld'),
    links = neu('rp l'), rechts = neu('rp r'), l = Math.floor(tasten.length / 2), orte = [];
  tasten.forEach((x, i) => {
    const m = i < l ? l : tasten.length - l, j = i < l ? i : i - l,
      y = m === 1 ? 0 : (j / (m - 1) * 2 - 1) * (m === 2 ? 0.62 : 0.84);
    x.style.setProperty('--ein', (1 - Math.sqrt(1 - klemm(Math.abs(y) - 0.24) ** 2)).toFixed(3)); // so weit weicht der Kreis auf dieser Höhe zurück (0.24: halbe Höhe einer zweizeiligen Taste)
  });
  /** an eine andere Stelle setzen; ein leerer Knoten merkt sich den alten Platz */
  const setze = (x, tu) => {
    if (!x) return;
    const platz = document.createComment('');
    x.before(platz);
    orte.push([x, platz]);
    tu(x);
  };
  return (an) => {
    if (an === inst.classList.contains('radpult')) return;
    inst.classList.toggle('radpult', an);
    unten.hidden = an;
    if (an) {
      tasten.forEach((x, i) => setze(x, () => (i < l ? links : rechts).append(x)));
      rad.before(links);
      rad.after(rechts);
      setze(zahlen, (x) => inst.after(x));
      setze(kopf, (x) => inst.before(x));
      setze(feld, (x) => unten.before(x));
    } else {
      for (const [x, platz] of orte.splice(0).reverse()) platz.replaceWith(x);
      links.remove();
      rechts.remove();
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

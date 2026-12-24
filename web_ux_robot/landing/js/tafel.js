// Stack-Liste (Software und Hardware): Marken wählen, darunter steht, wofür sie im Projekt arbeiten. Läuft auch ohne 3D-Bild.
import { sprachlich } from './hilfe.js';
const TAFELN = new WeakMap();
class Tafel {
  constructor(kap) {
    this.kap = kap;
    this.marken = [...kap.querySelectorAll('.marke-t')];
    this.reihen = [...kap.querySelectorAll('.stapel > li')];
    this.info = kap.querySelector('.wofuer > span');
    this.hinweis = this.info.cloneNode(true);
    this.i = -1;
    this.reihe = -1;
    this.bei = null;
    // eine Tabulator-Station für die ganze Liste, weiter mit den Pfeiltasten
    this.marken.forEach((b, i) => {
      b.tabIndex = i ? -1 : 0;
    });
    kap.addEventListener('click', (e) => {
      const b = e.target.closest('.marke-t');
      if (b) this.nimm(this.marken.indexOf(b));
    });
    kap.addEventListener('keydown', (e) => {
      const i = this.marken.indexOf(e.target), n = this.marken.length;
      const z = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: n - 1 }[e.key];
      if (i < 0 || z === undefined) return;
      e.preventDefault();
      e.stopPropagation();
      const b = this.marken[(z + n) % n];
      this.station(b);
      b.focus();
    });
  }
  station(b) { for (const x of this.marken) x.tabIndex = x === b ? 0 : -1; }
  /** Marke i wählen; -1 oder noch einmal dieselbe hebt die Wahl auf */
  nimm(i) {
    if (i === this.i) i = -1;
    this.i = i;
    this.marken.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
    const b = this.marken[i];
    if (b) this.station(b);
    const s = b ? document.createElement('span') : this.hinweis.cloneNode(true);
    if (b) {
      const name = b.querySelector('.name');
      s.innerHTML = `<b>${name.dataset.de || name.innerHTML}</b> ${b.dataset.wofuer}`;
      s.dataset.en = `<b>${name.dataset.en || name.innerHTML}</b> ${b.dataset.wofuerEn}`;
    }
    this.info.replaceWith(s);
    this.info = s;
    sprachlich(s);
    this.bei?.(i, b);
  }
  /** Reihe hervorheben (Vorführung), -1 = keine */
  zeige(r) {
    if (r === this.reihe) return;
    this.reihe = r;
    this.reihen.forEach((l, j) => l.classList.toggle('an', j === r));
  }
}
export const tafel = (kap) => {
  if (!TAFELN.has(kap)) TAFELN.set(kap, new Tafel(kap));
  return TAFELN.get(kap);
};
for (const l of document.querySelectorAll('.stapel')) tafel(l.closest('.kap'));

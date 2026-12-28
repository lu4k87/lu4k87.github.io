// Pfeil links oben am Inhalt (breite Fenster): klappt ihn nach links ein und wieder aus; gilt für alle Kapitel, bis er wieder ausgeklappt wird. In den sieben Szenen steht er über dem Titel und holt den Text dazu (Klasse szenentext)
import { T, beiSprache } from './hilfe.js';
import { istTitel } from './regie.js';
export const BREIT = matchMedia('(min-width: 900px) and (min-height: 560px) and (min-aspect-ratio: 1/1)'); // wie klappe.css und band.css
/** Fokus auf den Text des sichtbaren Kapitels: Der nächste Tab trifft dessen erstes Element */
export const insKapitel = (A) => {
  const t = A.regie?.kap[A.nacheinander.z]?.text;
  if (!t) return false;
  t.tabIndex = -1;
  t.focus({ preventScroll: true });
  return true;
};
/** Tab von einem Knopf neben dem Inhalt führt ins sichtbare Kapitel, nicht an den Anfang der Seite */
export const tabInsKapitel = (b, A, wenn = () => true) => b.addEventListener('keydown', (e) => {
  if (e.key === 'Tab' && !e.shiftKey && !A.regie?.zu && wenn()) insKapitel(A);
});
export class Klappe {
  constructor(A) {
    const b = this.el = document.createElement('button');
    this.A = A;
    this.zu = false; // Wunsch des Besuchers
    this.trotz = false; // eingeklappt, obwohl eine Rückfrage offen ist
    b.type = 'button';
    b.className = 'klappe';
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5-7 7 7 7"/></svg>';
    document.querySelector('main').before(b);
    b.addEventListener('click', () => {
      if (this.szene) {
        document.documentElement.classList.toggle('szenentext');
        this.nenne();
        dispatchEvent(new Event('resize')); // Textband und Bildfläche neu messen (app.js)
        return;
      }
      this.zu = !A.regie?.zu;
      this.trotz = this.zu;
      A.schmutz = true;
    });
    tabInsKapitel(b, A, () => A.mehr?.el.hidden !== false); // sonst ist „Mehr anzeigen“ an der Reihe
    beiSprache(() => this.nenne());
  }
  nenne() {
    const zu = this.szene ? !document.documentElement.classList.contains('szenentext') : !!this.A.regie?.zu;
    this.el.setAttribute('aria-expanded', String(!zu));
    this.el.setAttribute('aria-label', this.el.title = zu ? T('Inhalt ausklappen', 'Show content') : T('Inhalt einklappen', 'Hide content'));
  }
  /** je Bild: Eine Rückfrage an den Besucher (k.hol, steuer3.js) holt den Inhalt zurück, bis sie beantwortet ist */
  bild() {
    const R = this.A.regie, k = R.kap[this.A.nacheinander.z], frage = !!k.frage && k.hol === k.frage && !k.frage.hidden;
    if (!frage) this.trotz = false;
    const szene = BREIT.matches && !!k.el.querySelector('.b-szene'), zu = this.zu && BREIT.matches && !szene && (!frage || this.trotz);
    if (szene !== !!this.szene) {
      this.szene = szene;
      this.nenne();
    }
    for (const n of ['hoch', 'kante']) if (this[n] !== k[n]) this.el.style.setProperty(`--${n}`, `${this[n] = k[n]}px`);
    if (zu === R.zu) return;
    R.klappe(zu);
    document.documentElement.classList.toggle('eingeklappt', zu);
    for (const q of R.kap) if (!istTitel(q)) q.text.inert = zu;
    this.nenne();
    this.A.schmutz = true;
  }
}

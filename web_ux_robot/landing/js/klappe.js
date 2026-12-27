// Pfeil links oben am Inhalt (breite Fenster): klappt ihn nach links ein und wieder aus, in den Szenen nach unten; gilt für alle Kapitel, bis er wieder ausgeklappt wird
import { T, beiSprache } from './hilfe.js';
export const BREIT = matchMedia('(min-width: 900px) and (min-height: 560px) and (min-aspect-ratio: 1/1)'); // wie klappe.css und band.css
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
      this.zu = !A.regie?.zu;
      this.trotz = this.zu;
      A.schmutz = true;
    });
    beiSprache(() => this.nenne());
  }
  nenne() {
    const zu = !!this.A.regie?.zu;
    this.el.setAttribute('aria-expanded', String(!zu));
    this.el.setAttribute('aria-label', this.el.title = zu ? T('Inhalt ausklappen', 'Show content') : T('Inhalt einklappen', 'Hide content'));
  }
  /** je Bild: Eine Rückfrage an den Besucher (k.hol, steuer3.js) holt den Inhalt zurück, bis sie beantwortet ist */
  bild() {
    const R = this.A.regie, k = R.kap[R.akt], frage = !!k.frage && k.hol === k.frage && !k.frage.hidden;
    if (!frage) this.trotz = false;
    const zu = this.zu && BREIT.matches && (!frage || this.trotz);
    for (const n of ['hoch', 'kante']) if (this[n] !== k[n]) this.el.style.setProperty(`--${n}`, `${this[n] = k[n]}px`);
    if (zu === R.zu) return;
    R.klappe(zu);
    document.documentElement.classList.toggle('eingeklappt', zu);
    for (const q of R.kap) {
      const karte = q.text.querySelector('.einsatz'); // Der Rover wartet auf die Freigabe: Ihre Karte bleibt stehen
      for (const e of karte ? karte.parentElement.children : [q.text]) e.inert = zu && e !== karte;
    }
    this.nenne();
    this.A.schmutz = true;
  }
}

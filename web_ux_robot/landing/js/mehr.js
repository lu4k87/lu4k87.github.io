// Taste „Mehr anzeigen“ unter einem Text, der höher ist als das Fenster (User 2026-12-27, Vorschau „Startseite: Fehler beheben, Laptop-Ansicht verbessern“, Mehr:A): Ein Klick schiebt ihn weiter, am Ende zurück nach oben
import { T, beiSprache, klemm } from './hilfe.js';
import { BREIT, tabInsKapitel } from './klappe.js';
export class Mehr {
  constructor(A) {
    const b = this.el = document.createElement('button');
    this.A = A;
    this.ende = false; // der Text steht ganz unten
    b.type = 'button';
    b.className = 'taste mehr-taste';
    b.hidden = true;
    b.innerHTML = '<span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    document.querySelector('.klappe').after(b);
    b.addEventListener('click', () => {
      const k = A.regie.kap[A.nacheinander.z];
      k.schub = this.ende ? 0 : klemm((k.schub || 0) + (k.zug || 0) + k.unten - k.oben - 48, 0, k.ueber); // die letzten Zeilen bleiben stehen
      k.hol = null;
      A.schmutz = true;
    });
    tabInsKapitel(b, A);
    beiSprache(() => this.nenne());
  }
  nenne() {
    this.el.firstElementChild.textContent = this.ende ? T('Zurück nach oben', 'Back to top') : T('Mehr anzeigen', 'Show more');
  }
  /** je Bild */
  bild() {
    const R = this.A.regie, k = R.kap[this.A.nacheinander.z], da = BREIT.matches && R.quer && !R.zu && k.ueber > 0 && k.taste > 0 && k.greifbar,
      ende = da && (k.schub || 0) + (k.zug || 0) >= k.ueber - 2;
    if (this.el.hidden === da) this.el.hidden = !da;
    if (da && this.x !== k.mitte) this.el.style.left = `${this.x = k.mitte}px`; // Mitte des Textes; mit Karte dahinter (Person) ist er breiter als die Spalte
    if (!da || (ende === this.ende && this.k === k)) return;
    this.k = k;
    this.ende = ende;
    this.el.classList.toggle('hoch', ende);
    k.text.parentElement.classList.toggle('unten', ende);
    this.nenne();
  }
}

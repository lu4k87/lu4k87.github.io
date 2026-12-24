// Mausrad und Touchpad: Eine Scrollbewegung ist höchstens ein Schritt. Ihr Nachlauf (Schwung, schnelles Rad) zählt nicht mehr;
// erst eine neue Bewegung geht weiter: nach einer Pause, in Gegenrichtung oder wenn der Finger im Ausrollen neu anschiebt.
const PAUSE = 300, SPERRE = 600, SCHWELLE = 12, GEGEN = 24; // ms, ms, px, px
export class Rolle {
  constructor() {
    this.zeit = -1e9;
    this.neu(0, 0);
  }
  neu(d, jetzt) {
    this.d = d;
    this.summe = this.folge = this.gegen = 0;
    this.art = null; // wofür diese Bewegung steht: 'text' schieben oder 'kapitel' wechseln
    this.sperre = jetzt + SPERRE;
  }
  /** Ereignis dy (px) zur Zeit jetzt (ms). fahrt = Richtung der laufenden Kapitelfahrt (0 = keine) · schiebbar(d) = zu hoher Text lässt sich noch schieben.
   *  Antwort: 'text' = Text um dy schieben · 1 / -1 = nächstes / vorheriges Kapitel · 0 = stehen bleiben */
  dazu(dy, jetzt, fahrt, schiebbar) {
    const d = Math.sign(dy), n = Math.abs(dy);
    if (!d) return 0;
    this.gegen = d === this.d ? 0 : this.gegen + n;
    if (jetzt - this.zeit > PAUSE || (d !== this.d && this.gegen >= GEGEN) ||
      (d === this.d && jetzt > this.sperre && this.folge < 25 && n >= 30 && n > 3 * this.folge)) this.neu(d, jetzt);
    this.zeit = jetzt;
    if (d !== this.d) return 0; // Zittern im Ausrollen
    this.folge += (n - this.folge) * 0.3;
    this.summe += n;
    if (fahrt === d) this.art = 'kapitel';
    if (this.art === 'kapitel') return 0;
    if (!fahrt && schiebbar(d)) {
      this.art = 'text';
      return 'text';
    }
    if (this.art || this.summe < SCHWELLE) return 0;
    this.art = 'kapitel';
    return d;
  }
}

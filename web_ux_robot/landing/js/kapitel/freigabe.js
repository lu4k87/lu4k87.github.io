// Freigabe durch Halten: Vorher gibt es nur den blauen Arm (Digital Twin). Hält der Besucher die Taste, steigt das Licht durch den Arm und baut ihn
// zum weißen, echten Arm um. Lässt er vorher los, sinkt es zurück; erst ganz oben gilt die Bahn als freigegeben.
import { klemm } from '../hilfe.js';
/** Halten bis zur Freigabe · zurück nach dem Loslassen · Übergang beim Betreten und Verlassen des Kapitels (s) */
const HALTEN = 1.15, ZURUECK = 0.5, WECHSEL = 0.6;

export class Freigabe {
  constructor(A, taste) {
    Object.assign(this, { A, taste, k: 0, weiss: 1, gesperrt: false, haelt: false, fest: false, los: -1e4 });
    this.balken = taste.querySelector('i');
    const an = (e) => {
      if (taste.disabled) return;
      e.preventDefault();
      this.haelt = true;
      A.beruehrt();
      taste.focus({ preventScroll: true });
    }, aus = () => {
      this.haelt = false;
      this.los = performance.now();
    };
    taste.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      taste.setPointerCapture?.(e.pointerId);
      an(e);
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur', 'keyup']) taste.addEventListener(n, aus);
    taste.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') an(e); });
    taste.addEventListener('contextmenu', (e) => e.preventDefault()); // langes Drücken am Handy
  }
  /** Klick ohne Halten (Sprachsteuerung, Vorleseprogramm, Schaltersteuerung): Die Taste hält sich selbst */
  klick() {
    if (performance.now() - this.los > 400) this.haelt = true;
  }
  /** wieder virtuell: sofort = beim Betreten und Verlassen des Kapitels */
  zu(sofort) {
    this.haelt = this.fest = false;
    if (sofort) this.k = 0;
  }
  /** liefert die Höhe der Lichtkante (Welt, m): darunter ist der Arm weiß, darüber blau */
  bild(dt, aktiv, frei) {
    const { A, taste } = this, B = A.armBau;
    if (aktiv && !this.fest) this.k = klemm(this.k + (this.haelt && !this.gesperrt ? dt / HALTEN : -dt / ZURUECK));
    if (aktiv && this.k >= 1 && !this.fest) {
      this.fest = true;
      this.haelt = false;
      frei();
    }
    const soll = aktiv ? this.k : 1, d = soll - this.weiss;
    this.weiss += aktiv && this.k > 0 && this.k < 1 && d > 0 ? d : klemm(d, -dt / WECHSEL, dt / WECHSEL);
    this.balken.style.scale = `${this.k.toFixed(3)} 1`;
    taste.classList.toggle('frei', this.fest);
    taste.disabled = this.fest || (this.gesperrt && !this.haelt);
    if (this.weiss > 0.999) {
      if (this.form) B.uForm.value.copy(this.form);
      this.form = null;
      return 9;
    }
    /* scharfe Kante ohne Ausfransen: Blau und Weiß teilen sich dieselbe Linie */
    this.form ||= B.uForm.value.clone();
    B.uForm.value.set(0, 0.05);
    B.uBau.value = Math.min(A.armDa, this.weiss);
    return this.weiss > 0.001 ? B.uVon.value + (B.uBau.value * 1.16 - 0.08) * (B.uBis.value - B.uVon.value) : -9;
  }
}

// Auftrag geschafft (User 2026-12-28, Vorschau Erfolg:A): Licht läuft vom letzten Teil zum Ring und in beide Richtungen um den Tisch; beim Gerät trifft es sich, dessen Platz leuchtet kurz nach
import * as THREE from 'three';
import { farbe } from './buehne.js';
import { Faden, kreis } from './faden.js';
import { RUHIG, klemm, misch, sanft, stufe } from './hilfe.js';
const V = THREE.Vector3, TAU = Math.PI * 2, N = 72, HOCH = 0.003;
/** Halbmesser der Lichtbahn (m): auf der Fuge zwischen Scheibe und Ring · Zeiten (s): bis zum Ring, dort angekommen, ausgeklungen */
const R = 0.6085, HINAUS = 0.32, DA = 1.32, AUS = 2.82, ENDE = DA + 3;
export class Feier {
  constructor(A) {
    this.A = A;
    this.t = ENDE;
    const faden = (n, o) => Object.assign(new Faden(n, { farbe: farbe('akzent'), ...o }), { visible: false });
    this.F = [24, N, N].map((n) => faden(n, { breite: 9, weich: 0.02 }));
    A.B.buehne.add(...this.F);
    this.kranz = faden(64, { breite: 6 });
    this.kranz.setze(platzkreis());
  }
  /** Licht vom Ort (x, y) zum Gerät auf Platz i */
  licht(x, y, i) {
    const platz = this.A.B.plaetze[i], p = this.ort = platz.getWorldPosition(new V()), a = Math.atan2(y, x), w = ((Math.atan2(p.y, p.x) - a) % TAU + TAU) % TAU,
      linie = (n, f) => Array.from({ length: n }, (_, k) => {
        const [r, c] = f(k / (n - 1));
        return new V(Math.cos(c) * r, Math.sin(c) * r, HOCH);
      });
    this.F[0].setze(linie(24, (k) => [misch(Math.hypot(x, y), R, k), a]));
    this.F[1].setze(linie(N, (k) => [R, a + w * k]));
    this.F[2].setze(linie(N, (k) => [R, a + (w - TAU) * k]));
    platz.add(this.kranz);
    this.t = RUHIG ? DA : 0;
  }
  bild(dt) {
    if (this.t >= ENDE) return;
    const vor = this.t, t = this.t += dt, k = 1 - stufe(t, DA + 0.2, AUS), g = stufe(t, DA - 0.1, DA + 0.3) * (1 - stufe(t, DA + 1.4, ENDE));
    this.F.forEach((f, n) => {
      f.visible = t < AUS;
      f.U.uK.value = n ? k : 1 - stufe(t, HINAUS, HINAUS + 0.6);
      f.U.uBis.value = f.laenge * sanft(n ? klemm((t - HINAUS) / (DA - HINAUS)) : klemm(t / HINAUS));
    });
    this.kranz.visible = g > 0.01;
    this.kranz.U.uK.value = g;
    if (vor < DA && t >= DA) this.A.welle.los(this.ort.x, this.ort.y, 0.6);
  }
}
/** Lichtkranz um den Teller eines Geräts, in dessen Koordinaten */
export const platzkreis = () => kreis(0.094, HOCH, 64);

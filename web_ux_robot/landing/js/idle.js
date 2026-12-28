// Idle-Kamera: Ist ein Kapitel erzählt, kreist die Kamera weich um den Roboter und lenkt den Blick auf das, worum es im Kapitel geht.
import { feder, klemm, misch, rad } from './hilfe.js';
/** Bogen (User 2026-12-27, Vorschau Idle:B „Bogen mit Blickwechsel“): grad = halber Bogen · dauer = Sekunden je Runde · blick, arm = so weit rückt die Bildmitte zum Wichtigen bzw. zum Roboter (0…1)
 *  nah = höchstens so viel näher · weit = an den Enden so viel weiter weg · hoch = Grad höher an den Enden · vor = Anteil des Wegs nach vorn · klein = halber Bogen, wenn das Kapitel mitten in der Erzählung steht */
const BOGEN = { grad: 15, dauer: 60, blick: 0.5, arm: 0.35, nah: 0.05, weit: 0.02, hoch: 2.5, vor: 0.4, klein: 6 };
/** Kapitel mit einem Gerät: Der Blickpunkt am Roboter liegt nah an der Bildmitte, sonst rutscht das Gerät hinter die Überschrift */
const GERAET = { arm: [0.42, -0.26, 0.19], bogen: [-24, 22] };
/** Je Kapitel (m, Welt): blick = das Wichtige (fehlt: das vorgestellte Gerät) · arm = Punkt am Roboter · nah = eigener Wert statt BOGEN.nah (Arm ragte sonst oben aus dem Bild) · bogen = freie Grad nach links und rechts, gemessen bis zur Wand, bis etwas die Sicht verdeckt, bis der Arm oben aus dem Bild ragt oder bis die Kamera am Rand der Wand vorbei aus dem Raum sieht */
export const ORTE = {
  deckblatt: { blick: [0.29, 0, 0.12], arm: [0.04, 0, 0.24], bogen: [-14, 14] },
  teil_start: { blick: [0.29, 0, 0.12], arm: [0.04, 0, 0.24], bogen: [-14, 14] },
  teil_steuer: { blick: [0, 0, 0.10], arm: [0, 0, 0.22], bogen: [-14, 14] },
  teil_sicher: { blick: [0.29, 0, 0.12], arm: [0.04, 0, 0.24], bogen: [-14, 14] },
  teil_szenen: { blick: [0.29, 0, 0.12], arm: [0.04, 0, 0.24], bogen: [-14, 14] },
  teil_technik: { blick: [0.29, 0, 0.12], arm: [0.04, 0, 0.24], bogen: [-14, 14] },
  teil_ende: { blick: [0.29, 0, 0.12], arm: [0.04, 0, 0.24], bogen: [-14, 14] },
  warum: { blick: [0.22, 0.10, 0.34], arm: [0.02, 0, 0.18], bogen: [-30, 30] },
  was: { blick: [0, 0, 0.10], arm: [0, 0, 0.22], bogen: [-30, 30] },
  held: { blick: [0.17, 0.29, 0.34], arm: [0.04, 0.06, 0.25], bogen: [-22, 3] },
  figur: { blick: [0.55, 0.50, 0], arm: [0.10, 0.10, 0.10], bogen: [-10, 2] },
  gesamt: null, // eigene Kameras je Fenster (kapitel/gesamt.js)
  rcu: null, // die Kamera der Oberfläche steht (kapitel/oberflaeche.js)
  uebersicht: { blick: [0, 0, 0.10], arm: [0, 0, 0.22], bogen: [-30, 30] },
  mr: { blick: [0.27, -0.05, 0.14], arm: [0.05, 0, 0.24], bogen: [-20, 20] },
  blick: { ...GERAET, bogen: [-24, 15] },
  zwilling: { blick: [0.27, -0.14, 0.10], arm: [0.05, 0, 0.24], bogen: [-5, 24] },
  sehen: { blick: [0.32, -0.02, 0.06], arm: [0.22, -0.04, 0.24], bogen: [-24, 24] },
  ausweichen: { blick: [0.30, 0, 0.08], arm: [0.05, 0, 0.24], bogen: [-14, 14] },
  kette: { blick: [0.10, 0.50, 0.20], arm: [0.05, 0, 0.24], bogen: [-10, 10] },
  guide: { blick: [1.10, 0.38, 0.42], arm: [0.20, 0.02, 0.20], bogen: [-18, 16] },
  sz_standard: { blick: [0.30, -0.13, 0.14], arm: [0.02, 0, 0.22], bogen: [-24, 20] },
  sz_logistik: { blick: [0.36, 0.04, 0.09], arm: [0.02, -0.02, 0.22], bogen: [-7, 5], nah: 0 },
  sz_amr: { blick: [0.36, 0.02, 0.18], arm: [0.02, 0, 0.12], bogen: [-24, 0] },
  sz_bau: { blick: [0.36, -0.02, 0.26], arm: [0.05, 0, 0.22], bogen: [-6, 0] },
  sz_bar: { blick: [0.22, 0.06, 0.38], arm: [0.04, 0, 0.30], bogen: [-20, 8] },
  sz_labor: { blick: [0.30, 0.03, 0.09], arm: [0.04, 0.04, 0.26], bogen: [-24, 3], nah: 0 },
  sz_feld: { blick: [0.26, -0.30, 0.02], arm: [0, 0, 0.26], bogen: [-24, 22] },
  gelenke: { blick: [0.22, 0.10, 0.34], arm: [0.02, 0, 0.18], bogen: [-30, 30] },
  schichten: { blick: [0, 0, 0.78], arm: [0, 0, 0.58], bogen: [-26, 26] },
  stapel: { blick: [0.42, -0.42, 0.20], arm: [0.18, -0.18, 0.28], bogen: [-16, 26] },
  nexus: { blick: [0.74, 0.70, 0.37], arm: [0.02, 0, 0.22], bogen: [-20, 20] },
  hardware: { blick: [0.26, -0.20, 0.08], arm: [0.02, 0, 0.22], bogen: [-20, 24] },
  apps: { blick: [0.66, -0.45, 0.19], arm: [0.42, -0.22, 0.27], bogen: [-24, 22] },
  messen: { blick: [0.45, -0.17, 0.04], arm: [0.12, 0.05, 0.22], bogen: [-22, 24], nah: 0 },
  monitoring: { blick: [0.56, 0.42, 0.38], arm: [0.14, 0, 0.24], bogen: [-26, 14] },
  evaluierung: { blick: [0.82, 0.42, 0.42], arm: [0.22, 0.04, 0.22], bogen: [-24, 14] },
  ende: { blick: [0.14, -0.15, 0.0], arm: [0.08, -0.08, 0.14], bogen: [-16, 16], nah: 0 }
};
/** 0…1: weicher Buckel um die Stelle p des Umlaufs */
const buckel = (y, p) => ((1 + Math.cos(y - p)) / 2) ** 2;
export class Idle {
  constructor() { this.weg(); }
  /** Neue Fahrt oder Schnitt: Der jetzige Stand steckt schon in der Kameralage, der Bogen beginnt von vorn */
  weg() {
    this.k = this.kV = this.m = this.mV = this.x = this.sV = 0;
    this.s = this.seite = this.g0 = this.g1 = this.g2 = null;
    this.g0V = this.g1V = this.g2V = 0;
  }
  /** da = Kapitel ist erzählt · lauf = niemand greift ein; sonst bleibt die Kamera weich stehen, wo sie ist, und läuft später dort weiter
   *  geraet = Mitte des vorgestellten Geräts oder null · schluss = Kamera steht in der letzten Lage des Kapitels (sonst nur ein kleiner Bogen) */
  lage(P, id, geraet, schluss, da, lauf, dt) {
    if (ORTE[id] === null) return P;
    feder(this, 'm', da && lauf ? 1 : 0, lauf ? 2.2 : 0.7, dt);
    feder(this, 'k', da ? (lauf ? 1 : this.k) : 0, da ? 4.5 : 1.1, dt);
    if (!da && this.k < 1e-4) this.weg();
    if (this.k < 1e-5) return P;
    const weit = +(schluss && !!(ORTE[id] || geraet)); // mitten in der Erzählung und in Kapiteln ohne Eintrag: kleiner Bogen um die Bildmitte
    this.s ??= weit;
    const s = feder(this, 's', weit, 1.4, dt); // Klick auf einen Schritt im Kapitel: Bogen und Blick gehen weich zurück
    const k = this.k, V = BOGEN, O = ORTE[id] || GERAET, g = misch(V.klein, V.grad, s), l = Math.max(-g, O.bogen[0]), r = Math.min(g, O.bogen[1]);
    this.x = (this.x + dt * this.m / V.dauer) % 1;
    /* Bogen zwischen l und r; er beginnt dort, wo die Kamera schon steht (0°) */
    const c = (l + r) / 2, a = (r - l) / 2, y = this.x * 2 * Math.PI + Math.asin(klemm(-c / a, -1, 1)), ende = Math.sin(y) ** 2;
    if (geraet && !O.blick) for (let i = 0; i < 3; i++) {
      this['g' + i] ??= geraet[i];
      feder(this, 'g' + i, geraet[i], 1.5, dt);
    }
    const B = O.blick || geraet, Z = O.blick || [this.g0, this.g1, this.g2];
    /* Zum Wichtigen schaut die Kamera auf der Seite des Bogens, auf der sie ihm näher ist; auf der anderen Seite zum Roboter */
    if (B) this.seite ??= Math.sin(Math.atan2(Z[1] - P.t[1], Z[0] - P.t[0]) - P.w) < 0 ? -1 : 1;
    const hin = B ? buckel(y, this.seite * Math.PI / 2) * k * s : 0, b = hin * V.blick, m = B ? buckel(y, -this.seite * Math.PI / 2) * V.arm * k * s : 0, f = 1 + k * V.weit * ende - (O.nah ?? V.nah) * hin,
      L = Math.hypot(P.r, P.z) * f, h = Math.atan2(P.z, P.r) + k * V.hoch * rad * ende;
    /* Der Blick wandert zur Seite, nach vorn nur wenig und nie nach unten: Sonst ragt der Arm oben aus dem Bild */
    const w = P.w + k * (c + a * Math.sin(y)) * rad, [dx, dy] = B ? [0, 1].map((i) => b * (Z[i] - P.t[i]) + m * (O.arm[i] - P.t[i])) : [0, 0],
      quer = dy * Math.cos(w) - dx * Math.sin(w), vor = V.vor * (dx * Math.cos(w) + dy * Math.sin(w));
    return {
      ...P,
      w,
      r: L * Math.cos(h),
      z: L * Math.sin(h),
      t: [P.t[0] + vor * Math.cos(w) - quer * Math.sin(w), P.t[1] + vor * Math.sin(w) + quer * Math.cos(w), P.t[2] + vor * Math.tan(h)],
      fo: misch(P.fo * f, L, (b + m) / 1.2)
    };
  }
}

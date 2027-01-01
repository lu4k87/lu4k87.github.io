// Idle-Kamera: Schaut der Besucher nur zu, filmt die Kamera von Anfang an mit. Sie rückt an das heran, was gerade geschieht, geht mit dem Greifer mit und tritt wieder zurück in die Übersicht.
// Jede Einstellung ist ein Unterschied zur Ansicht des Kapitels und wird weich ein- und ausgeblendet. Dabei überlappen sich zwei Einstellungen: kein Schnitt, kein Halt, kein Ruck, egal wann gewechselt wird.
import { feder, kette, klemm, misch, rad } from './hilfe.js';
/** So schnell wird ein Wechsel höchstens: [Grad je Sekunde, Anteil des Abstands je Sekunde, kürzester Nachlauf (s)]. film = Drehbuch, heim = zurück in die Übersicht beim Anhalten für Aufnahmen und im Hochformat */
const TEMPO = { film: [4.6, 0.085, 4.6], heim: [9, 0.2, 2.4] };
/** Sekunden: FOLGT = Nachlauf hinter einem bewegten Ziel, ANLAUF = Übersicht am Anfang, PAUSE = Übersicht zwischen zwei Durchläufen */
const FOLGT = 3.2, ANLAUF = 1.6, PAUSE = 4;
/** Schweben: Das Bild steht nie ganz still. [Stärke, Sekunden je Schwingung]: seitlich (°), hoch (°), Abstand (Anteil) */
const SCHWEBT = [[1.3, 19], [0.6, 27], [0.015, 23]];
/** Mitten in der Erzählung: Das Kapitel führt seine Kamera selbst, dazu nur ein ruhiges Atmen um die Ansicht herum */
const MITTEN = [[null, 0.92, 7, 0, 9], [null, 0.97, -6, 1, 9]];
/** Drehbuch: je Kapitel die Einstellungen nach der Übersicht. [auf, nah, um, hoch, Sekunden, Versatz]
 *  auf = worauf die Kamera schaut: 'greifer' (dort arbeitet der Arm gerade), 'arm' (zwischen Fuß und Greifer: der ganze Arm bleibt im Bild), 'geraet' (das vorgestellte), 'geschehen' (nennt das Kapitel selbst), ein fester Punkt (m) oder null = Blickpunkt des Kapitels
 *  nah = Abstand im Verhältnis zur Ansicht des Kapitels · um, hoch = Grad seitlich herum und höher · Versatz = Lage im Bild (Anteil der freien Fläche)
 *  Der ganze Arm bleibt immer im Bild (User 2026-12-25): In jeder Einstellung über alle Stellungen des Arms ausgemessen, in 16:9 und 21:9. Fuß und Teile bleiben über der Bildunterschrift. Reicht der Platz nicht, steht die Kamera weiter weg
 *  Neben einem Live-Fenster (geste, vr, sehen) gelten Abstand und Versatz für die Fläche links davon (k.film, fenster.js): Die Seite verkleinert die Szene dort je Fenstergröße verschieden stark, der Film bleibt gleich groß
 *  Kapitel mit einem Gerät: Hand am Gerät und daneben der Arm, zurück und hinüber zum Arm, dann heran. Er fährt quer über den ganzen Tisch: Die Kamera hält auf den Fuß, sonst liefe sie ihm nach. Bildschirme am Tisch verdecken von links gesehen den Greifer: weniger herum
 *  null statt einer Liste: Das Kapitel führt seine Kamera selbst. Kapitel mit szene() wählen die Einstellung nach dem, was gerade geschieht, statt nach der Uhr */
export const DREHBUCH = {
  deckblatt: [[[0.16, -0.03, 0.14], 0.88, -11, -2, 13, [0, 0.03]], [[0.17, 0.05, 0.13], 0.90, 13, 1, 13, [0, 0.03]], [null, 0.95, 2, 5, 9]], // Teile und Ausschnitte bleiben in jeder Einstellung zu sehen
  teil_start: [[[0.24, 0.24, 0.42], 0.80, -20, 0, 12, [0, -0.12]], [[0.24, 0.40, 0.46], 0.78, 8, 2, 11, [0, -0.19]], [null, 0.94, 2, 2, 8]],
  warum: [['arm', 0.94, -20, 2, 12, [-0.07, 0.03]], [null, 0.93, 16, 4, 12, [0, 0.01]], [[0.10, -0.06, 0.28], 0.94, 4, 3, 11, [-0.03, 0.01]]],
  was: [[null, 0.90, 9, -1, 12, [0, 0.03]], [null, 0.95, -9, 1, 12, [0, 0.04]]],
  umgebung: [[null, 0.94, -5, 0, 13], [null, 0.96, 5, 1, 13]],
  held: [[[0.10, 0.33, 0.37], 0.92, -12, 1], [[0.09, 0.28, 0.36], 0.93, 6, 2], [[0.10, 0.32, 0.37], 0.92, -8, 2], [[0.09, 0.30, 0.37], 0.92, 1, 1], [[0.10, 0.33, 0.38], 0.91, -13, 1]], // Kopf der Person und Teile auf dem Tisch passen nur mit wenig Zoom zusammen ins Bild
  gesamt: null, // eigene Kameras je Fenster (kapitel/gesamt.js)
  rcu: null, // die Kamera der Oberfläche steht (kapitel/oberflaeche.js)
  teil_steuer: [[[0.08, 0, 0.12], 0.74, -18, -8, 12], [[0.06, 0, 0.1], 0.72, 8, -11, 13], [null, 0.95, 18, 2, 10]],
  uebersicht: [['geschehen', 0.90, -16, -6, 13, [0, -0.08]], ['geschehen', 0.88, 10, -8, 14, [0, -0.10]], [null, 0.95, 18, 2, 10]],
  ui: [['geraet', 0.70, -1, -2, 12, [-0.15, 0.14]], [[0.04, 0, 0.19], 1.02, 4, 2, 9], [[0.05, 0, 0.21], 1.20, 20, -2, 14]],
  pad: [['geraet', 0.69, -13, -4, 12, [-0.08, 0.05]], [[0.04, 0, 0.19], 1.10, -2, 0, 9, [0, 0.01]], [[0.05, 0, 0.21], 1.36, 18, 1, 14]],
  sprache: [['geraet', 0.69, -13, -4, 12, [-0.04, 0.16]], [[0.04, 0, 0.19], 1.06, -2, 2, 9, [0, 0.04]], [[0.05, 0, 0.24], 1.22, 18, -2, 14, [0, -0.05]]],
  vla: [['geraet', 0.68, -13, -4, 12, [0, 0.16]], [[0.04, 0, 0.19], 0.98, -2, 2, 9, [0, 0.02]], [[0.05, 0, 0.21], 1.08, 18, -3, 14, [0, 0]]],
  touch: [['geraet', 0.69, -1, -5, 12, [-0.12, 0.16]], [[0.04, 0, 0.19], 0.98, 4, 2, 9, [0, -0.02]], [[0.05, 0, 0.21], 1.22, 20, -2, 14, [0, -0.02]]],
  blick: [['geraet', 0.80, -12, -1, 12, [-0.1, 0.15]], [[0.40, -0.11, 0.18], 1.18, -3, 14, 14, [0.05, 0.11]]], // Der Blick geht auf den Bildschirm · auf den Tisch, dort von oben
  remote: [['geraet', 0.69, -5, -4, 12, [-0.12, 0.16]], ['arm', 0.93, -16, 3, 13, [-0.02, 0.03]], [null, 0.94, 3, 2, 8, [0, 0.02]]],
  vr: [['geraet', 0.72, -12, -2, 12, [0, 0.20]], ['greifer', 0.66, 6, 0, 14, [0.03, 0.22]], [null, 1.1, 6, 2, 8, [0.05, 0.20]]],
  geste: [['geraet', 0.82, 2, 2, 12, [0, 0.36]], ['greifer', 0.70, 6, 0, 14, [0.03, 0.22]], [null, 1.1, 0, 2, 8, [0.05, 0.24]]],
  mr: [['greifer', 0.86, -10, -1, 13, [0.04, 0.08]], [null, 0.8, 9, -2, 13, [0, 0.03]], [null, 0.95, 0, 2, 8, [0, -0.02]]],
  guide: [['geschehen', 0.84, -4, 1, 14, [-0.06, -0.08]], [[0.5, 0.25, 0.25], 0.90, -8, 1, 13, [-0.13, -0.01]], [null, 0.95, 2, 1, 8, [-0.10, 0]]],
  teil_sicher: [['arm', 0.90, -20, 1, 13, [0, 0.05]], ['arm', 0.94, 2, 2, 12, [0, 0.04]], [null, 0.94, 10, 2, 8, [0, 0.06]]],
  sehen: [['greifer', 0.78, -7, -3, 13, [-0.08, 0.08]], [null, 0.84, 11, 2, 12, [0, 0.03]], [null, 0.95, -6, 1, 8]],
  ueben: [[[0.26, 0, 0.12], 0.89, 12, 0, 13, [-0.06, 0.11]], [[0.24, 0, 0.13], 0.92, -10, 4, 13, [-0.06, 0.09]], [null, 0.94, 3, 3, 8, [0, 0.05]]],
  ausweichen: [[[0.28, 0, 0.16], 0.86, 17, -2, 13, [0, 0.12]], [[0.26, 0, 0.18], 0.90, -13, 0, 13, [-0.03, 0.09]], [null, 0.92, 5, 4, 8, [0, 0.05]]],
  kette: [['geschehen', 0.86, 0, 0, 16, [0, -0.07]], ['greifer', 0.80, 4, -2, 12, [0, -0.01]], [null, 0.94, -3, 1, 7]],
  figur: [[[0.34, 0.30, 0.28], 0.7, -8, -4, 13], [[0.28, 0.22, 0.28], 0.7, 4, -2, 13], [null, 0.94, -4, 1, 8]],
  teil_szenen: [[[0.2, 0.02, 0.2], 0.72, -16, -1, 12], ['greifer', 0.68, -22, -1, 13, [-0.03, 0]], [null, 0.94, -6, 2, 8]],
  sz_standard: [['greifer', 0.92, 17, 1, 13, [0, 0.09]], ['greifer', 0.93, 2, 1, 12, [0, 0.09]], [null, 0.94, -12, 3, 9, [0, 0.06]]],
  sz_logistik: [['arm', 0.74, -6, 0, 13, [0, 0.08]], [[0.3, 0, 0.16], 0.86, 3, 3, 12, [-0.03, 0.01]], [null, 0.94, -3, 2, 8, [0, 0.04]]],
  sz_amr: [[null, 0.8, 0, 0, 13], [null, 0.94, 0, 0, 10]],
  sz_bau: [[null, 0.86, -9, 2, 13, [0, -0.05]], [null, 0.93, 4, 2, 12, [0, -0.04]]], // Hier fährt die Halle unter dem Roboter durch: Auf den Greifer gerichtet, hinkte die Kamera hinterher, bis hinter die Hallenwand
  sz_bar: [['arm', 0.80, -10, 0, 13, [0, 0.10]], [null, 0.88, 6, 2, 12, [0, 0.08]]],
  sz_labor: [['arm', 0.80, -8, -1, 13, [0, 0.10]], ['greifer', 0.70, 5, -2, 12, [0.14, 0.10]], [null, 0.92, -4, 2, 8, [0, 0.08]]],
  sz_feld: [['greifer', 0.78, -14, -3, 13], [null, 0.86, 12, 3, 12]],
  teil_technik: [[[0.05, 0.02, 0.38], 0.80, 20, -3, 12], [[0.1, 0.03, 0.46], 0.74, -6, 6, 12, [0, -0.06]], [null, 0.94, 6, 2, 8]],
  gelenke: [['arm', 1.0, -18, 0, 12, [0, 0.105]], [null, 0.94, 18, 4, 12, [0, 0.05]], [[0.04, 0, 0.29], 0.95, 4, 0, 11, [0.07, 0]]],
  kinematik: [['arm', 0.96, -12, -2, 12, [0, 0.06]], [null, 0.95, 10, 3, 12, [0, 0.03]], [null, 0.97, 0, 0, 10]], // wenig herum: Die Wände des Messraums stehen hinten und links
  schichten: [[null, 0.93, 4, 0, 13], [null, 0.93, -4, 1, 14], [null, 0.97, 2, 0, 8]], // wenig herum: Die Anzeige bleibt gerade und ganz im Bild
  stapel: [['geschehen', 0.92, -7, -3, 13, [0, 0.02]], ['geschehen', 0.90, 8, -6, 13, [0, 0.02]], [null, 0.96, 2, 1, 8, [0, 0.02]]],
  hardware: [['geschehen', 0.92, -6, 0, 13, [0, 0.01]], ['geschehen', 0.90, 5, -3, 13, [0.01, 0.02]], [null, 0.96, 0, 2, 8, [0, 0.02]]],
  apps: [['geraet', 0.7, -5, 0, 12, [0, 0.03]], [[0.6, -0.4, 0.18], 0.74, 14, -2, 12, [0, 0.03]], [null, 0.94, -8, 2, 8]],
  nexus: [[[0.46, 0.42, 0.28], 0.84, -5, 1, 13, [0.05, -0.07]], [[0.22, 0.08, 0.12], 0.78, 8, 4, 12], [null, 0.92, -14, 1, 9]],
  diagnose: [[[0.38, 0.27, 0.30], 0.83, -5, 1, 13, [0, -0.11]], ['greifer', 0.78, 8, -1, 13, [-0.1, 0.04]], [null, 0.94, 0, 2, 8]],
  docker: [[null, 0.84, -8, 1, 13], [null, 0.88, 8, -2, 12], [null, 0.96, 0, 1, 8]],
  teil_ende: [[[0.16, -0.08, 0.12], 0.72, -17, -2, 12, [0, 0.13]], [[0.16, -0.08, 0.12], 0.78, 8, 2, 13, [0.02, 0.12]], [null, 0.94, 0, 2, 8]],
  messen: [['greifer', 0.8, 9, -3, 13], [null, 0.88, -8, 2, 12, [0, 0.02]], [null, 0.95, 2, 0, 8]],
  monitoring: [[[0.38, 0.27, 0.30], 0.83, -5, 1, 13, [0, -0.11]], ['greifer', 0.78, 8, -1, 13, [-0.1, 0.04]], [null, 0.94, 0, 2, 8]],
  evaluierung: [[[0.35, 0.2, 0.3], 0.7, -17, 0, 12], [[0.84, 0.42, 0.42], 0.67, -8, 1, 13, [0.02, -0.08]], ['greifer', 0.62, 2, -2, 13, [0.09, 0.02]]],
  ende: [['arm', 0.80, -10, -2, 13, [0, 0.05]], ['arm', 0.78, 7, 5, 13, [0, 0.05]]]
};
export class Idle {
  constructor() { this.weg(); }
  /** Neue Fahrt oder Schnitt: Der jetzige Stand steckt schon in der Kameralage, das Drehbuch beginnt von vorn */
  weg() {
    this.bilder = []; // was gerade ein- oder ausgeblendet wird: { V Einstellung, n Abstand, v Lage im Bild neben einem Live-Fenster, an 0|1, x Stärke des Schwenks, y des Zooms, z Ziel }
    this.nr = -1; // -1 = Übersicht
    this.buch = this.ziel = null; // ziel = Blickpunkt der letzten gefilmten Lage
    this.zeit = TEMPO.film[2];
    this.rest = ANLAUF;
    this.m = 1; // Tempo 0…1
    this.seit = this.mV = this.t = this.ln = this.um = this.los = this.ab = 0; // seit = Sekunden seit dem letzten Wechsel · ln = Logarithmus des Abstands · los = 0…1: filmt nicht das vorgestellte Gerät · ab = 0…1: weg von der Übersicht
    this.auf = this.auf_ = this.aufV = this.auf_V = 0;
  }
  /** Einstellung nr einblenden, alle anderen aus. Der Nachlauf richtet sich nach dem Weg: Kein Wechsel dreht oder zoomt schneller als tempo */
  zeige(nr, [grad, nah, mind], P, punkt, film) {
    const V = this.buch?.[nr], [auf, m, um] = V || [null, 1, 0], neben = V && this.buch !== MITTEN && film || { nah: 1 }, n = m * neben.nah, z = this.wo(auf, punkt) || P.t, weit = Math.hypot(...z.map((y, i) => y - (this.ziel || P.t)[i])) / (Math.hypot(P.r, P.z) * Math.min(n, Math.exp(this.ln)));
    this.zeit = Math.max(mind, 0.9 * Math.abs(um - this.um) / grad, 0.9 * Math.max(Math.abs(Math.log(n) - this.ln), weit) / nah);
    for (const b of this.bilder) b.an = 0;
    if (V) this.bilder.push({ V, n, v: neben.v, an: 1, x: 0, y: 0 });
    this.nr = V ? nr : -1;
    this.rest = V ? V[4] : PAUSE;
    this.seit = 0;
  }
  wo(auf, punkt) { return typeof auf === 'string' ? punkt(auf) : auf; }
  /** Kameralage P des Kapitels → gefilmte Lage. art: 'frei' = Drehbuch läuft · 'halt' = weich stehen bleiben, wo sie ist · 'heim' = weich zurück in die Übersicht
   *  k = Kapitel · schluss = Kamera steht in der letzten Lage des Kapitels · punkt(name) → [x, y, z] oder null */
  lage(P, { art, k, schluss, punkt }, dt) {
    const B = DREHBUCH[k.id] === undefined ? MITTEN : DREHBUCH[k.id], buch = schluss ? B : MITTEN;
    if (!B) return P;
    feder(this, 'm', +(art !== 'halt'), art === 'halt' ? 0.8 : 1.4, dt);
    const d = dt * this.m;
    if (art === 'heim' ? this.nr >= 0 : art === 'frei' && this.buch !== buch) {
      this.buch = buch;
      this.zeige(-1, TEMPO[art === 'heim' ? 'heim' : 'film'], P, punkt);
      this.rest = ANLAUF;
    } else if (art === 'frei') {
      this.rest -= d;
      this.seit += d;
      const s = schluss ? k.o?.szene?.() : null, n = s ?? (this.rest > 0 ? this.nr : this.nr + 1 < buch.length ? this.nr + 1 : -1);
      if (n !== this.nr && (s == null || this.seit > 3)) this.zeige(n, TEMPO.film, P, punkt, k.film);
    }
    if (!this.bilder.length && art !== 'frei' && this.auf < 1e-4) return P;
    /* Alle Einstellungen nach ihrer Stärke zusammenzählen */
    this.t += d;
    kette(this, 'auf', +(art !== 'heim'), 5, d);
    const [w, h, n] = SCHWEBT.map(([a, s]) => this.auf * a * Math.sin(this.t * 2 * Math.PI / s)), t = [...P.t], v = [...P.v];
    let ln = n, um = w, hoch = h, ziel = 0, los = 0, ab = 0;
    for (const b of this.bilder) {
      /* Erst hinschwenken, dann heran; zurück erst weg, dann schwenken: So bleibt das Ziel unterwegs im Bild */
      const [auf, , w, h, , versatz] = b.V, x = kette(b, 'x', b.an, this.zeit * (b.an ? 1 : 1.3), d), z = this.wo(auf, punkt);
      ln += kette(b, 'y', b.an, this.zeit * (b.an ? 1.3 : 1), d) * Math.log(b.n);
      um += x * w;
      ab = Math.max(ab, x, b.y);
      hoch += x * h;
      P.v.forEach((y, i) => { v[i] += x * ((b.v?.[i] ?? y) - y + (versatz?.[i] || 0)); });
      /* Bewegtes Ziel: weich hinterher */
      if (z) b.z = z.map((y, i) => {
        b['z' + i] ??= y;
        return typeof auf === 'string' ? kette(b, 'z' + i, y, FOLGT, d) : y;
      });
      if (!b.z) continue;
      b.z.forEach((y, i) => { t[i] += x * (y - P.t[i]); });
      ziel += x;
      if (auf !== 'geraet') los += x;
    }
    this.bilder = this.bilder.filter((b) => b.an || Math.max(b.x, b.y) > 1e-4);
    Object.assign(this, { ln, um, los: klemm(los), ab, ziel: t });
    const L = Math.hypot(P.r, P.z) * Math.exp(ln), G = Math.atan2(P.z, P.r), g = klemm(G + hoch * rad, Math.min(G, 0.04), 1.4); // steht das Kapitel selbst tiefer, bleibt sie dort: Anheben wäre ein Ruck
    return { ...P, w: P.w + um * rad, r: L * Math.cos(g), z: L * Math.sin(g), t, v, fo: misch(P.fo * Math.exp(ln), L, klemm(ziel)) };
  }
}

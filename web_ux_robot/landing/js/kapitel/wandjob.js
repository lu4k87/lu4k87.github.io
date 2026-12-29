// Ablauf an der Malwand: Werkzeug holen, spachteln, schleifen, streichen, schreiben. Jede Aufgabe wird vorab in Abschnitte zerlegt und durchgerechnet:
// Die Szene spielt sie nur ab, und die Prüfung auf Kollisionen fährt genau dieselben Bahnen ab.
import * as THREE from 'three';
import { fk } from '../arm.js';
import { klemm, misch } from '../hilfe.js';
import { SCHRAEG, N, PLATZ, KLINGENBREITE, TELLER } from './bauwerkzeug.js';
import { ikVoll } from './ikvoll.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), grad = Math.PI / 180;
/** Oberfläche der Malwand (Karte, y in m) und Halt der Basis am Werkzeugständer */
export const WAND = 6.549, HALT = { x: 1.84, y: 5.95, hub: 0.19 };
/** Farbband auf der Wand: linker Rand, Feldbreite, Zahl der Felder, Unterkante, Höhe (Karte, m), Sprühbahnen je Feld, Unterkante der Schrift */
export const BAND = { x0: 2.17, b: 0.45, n: 5, z0: 0.27, h: 0.54, bahnen: 3, wort: 0.30 };
/** Schleifbahnen je Feld */
export const SPUREN = 6;
/** So nah kommt die Mitte des Schleiftellers an Ober- und Unterkante: Er greift 14 mm auf das Klebeband über, damit keine Ecke rau bleibt */
export const RAND = TELLER - 0.014;
/** So weit läuft die Pistole über den Rand des Felds hinaus: Der Strahl deckt die Kante ganz, der Nebel bleibt auf dem Klebeband */
export const UEBER = 0.015;
/** Bahnen je Feld für die Klinge */
export const BAHNEN = 3;
/** Grenzen des Arms (rad/s, rad/s²): ein gutes Stück unter dem, was der xArm Lite 6 kann (180°/s) */
const QV = 155 * grad, PV = 112 * grad, PA = 400 * grad;
/** Basis: Reisetempo und Beschleunigung */
const BV = 0.5, BA = 0.6, DT = 1 / 60;
/** So weit steht der Flansch beim Arbeiten vor dem Sockel (m): Hier läuft das Handgelenk am ruhigsten */
const VOR = 0.345;
/** Weg 0…L, ruckarm angefahren und gebremst */
function profil(L, v, a) {
  if (L < 1e-7) return { T: 0, s: () => 0 };
  v = Math.min(v, Math.sqrt(L * a / 1.5));
  const ta = 1.5 * v / a, T = L / v + ta, R = (t) => v * ta * ((t / ta) ** 3 - (t / ta) ** 4 / 2);
  return { T, s: (t) => (t <= 0 ? 0 : t >= T ? L : t < ta ? R(t) : t > T - ta ? L - R(T - t) : v * (t - ta / 2)) };
}
const AB = { z: V(0, 0, -1), x: V(1, 0, 0) }, ZUR = { z: V(Math.cos(SCHRAEG), 0, Math.sin(SCHRAEG)), x: V(-Math.sin(SCHRAEG), 0, Math.cos(SCHRAEG)) };
/** Höhe des Flansches beim Greifen im Ständer und darüber: So kommt der leere Greifer an den Nachbarn vorbei, so ein Werkzeug über sie hinweg */
const GREIF = PLATZ.z + 0.0611, FREI = GREIF + 0.066, HOCH = 0.452;
/** Flansch in der Haltung, in der die Basis fahren darf: über den Werkzeugen im Ständer, der Ellbogen frei vor der Hubsäule */
const TRAG = V(0.27, 0, 0.40);
/** Plan einer Aufgabe: Abschnitte { T, q(t), b(t), … }; Z = Zustand am Ende { q, x, y, hand }. Die Hubsäule bleibt an der Wand auf HALT.hub */
export class Plan {
  constructor(z, spitzen) {
    this.L = [];
    this.Z = { ...z, q: z.q.slice() };
    this.sp = spitzen;
    this.ok = true;
    this.wechsel = null; // 'abstellen' oder 'holen', solange der Roboter das Werkzeug wechselt
  }
  neu(T, o) {
    const { x, y, hand, q } = this.Z;
    this.L.push({ T, q: () => q, b: () => [x, y], hand, wechsel: this.wechsel, ...o });
    return this;
  }
  /** Lage des Arms zu Flansch f und Achsen a */
  lage(f, a, q0 = this.Z.q) {
    const L = ikVoll(f, a.z, a.x, q0);
    this.ok &&= L.ok;
    return L.q;
  }
  /** Gelenkweg über Zwischenlagen, in einem Schwung */
  schwung(ziele, tempo = 1) {
    let q0 = this.Z.q;
    const P = [q0];
    for (const [f, a] of ziele) P.push(q0 = this.lage(f, a, q0));
    const w = [0];
    for (let i = 1; i < P.length; i++) w.push(w[i - 1] + Math.max(1e-6, ...P[i].map((x, j) => Math.abs(x - P[i - 1][j]))));
    const L = w[w.length - 1], n = P.length - 1, R = profil(L, PV * tempo, PA * tempo),
      m = P.map((p, i) => p.map((_, j) => (i === 0 || i === n ? 0 : (P[i + 1][j] - P[i - 1][j]) / (w[i + 1] - w[i - 1])))),
      an = (s) => {
        let i = 0;
        while (i < n - 1 && w[i + 1] < s) i++;
        const h = w[i + 1] - w[i], t = klemm((s - w[i]) / h), t2 = t * t, t3 = t2 * t;
        return n === 1 ? P[0].map((x, j) => misch(x, P[1][j], t)) : P[i].map((x, j) => (2 * t3 - 3 * t2 + 1) * x + (t3 - 2 * t2 + t) * h * m[i][j] + (3 * t2 - 2 * t3) * P[i + 1][j] + (t3 - t2) * h * m[i + 1][j]);
      };
    if (R.T > 1e-3) this.neu(R.T, { q: (t) => an(R.s(t)) });
    this.Z.q = P[n];
    return this;
  }
  /** Gerade oder Linienzug des Flansches mit fester Drehung; Ecken laufen über rundung (s) weich herum */
  linie(punkte, a, v, o = {}, be = 1.2, rundung = 0.1) {
    const w = [0];
    for (let i = 1; i < punkte.length; i++) w.push(w[i - 1] + punkte[i].distanceTo(punkte[i - 1]));
    const L = w[w.length - 1];
    if (L < 1e-5) return this;
    const R = profil(L, v, be), ort = (t, z) => {
        const s = R.s(t);
        let i = 0;
        while (i < punkte.length - 2 && w[i + 1] < s) i++;
        return z.lerpVectors(punkte[i], punkte[i + 1], klemm((s - w[i]) / (w[i + 1] - w[i] || 1)));
      }, eckig = punkte.length > 2, m = eckig ? Math.round(rundung / DT) : 0, T = R.T + m * DT, n = Math.ceil(T / DT), Q = [], F = [], z = V();
    let q = this.Z.q, vmax = 0;
    for (let i = 0; i <= n; i++) {
      const f = V(), t = i / n * T;
      if (eckig) for (let j = 0; j <= m; j++) f.addScaledVector(ort(t - j * DT, z), 1 / (m + 1));
      else ort(t, f);
      const p = q;
      Q.push(q = this.lage(f, a, q));
      F.push(f);
      if (i) vmax = Math.max(vmax, ...q.map((x, j) => Math.abs(x - p[j]) * n / T));
    }
    const k = Math.max(1, vmax / QV), T2 = T * k, an = (t) => {
      const x = klemm(t / T2) * n, i = Math.min(n - 1, Math.floor(x));
      return [i, x - i];
    };
    this.neu(T2, {
      q: (t) => {
        const [i, f] = an(t);
        return Q[i].map((x, j) => misch(x, Q[i + 1][j], f));
      },
      flansch: (t, z2) => {
        const [i, f] = an(t);
        return z2.lerpVectors(F[i], F[i + 1], f);
      },
      ...o
    });
    this.Z.q = q;
    return this;
  }
  /** Basis fährt; der Arm steht dabei still in der Traghaltung */
  basis(x, y) {
    const z = this.Z, d = Math.hypot(x - z.x, y - z.y);
    if (d < 1e-4) return this;
    if (!z.trag) this.trage();
    const T = Math.max(1.875 * d / BV, Math.sqrt(5.7735 * d / BA)), von = [z.x, z.y];
    this.neu(T, {
      fahrt: true,
      b: (t) => {
        const s = klemm(t / T), k = s * s * s * (10 + s * (6 * s - 15));
        return [misch(von[0], x, k), misch(von[1], y, k)];
      }
    });
    Object.assign(z, { x, y });
    return this;
  }
  /** in die Traghaltung; von der Wand weg geradlinig, denn der Weg im Gelenkraum ist ein Bogen und käme ihr zu nah */
  trage() {
    const z = this.Z, nah = z.anWand;
    Object.assign(z, { trag: true, anWand: false, amFeld: null });
    if (!nah) return this.schwung([[TRAG, ZUR]]);
    const e = fk(z.q)[5].elements;
    return this.linie([V(e[12], e[13], e[14]), TRAG], ZUR, 0.5, {}, 1.4);
  }
  // ── Werkzeug ──
  /** Weg des Flansches vom Platz frei nach oben: Pistolen stecken schräg im Köcher und kommen entlang der Düse heraus */
  raus(name) {
    const p = V(PLATZ.x, PLATZ.y[name], GREIF);
    if (name !== 'pistole' && name !== 'schrift') return [p, p.clone().setZ(GREIF + 0.08)];
    const s = p.clone().add(V(-N.x, 0, N.z).multiplyScalar(0.05));
    return [p, s, s.clone().setZ(GREIF + 0.09)];
  }
  /** hoch und näher am Sockel über die übrigen Werkzeuge hinweg */
  hoch(name) {
    return [V(0.25, PLATZ.y[name] * 0.72, HOCH), AB];
  }
  abstellen() {
    const z = this.Z, n = z.hand, R = this.raus(n).reverse(), p = R[R.length - 1];
    this.wechsel = 'abstellen'; // schon der Weg zum Ständer gehört dazu
    this.basis(HALT.x, HALT.y);
    this.schwung([this.hoch(n), [R[0], AB]]);
    this.linie(R, AB, 0.24, {}, 1.2);
    z.hand = null;
    z.trag = false;
    this.neu(0.3);
    z.ueber = n;
    this.linie([p, p.clone().setZ(FREI)], AB, 0.26, {}, 1.2);
    this.wechsel = null;
    return this;
  }
  holen(name) {
    const z = this.Z, R = this.raus(name), oben = R[0].clone().setZ(FREI);
    this.wechsel = 'holen';
    this.basis(HALT.x, HALT.y);
    z.trag = false;
    this.schwung(z.ueber ? [[oben, AB]] : [[V(0.27, PLATZ.y[name] * 0.6, 0.40), AB], [oben, AB]]);
    this.linie([oben, R[0]], AB, 0.24, {}, 1.2);
    this.neu(0.35);
    z.hand = name;
    z.ueber = null;
    this.linie(R, AB, 0.24, {}, 1.2);
    this.schwung([this.hoch(name), [TRAG, ZUR]]);
    this.wechsel = null;
    z.trag = true;
    return this;
  }
  /** richtiges Werkzeug in der Hand, Basis vor (x, abstand), Arm bereit */
  bereit(werkzeug, x, abstand) {
    const z = this.Z, sp = this.sp[werkzeug];
    if (z.hand !== werkzeug) {
      if (z.hand) this.abstellen();
      this.holen(werkzeug);
    }
    const y = WAND - abstand - VOR - (sp.x * ZUR.x.x + sp.z * ZUR.z.x);
    return z.anWand && Math.hypot(x - z.x, y - z.y) < 1e-4 ? this : this.basis(x, y); // schon am Feld: Der Arm bleibt vor der Wand
  }
  /** Flansch, damit die Spitze des Werkzeugs vor (x, zk) der Wand steht */
  vor(x, zk, abstand) {
    const z = this.Z, sp = this.sp[z.hand];
    return V(WAND - z.y - abstand, z.x - x, zk - HALT.hub).addScaledVector(ZUR.x, -sp.x).addScaledVector(ZUR.z, -sp.z);
  }
  /** Mitten im Gang unterbrochen: Das Werkzeug liegt noch auf und geht zuerst gerade von der Wand weg */
  loesen() {
    const z = this.Z, sp = this.sp[z.hand], e = fk(z.q)[5].elements, f = V(e[12], e[13], e[14]), nah = WAND - z.y - f.x - sp.x * ZUR.x.x - sp.z * ZUR.z.x;
    if (nah < 0.02) this.linie([f, f.clone().setX(f.x + nah - 0.04)], ZUR, 0.2, {}, 1.2);
  }
  /** an die Wand heran: im Gelenkraum vor den Punkt, dann gerade darauf zu. ueber = Zwischenpunkt weiter weg von der Wand: Der Weg im Gelenkraum ist ein Bogen und käme ihr sonst zu nah */
  heran(x, zk, luft, abstand, ueber = null) {
    if (this.Z.anWand) this.loesen();
    else ueber = null; // der Umweg führt nur an der Wand entlang; aus der Traghaltung geht es geradewegs vor den Punkt
    Object.assign(this.Z, { trag: false, anWand: true });
    this.schwung([...(ueber ? [[this.vor(...ueber), ZUR]] : []), [this.vor(x, zk, luft), ZUR]], 0.9);
    return abstand < luft ? this.linie([this.vor(x, zk, luft), this.vor(x, zk, abstand)], ZUR, 0.14, {}, 0.9) : this;
  }
  // ── Arbeitsgänge ──
  /** Klinge 200 mm breit, zieht von oben nach unten; drei Bahnen decken ein Feld */
  spachteln(feld, j) {
    const m = BAND.x0 + (feld + 0.5) * BAND.b, x = m + (j - 1) * (BAND.b - KLINGENBREITE) / 2, o = BAND.z0 + BAND.h - 0.004, u = BAND.z0 + 0.004, D = 0.0003;
    this.bereit('spachtel', m, 0);
    this.heran(x, o, 0.04, D, j ? [x - 0.07, BAND.z0 + BAND.h * 0.55, 0.11] : null);
    this.linie([this.vor(x, o, D), this.vor(x, u, D)], ZUR, 0.24, { wirk: { gang: 'masse', feld, von: j, bis: j + 1 } }, 0.8);
    return this.linie([this.vor(x, u, D), this.vor(x, u + 0.05, 0.025)], ZUR, 0.2, {}, 1.2);
  }
  /** Teller läuft in Schlangenlinien, je Aufruf drei von sechs Spuren */
  schleifen(feld, teil) {
    const m = BAND.x0 + (feld + 0.5) * BAND.b, sx = (i) => BAND.x0 + feld * BAND.b + TELLER + i * (BAND.b - 2 * TELLER) / (SPUREN - 1), D = 0.0004, P = [];
    for (let i = teil * 3; i < teil * 3 + 3; i++) {
      const zz = [BAND.z0 + BAND.h - RAND, BAND.z0 + RAND];
      if (i % 2) zz.reverse();
      P.push([sx(i), zz[0]], [sx(i), zz[1]]);
    }
    if (!teil) P.push([sx(3), BAND.z0 + RAND]); // hinüber zur vierten Spur
    this.bereit('schleifer', m, 0);
    if (this.Z.amFeld !== 'schleifen' + feld) this.heran(...P[0], 0.04, D);
    this.linie(P.map(([x, z]) => this.vor(x, z, D)), ZUR, 0.30, { wirk: { gang: 'schliff', feld, von: teil * 3, bis: teil * 3 + 3 } }, 0.9, 0.18);
    this.Z.amFeld = teil ? null : 'schleifen' + feld;
    return teil ? this.linie([this.vor(...P[P.length - 1], D), this.vor(...P[P.length - 1], 0.04)], ZUR, 0.12, {}, 0.7) : this;
  }
  /** Fächerstrahl aus 20 cm, waagrechte Bahnen hin und her */
  streichen(feld, j) {
    const m = BAND.x0 + (feld + 0.5) * BAND.b, hin = j % 2 ? -1 : 1, z = BAND.z0 + BAND.h - (j + 0.5) * BAND.h / BAND.bahnen, a = m - hin * (BAND.b / 2 + UEBER), e = m + hin * (BAND.b / 2 + UEBER), D = 0.20;
    this.bereit('pistole', m, D);
    this.heran(a, z, D, D);
    this.neu(0.12);
    return this.linie([this.vor(a, z, D), this.vor(e, z, D)], ZUR, 0.36, { wirk: { gang: 'farbe', feld, von: j, bis: j + 1, hin, x0: a } }, 1.1);
  }
  /** ein Strich der Schrift aus 8 cm; P = [[x, z], …], x = Halt der Basis */
  schreiben(P, x) {
    const D = 0.08;
    this.bereit('schrift', x, D);
    this.heran(...P[0], D, D);
    this.neu(0.12);
    return this.linie(P.map(([u, v]) => this.vor(u, v, D)), ZUR, 0.33, { wirk: { gang: 'schrift' } }, 1.4, 0.07);
  }
  /** Werkzeug zurück in den Ständer, Arm in die Traghaltung für die Heimfahrt */
  feierabend() {
    if (this.Z.hand) this.abstellen();
    else this.basis(HALT.x, HALT.y);
    this.Z.ueber = null;
    return this.trage();
  }
}
/** Gelenke der Traghaltung: So fährt der Roboter zur Wand und wieder heim */
export const TRAGLAGE = ikVoll(TRAG, ZUR.z, ZUR.x, [0, 0, 1.4, 0, -1, 0]).q;

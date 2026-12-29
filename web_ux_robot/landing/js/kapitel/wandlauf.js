// Spielt den Ablauf an der Malwand ab und führt Buch über jedes Feld: Spachtelmasse, Schliff, Farbe, Trocknung und die Schrift
import * as THREE from 'three';
import { klemm, misch } from '../hilfe.js';
import { machStoff } from '../stoffe.js';
import { wulst, FARBE, N, O, TELLER } from './bauwerkzeug.js';
import { Plan, HALT, BAND as F, BAHNEN, SPUREN, TRAGLAGE, RAND, UEBER } from './wandjob.js';
const ROH = { masse: 0, schliff: 0, farbe: 0, trocken: 0, nass: 0 }, FERTIG = { masse: BAHNEN, schliff: SPUREN, farbe: 9, trocken: 1, nass: 0 };
/** Zeiten bis zum Trocknen (s): Spachtelmasse während des Werkzeugwechsels, Farbe danach */
const MASSE_T = 8, FARBE_T = 9;
/** Das erste Feld ist roh und bekommt alle drei Gänge, die übrigen sind schon gestrichen: [Gang, Feld, Teil] */
const reihe = (gang, n) => Array.from({ length: n }, (_, j) => [gang, 0, j]), GAENGE = [...reihe('spachteln', BAHNEN), ...reihe('schleifen', 2), ...reihe('streichen', F.bahnen)];
export const TEXT = { spachteln: ['Spachteln', 'Filling'], schleifen: ['Schleifen', 'Sanding'], streichen: ['Streichen', 'Painting'], schreiben: ['Schrift sprühen', 'Spraying the word'], holen: ['Werkzeug holen', 'Fetching the tool'], abstellen: ['Werkzeug abstellen', 'Putting the tool back'] };
const v = new THREE.Vector3();
/** Höchstes Tempo beim Aufräumen: Gelenke (rad/s, der xArm Lite 6 kann 180°/s) und Basis (m/s) */
const QMAX = 175 * Math.PI / 180, BMAX = 0.65, eil = (s) => {
  if (s.eil) return s.eil;
  const n = Math.max(12, Math.ceil(s.T * 30)), h = s.T / n;
  let m = 1e-6, q = s.q(0), b = s.b(0);
  for (let i = 1; i <= n; i++) {
    const p = s.q(i * h), c = s.b(i * h);
    m = Math.max(m, ...p.map((x, j) => Math.abs(x - q[j]) / h / QMAX), Math.hypot(c[0] - b[0], c[1] - b[1]) / h / BMAX);
    q = p;
    b = c;
  }
  return s.eil = Math.max(1, 1 / m);
};
export class Wandlauf {
  /** W = Werkzeuge aus bauWerkzeuge() */
  constructor(W) {
    this.sp = Object.fromEntries(Object.entries(W).map(([n, w]) => [n, w.spitze]));
    this.schrift = null;
    this.neu();
  }
  /** Wand auf Anfang */
  neu() {
    this.felder = Array.from({ length: F.n }, (_, i) => ({ ...(i ? FERTIG : ROH) }));
    this.offen = [...GAENGE];
    this.stelle();
  }
  /** Roboter mit leerem Greifer in der Traghaltung am Ständer */
  stelle() {
    const { x, y } = HALT, q = TRAGLAGE;
    Object.assign(this, { z: { q, x, y, hand: null, trag: true }, P: null, i: 0, t: 0, f: 1, heim: false, daheim: false, gang: null, wirkt: null, leer: false, auftrag: null, lage: { q, x, y, hand: null, wechsel: null } });
  }
  plan() {
    return new Plan(this.z, this.sp);
  }
  spiele(P, gang, auftrag = null) {
    Object.assign(this, { P, gang, auftrag, i: 0, t: 0, leer: false });
    return true;
  }
  /** Laufende Aufgabe abbrechen, sie kommt später noch einmal dran; z = Haltung des Arms, von der aus es weitergeht */
  brich(z) {
    const { q, x, y, hand } = this.lage;
    if (this.auftrag) this.offen.unshift(this.auftrag);
    Object.assign(this, { z: { q, x, y, hand, ...z }, P: null });
  }
  /** Nächste Aufgabe; false = nichts zu tun */
  naechste() {
    const S = this.schrift;
    if (this.heim) {
      if (this.daheim) return false;
      this.daheim = true;
      return this.spiele(this.plan().feierabend(), null);
    }
    if (S && S.art === 'halt' && S.n < S.S.length && (!this.offen.length || S.eilig)) {
      const [h, P] = S.S[S.n];
      return this.spiele(this.plan().schreiben(P, S.H[h][0]), 'schreiben');
    }
    if (this.offen.length) {
      const a = this.offen.shift(), [g, f, j] = a;
      return this.spiele(this.plan()[g](f, j), g, a);
    }
    return this.z.trag ? false : this.spiele(this.plan().trage(), null);
  }
  /** Fortschritt des Gangs aus der Stelle, an der das Werkzeug gerade ist */
  wirke(s, t0, t) {
    const w = s.wirk;
    this.wirkt = null;
    if (!w || this.leer) return;
    const { x, z } = this.ort(s, t), f = this.felder[w.feld];
    if (w.gang === 'schrift') for (let n = Math.max(1, Math.ceil((t - t0) * 120)), k = t0 ? 1 : 0; k <= n; k++) {
      const p = this.ort(s, misch(t0, t, k / n));
      this.schrift.tupfe(p.x, p.z);
    }
    this.wirkt = { gang: w.gang, rest: s.T - t };
    if (w.gang === 'masse') f.masse = Math.max(f.masse, w.von + klemm((F.z0 + F.h - z) / F.h));
    else if (w.gang === 'schliff') {
      const x0 = F.x0 + w.feld * F.b + TELLER, dx = (F.b - 2 * TELLER) / (SPUREN - 1), k = klemm(Math.round((x - x0) / dx), w.von, w.bis - 1), hin = k % 2 ? z - F.z0 - RAND : F.z0 + F.h - RAND - z;
      if (Math.abs(x - x0 - k * dx) < 0.012) f.schliff = Math.max(f.schliff, k + klemm(hin / (F.h - 2 * RAND)));
    } else if (w.gang === 'farbe') {
      f.farbe = Math.max(f.farbe, w.von + klemm((w.hin > 0 ? x - w.x0 : w.x0 - x) / (F.b + 2 * UEBER)));
      f.nass = 1;
    }
  }
  /** Punkt an der Wand (Karte), auf den das Werkzeug im Abschnitt s zur Zeit t zeigt */
  ort(s, t) {
    s.flansch(t, v);
    const [bx] = s.b(t), sp = this.sp[s.hand];
    return { x: bx - v.y, z: v.z + HALT.hub + sp.x * O.x + sp.z * O.z };
  }
  /** Ein Bild weiter; eile = Tempo gegenüber dem Plan. Soll der Roboter heim, hält er beim Arbeiten weich an, räumt zügig auf und wartet am Ständer */
  schritt(dt, eile = 1) {
    const jetzt = this.P?.L[this.i], weg = this.heim && !this.daheim;
    this.f += klemm((weg ? (jetzt?.wirk ? 0 : 2.2) : eile) - this.f, -5 * dt, 5 * dt);
    if (weg && jetzt?.wirk && this.f < 0.03) this.brich({ trag: false, anWand: true });
    if (this.P?.L[this.i]) this.f = Math.min(this.f, eil(this.P.L[this.i])); // jeder Abschnitt beginnt aus dem Stand: Hier darf das Tempo springen
    const d = dt * this.f;
    for (const f of this.felder) {
      if (f.masse >= BAHNEN) f.trocken = klemm(f.trocken + d / MASSE_T);
      if (f.nass) f.nass = klemm(f.nass - d / FARBE_T);
    }
    let rest = d;
    this.wirkt = null;
    for (let runde = 0; rest > 1e-9 && runde < 50; runde++) {
      if (!this.P && !this.naechste()) break;
      const s = this.P.L[this.i], t0 = this.t, n = Math.min(rest, (s?.T ?? 0) - t0);
      if (s) {
        this.t += n;
        rest -= n;
        this.wirke(s, t0, this.t);
        const [x, y] = s.b(this.t);
        Object.assign(this.lage, { q: s.q(this.t), x, y, hand: s.hand, wechsel: s.wechsel });
      }
      if (!s || this.t >= s.T - 1e-9) {
        const w = s?.wirk;
        if (w && !this.leer) {
          if (w.gang === 'schrift') this.schrift.nach();
          else this.felder[w.feld][w.gang] = Math.max(this.felder[w.feld][w.gang], w.bis);
        }
        this.i++;
        this.t = 0;
        if (this.i >= this.P.L.length) {
          this.z = this.P.Z;
          this.lage.hand = this.z.hand;
          this.P = null;
        } else if (weg && (s.fahrt || this.P.L[this.i].fahrt)) this.brich({ trag: true }); // trägt das Werkzeug erst zum Feld: gleich wieder zurück in den Ständer
      }
    }
  }
}
/** Sprühstrahl im Werkzeug: Hülle aus feinem Nebel und Tropfen, lang L, an der Wand 2·ro hoch und 2·ry breit (m) */
export class Strahl {
  constructor(w, farbe, L, ro, ry) {
    const c = new THREE.Color().setRGB(...farbe).lerp(new THREE.Color(1, 1, 1), 0.12), g = new THREE.BufferGeometry(), M = new THREE.Matrix4().makeBasis(O, new THREE.Vector3(0, 1, 0), N).setPosition(w.spitze), P = [], A = [], I = [], S = 48, R = 7;
    Object.assign(this, { L, ro, ry, n: 260, zeit: 0, g: new THREE.Group() });
    for (let i = 0; i <= R; i++) for (let j = 0; j < S; j++) {
      const t = i / R, a = j / S * 2 * Math.PI;
      P.push(Math.cos(a) * (0.0012 + ro * t), Math.sin(a) * (0.0012 + ry * t), t * (L - 0.0006));
      A.push(1, 1, 1, 0.34 * (1 - t) ** 1.5 + 0.05);
      if (i < R) I.push(i * S + j, i * S + (j + 1) % S, (i + 1) * S + j, i * S + (j + 1) % S, (i + 1) * S + (j + 1) % S, (i + 1) * S + j);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(A, 4));
    g.setIndex(I);
    this.huelle = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.saat = Float32Array.from({ length: this.n * 4 }, () => Math.random());
    const p = new THREE.BufferGeometry();
    p.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.n * 3), 3));
    this.tropfen = new THREE.Points(p, new THREE.PointsMaterial({ color: c, size: 0.0024, transparent: true, opacity: 0.7, depthWrite: false }));
    this.tropfen.frustumCulled = false;
    this.g.add(this.huelle, this.tropfen);
    this.g.applyMatrix4(M);
    this.g.visible = false;
    w.g.add(this.g);
  }
  bild(an, d) {
    this.g.visible = an;
    if (!an) return;
    this.zeit += d;
    const p = this.tropfen.geometry.attributes.position, s = this.saat;
    for (let i = 0; i < this.n; i++) {
      const t = (s[i * 4] + this.zeit * (4 + 2 * s[i * 4 + 3])) % 1, r = Math.sqrt(s[i * 4 + 1]) * 1.03, a = s[i * 4 + 2] * 2 * Math.PI;
      p.setXYZ(i, Math.cos(a) * r * this.ro * t, Math.sin(a) * r * this.ry * t, t * this.L);
    }
    p.needsUpdate = true;
  }
}
/** Schleifstaub: ein paar Körner rieseln unter der Haube heraus */
export class Staub {
  constructor(eltern) {
    this.n = 90;
    this.k = Array.from({ length: this.n }, () => ({ t: 9, p: new THREE.Vector3(), v: new THREE.Vector3() }));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.n * 3).fill(-99), 3));
    this.m = new THREE.Points(g, new THREE.PointsMaterial({ color: new THREE.Color().setRGB(0.8, 0.79, 0.77), size: 0.0021, transparent: true, opacity: 0.75, depthWrite: false }));
    this.m.frustumCulled = false;
    this.i = 0;
    eltern.add(this.m);
  }
  /** ort = Mitte des Tellers (Welt der Eltern) oder null */
  bild(ort, d) {
    const p = this.m.geometry.attributes.position;
    if (ort) for (let j = 0; j < 3; j++) {
      const k = this.k[this.i = (this.i + 1) % this.n], a = (0.15 + 0.7 * Math.random()) * Math.PI;
      k.t = 0;
      k.p.set(ort.x - 0.004 - Math.random() * 0.006, ort.y + Math.cos(a) * 0.054, ort.z - Math.sin(a) * 0.054);
      k.v.set(-0.02 - 0.05 * Math.random(), Math.cos(a) * 0.05 + (Math.random() - 0.5) * 0.04, -0.03 * Math.random());
    }
    let da = false;
    this.k.forEach((k, i) => {
      if (k.t > 0.9) return void p.setXYZ(i, 0, 0, -99);
      da = true;
      k.t += d;
      k.v.z -= 1.6 * d;
      k.v.multiplyScalar(1 - 1.2 * d);
      k.p.addScaledVector(k.v, d);
      p.setXYZ(i, k.p.x, k.p.y, k.p.z);
    });
    this.m.visible = da;
    p.needsUpdate = true;
  }
}
/** Teile, die nur beim Arbeiten zu sehen sind: Wulst vor der Klinge, Strahlen, Staub, Drehung des Tellers */
export function wirkung(W, halle) {
  const wu = wulst(machStoff('weiss', { c: [0.50, 0.485, 0.455], r: 0.3, koern: 0.1 })), fl = new Strahl(W.pistole, FARBE.flaeche, 0.20, 0.118, 0.017), sc = new Strahl(W.schrift, FARBE.schrift, 0.08, 0.026, 0.026), st = new Staub(halle);
  let k = 0, w = 0, tempo = 0;
  W.spachtel.g.add(wu.m);
  return (lauf, d) => {
    const a = lauf?.wirkt, g = a?.gang;
    k += klemm((g === 'masse' ? Math.min(1, 0.25 + a.rest * 0.9) : 0) - k, -6 * d, 6 * d);
    wu.m.visible = k > 0.02;
    if (wu.m.visible) wu.stark(k);
    tempo += klemm((g === 'schliff' ? 26 : 0) - tempo, -40 * d, 60 * d);
    W.schleifer.dreh(w = (w + tempo * d) % (2 * Math.PI));
    fl.bild(g === 'farbe', d);
    sc.bild(g === 'schrift', d);
    st.bild(g === 'schliff' ? halle.worldToLocal(W.schleifer.spitze.clone().applyMatrix4(W.schleifer.g.matrixWorld)) : null, d);
  };
}

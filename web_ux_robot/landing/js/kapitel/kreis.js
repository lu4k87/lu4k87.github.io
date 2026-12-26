// Vorstellung des Projekts: Mensch, KI und Roboter am Tisch im Labor. Die Person wählt mit dem Blick, der blaue Arm (Digital Twin) schlägt den Weg vor, der weiße wartet.
// Die Kamera fährt durch sechs Stationen (Idee, Mensch, KI, Roboter, Evaluierung, Ziel), der Text der Station steht links (tools/landing/kapitel.py, kreis).
import * as THREE from 'three';
import { farbe } from '../buehne.js';
import { Faden } from '../faden.js';
import { klemm, nach, sanft, stufe } from '../hilfe.js';
import { LABOR, V } from './helfer.js';
import { HEIMAT } from './tisch.js';
import { geist } from './grund.js';
import { brillenfenster } from './blickbild.js';
import { BLICK, figur } from './mensch.js';

const NAME = {
  mensch: ['<b>Mensch</b><br> gibt das Ziel, entscheidet', '<b>Human</b><br> sets the goal, decides'],
  ki: ['<b>KI</b><br> plant und schlägt vor', '<b>AI</b><br> plans and proposes'],
  roboter: ['<b>Roboter</b><br> führt die geprüfte Bahn aus', '<b>Robot</b><br> runs the checked path']
};
/** Kameralage je Station; dazwischen eine Mittellage, damit die Lage genau in der Mitte des Abschnitts steht */
const LAGE = [
  { c: [1.20, -1.36, 0.66], t: [0.18, 0.26, 0.34], f: 37, b: 0.009 },
  { c: [1.10, -0.98, 0.80], t: [0.22, 0.32, 0.34], f: 40, b: 0.006 },
  { c: [1.16, -1.26, 0.74], t: [0.16, 0.22, 0.37], f: 37, b: 0.004 },
  { c: [1.34, -1.00, 0.62], t: [0.14, 0.22, 0.37], f: 36, b: 0.005 },
  { c: [1.12, -1.30, 1.16], t: [0.18, 0.22, 0.30], f: 40, b: 0.003 },
  { c: [1.32, -1.52, 0.86], t: [0.20, 0.26, 0.32], f: 38, b: 0.004 }
];
const zwischen = (a, b) => ({ c: a.c.map((x, i) => (x + b.c[i]) / 2), t: a.t.map((x, i) => (x + b.t[i]) / 2), f: (a.f + b.f) / 2, b: 0.004 });
/** wen das Bild je Station beim Namen nennt */
const NENNT = [[], ['mensch'], ['ki'], ['roboter'], ['mensch'], ['mensch', 'ki', 'roboter']];
const KI = 2, ROBOTER = 3, MESSUNG = 4, ZIEL = 5;

export const kreis = {
  raum: LABOR,
  ohneKlein: true,
  dauer: 48,
  kamera: LAGE.flatMap((p, i) => (i ? [zwischen(LAGE[i - 1], p), p] : [p, p])).concat(LAGE[5]),
  async bau(A, k) {
    const szene = await figur.bau(A, k, [BLICK]), F = A.F, g = new THREE.Group(), G = await geist(A, farbe('twin')), spur = new Faden(220, { farbe: farbe('akzent'), breite: 3, grundk: 1 });
    A.B.S.add(g);
    g.add(G, spur);
    G.visible = spur.visible = false;
    const texte = [...k.el.querySelectorAll('[data-st]')], tasten = [...k.el.querySelectorAll('.st-band button')], P = new V(), v = new V(), start = new V(), kiOrt = new V(), weg = [];
    let station = -1, auf = 0, t0 = 0, q = null, ziel = 'rot';
    /* Ohne Platz für das Fenster zählt ein großer Ring am Teil die zwei Sekunden */
    const B = brillenfenster(A, k, szene, () => station >= MESSUNG);
    const ort = { mensch: () => (B.weg ? v.set(0.52, 0.62, 0.60) : v.set(0.46, 0.62, 0.56)), ki: () => kiOrt, roboter: () => v.set(-0.02, 0.02, 0.36) },
      namen = Object.keys(NAME).map((n) => {
        const x = { n, k: 0 };
        x.s = A.schilder.neu({ kap: k, text: NAME[n], still: true, rang: 1, seite: { mensch: 'r', ki: 'o', roboter: 'l' }[n], ort: ort[n], da: () => auf * stufe(x.k, 0.3, 0.8) });
        return x;
      });
    const wechsle = (s) => {
      station = s;
      t0 = A.zeit;
      start.copy(F.p);
      texte.forEach((a, i) => a.classList.toggle('da', i === s));
      tasten.forEach((b, i) => {
        b.setAttribute('aria-pressed', i === s);
        b.classList.toggle('war', i < s);
      });
    };
    return {
      ...szene,
      an() {
        station = -1;
        szene.an();
      },
      aus() {
        szene.aus();
        g.visible = false;
        weg.length = 0;
      },
      tu: Object.fromEntries(LAGE.map((_, i) => ['st' + i, () => {
        A.regie.spule((i + 0.5) / 6, true);
        A.schmutz = true;
      }])),
      bild(x) {
        szene.blick.ring = B.weg;
        szene.bild(x);
        const { u, e, t, dt, aktiv } = x;
        auf = stufe(e, 0.2, 0.9);
        g.visible = aktiv && e > 0.002;
        if (!g.visible) return;
        const s = Math.min(5, Math.floor(u * 6 + 1e-6));
        if (s !== station) wechsle(s);
        for (const n of namen) {
          n.k = nach(n.k, NENNT[s].includes(n.n) ? 1 : 0, 7, dt);
          n.s.el.classList.toggle('stark', n.k > 0.6);
        }
        /* Der digitale Zwilling fährt die Bahn vor, der echte Arm wartet */
        const gk = G.stoff.uniforms.uK, neu = szene.blick.teil && szene.blick.teil !== ziel;
        if (neu && gk.value < 0.02) { // erst ausblenden, dann zum neu angesehenen Teil
          ziel = szene.blick.teil;
          t0 = t;
          start.copy(F.p);
        }
        const zeig = s === KI || s === ZIEL, [zx, zy] = HEIMAT[ziel], l = (t - t0) % 3.6, w = sanft(klemm((l - 0.2) / 2.1));
        P.lerpVectors(start, v.set(zx, zy, 0.10), w).z += 0.10 * Math.sin(Math.PI * w);
        if (zeig) G.stelle(q = A.ik(v.copy(P), q || F.q, 0));
        kiOrt.set(P.x, P.y, P.z + 0.17);
        gk.value = nach(gk.value, zeig && !neu ? e * stufe(l, 0, 0.3) * (1 - stufe(l, 3.1, 3.5)) : 0, 14, dt);
        G.visible = gk.value > 0.01;
        /* gefahrene Spur = Messung */
        const o = A.arm.spitze, a = weg.at(-1);
        if (dt < 0.2 && (!a || a.distanceTo(o) > 0.006)) {
          weg.push(o.clone());
          if (weg.length > 220) weg.shift();
          if (weg.length > 2) spur.setze(weg);
        }
        spur.visible = weg.length > 2 && (s === ROBOTER || s === MESSUNG);
        spur.U.uK.value = e * 0.9;
      }
    };
  }
};

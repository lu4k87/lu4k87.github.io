// Ware der Szene „Intralogistik“: An beiden Enden der Strecke steht ein Rollentisch. Am Start lädt der Arm Kartons auf die Basis, am Ziel lädt er sie ab.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rad } from '../hilfe.js';
import { machStoff } from '../stoffe.js';
import { rund } from '../teile.js';
import { V } from './helfer.js';

/** Alles von der Basis aus gesehen, wenn sie am Tisch steht (m): Mitte und Oberkante des Tischs, Hallenboden */
const TISCH = [0.06, -0.355, 0.03], BODEN = -0.2;
const LANG = 0.38, TIEF = 0.20;
/** Je Karton ein Platz auf dem Tisch und einer auf der Basis; Reisehöhe der Greiferspitze (m) */
const AM_TISCH = [-0.05, 0.06, 0.17].map((x) => new V(x, TISCH[1], TISCH[2] + 0.001)), AUF_BASIS = [-0.078, 0, 0.078].map((y) => new V(0.232, y, 0.001)), REISE = 0.20;
const START = 0, ZIEL = 1, BASIS = 2;

/** Rollentisch wie die Bänder der Logistik: blaue Wangen, Rollen aus Alu, graue Beine; Ursprung Mitte Oberkante */
function rollentisch() {
  const an = (g, x, y, z) => (g.index ? g.toNonIndexed() : g).translate(x, y, z), G = { rahmen: [], rollen: [], beine: [] };
  for (const s of [-1, 1]) {
    G.rahmen.push(an(rund(LANG, 0.014, 0.05, 0.003), 0, s * (TIEF / 2 + 0.007), -0.044));
    G.rahmen.push(an(rund(0.014, TIEF, 0.03, 0.003), s * (LANG / 2 - 0.007), 0, -0.044));
    for (const t of [-1, 1]) G.beine.push(an(rund(0.026, 0.026, TISCH[2] - BODEN - 0.04, 0.003), s * (LANG / 2 - 0.03), t * (TIEF / 2 - 0.006), BODEN - TISCH[2]));
  }
  const n = 12;
  for (let i = 0; i < n; i++) G.rollen.push(an(new THREE.CylinderGeometry(0.0115, 0.0115, TIEF, 20), ((i + 0.5) / n - 0.5) * (LANG - 0.03), 0, -0.0115));
  const stoff = {
    rahmen: machStoff('weiss', { c: [0.018, 0.075, 0.22], r: 0.42 }),
    rollen: machStoff('alu'),
    beine: machStoff('weiss', { c: [0.30, 0.32, 0.35], r: 0.5 })
  };
  const g = new THREE.Group();
  for (const [n_, L] of Object.entries(G)) {
    const geo = mergeGeometries(L);
    geo.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(geo.attributes.position.count).fill(255), 1, true));
    const m = new THREE.Mesh(geo, stoff[n_]);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  return g;
}

export class Umschlag {
  /** H = Halle, die sich unter der stehenden Basis bewegt · stelle(0 | 1) rückt sie an Start und Ziel · ware = drei Stücke (szenen.js, Stueck) */
  constructor(F, H, stelle, ware) {
    Object.assign(this, { F, H, ware });
    const tisch = rollentisch();
    this.plaetze = [START, ZIEL].map((e) => {
      stelle(e);
      H.updateMatrix();
      const zurueck = H.matrix.clone().invert(), t = e ? tisch.clone() : tisch;
      t.position.set(...TISCH).applyMatrix4(zurueck);
      t.rotation.z = -H.rotation.z;
      H.add(t);
      return { w: -H.rotation.z, p: AM_TISCH.map((p) => p.clone().applyMatrix4(zurueck)) };
    });
  }
  /** Ein Karton steht am Start noch auf dem Tisch; weiter hinten im Kapitel sind alle geladen */
  beginne(unterwegs) { this.ware.forEach((s, j) => { s.ort = j === 2 && !unterwegs ? START : BASIS; }); }
  /** Karton, der an diesem Ende (0 = laden, 1 = abladen) als Nächstes dran ist */
  naechster(ende) { return this.ware.find((s) => s.ort === (ende ? BASIS : START)); }
  /** Einen Karton umsetzen; endet über dem Ablageplatz */
  setzeUm(ende) {
    const { F } = this, s = this.naechster(ende), j = this.ware.indexOf(s), tisch = AM_TISCH[j], basis = AUF_BASIS[j],
      [von, wv, nach, wn] = ende ? [basis, 90 * rad, tisch, 0] : [tisch, 0, basis, 90 * rad],
      auf = von.clone().setZ(von.z + s.h + 0.001), ab = nach.clone().setZ(nach.z + s.h + 0.001);
    F.fahre([
      { p: auf.clone().setZ(REISE), w: wv, tempo: 0.42 },
      { p: auf, tempo: 0.24, tu: () => F.greife(s), warte: 0.15 },
      { p: auf.clone().setZ(REISE), tempo: 0.3 },
      { p: ab.clone().setZ(REISE), w: wn, tempo: 0.36 },
      {
        p: ab, tempo: 0.2, warte: 0.12,
        tu: () => {
          F.loese();
          s.ort = ende ? ZIEL : BASIS;
        }
      },
      { p: ab.clone().setZ(REISE), tempo: 0.36 }
    ]);
  }
  /** Karton am Greifer auf seinen Platz auf der Basis stellen */
  setzeAb() {
    const { F } = this, s = F.teil, ab = AUF_BASIS[this.ware.indexOf(s)].clone();
    ab.z += s.h + 0.001;
    F.fahre([
      { p: ab.clone().setZ(REISE), w: 90 * rad, tempo: 0.36 },
      {
        p: ab, tempo: 0.2, warte: 0.12,
        tu: () => {
          F.loese();
          s.ort = BASIS;
        }
      },
      { p: ab.clone().setZ(REISE), tempo: 0.36 }
    ]);
  }
  /** Kapitel verlassen, während ein Karton am Greifer hängt: zurück auf seinen Platz */
  lass() { this.F.loese(); }
  /** s = Stelle auf der Strecke: Kartons auf den Tischen wandern mit der Halle, die auf der Basis bleiben. Leer auf dem Rückweg: Am Start steht neue Ware, bevor er ins Bild kommt */
  bild(s) {
    const { H, ware, F } = this;
    if (s < 0.6 && !F.teil && ware.every((x) => x.ort === ZIEL)) for (const x of ware) x.ort = START;
    H.updateMatrix();
    ware.forEach((x, j) => {
      if (!x.los) return;
      const t = this.plaetze[x.ort];
      x.setze(t ? x.p.copy(t.p[j]).applyMatrix4(H.matrix) : AUF_BASIS[j], t ? t.w + H.rotation.z : 90 * rad);
    });
  }
}

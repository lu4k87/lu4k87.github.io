// Was der Roboter sieht: je erkanntem Teil ein Rahmen, Kollisionswände (oben offen), der Greifpunkt und die Position in mm, wie im Digital Twin
import * as THREE from 'three';
import { Faden, kreis } from '../faden.js';
import { ebene, fenster } from '../fenster.js';
import { klemm, nach } from '../hilfe.js';
import { NAMEN, V } from './helfer.js';
import { greifpunkt, kasten, MASSE } from './sicher.js';

/** Luft zwischen Teil und Rahmen (beide Seiten zusammen) · Abstand des Schilds vom Teil */
const RAND = 0.010, WEG = 0.014, mm = (v) => String(Math.round(v * 1000)).replace('-', '−');
/** Name und Greifpunkt eines Teils an seinem Platz [x, y], je Sprache */
const ortText = (n, [x, y]) => NAMEN[n].map((name) => `<b>${name}</b><br> <span class="mono">x ${mm(x)} · y ${mm(y)} · z ${mm(MASSE[n][2])} mm</span>`);

export class Sicht {
  /** orte: Platz je Teil · seite: Seite des Schilds je Teil, ohne Angabe keine Schilder */
  constructor(A, k, orte, seite) {
    this.A = A;
    this.g = new THREE.Group();
    this.q = new V();
    this.L = Object.keys(orte).map((n) => {
      const [x, y, z] = MASSE[n], o = { n, t: A.teile[n], h: z, m: kasten(x + RAND, y + RAND, z + RAND), ku: greifpunkt(), ring: new Faden(48, { farbe: new THREE.Color('#fff'), breite: seite ? 2.2 : 4 }), rahmen: 0, wand: 0, punkt: 0, name: 0, seite: seite?.[n] }, p = new V();
      this.g.add(o.m, o.ku, o.ring);
      if (seite) o.s = A.schilder.neu({ kap: k, text: ortText(n, orte[n]), still: true, seite: seite[n], schmal: 'o', ort: () => this.neben(o, o.s.seite, p), da: () => o.name });
      return o;
    });
  }
  /** Punkt neben dem Teil, damit sein Schild es nie verdeckt: links und rechts vom Betrachter aus, sonst darüber oder davor */
  neben(o, seite, p) {
    const c = o.t.m.position, q = this.A.regie.quer && seite;
    p.setFromMatrixColumn(this.A.B.K.matrixWorld, q === 'u' ? 2 : 0).setZ(0).normalize();
    if (q === 'l' || q === 'r') return p.multiplyScalar((o.t.r + WEG) * (q === 'l' ? -1 : 1)).add(c).setZ(c.z + o.h / 2);
    if (q === 'u') return p.multiplyScalar(o.t.r + WEG).add(c).setZ(c.z);
    return p.copy(c).setZ(c.z + o.h + WEG);
  }
  /** Passt das Schild seitlich nicht in die freie Fläche, steht es über dem Teil, statt darauf zu rutschen */
  wende(o) {
    const { regie: R, griffe } = this.A, F = R.frei, l = o.seite === 'l';
    if (!o.s?.w || (!l && o.seite !== 'r')) return;
    const x = griffe.px(this.neben(o, o.seite, this.q)).x, luft = (l ? x - F.x - 10 : F.x + F.w - 34 - x) - 14 - o.s.w;
    o.s.seite = luft > (o.s.seite === 'o' ? 16 : 0) ? o.seite : 'o';
  }
  /** soll(n) → { rahmen, wand, punkt, name } je 0…1; ein Teil, das nicht auf dem Tisch steht, zeigt nichts */
  bild(dt, soll) {
    for (const o of this.L) {
      const { t } = o, da = t.da > 0.9 && t.los && this.A.F.teil !== t, s = da ? soll(o.n) : {};
      for (const x of ['rahmen', 'wand', 'punkt', 'name']) o[x] = nach(o[x], s[x] || 0, da ? 7 : 16, dt);
      const an = Math.max(o.rahmen, o.wand), U = o.m.userData.U;
      this.wende(o);
      o.m.visible = an > 0.01;
      o.m.position.set(t.m.position.x, t.m.position.y, t.m.position.z + o.h / 2);
      o.m.rotation.z = t.w;
      o.m.scale.setScalar(1 + 0.35 * (1 - an));
      o.m.material.uniforms.uK.value = an;
      U.uFuell.value = o.wand;
      U.uEck.value = 1 - o.wand;
      o.ku.visible = o.punkt > 0.02;
      o.ku.position.set(t.m.position.x, t.m.position.y, t.m.position.z + o.h + 0.002);
      o.ku.scale.setScalar(0.001 + 1.25 * klemm(o.punkt, 0, 1.6));
      o.ring.visible = o.ku.visible;
      if (!o.ring.visible) continue;
      o.ring.setze(kreis(0.0125 * Math.max(1, o.punkt), 0, 48, 0, Math.PI * 2, o.ku.position));
      o.ring.U.uK.value = klemm(o.punkt);
    }
  }
}
/** Live-Fenster „Das sieht der Roboter“: Blick der Kamera vor dem Arm, alle Teile mit Wänden, Greifpunkt und Werten; nur wo neben der Szene Platz dafür ist */
export function kamerabild(A, k, orte) {
  const S = new Sicht(A, k, orte), ui = document.createElement('div'), w = new V();
  ebene(S.g, 3, true);
  ui.className = 'fenster-ui';
  for (const o of S.L) {
    const [de, en] = ortText(o.n, orte[o.n]);
    ui.insertAdjacentHTML('beforeend', `<span class="fund" data-en="${en.replace(/"/g, '&quot;')}">${de}</span>`);
    o.f = ui.lastElementChild;
  }
  const f = S.fenster = fenster(A).neu({
    kap: k,
    ui,
    titel: ['Das sieht der Roboter', 'What the robot sees'],
    name: ['Live-Bild der Kamera über dem Tisch: drei erkannte Teile mit Greifpunkt, Kollisionswänden und Position', 'Live camera image above the table: three detected parts with grasp point, collision walls and position'],
    form: 1.6,
    inhalt: 1.3,
    fov: 37,
    passt: (F, quer) => quer && F.w > 860,
    kamera: (K) => {
      K.position.set(0.62, 0.02, 0.44);
      K.lookAt(0.29, 0.02, 0.02);
      K.updateMatrixWorld();
      const { w: b, h } = f.px;
      for (const o of S.L) {
        const c = o.t.m.position, vorn = o.n === 'rot'; // das vorderste Teil trägt sein Schild unten, sonst läge es auf den hinteren
        w.copy(c);
        if (vorn) w.x += o.t.r + 0.012;
        else w.z += o.h + 0.03;
        w.project(K);
        o.f.style.transform = `translate(${((w.x + 1) / 2 * b).toFixed(1)}px,${((1 - w.y) / 2 * h).toFixed(1)}px) translate(-50%,${vorn ? 0 : -100}%)`;
        o.f.style.opacity = klemm(o.punkt).toFixed(2);
      }
    }
  });
  return S;
}

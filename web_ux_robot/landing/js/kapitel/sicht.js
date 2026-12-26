// Was der Roboter sieht: je erkanntem Teil ein Rahmen, Kollisionswände (oben offen), der Greifpunkt und die Position in mm, wie im Digital Twin.
// Nur im Kamerafenster: Auf dem Tisch liegen allein die Teile (User 2026-12-26).
import * as THREE from 'three';
import { bild, Faden, kreis } from '../faden.js';
import { ebene, fenster } from '../fenster.js';
import { klemm, nach } from '../hilfe.js';
import { NAMEN, V } from './helfer.js';
import { greifpunkt, kasten, MASSE } from './sicher.js';

/** Luft zwischen Teil und Rahmen (beide Seiten zusammen) */
const RAND = 0.010, mm = (v) => String(Math.round(v * 1000)).replace('-', '−');
/** Name und Greifpunkt eines Teils an seinem Platz [x, y], je Sprache */
const ortText = (n, [x, y]) => NAMEN[n].map((name) => `<b>${name}</b><br> <span class="mono">x ${mm(x)} · y ${mm(y)} · z ${mm(MASSE[n][2])} mm</span>`);

class Sicht {
  /** orte: Platz je Teil */
  constructor(A, orte) {
    this.A = A;
    this.g = new THREE.Group();
    this.L = Object.keys(orte).map((n) => {
      const [x, y, z] = MASSE[n], o = { n, t: A.teile[n], h: z, m: kasten(x + RAND, y + RAND, z + RAND), ku: greifpunkt(), ring: new Faden(48, { farbe: new THREE.Color('#fff'), breite: 2.2 }), rahmen: 0, wand: 0, punkt: 0 };
      this.g.add(o.m, o.ku, o.ring);
      return o;
    });
  }
  /** soll(n) → { rahmen, wand, punkt } je 0…1; ein Teil, das nicht auf dem Tisch steht, zeigt nichts */
  bild(dt, soll) {
    for (const o of this.L) {
      const { t } = o, da = t.da > 0.9 && t.los && this.A.F.teil !== t, s = da ? soll(o.n) : {};
      for (const x of ['rahmen', 'wand', 'punkt']) o[x] = nach(o[x], s[x] || 0, da ? 7 : 16, dt);
      const an = Math.max(o.rahmen, o.wand), U = o.m.userData.U;
      o.m.visible = an > 0.01;
      o.m.position.set(t.m.position.x, t.m.position.y, t.m.position.z + o.h / 2);
      o.m.rotation.z = t.w;
      o.m.scale.setScalar(1 + 0.35 * (1 - an));
      o.m.material.uniforms.uK.value = an;
      U.uFuell.value = o.wand;
      U.uEck.value = 1 - o.wand;
      o.ku.visible = o.punkt > 0.02;
      o.ku.position.set(t.m.position.x, t.m.position.y, t.m.position.z + o.h + 0.002);
      o.ku.scale.setScalar(0.001 + 1.25 * klemm(o.punkt));
      o.ring.visible = o.ku.visible;
      if (!o.ring.visible) continue;
      o.ring.setze(kreis(0.0125, 0, 48, 0, Math.PI * 2, o.ku.position));
      o.ring.U.uK.value = klemm(o.punkt);
    }
  }
}
/** Live-Fenster „Das sieht der Roboter“: Blick der Kamera vor dem Arm, alle Teile mit Wänden, Greifpunkt und Werten; nur wo neben der Szene Platz dafür ist */
export function kamerabild(A, k, orte) {
  const S = new Sicht(A, orte), ui = document.createElement('div'), w = new V(), haupt = new THREE.Vector2();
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
    },
    /* Linien nach der Größe des Fensters statt des Hauptbilds, sonst werden sie zu dünn und reißen */
    vor: () => {
      haupt.copy(bild.uBild.value);
      bild.uBild.value.set(f.px.w, f.px.h);
    },
    nach: () => bild.uBild.value.copy(haupt)
  });
  return S;
}

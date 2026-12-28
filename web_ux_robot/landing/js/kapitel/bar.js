// Bar: Der Arm mixt echte Rezepte. Bestellt wird am Tablet auf dem Tresen
import * as THREE from 'three';
import { ik, ikFrei } from '../arm.js';
import { klemm, sanft, stufe, misch, feder, winkelnah } from '../hilfe.js';
import { V } from './helfer.js';
import { rund } from '../teile.js';
import { tiefe } from '../welt.js';
import { welten, leeresGlas, slot } from './szenen.js';
import { REZEPT, TASTEN, Tablet, mischung, fluessig } from './barkarte.js';
import { trenne } from './trenne.js';
import { Guss, platz } from './guss.js';
import { schritte } from './schrittlicht.js';
/** Ruhelage der Shakermitte, Höhe unter den Dosierern, Glas auf dem Tresen, Platz des Gasts */
const RUH = { c: [0.25, 0, 0.30], k: 0 }, Z = 0.55 - 0.08, GLAS = [0.34, 0.013], HER = [0.34, 0.95];
/** Fertige Drinks stehen in einer Reihe auf dem Tresen */
const REIHE = [0, 1, 2, 3].map((i) => [0.17 - i * 0.012, -0.27 - i * 0.125]), FORT = [0.12, -1.3];
const winkel = (a, b) => {
  const w = Math.atan2(a[1], a[0]);
  return Math.abs(winkelnah(Math.atan2(b[1], b[0]), w) - w);
};
/** Kippung beim Einschenken von … bis (rad, negativ = Öffnung zum Tablet), Höhe der Shakermitte, Boden des Glases */
const KIPP = [-2.1, -2.3], HOCH = 0.245, BODEN = 0.0135;
/** Höhe des Drinks im Glas (m) */
const fuellhoehe = (cl) => 0.030 + (cl - 6) * 0.0048;
/** Fahrplan: Shakermitte c, Kippung k (rad), Dauer T; dose = Flasche, hub = wievielte Portion */
function plane(zutaten) {
  const S = [];
  let vor = RUH.c, hub = 0;
  for (const [n, cl] of zutaten) {
    const [x, y] = slot(n);
    S.push({ c: [x, y, Z - 0.07], k: 0, T: 0.75 + 0.42 * winkel(vor, [x, y]) }, { c: [x, y, Z + 0.002], k: 0, T: 0.5 });
    for (let j = 0; j < cl / 2; j++) S.push({ c: [x, y, Z + 0.002], k: 0, T: 1.1, dose: n, hub: ++hub });
    S.push({ c: [x, y, Z - 0.07], k: 0, T: 0.5 });
    vor = [x, y];
  }
  const cl = zutaten.reduce((s, [, c]) => s + c, 0), voll = BODEN + fuellhoehe(cl), A0 = platz(GLAS, KIPP[0], HOCH, BODEN), A1 = platz(GLAS, KIPP[1], HOCH, voll);
  S.push(
    { c: [0.30, 0.18, 0.30], k: 0.52, T: 1.3, bild: 's' },
    { c: [0.30, 0.18, 0.30], k: 0.52, T: 3.6, schuettel: 1, bild: 's' },
    { c: A0, k: 0, T: 1.4, bild: 'g' },
    { c: A0, k: KIPP[0], T: 1.5, giess: 0, bild: 'g' },
    { c: A1, k: KIPP[1], T: 1.3 + 0.13 * cl, giess: 1, bild: 'g' },
    { c: A1, k: 0, T: 1.2, giess: 2, bild: 'g' },
    { ...RUH, T: 1.3, fertig: 1, bild: 'g' }
  );
  return S;
}
const WARTEN = [{ ...RUH, T: 1.2 }];
/** Drinks mit Orangenscheibe am Glas */
const ORANGE = new Set(['negroni', 'san_francisco', 'sex_on_the_beach']);
/** klares Glas: Das gebackene trägt noch das Rot des Negroni */
const KLAR = new THREE.MeshPhysicalMaterial({ color: '#f4f8fa', roughness: 0.03, transparent: true, opacity: 0.10, clearcoat: 0.55, clearcoatRoughness: 0.02, specularIntensity: 1, depthWrite: false, side: THREE.DoubleSide });
KLAR.onBeforeCompile = (x) => { // zur Kante hin dichter: Mitte klar, Rand sichtbar
  x.fragmentShader = x.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a = mix(.015, .5, pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.4));\n#include <opaque_fragment>');
};
/** Glas aus der Szene mit eigener Füllung und Eis; gleitet über den Tresen */
class Glas {
  constructor(vorlage, eis, scheibe) {
    this.g = new THREE.Group();
    this.deko = new THREE.Group();
    for (const x of scheibe) {
      const c = new THREE.Mesh(x.geometry, x.material); // nicht clone(): Das schriebe mit userData das ganze Netz als Text ab
      c.receiveShadow = x.receiveShadow;
      c.renderOrder = x.renderOrder;
      c.position.set(-GLAS[0], -GLAS[1], 0); // Teile des Raums liegen in Weltmaßen
      this.deko.add(c);
    }
    for (const m of vorlage.children) if (m.visible && m.userData.kopf) {
      const c = new THREE.Mesh(m.geometry, KLAR);
      c.renderOrder = 4;
      this.g.add(c, tiefe(m.geometry, THREE.FrontSide));
    }
    this.stoff = new THREE.MeshPhysicalMaterial({ roughness: 0.04, transparent: true, clearcoat: 1 });
    this.voll = new THREE.Mesh(new THREE.CylinderGeometry(0.0375, 0.0355, 1, 48).rotateX(Math.PI / 2).translate(0, 0, 0.5), this.stoff);
    this.voll.position.z = 0.0135;
    this.voll.renderOrder = 2;
    this.eis = eis.clone();
    this.g.add(this.voll, this.eis, this.deko);
    this.k = 0;
    this.o = { x: 0, y: 0 };
    this.soll = [0, 0];
  }
  stelle(x, y) {
    this.soll = [x, y];
    Object.assign(this.o, { x, y, xV: 0, yV: 0 });
  }
  fuelle(d) {
    this.stoff.color.copy(d.farbe);
    this.stoff.emissive.copy(d.farbe).multiplyScalar(0.42 - 0.2 * d.trueb); // Gegenlicht vom Regal: Der Drink leuchtet von innen
    this.stoff.opacity = 0.93 + 0.06 * d.trueb;
    this.hoch = fuellhoehe(d.cl);
    this.mitOrange = ORANGE.has(d.id);
  }
  bild(dt) {
    feder(this.o, 'x', this.soll[0], 0.55, dt);
    feder(this.o, 'y', this.soll[1], 0.55, dt);
    this.g.position.set(this.o.x, this.o.y, 0);
    const h = (this.hoch || 0.03) * this.k;
    this.voll.visible = this.k > 0.01;
    this.deko.visible = !!this.mitOrange && this.k > 0.999; // die Scheibe kommt erst mit dem fertigen Drink
    this.g.visible = this.o.y > FORT[1] + 0.02;
    this.voll.scale.z = 0.0001 + h;
    this.eis.position.z = 0.0135 + Math.max(0, h - 0.019);
  }
}
/** Drei Eiswürfel, durchscheinend */
function eiswuerfel() {
  const g = new THREE.Group(), m = new THREE.MeshPhysicalMaterial({ color: '#eef6fb', roughness: 0.08, transparent: true, opacity: 0.42, clearcoat: 1, depthWrite: false });
  for (const [x, y, z, a, b] of [[-0.014, 0.004, 0, 0.3, 0.1], [0.013, 0.010, 0.002, -0.5, -0.15], [0.004, -0.015, 0.005, 1.1, 0.2]]) {
    const w = new THREE.Mesh(rund(0.021, 0.021, 0.021, 0.004), m);
    w.position.set(x, y, z);
    w.rotation.set(b, b * 0.7, a);
    w.renderOrder = 3;
    g.add(w);
  }
  return g;
}
export const sz_bar = {
  raum: [-0.9, 3.8, -1.46, 3.3, 1.45],
  ohneKlein: true,
  kamera: [
    { c: [1.50, -0.40, 0.50], t: [0.09, 0.05, 0.345], f: 38, b: 0.007, hub: 0.02 },
    { c: [1.46, -0.36, 0.48], t: [0.09, 0.05, 0.345], f: 37.5, b: 0.006 },
    { c: [1.20, -0.31, 0.38], t: [0.17, 0.06, 0.225], f: 35, b: 0.012 } // beim Einschenken
  ],
  async bau(A, k) {
    const [w] = await welten(A).bereit('bar'), W = w.teile.werkzeug, SH = w.teile.shaker, amTablet = !!k.el; // ohne Text (Fenster der Gesamtübersicht) mixt der Arm nur vor
    for (const g of [W, SH]) if (g) {
      g.position.set(0, 0, 0);
      g.quaternion.identity();
      g.updateMatrix();
    }
    const an = new THREE.Group();
    an.visible = false;
    A.arm.flansch.add(an);
    an.rotation.z = Math.PI / 2; // J6 steht in dieser Szene fest: Werkzeug in den Achsen der Buchse
    if (W) an.add(W);
    if (SH) {
      SH.position.set(0, 0, 0.0836);
      an.add(SH);
    }
    leeresGlas(w);
    const scheibe = trenne(w.teile.fest, (x, y, z) => Math.hypot(x - GLAS[0], y - GLAS[1]) < 0.078 && z > 0.012 && z < 0.2);
    const eis = eiswuerfel(), D = w.teile.drink0, G = Array.from({ length: 6 }, () => new Glas(D, eis, scheibe)), K0 = k.poses, nahe = { k: 0 };
    if (amTablet) k.poses = k.ruhig = K0.slice(0, 2); // die dritte Lage gilt nur beim Einschenken
    D.visible = false;
    for (const g of G) w.g.add(g.g);
    const dose = (() => {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0022, 0.0030, 1, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5),
        new THREE.MeshPhysicalMaterial({ color: '#e8d8c8', roughness: 0.05, transparent: true, opacity: 0.8, clearcoat: 1 })
      );
      m.visible = false;
      w.g.add(m);
      return m;
    })(), guss = new Guss(w.g);
    // ── Ablauf ──
    let S = WARTEN, i = 0, t = 0, seit = 0, nun = null, wunsch = null, wahl = 0, laeuft = false, demo = true;
    let von = { c: new V(...RUH.c), k: 0 };
    const beginne = (d) => {
      nun = { ...mischung(d.zutaten), ...d };
      S = plane(d.zutaten);
      i = t = 0;
      laeuft = true;
      G[0].k = 0;
      G[0].fuelle(nun);
      guss.farbe(nun.farbe, nun.trueb);
    };
    /** Drink bestellen: Ist der Arm gerade unterwegs, macht er nur den laufenden Schritt zu Ende */
    const bestelle = (d, vonHand) => {
      if (vonHand) demo = false;
      if (laeuft) wunsch = d;
      else beginne(d);
    };
    /** Drink ist fertig: Er rückt in die Reihe auf dem Tresen, der älteste geht, ein leeres Glas kommt nach. G[0] = unter dem Shaker, danach die Reihe */
    const serviere = () => {
      G.unshift(G.pop());
      G.forEach((x, j) => { if (j) x.soll = x.k ? REIHE[j - 1] || FORT : FORT; });
      G[0].stelle(...HER);
      G[0].k = 0;
      G[0].soll = GLAS;
    };
    const c = new V(), a = new V(), p = new V(), x = new V(), y = new V(), u = new V(), se = new V(), z = new V(0, 0, 1);
    const weiter = (s) => {
      von = { c: new V(...s.c), k: s.k };
      t = 0;
      i++;
      if (s.giess === 1) G[0].k = 1;
      if (s.fertig) {
        serviere();
        laeuft = false;
        S = WARTEN;
        i = 0;
        seit = A.zeit;
      }
      if (wunsch && s.giess == null && S[i]?.giess == null) {
        const d = wunsch;
        wunsch = null;
        beginne(d);
      } else if (i >= S.length) i = 0;
    };
    const eigen = (dt, qa) => {
      const s = S[i];
      t += Math.min(dt, 0.05);
      const g = klemm(t / s.T), kk = sanft(g), w0 = Math.atan2(von.c.y, von.c.x), w1 = winkelnah(Math.atan2(s.c[1], s.c[0]), w0),
        r0 = Math.hypot(von.c.x, von.c.y), r1 = Math.hypot(s.c[0], s.c[1]), w_ = misch(w0, w1, kk), r = misch(r0, r1, kk);
      c.set(Math.cos(w_) * r, Math.sin(w_) * r, misch(von.c.z, s.c[2], kk) - 0.04 * Math.sin(Math.PI * kk) * Math.min(1, Math.abs(w1 - w0) * 2));
      let kipp = misch(von.k, s.k, kk);
      if (s.giess === 1) c.set(...platz(GLAS, kipp, HOCH, BODEN + G[0].hoch * G[0].k)); // Kippung und Spiegel ändern sich: Der Strahl bleibt in der Mitte
      a.copy(c).setZ(0).normalize();
      se.crossVectors(z, a).negate();
      if (s.schuettel) {
        const f = Math.sin(t * 2 * Math.PI * 2.3) * stufe(g, 0, 0.12) * (1 - stufe(g, 0.88, 1));
        u.copy(z).multiplyScalar(Math.cos(kipp)).addScaledVector(se, Math.sin(kipp));
        c.addScaledVector(u, 0.035 * f);
        kipp += f * 0.17;
      }
      u.copy(z).multiplyScalar(Math.cos(kipp)).addScaledVector(se, Math.sin(kipp));
      p.copy(c).addScaledVector(a, -(0.0836 - 0.061));
      qa = ikFrei(p, a, qa, 16);
      A.arm.stelle(qa);
      const e = A.arm.M[5].elements;
      x.set(e[0], e[1], e[2]);
      y.set(e[4], e[5], e[6]);
      qa = qa.slice();
      qa[5] += Math.atan2(u.dot(y), u.dot(x));
      if (t >= s.T) weiter(s);
      return qa;
    };
    // ── Tablet auf dem Tresen ──
    let tab = null, druck = 0;
    if (amTablet) {
      tab = new Tablet(A);
      w.g.add(tab.g);
      tab.g.position.set(0.655, 0.27, 0.0005);
      tab.g.rotation.z = 46 * Math.PI / 180;
      tab.g.scale.setScalar(1.3);
      tab.vorab(REZEPT.map((r) => r.id + '_0'));
      let da = 0;
      tab.s.zahl(TASTEN.mixen, (c, b, h) => { // Fortschritt beim Drücken, wie im echten Tablet
        if (!druck && !da) return false;
        da = druck;
        c.clearRect(0, 0, b, h);
        c.fillStyle = 'rgba(178, 124, 52, .42)';
        c.beginPath();
        c.roundRect(0, 0, Math.max(0.1, b * druck), h, 12);
        if (druck) c.fill();
      });
      const nimm = (n) => {
        if (n === 'mixen') {
          demo = false;
          if (!laeuft) druck = 1e-3;
          return;
        }
        if (n === 'halt') {
          if (laeuft) wunsch = null;
          return;
        }
        demo = false;
        wahl = n;
        seit = A.zeit; // gewählt, aber noch nicht „Mixen“ gedrückt: Die Vorführung wartet wieder
        if (laeuft) bestelle(REZEPT[n], true);
      };
      const drin = (q, [x0, y0, b, h]) => q[0] >= x0 && q[0] <= x0 + b && q[1] >= y0 && q[1] <= y0 + h;
      tab.wo = (e) => {
        const q = tab.s.treffer(e.clientX, e.clientY);
        if (!q) return null;
        const n = REZEPT.findIndex((_, j) => drin(q, TASTEN.getraenk(j)));
        return n >= 0 ? n : drin(q, TASTEN.mixen) && !laeuft ? 'mixen' : null;
      };
      tab.nimm = nimm;
      tab.s.knoepfe(k, [
        ...REZEPT.map((r, n) => ({ n, name: [r.name + ' bestellen', 'Order a ' + r.name], rect: TASTEN.getraenk(n), klick: () => nimm(n) })),
        { n: 'mixen', name: ['Mixen', 'Mix'], rect: TASTEN.mixen, klick: () => nimm('mixen'), an: () => !laeuft }
      ]);
    }
    const bildname = () => {
      const s = S[i];
      if (!laeuft || !nun) return REZEPT[wahl].id + '_0';
      const rest = S.slice(i).find((q) => q.hub), n = s.bild || (rest ? rest.hub : 's');
      return `${nun.id}_${n}`;
    };
    const raeume = () => G.forEach((x, j) => {
      x.k = 0;
      x.stelle(...(j ? FORT : GLAS));
    });
    raeume();
    let teilschritt = 0;
    const zeige = schritte(k);
    return {
      fuehrt: true,
      klick: (e) => {
        const n = tab?.wo(e);
        if (n != null) tab.nimm(n);
      },
      ueber: (e) => tab?.wo(e) != null,
      stand: () => ({ wahl, laeuft, demo, nun: nun?.id, soll: tab?.soll, S: S.length, i, t, giess: S[i].giess, voll: G[0].k, treffer: guss.treffer?.map((v, j) => v - GLAS[j]) }),
      an: () => {
        an.visible = true;
        A.arm.glied.sauger.visible = false;
        von = { c: A.F.p.clone().setZ(Math.max(0.25, A.F.p.z)), k: 0 };
        S = WARTEN;
        i = t = 0;
        laeuft = false;
        wunsch = null;
        demo = true;
        seit = A.zeit - (amTablet ? 2.5 : 5);
        raeume();
        nahe.k = 0;
        A.F.eigen = eigen;
      },
      aus: () => {
        an.visible = false;
        if (amTablet) k.poses = k.ruhig;
        A.arm.glied.sauger.visible = true;
        A.F.eigen = null;
        A.F.q = ik(A.F.p.set(0.27, 0, 0.26), [0, 0.2, 0.9, 0, 0.7, 0], 0);
        A.F.ziel.copy(A.F.p);
        A.F.w = A.F.zw = 0;
      },
      bild({ aktiv, dt, e }) {
        const s = S[i], d = Math.min(dt || 0.016, 0.05);
        if (s.dose) teilschritt = 1;
        else if (s.schuettel || s.bild === 'g') teilschritt = 2;
        zeige(!laeuft ? 0 : (teilschritt ||= 1));
        if (!laeuft) teilschritt = 0;
        /* niemand bestellt: Der Arm mixt nacheinander die Karte durch */
        if (aktiv && !laeuft && !druck && (demo ? A.zeit - seit > 5 : A.zeit - seit > 14)) {
          if (!demo && nun && REZEPT[wahl].id === nun.id) wahl = (wahl + 1) % REZEPT.length; // schon gemixt: der nächste von der Karte
          demo = true;
          if (tab) druck = 1e-3;
          else bestelle(REZEPT[wahl]);
        }
        if (druck) {
          druck = Math.min(1, druck + d / 0.55);
          if (druck >= 1) {
            druck = 0;
            bestelle(REZEPT[wahl]);
          }
        }
        if (!laeuft && demo && nun && s === WARTEN[0] && A.zeit - seit < d * 1.5) wahl = (REZEPT.findIndex((r) => r.id === nun.id) + 1) % REZEPT.length;
        for (const g of G) g.bild(d);
        if (amTablet && aktiv) { // beim Einschenken beugt sich die Kamera zum Glas
          feder(nahe, 'k', s.bild === 'g' && !s.fertig ? 1 : 0, 0.9, d);
          const m = sanft(klemm(nahe.k)), P = K0.slice(0, 2);
          k.poses = m > 0.002 ? P.map((x) => A.regie.poseVon({ poses: [x, K0[2]] }, m)) : (k.ruhig ||= P);
        }
        dose.visible = aktiv && !!s.dose && t > 0.1 && t < s.T - 0.08;
        if (dose.visible) {
          const [sx, sy] = slot(s.dose);
          dose.position.set(sx, sy, 0.45);
          dose.scale.z = 0.098;
          dose.material.color.set(fluessig(s.dose));
        }
        if (aktiv && s.giess === 1 && SH) {
          SH.updateWorldMatrix(true, false);
          G[0].k = Math.min(1, G[0].k + guss.bild(SH.matrixWorld, t, s.T, BODEN + G[0].hoch * G[0].k, d));
        } else guss.aus();
        if (tab) {
          tab.zeig(bildname());
          tab.s.bild(d, stufe(e, 0.6, 0.95));
          tab.g.visible = e > 0.4;
        }
      }
    };
  }
};

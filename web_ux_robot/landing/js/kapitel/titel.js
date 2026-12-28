// Titelblätter vor jedem Teil (User 2026-12-28, Titel:A): Jedes zeigt sein eigenes Bild, links steht groß die Frage (css/titel.css). Das Deckblatt steht in auftakt.js.
// Danach „Warum?“ und „Was?“ mit ihren Szenen aus grund.js, erweitert in warum.js und was.js
import * as THREE from 'three';
import { Ablauf } from '../ablauf.js';
import { farbe } from '../buehne.js';
import { Faden, kreis } from '../faden.js';
import { person } from '../figur/person.js';
import { klemm, misch, nach, rad, sanft, winkelnah } from '../hilfe.js';
import { rundgang } from './auftakt.js';
import { uebersicht } from './grund.js';
import { hand, LABOR, schein, V } from './helfer.js';
import { angeschlossen } from './leitungen.js';
import { welten } from './szenen.js';
import { HEIMAT } from './tisch.js';

const AB = { orte: [[0.31, -0.13, 0.2], [0.25, 0.18, 0.9]], tempo: 0.2 };
const blatt = (kamera, bau, o = {}) => ({
  ohneKlein: true,
  dauer: 7,
  kamera: [kamera],
  async bau(A, k) {
    return { fuehrt: true, teile: { blau: [0.31, -0.13, 0.2], rot: [0.36, 0.05, 0.5], gruen: [0.20, 0.10, 0] }, tu: { rundgang: rundgang(A) }, ...await bau(A, k) };
  },
  ...o
});

/** 1 Worum geht es? Mensch und Roboter am selben Tisch */
export const teil_start = blatt({ c: [1.72, -1.30, 0.62], t: [0.12, 0.34, 0.30], f: 35 }, async (A) => {
  await welten(A).bereit('raum');
  const P = await person(A), L = new Ablauf(A, { orte: [[0.31, -0.13, 0.2], [0.33, 0.10, 0.6]], tempo: 0.2 });
  return {
    teile: HEIMAT,
    an() {
      L.an();
      P.ruhe();
      P.schau(() => A.arm.spitze);
    },
    bild({ aktiv, dt }) { if (aktiv) L.schritt(dt, null); }
  };
}, { raum: LABOR });

/** 3 Ist das sicher? Eine Hand kommt, der Arm bleibt stehen, bis sie wieder weg ist */
export const teil_sicher = blatt({ c: [1.18, -1.02, 0.60], t: [0.10, 0.04, 0.16], f: 29 }, async (A) => {
  const F = A.F, L = new Ablauf(A, AB), H = await hand(A), g = new THREE.Group(), warn = farbe('safe'), kuppel = schein(new THREE.SphereGeometry(0.17, 64, 40),
    'float f=pow(1.-abs(dot(n,v)),2.4),w=smoothstep(.06,.0,abs(fract(p.z*22.-uZeit*.5)-.5)); a=(f*.85+w*.05*(1.-f))*uK;', { farbe: warn, ordnung: 5, k: 0 }), ring = new Faden(96, { farbe: warn, breite: 3, scharf: true });
  A.B.S.add(g);
  g.add(H, kuppel, ring);
  H.pose('offen');
  H.rotation.set(-14 * Math.PI / 180, -24 * Math.PI / 180, 138 * Math.PI / 180, 'ZYX');
  let t = 0, k = 0, nah = 0;
  const m = new V(), h = new V(), fern = new V(0.62, 0.55, 0.34), da = new V();
  return {
    gruppe: g,
    an() {
      L.an();
      t = 0;
    },
    aus() {
      F.faktor = 1;
      H.zeige(0);
    },
    bild({ aktiv, dt, e }) {
      g.visible = e > 0.01;
      if (!aktiv || !dt) return;
      t += Math.min(dt, 0.05);
      const x = t % 9, zu = sanft(klemm((x - 2.2) / 1.5)) * (1 - sanft(klemm((x - 6) / 1.4)));
      if (zu < 0.02) m.copy(A.arm.spitze);
      da.copy(m).add(h.set(0.135, 0.155, 0.015));
      H.position.lerpVectors(fern, da, zu);
      H.zeige(klemm(zu * 3) * e);
      nah = zu > 0.55 ? 1 : 0;
      F.faktor = misch(F.faktor, nah ? 0 : 1, Math.min(1, dt * 9));
      if (!nah) L.schritt(dt, null);
      k = nach(k, nah, 7, dt);
      kuppel.position.copy(A.arm.spitze).setZ(A.arm.spitze.z + 0.02);
      kuppel.material.uniforms.uK.value = k * e;
      ring.setze(kreis(0.17, 0.003, 96, 0, Math.PI * 2, m.clone().setZ(0))).U.uK.value = k * e;
    }
  };
});

/** 4 Wo hilft es? Der Arm steht nicht mehr im Labor, sondern in einer Halle */
export const teil_szenen = blatt({ c: [0.62, -1.95, 0.86], t: [0.30, 0.02, 0.13], f: 40 }, async (A) => {
  await welten(A).bereit('logistik');
  const F = A.F, p = new V();
  return {
    teile: {},
    bild({ aktiv, t }) {
      if (aktiv) F.folge(p.set(0.29 + 0.05 * Math.sin(t * 0.5), 0.17 * Math.sin(t * 0.37), 0.27 + 0.05 * Math.sin(t * 0.61)), 0.4 * Math.sin(t * 0.3));
    }
  };
});

/** 5 Wie funktioniert es? Der Arm geht an seinen Gelenken auseinander und wieder zusammen */
export const teil_technik = blatt({ c: [1.62, 0.62, 0.42], t: [0.02, 0.02, 0.33], f: 30 }, async (A) => {
  const { arm, F } = A, g = new THREE.Group(), ak = farbe('akzent'), N = ['l1', 'l2', 'l3', 'l4', 'l5', 'l6'], O = N.map(() => new V()), m = new THREE.Matrix4(), a = new V(), b = new V(), d = new V(), p = new V(),
    linie = N.map(() => new Faden(2, { farbe: ak, breite: 1.6, strich: 0.012, scharf: true })), stelle = arm.stelle;
  let k = 0, uhr = 0, an = false;
  g.add(...linie);
  A.B.S.add(g);
  arm.stelle = (q) => {
    stelle(q);
    if (k < 0.002) return;
    const s = new V();
    a.set(0, 0, 0.12);
    N.forEach((n, i) => {
      const E = arm.M[i].elements;
      b.set(E[12], E[13], E[14]);
      d.copy(b).sub(a);
      if (d.length() < 0.02) d.set(E[8], E[9], E[10]).multiplyScalar(i === 5 ? 1 : 0.6);
      else d.normalize();
      s.addScaledVector(d, [0.05, 0.075, 0.06, 0.055, 0.05, 0.05][i] * k);
      O[i].copy(s);
      a.copy(b);
      arm.glied[n].matrix.multiplyMatrices(m.makeTranslation(s.x, s.y, s.z), arm.M[i]);
      arm.glied[n].matrixWorldNeedsUpdate = true;
    });
    s.addScaledVector(arm.achse, 0.05 * k);
    arm.glied.sauger.matrix.multiplyMatrices(m.makeTranslation(s.x, s.y, s.z), arm.M[5]);
    arm.glied.sauger.matrixWorldNeedsUpdate = true;
  };
  return {
    gruppe: g,
    teile: {},
    an() {
      an = true;
      uhr = 0;
    },
    aus() {
      an = false;
      k = 0;
      g.visible = false;
    },
    bild({ aktiv, dt, t, e }) {
      if (!aktiv) return;
      uhr += Math.min(dt, 0.05);
      const x = uhr % 11;
      k = an ? sanft(klemm((x - 0.6) / 2)) * (1 - sanft(klemm((x - 8.4) / 1.8))) : 0;
      F.folge(p.set(0.25 + 0.03 * Math.sin(t * 0.5), 0.07 * Math.sin(t * 0.33), 0.33 + 0.03 * Math.sin(t * 0.41)), 0);
      g.visible = k > 0.02;
      linie.forEach((l, i) => {
        const E = arm.M[i].elements;
        a.set(E[12], E[13], E[14]);
        l.setze([b.copy(a).add(i ? O[i - 1] : d.set(0, 0, 0)), d.copy(a).add(O[i])]).U.uK.value = k * e;
      });
    }
  };
});

/** 6 Was kommt heraus? Aus jeder Bewegung wird ein Messwert: sechs Säulen zeigen live die sechs Gelenkwinkel */
export const teil_ende = blatt({ c: [1.42, -1.20, 0.72], t: [0.10, -0.02, 0.17], f: 31 }, async (A, k) => {
  const L = new Ablauf(A, { orte: [[0.24, 0.20, 0.2], [0.10, 0.30, 0.9]], tempo: 0.22 }), g = new THREE.Group(), ak = farbe('akzent'), h = new Float32Array(6), S = [];
  A.B.S.add(g);
  for (let i = 0; i < 6; i++) {
    const m = schein(new THREE.BoxGeometry(0.044, 0.044, 1).translate(0, 0, 0.5), 'float f=pow(1.-abs(dot(n,v)),1.4); a=(.34+.5*f+.35*smoothstep(.97,1.,p.z))*uK;', { farbe: ak, ordnung: 3 }), s = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.056, 0.004).translate(0, 0, 0.002), new THREE.MeshStandardMaterial({ color: 0x59636a, roughness: 0.4, metalness: 0.7 }));
    const w = -2.05 + i * 0.235, r = 0.47, o = new V(Math.cos(w + 0.75) * r, Math.sin(w + 0.75) * r, 0);
    for (const x of [m, s]) {
      x.position.copy(o);
      x.rotation.z = w + 0.75;
      g.add(x);
    }
    const p = new V(), sch = A.schilder.neu({ kap: k, text: [`J${i + 1} <b class="zahl">0°</b>`], still: true, seite: 'o', ort: () => p.copy(o).setZ(h[i] + 0.02) });
    sch.el.querySelector('span').removeAttribute('data-en');
    S.push({ m, zahl: sch.el.querySelector('b') });
  }
  let letzt = 0;
  return {
    gruppe: g,
    teile: { blau: [0.24, 0.20, 0.2], rot: [0.33, 0.06, 0.5], gruen: [0.16, 0.13, 0] },
    an: () => L.an(),
    bild({ aktiv, dt, e, t }) {
      g.visible = e > 0.01;
      if (!g.visible) return;
      if (aktiv) L.schritt(dt, null);
      S.forEach(({ m, zahl }, i) => {
        const q = winkelnah(A.arm.q[i], 0); // ein Gelenk kann mehr als eine Umdrehung hinter sich haben
        h[i] = nach(h[i], 0.02 + Math.abs(q) / Math.PI * 0.42, 9, dt || 1);
        m.scale.z = h[i] * e;
        if (t - letzt > 0.08 || t < letzt) zahl.textContent = String(Math.round(q / rad) || 0).replace('-', '−') + '°';
      });
      if (t - letzt > 0.08 || t < letzt) letzt = t;
    }
  };
});

/** 2 Womit steuerst du? Alle Geräte auf dem Ring */
export const teil_steuer = { ...angeschlossen(uebersicht), kamera: [{ c: [2.1, 1.25, 1.5], t: [0, 0, 0.02], f: 32 }], ring: -0.6, dauer: 5 };

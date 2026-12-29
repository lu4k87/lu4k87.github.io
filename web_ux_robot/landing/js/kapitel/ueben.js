// Übungsplatz (User 2026-12-29, Vorschau Ort:A + Look:B + Ablauf:A): Neben die erkannten echten Teile legt der Besucher virtuelle aus der Objekt-Bibliothek, als blaues Glas und mit Physik.
// „Ablauf testen“ lässt den Roboter drei davon sortieren; das Ergebnis je Durchgang misst die Physik, nichts ist vorgegeben.
// Wie im Projekt stoßen virtuelle Teile nur untereinander an, nicht an echte: Sie bekommen deshalb immer einen freien Platz.
import * as THREE from 'three';
import { farbe } from '../buehne.js';
import { BREIT } from '../klappe.js';
import { RUHIG, T, beiSprache, klemm, nach } from '../hilfe.js';
import { rund, walze } from '../teile.js';
import { V, NAMEN, schein } from './helfer.js';
import { kasten, MASSE } from './sicher.js';
/** Maße (m) und Dichte (kg/m³) wie config/object_library.yaml, Kennungen ebenso */
export const BIB = {
  cube_30: { n: ['Würfel', 'Cube'], form: 'box', d: [0.03, 0.03, 0.03] },
  block: { n: ['Quader', 'Block'], form: 'box', d: [0.06, 0.03, 0.03] },
  cylinder: { n: ['Zylinder', 'Cylinder'], form: 'cylinder', d: [0.03, 0.03, 0.04] },
  ball: { n: ['Ball', 'Ball'], form: 'sphere', d: [0.04, 0.04, 0.04], dichte: 300 },
  gear: { n: ['Zahnrad', 'Gear'], form: 'cylinder', d: [0.05, 0.05, 0.012], dichte: 2000 },
  apple: { n: ['Apfel', 'Apple'], form: 'sphere', d: [0.07, 0.07, 0.07], dichte: 800 },
  can: { n: ['Dose', 'Can'], form: 'cylinder', d: [0.066, 0.066, 0.115], dichte: 300 },
  sorting_box: { n: ['Kiste', 'Box'], form: 'box', d: [0.15, 0.10, 0.04], wand: 0.003, faecher: 3 }
};
const ECHT = { blau: [0.315, -0.100, 0.25, 0], rot: [0.345, 0.150, 0.35, 0], gruen: [0.200, -0.215, 0, 0] },
  KISTE = [0.215, 0.105], SORTE = ['cube_30', 'cylinder', 'ball'], // Fach 1 bis 3
  PLAETZE = [[0.20, -0.10], [0.265, -0.030], [0.245, -0.165], [0.385, 0.02], [0.37, -0.04], [0.32, 0.045]],
  RUHE = new V(0.28, -0.05, 0.17), TAKT = 1 / 240, HOECHSTENS = 12, REIHE = 6;
let motor = null;
/** Rapier (lib/rapier.mjs, 1,7 MB gepackt): erst kurz vor dem Kapitel, siehe vorab in app.js */
const physik = () => (motor ||= import('../../lib/rapier.mjs').then(async (m) => {
  const R = m.default?.init ? m.default : m;
  await R.init();
  return R;
}).catch((e) => {
  motor = null;
  throw e;
}));
const zahnrad = (r, h) => {
  const s = new THREE.Shape(), n = 64;
  for (let i = 0; i <= n; i++) {
    const a = i / n * Math.PI * 2, q = i % 4 < 2 ? r : r * 0.84;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q);
  }
  s.holes.push(new THREE.Path().absarc(0, 0, r * 0.24, 0, Math.PI * 2));
  return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 24 });
};
/** Kiste aus Quadern [x, y, z, halbe Kanten] um die Mitte: Boden, vier Wände, Stege */
const kistenteile = ({ d: [x, y, z], wand: w, faecher: n }) => [
  [0, 0, (w - z) / 2, x / 2, y / 2, w / 2],
  ...[-1, 1].flatMap((s) => [[0, s * (y - w) / 2, 0, x / 2, w / 2, z / 2], [s * (x - w) / 2, 0, 0, w / 2, y / 2, z / 2]]),
  ...Array.from({ length: n - 1 }, (_, i) => [((i + 1) / n - 0.5) * x, 0, 0, w / 2, y / 2, z / 2])
];
/** Glaskörper mit blauen Kanten, Ursprung in der Mitte */
const koerperbild = (id, glas, linie) => {
  const { form, d: [x, y, z], wand } = BIB[id], g = new THREE.Group(), kugel = form === 'sphere',
    geos = wand ? kistenteile(BIB[id]).map(([a, b, c, i, j, k]) => new THREE.BoxGeometry(i * 2, j * 2, k * 2).translate(a, b, c))
      : [kugel ? new THREE.SphereGeometry(x / 2, 48, 32) : id === 'gear' ? zahnrad(x / 2, z).translate(0, 0, -z / 2) : (form === 'box' ? rund(x, y, z, 0.002) : walze(x / 2, z, 0.0015)).translate(0, 0, -z / 2)];
  if (id === 'apple') geos.push(new THREE.CylinderGeometry(0.0016, 0.0022, 0.014, 10).rotateX(Math.PI / 2).translate(0, 0, x / 2 + 0.004));
  for (const q of geos) g.add(new THREE.Mesh(q, glas));
  const kante = kugel ? new THREE.EdgesGeometry(new THREE.CylinderGeometry(x / 2 + 0.0006, x / 2 + 0.0006, 0.0004, 64).rotateX(Math.PI / 2), 28)
    : new THREE.EdgesGeometry(wand ? new THREE.BoxGeometry(x, y, z) : id === 'gear' ? geos[0] : form === 'box' ? new THREE.BoxGeometry(x, y, z) : new THREE.CylinderGeometry(x / 2 + 0.0004, x / 2 + 0.0004, z, 48).rotateX(Math.PI / 2), 28);
  g.add(new THREE.LineSegments(kante, linie));
  return g;
};
const weite = (id) => Math.hypot(BIB[id].d[0], BIB[id].form === 'box' ? BIB[id].d[1] : 0) / 2;

/** Welt der virtuellen Teile: Tischplatte fest, alles Weitere fällt, kippt, rollt */
class Werkbank {
  constructor(A, k, g, R) {
    Object.assign(this, { A, k, g, R, liste: [], lager: {}, rest: 0, namen: true });
    this.welt = new R.World({ x: 0, y: 0, z: -9.81 });
    this.welt.lengthUnit = 0.1;
    this.welt.timestep = TAKT;
    this.welt.createCollider(R.ColliderDesc.cuboid(1, 1, 0.05).setTranslation(0, 0, -0.05).setFriction(0.8).setRestitution(0.25));
    const f = farbe('twin');
    this.glas = new THREE.MeshPhysicalMaterial({ color: f, roughness: 0.42, clearcoat: 0.3, transparent: true, opacity: 0.34, depthWrite: false });
    this.linie = new THREE.LineBasicMaterial({ color: f, transparent: true, depthWrite: false });
  }
  /** Bild, Schatten und Name eines Teils; weggeräumte werden wieder benutzt */
  huelle(id) {
    const frei = (this.lager[id] ||= []).pop();
    if (frei) return frei;
    const r = weite(id), H = { id, m: koerperbild(id, this.glas, this.linie), o: null },
      s = H.schatten = schein(new THREE.PlaneGeometry(r * 4, r * 4), `float r=length(p.xy)/${r.toFixed(4)}; a=.28*(1.-smoothstep(.55,1.75,r));`, { farbe: new THREE.Color('#05080c'), ordnung: 1 }); // weicher Fleck statt Schattenwurf: Im echten Kamerabild hat ein virtuelles Teil keinen
    s.position.z = 0.0014;
    this.g.add(H.m, s);
    const p = new V();
    if (!BIB[id].wand) this.A.schilder.neu({
      kap: this.k, text: BIB[id].n, art: 'digi', still: true, seite: 'o',
      ort: () => p.copy(H.m.position).setZ(H.m.position.z + BIB[id].d[2] / 2 + 0.012),
      da: () => (H.o && this.namen ? H.o.da : 0)
    });
    return H;
  }
  neu(id, x, y, { w = 0, hoch = 0.16, kipp = 0.25, eigen = false } = {}) {
    const { R } = this, t = BIB[id], [a, b, c] = t.d, C = R.ColliderDesc, kugel = t.form === 'sphere',
      k = this.welt.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y, c / 2 + hoch + 0.0005).setRotation(new THREE.Quaternion().setFromEuler(new THREE.Euler(kipp, kipp * 0.6, w)))
        .setLinearDamping(0.25).setAngularDamping(kugel ? 5 : 0.9).setCcdEnabled(true)),
      formen = t.wand ? kistenteile(t).map(([i, j, l, p, q, s]) => C.cuboid(p, q, s).setTranslation(i, j, l))
        : [kugel ? C.ball(a / 2) : t.form === 'box' ? C.roundCuboid(a / 2 - 0.001, b / 2 - 0.001, c / 2 - 0.001, 0.001) : C.cylinder(c / 2, a / 2).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 })];
    for (const f of formen) this.welt.createCollider(f.setDensity((t.dichte || 600) * (t.wand ? 6 : 1)).setFriction(0.7).setRestitution(kugel ? 0.45 : 0.18), k);
    const H = this.huelle(id), o = H.o = { id, H, m: H.m, k, h: c, eigen, da: 0, teil: { h: c, w, p: new V(), los: true, m: new THREE.Object3D() } }; // teil: So greift und trägt es die Führung (fuehrung.js)
    this.liste.push(o);
    this.stelle(o);
    return o;
  }
  stelle(o) {
    o.m.position.copy(o.k.translation());
    o.m.quaternion.copy(o.k.rotation());
  }
  weg(o) {
    this.loese(o);
    this.welt.removeRigidBody(o.k);
    o.H.o = null;
    o.m.visible = o.H.schatten.visible = false;
    this.lager[o.id].push(o.H);
    this.liste.splice(this.liste.indexOf(o), 1);
  }
  raeume(wer = () => true) { for (const o of this.liste.filter(wer)) this.weg(o); }
  greife(o) {
    if (this.A.F.teil || !this.liste.includes(o)) return;
    o.k.setBodyType(this.R.RigidBodyType.KinematicPositionBased, true);
    o.teil.w = new THREE.Euler().setFromQuaternion(o.m.quaternion, 'ZYX').z;
    this.A.F.greife(o.teil);
  }
  loese(o) {
    if (this.A.F.teil !== o.teil) return;
    this.A.F.loese();
    o.k.setBodyType(this.R.RigidBodyType.Dynamic, true);
    for (const n of ['setLinvel', 'setAngvel']) o.k[n]({ x: 0, y: 0, z: 0 }, true);
  }
  /** nächster freier Platz in Reichweite des Arms, mit Abstand zu echten und virtuellen Teilen */
  frei(id, x, y) {
    const r = weite(id), D = [...Object.entries(ECHT).map(([n, p]) => [p[0], p[1], Math.max(MASSE[n][0], MASSE[n][1]) / 2]), ...this.liste.map((o) => [o.m.position.x, o.m.position.y, weite(o.id)])];
    for (let i = 0; i < 400; i++) {
      const s = 0.016 * Math.sqrt(i), X = x + Math.cos(i * 2.4) * s, Y = y + Math.sin(i * 2.4) * s, q = Math.hypot(X, Y);
      if (q > 0.19 && q < 0.40 && X > 0.02 && D.every(([u, v, w]) => Math.hypot(u - X, v - Y) > r + w + 0.008)) return [X, Y];
    }
    return null;
  }
  bild(dt, e) {
    for (const o of this.liste) if (!o.teil.los) {
      const p = o.teil.m.position;
      o.k.setNextKinematicTranslation({ x: p.x, y: p.y, z: p.z + o.h / 2 });
      o.k.setNextKinematicRotation(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, o.teil.w)));
    }
    for (this.rest += Math.min(dt, 0.05); this.rest >= TAKT; this.rest -= TAKT) this.welt.step();
    for (const o of this.liste) {
      this.stelle(o);
      o.da = nach(o.da, 1, 9, dt);
      const s = o.H.schatten, hoch = o.m.position.z - o.h / 2;
      o.m.visible = s.visible = true;
      o.m.scale.setScalar(Math.max(0.001, o.da * Math.min(1, e * 1.5)));
      s.position.x = o.m.position.x + hoch * 0.25;
      s.position.y = o.m.position.y + hoch * 0.2;
      s.material.uniforms.uK.value = o.da * e * klemm(1 - hoch * 5);
    }
  }
}
/** Kacheln: anklicken legt das Teil auf den nächsten freien Platz, ziehen dorthin, wo losgelassen wird */
const kacheln = (A, feld, lege) => {
  for (const b of feld.querySelectorAll('[data-bib]')) {
    let zug = null, gezogen = false;
    const ende = (e) => {
      const z = zug;
      if (!z) return; // lostpointercapture folgt auf jedes pointerup
      zug = null;
      z.bild?.remove();
      gezogen = !!z.bild;
      if (!gezogen || e.type !== 'pointerup') return;
      const q = A.griffe.aufEbene(e, 0.02);
      if (q && Math.hypot(q.x, q.y) < 0.46) {
        A.beruehrt();
        lege(b.dataset.bib, q.x, q.y);
      }
    };
    b.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      zug = { x: e.clientX, y: e.clientY };
      gezogen = false;
      b.setPointerCapture(e.pointerId);
    });
    b.addEventListener('pointermove', (e) => {
      if (!zug || (!zug.bild && Math.hypot(e.clientX - zug.x, e.clientY - zug.y) < 8)) return;
      if (!zug.bild) {
        zug.bild = document.createElement('div');
        zug.bild.className = 'bibzug';
        zug.bild.append(b.querySelector('svg').cloneNode(true));
        document.body.append(zug.bild);
      }
      zug.bild.style.translate = `${e.clientX}px ${e.clientY}px`;
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, ende);
    b.addEventListener('click', (e) => {
      if (gezogen && e.detail) return void (gezogen = false); // Ende eines Zugs ist kein Klick
      A.beruehrt();
      lege(b.dataset.bib);
    });
  }
};
export const ueben = {
  ohneKlein: true,
  kamera: [
    { c: [1.09, -0.79, 0.64], t: [0.24, 0.07, 0.172], f: 36, b: 0.002 }, // rechts bleibt Platz für die Bibliothek
    { c: [1.11, -0.73, 0.64], t: [0.24, 0.07, 0.172], f: 36, b: 0.002 }
  ],
  ring: 9.5,
  dauer: 30,
  vorab: physik,
  async bau(A, k) {
    const g = new THREE.Group(), F = A.F, h = new V(), W = new Werkbank(A, k, g, await physik());
    A.B.S.add(g);
    const rahmen = Object.keys(ECHT).map((n) => {
      const m = kasten(...MASSE[n].map((x) => x + 0.006), 'akzent'), t = A.teile[n];
      g.add(m);
      A.schilder.neu({ kap: k, text: [`${NAMEN[n][0]} · <b>echt</b>`, `${NAMEN[n][1]} · <b>real</b>`], still: true, seite: 'o', ort: () => h.set(t.p.x, t.p.y, MASSE[n][2] + 0.014), da: () => +W.namen });
      return { n, m, t };
    });
    // Bibliothek: breit neben der Szene, schmal im Text
    const feld = k.el.querySelector('.bib'), halt = k.el.querySelector('.halt'), platz = feld.previousElementSibling, setze = () => (BREIT.matches ? halt.append(feld) : platz.after(feld));
    BREIT.addEventListener('change', setze);
    setze();
    feld.addEventListener('pointerdown', (e) => e.stopPropagation()); // Ziehen auf dem Feld dreht nicht die Szene
    const lege = (id, x = 0.29, y = 0.02) => {
      const p = W.frei(id, x, y), E = W.liste.filter((o) => o.eigen && o.teil.los);
      if (!p) return null;
      if (E.length >= HOECHSTENS) W.weg(E[0]);
      return W.neu(id, ...p, { w: E.length * 0.7, eigen: true });
    };
    kacheln(A, feld, lege);
    // Durchgänge
    let lauf = 0, runden = [], T3 = [];
    const reihe = k.el.querySelector('.runden'), start = k.el.querySelector('[data-tu=probe]'), fach = (i) => new V(KISTE[0] + (i - 1) * 0.05, KISTE[1], 0), zeig = () => {
      const ab = Math.max(0, runden.length - REIHE);
      reihe.replaceChildren(...Array.from({ length: REIHE }, (_, i) => {
        const r = runden[ab + i], li = document.createElement('li');
        li.className = !r ? '' : r.gut == null ? 'jetzt' : r.gut === 3 ? 'gut' : 'schlecht';
        li.innerHTML = `<span>${ab + i + 1}</span><b>${!r ? '–' : r.gut == null ? T('läuft', 'running') : T(`${r.gut} von 3`, `${r.gut} of 3`)}</b>`;
        return li;
      }));
      start.classList.toggle('faehrt', lauf > 0);
    };
    beiSprache(zeig);
    /** Kiste und drei Teile auf neue Plätze; was der Besucher dazugelegt hat, bleibt liegen */
    const aufbau = () => {
      W.raeume((o) => !o.eigen);
      W.neu('sorting_box', ...KISTE, { hoch: 0, kipp: 0 });
      const n = runden.length;
      T3 = SORTE.map((id, i) => W.neu(id, ...(W.frei(id, ...PLAETZE[(i * 2 + n * 5) % 6]) || PLAETZE[i]), { w: n * 0.9 + i, hoch: 0.09, kipp: 0.05 }));
    };
    const steht = (o) => new V(0, 0, 1).applyQuaternion(o.m.quaternion).z > 0.95 || BIB[o.id].form === 'sphere';
    const bringe = (o, ziel) => {
      const p = o.m.position.clone(), oben = p.z + o.h / 2, hoch = o.h + 0.03 + Math.max(...W.liste.filter((x) => x !== o).map((x) => x.h), MASSE.gruen[2]); // knapp über alles, was steht: Höher ragte der Arm oben aus dem Bild
      return F.fahre([
        { p: p.clone().setZ(oben + 0.07), tempo: 0.42 },
        { p: p.clone().setZ(oben + 0.001), tempo: 0.22, tu: () => W.greife(o), warte: 0.12 },
        { p: p.clone().setZ(hoch), tempo: 0.3 },
        { p: ziel.clone().setZ(hoch), tempo: 0.42 },
        { p: ziel.clone().setZ(o.h + 0.012), tempo: 0.2, tu: () => W.loese(o), warte: 0.15 },
        { p: ziel.clone().setZ(0.13), tempo: 0.4 }
      ]);
    };
    const imFach = (o, i) => {
      const p = o.m.position, m = fach(i);
      return Math.abs(p.x - m.x) < 0.025 && Math.abs(p.y - m.y) < 0.05 && p.z < 0.06;
    };
    const halt_ = () => {
      lauf = -Math.abs(lauf) - 1; // jeder laufende Durchgang merkt daran, dass er vorbei ist
      F.abbruch();
      const o = W.liste.find((x) => x.teil === F.teil);
      if (o) W.loese(o);
      runden = runden.filter((r) => r.gut != null);
      W.namen = true;
      zeig();
    };
    const probe = async () => {
      const mein = lauf = Math.abs(lauf) + 1, r = {};
      F.abbruch();
      W.namen = false;
      runden.push(r);
      aufbau();
      zeig();
      let ok = await F.fahre([{ p: RUHE, w: 0, warte: 0.5 }]);
      for (const [i, o] of T3.entries()) {
        if (!ok || mein !== lauf) return;
        if (steht(o)) ok = await bringe(o, fach(i)); // ein umgestoßenes Teil lässt der Sauger liegen
      }
      if (ok && mein === lauf) ok = await F.fahre([{ p: RUHE, warte: 0.6 }]);
      if (!ok || mein !== lauf) return;
      r.gut = T3.filter(imFach).length;
      zeig();
      if (await F.fahre([{ warte: 1.8 }]) && mein === lauf) probe();
    };
    zeig();
    return {
      gruppe: g,
      fuehrt: true,
      teile: ECHT,
      werkbank: W,
      lege,
      probe,
      runden: () => runden,
      an() {
        runden = [];
        aufbau();
        lege('gear', 0.24, 0.24);
        F.fahre([{ p: RUHE, w: 0, warte: 2.5 }]).then((ok) => ok && !RUHIG && lauf <= 0 && probe());
      },
      aus() {
        halt_();
        W.raeume();
      },
      tu: {
        probe: () => (lauf > 0 ? halt_() : probe()),
        leeren: () => W.raeume((o) => o.eigen)
      },
      bild({ e, dt, aktiv }) {
        g.visible = e > 0.004;
        feld.style.opacity = BREIT.matches ? k.tt.toFixed(3) : '';
        feld.classList.toggle('zu', BREIT.matches && k.tt < 0.5);
        if (!g.visible) return;
        for (const { n, m, t } of rahmen) {
          m.position.set(t.p.x, t.p.y, t.p.z + MASSE[n][2] / 2);
          m.rotation.z = t.w;
          m.visible = t.da > 0.9;
          m.material.uniforms.uK.value = e;
        }
        if (aktiv) W.bild(dt, e);
      }
    };
  }
};

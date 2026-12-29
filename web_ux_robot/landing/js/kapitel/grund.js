// Grundlage: sechs Gelenke · Digital Twin mit Vorschau · Übersicht aller Komponenten
import * as THREE from 'three';
import { Blickt } from '../blickt.js';
import { platzkreis } from '../feier.js';
import { ladeArm, ik, ikLage, fk } from '../arm.js';
import { Faden, kreis } from '../faden.js';
import { farbe, uni } from '../buehne.js';
import { HEIM } from '../fuehrung.js';
import { rund, bauU } from '../teile.js';
import { Freigabe } from './freigabe.js';
import { Achsenkreuz } from './helfer.js';
import { patch, tiefe } from '../stoffe.js';
import { RUHIG, klemm, stufe, sanft, misch, nach, rad, T, winkelnah } from '../hilfe.js';
const V = THREE.Vector3, v = new V(), n = new V(), e1 = new THREE.Plane();

/** Zeiger auf die senkrechte Ebene durch den Punkt bei, die zur Kamera schaut */
function zeigerAmArm(A, bei, aus) {
  const K = A.B.K, R = A.regie, g = A.griffe;
  g.strahl.setFromCamera({ x: A.maus.ex / innerWidth * 2 - 1, y: 1 - A.maus.ey / R.Hv * 2 }, K);
  n.subVectors(K.position, bei).setZ(0).normalize();
  e1.setFromNormalAndCoplanarPoint(n, bei);
  return g.strahl.ray.intersectPlane(e1, aus);
}

/** Drehachsen im Kapitel „Sechs Gelenke“: Anfang und Ende je Gelenk entlang seiner Achse (m ab Gelenkmitte) */
const ACHSEN = [[-0.22, 0.13], [-0.26, 0.13], [-0.13, 0.26], [-0.1, 0.18], [-0.24, 0.13], [-0.19, 0.03]];

/** Kameralage auf dem Bogen um den Arm: Winkel um den Sockel (0 = von vorn), Höhe (beide °), Abstand (m) */
const umArm = (w, h, r) => ({
  c: [0.105 + Math.cos(w * rad) * Math.cos(h * rad) * r, Math.sin(w * rad) * Math.cos(h * rad) * r, 0.265 + Math.sin(h * rad) * r],
  t: [0.105, 0, 0.265], f: 27, b: 0.004
});
/** Weg der Greiferspitze, eine Runde ohne Halt (User 2026-12-26: „noch freier“): erst gerade nach oben wie im Text, dann frei in weiten Bögen
 *  auf beide Seiten, vor und zurück. p = Ort nach s Sekunden, v = Fahrt dort (m/s, sonst aus den Nachbarn), kipp = Neigung des Greifers nach x, y, w = seine Drehung.
 *  Durchgerechnet: alle Gelenke in den Grenzen des xArm Lite 6 und unter 60 °/s, J5 nie gestreckt (sonst wirbeln J4 und J6),
 *  kein Gelenk höher als 0,45 m (sonst ragt der Arm oben aus dem Bild). */
const WEG = [
  { p: [0.29, 0, 0.09], s: 3.4, v: [0, 0, 0.066], kipp: [0, 0], w: 0 },
  { p: [0.29, 0, 0.3], s: 3.5, v: [0, 0, 0.066], kipp: [0, 0], w: 0 },
  { p: [0.239, 0.242, 0.24], s: 3.3, kipp: [0.67, 0.26], w: 0.38 },
  { p: [0.059, 0.279, 0.22], s: 3.4, kipp: [-0.11, 0.66], w: 0.99 },
  { p: [0.166, 0.131, 0.105], s: 3, kipp: [-0.03, 0.48], w: 0.64 },
  { p: [0.389, -0.004, 0.293], s: 3.6, kipp: [-0.14, 0.17], w: 0.67 },
  { p: [0.218, -0.176, 0.337], s: 3.8, kipp: [1.01, -0.64], w: 0.09 },
  { p: [0.131, -0.32, 0.245], s: 2.7, kipp: [0.16, -0.49], w: -0.67 }
];
const lehn = (y) => klemm(1.75 * y, -0.4, 0.4), RUNDE = WEG.reduce((s, w) => s + w.s, 0),
  LAGE = WEG.map((w) => [...w.p, ...w.kipp, w.w]),
  FAHRT = WEG.map(({ s, v }, i) => {
    const a = LAGE.at(i - 1), j = (i + 1) % WEG.length;
    return LAGE[i].map((_, n) => (n < 3 && v ? v[n] : (LAGE[j][n] - a[n]) / (s + WEG[j].s)));
  });
/** Lage zur Zeit t (s): [x, y, z, Neigung x, Neigung y, Drehung], überall ohne Knick und ohne Halt */
const aufWeg = (t) => {
  let i = 1;
  for (t %= RUNDE; t >= WEG[i].s; i = (i + 1) % WEG.length) t -= WEG[i].s;
  const a = (i || WEG.length) - 1, s = WEG[i].s, k = t / s, k2 = k * k, k3 = k2 * k;
  return LAGE[i].map((x, n) => (2 * k3 - 3 * k2 + 1) * LAGE[a][n] + (k3 - 2 * k2 + k) * s * FAHRT[a][n] + (3 * k2 - 2 * k3) * x + (k3 - k2) * s * FAHRT[i][n]);
};
/** derselbe Weg als Punkte im gleichen Abstand (halber Strich der Linie), dazu je Punkt die Zeit */
const STRICH = 0.012, SPUR = [];
for (let t = 0, l = 0, alt = new V(...aufWeg(0)), neu = new V(); t < RUNDE; t += 0.01) {
  l += neu.set(...aufWeg(t)).distanceTo(alt);
  alt.copy(neu);
  if (l >= SPUR.length * STRICH / 2) SPUR.push({ t, p: neu.clone() });
}
if (SPUR.length % 2) SPUR.pop(); // gerade Zahl: Das Strichmuster läuft über das Ende der Runde weiter

export const gelenke = {
  ohneKlein: true,
  /* langsamer Bogen schräg zum Roboter: Von vorn standen J3, J4 und J5 übereinander (User 2026-12-28, Gelenk:A) */
  kamera: [umArm(-60, 8, 1.3), umArm(-50, 11, 1.34), umArm(-41, 14, 1.38), umArm(-31, 11, 1.34), umArm(-22, 6, 1.3)],
  dauer: 22,
  ruhe: 0,
  ring: -0.6,
  async bau(A, k) {
    const g = new THREE.Group();
    A.B.S.add(g);
    const F = A.F,
      f = farbe('akzent'),
      lot = new Faden(64, { farbe: f, breite: 1.6, strich: STRICH, weich: 0.05, grundk: 0.75, scharf: true }),
      bogen = [],
      ganz = [],
      zeiger = [],
      achsen = [],
      RAD = [0.078, 0.082, 0.072, 0.062, 0.066, 0.05],
      AB = [0.062, 0, 0, 0, 0, 0.012];
    g.add(lot);
    for (let i = 0; i < 6; i++) {
      const b = new Faden(40, { farbe: f, breite: 3.4, scharf: true }),
        r = new Faden(72, { farbe: farbe('text'), breite: 1.1, scharf: true }),
        s = new Faden(2, { farbe: f, breite: 1.6, scharf: true });
      r.U.uK.value = 0.32;
      g.add(b, r, s);
      bogen.push(b);
      ganz.push(r);
      zeiger.push(s);
      /* Drehachse: im Gehäuse nur ein Hauch, davor klar, beides leiser als das Achsenkreuz; dreht das Gelenk, geht sie von Weiß zu Türkis */
      const c = farbe('text').clone(), linie = { farbe: c, breite: 1.3, strich: 0.03, punkt: true, weich: 0.045 };
      const a = { c, innen: new Faden(2, { ...linie, tief: false }), davor: new Faden(2, { ...linie, scharf: true }), P: [new V(), new V()], q: null, k: 0 };
      g.add(a.innen, a.davor);
      achsen.push(a);
    }
    const xyz = new Achsenkreuz(A, k, g);
    const o = new V(),
      x = new V(),
      y = new V(),
      z = new V(),
      P = Array.from({ length: 72 }, () => new V()),
      ort = Array.from({ length: 6 }, () => new V()),
      text = [];
    /* Namen stehen außen am Ring, nie auf dem Arm: J1 bis J3 auf der Seite des Sockels, J4 bis J6 auf der Seite der Hand */
    const uhren = k.el.querySelectorAll('.gj [data-winkel]'), namen = [], quer = new V();
    let rechts = true, sicht = 1;
    for (let i = 0; i < 6; i++) {
      const s = A.schilder.neu({
        kap: k,
        text: [`J${i + 1} <b class="zahl">0°</b>`],
        art: 'kurz',
        ort: () => ort[i],
        seite: i < 3 ? 'l' : 'r',
        da: () => sicht,
        still: true
      });
      namen.push(s);
      text.push(s.el.querySelector('b'));
      s.el.querySelector('span').removeAttribute('data-en');
    }
    let hand = null, letzt = 0;
    const ziel = new V(0.29, 0, 0.2), start = new V(), tv = new V();
    /* Greifer: Spitze p, Neigung n, Drehung w; ab = Lage, von der er weich auf den Weg geht (an 0…1) */
    const L = { p: new V(), n: [0, 0], w: 0 }, ab = { p: new V(), n: [0, 0], w: 0 }, achse = new V();
    let uhr = 0, an = 0, frei = false;
    const losgehen = () => {
      const a = A.arm.achse;
      L.p.copy(F.p);
      L.n = [-a.x / a.z, -a.y / a.z];
      L.w = F.w;
      ab.p.copy(L.p);
      ab.n = [...L.n];
      ab.w = L.w;
      an = 0;
      frei = false;
    };
    const fuehre = (dt, q) => {
      if (F.stopp) return null;
      const d = Math.min(dt, 0.05), auto = A.selbst(3);
      if (Array.isArray(hand)) {
        ziel.addScaledVector(tv.setFromMatrixColumn(A.B.K.matrixWorld, 0).setZ(0).normalize(), hand[0] * d * 0.14); // „rechts“ gilt im Bild, egal wo die Kamera steht
        ziel.z += hand[1] * d * 0.14;
      }
      if (hand === 'zeiger') { // in jedem Bild neu: Die Kamera rollt noch aus, die Spitze bleibt trotzdem unter dem Zeiger
        const p = zeigerAmArm(A, start, tv);
        if (p) ziel.copy(F.klemme(p));
      }
      if (hand) frei = true;
      else if (frei && auto) losgehen();
      if (frei) {
        L.p.lerp(F.klemme(ziel), 1 - Math.exp(-d / 0.05));
        L.n = [nach(L.n[0], 0, 5, d), nach(L.n[1], lehn(L.p.y), 5, d)];
        L.w = nach(L.w, 0, 5, d);
      } else {
        if (auto) uhr = (uhr + d) % RUNDE;
        an = RUHIG ? 1 : Math.min(1, an + d / 1.6);
        const W = aufWeg(uhr), g = sanft(an);
        L.p.lerpVectors(ab.p, tv.set(W[0], W[1], W[2]), g);
        L.n = [misch(ab.n[0], W[3], g), misch(ab.n[1], W[4], g)];
        L.w = misch(ab.w, W[5], g);
      }
      F.zw = L.w;
      return ikLage(L.p, achse.set(...L.n, -1).normalize(), q, L.w);
    };
    /* gestrichelt: der Weg kurz hinter und vor der Spitze; beim Ziehen das Lot durch die Spitze */
    let lotFrei = false, lotK = 0;
    const lotA = new V(), lotB = new V();
    const zeigeLot = (e, dt) => {
      const wechsel = frei !== lotFrei;
      if (wechsel) {
        lotK = nach(lotK, 0, 9, dt);
        if (lotK < 0.03) lotFrei = frei;
      } else lotK = nach(lotK, 1, 5, dt);
      if (lotFrei) {
        lotA.copy(A.arm.spitze).setZ(0.05);
        lot.setze([lotA, lotB.copy(lotA).setZ(0.38)]);
      } else {
        const j = SPUR.findLastIndex((x) => x.t <= uhr) & ~1; // nur ganze Striche weiterrücken, sonst wandert das Muster
        lot.setze(Array.from({ length: 64 }, (_, n) => SPUR[(j - 16 + n + SPUR.length) % SPUR.length].p));
      }
      lot.U.uK.value = e * 0.8 * lotK;
    };
    A.griffe.neu({
      kap: k,
      name: ['Greiferspitze bewegen', 'Move the gripper tip'],
      mass: 64,
      ort: () => A.arm.spitze,
      beginn: () => {
        start.copy(F.p);
        ziel.copy(F.p);
        hand = true;
      },
      zieh: () => {
        hand = 'zeiger';
      },
      ende: () => {
        hand = null;
      },
      taste: (a, b) => {
        if (!frei) ziel.copy(F.p);
        hand = a || b ? [a, b] : null;
      }
    });
    return {
      gruppe: g,
      fuehrt: true,
      xyz,
      lot,
      teile: {},
      /* Wer dreht, zieht oder tippt, bekommt eine ruhige Kamera; drei Sekunden später fährt sie weiter */
      haelt: () => !!hand || A.regie.zieht || !A.selbst(3),
      an() {
        uhr = 0;
        hand = null;
        F.entwirre();
        losgehen();
        F.eigen = fuehre;
      },
      bild({ e, t, dt }) {
        g.visible = e > 0.01;
        if (!g.visible) return;
        zeigeLot(e, dt);
        xyz.bild(e, A.arm.spitze);
        /* Schwenkt die Hand auf die andere Seite, blenden die Namen dort aus und hier wieder ein */
        quer.setFromMatrixColumn(A.B.K.matrixWorld, 0);
        const weit = A.arm.spitze.dot(quer), soll = Math.abs(weit) > 0.06 ? weit > 0 : rechts;
        sicht = soll === rechts ? nach(sicht, 1, 9, dt || 0.016) : nach(sicht, 0, 14, dt || 0.016);
        if (soll !== rechts && (sicht < 0.05 || RUHIG)) rechts = soll;
        for (let i = 0; i < 6; i++) {
          const E = A.arm.M[i].elements, q = A.arm.q[i], c = Math.cos(-q), s = Math.sin(-q);
          o.set(E[12], E[13], E[14]);
          z.set(E[8], E[9], E[10]);
          o.addScaledVector(z, [-0.055, 0, 0, -0.1675, 0, 0.02][i]); // J4: am dunklen Ring des Unterarms, dort sitzt das Gelenk
          x.set(E[0] * c + E[4] * s, E[1] * c + E[5] * s, E[2] * c + E[6] * s);
          y.crossVectors(z, x);
          const r = RAD[i];
          for (let j = 0; j < 72; j++) {
            const a = j / 71 * Math.PI * 2;
            P[j].copy(o).addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r);
          }
          ganz[i].setze(P);
          const Q = [];
          for (let j = 0; j < 40; j++) {
            const a = q * j / 39;
            Q.push(new V().copy(o).addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r));
          }
          bogen[i].setze(Q);
          zeiger[i].setze([Q[39].clone().lerp(o, 0.22), Q[39].clone().lerp(o, -0.16)]);
          const s2 = (i < 3) === rechts ? -1 : 1;
          namen[i].seite = s2 < 0 ? 'l' : 'r';
          let aussen = -1e9;
          for (const p of P) {
            const w = p.dot(quer) * s2;
            if (w > aussen) {
              aussen = w;
              ort[i].copy(p);
            }
          }
          bogen[i].U.uK.value = e;
          ganz[i].U.uK.value = e * 0.3;
          zeiger[i].U.uK.value = e;
          const D = achsen[i], M = A.arm.M[i].elements;
          if (dt) D.k = nach(D.k, klemm(Math.abs(q - (D.q ?? q)) / dt / 0.25), 5, dt);
          D.q = q;
          D.c.copy(farbe('text')).lerp(f, D.k);
          D.P.forEach((p, j) => p.set(M[12], M[13], M[14]).addScaledVector(z, ACHSEN[i][j]));
          D.innen.setze(D.P).U.uK.value = e * misch(0.08, 0.17, D.k);
          D.davor.setze(D.P).U.uK.value = e * misch(0.2, 0.38, D.k);
        }
        /* dieselbe Zahl wie auf der Uhr links, im selben Bild; „Warum“ zeigt den Arm ohne Uhren und zählt selbst */
        const takt = t - letzt > 0.07;
        if (takt) letzt = t;
        for (let i = 0; i < 6; i++) {
          const w = uhren[i] ? uhren[i].textContent : takt ? `${Math.round(A.arm.q[i] / rad) || 0}°`.replace('-', '−') : text[i].textContent;
          if (text[i].textContent !== w) text[i].textContent = w;
        }
      }
    };
  },
};

/** Durchscheinender Arm (Vorschau) in Zwillings-Blau */
export function geistStoff(f, k = 1) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthFunc: THREE.LessEqualDepth,
    polygonOffset: true, // steht der Arm genau an derselben Stelle, gewinnt er: sonst streiten beide Flächen und flimmern
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 400,
    uniforms: { uF: { value: f }, uK: { value: k }, uAb: { value: -9 }, uHell: uni.uHell, uZeit: uni.uZeit }, // uAb: darunter (Welt, m) ist nichts zu sehen
    vertexShader: 'varying vec3 n,p,w; void main(){ vec4 q=modelViewMatrix*vec4(position,1.); p=-q.xyz; n=normalMatrix*normal; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*q; }',
    fragmentShader: `varying vec3 n,p,w; uniform vec3 uF; uniform float uK,uAb,uHell,uZeit; void main(){ if(w.z<uAb) discard; float f=pow(1.-abs(dot(normalize(n),normalize(p))),1.8); float l=smoothstep(.5,.0,abs(fract(w.z*150.)-.5))*.12*(1.-smoothstep(.2,.5,fwidth(w.z)*150.)); float a=(.13+.75*f+l)*uK; gl_FragColor=vec4(uF*mix(.55+.9*f,.9,uHell),mix(a,min(1.,a*1.25),uHell));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`
  });
}
export async function geist(A, f) {
  const m = geistStoff(f),
    g = await ladeArm(A.basis, { weiss: m, ring: m, alu: m, glanz: m, silikon: m }),
    tief = tiefe(m.uniforms.uK, m.uniforms.uAb);
  Object.assign(tief, { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 440 }); // knapp hinter der Farbe
  g.stoff = m;
  const alle = [];
  g.traverse((o) => {
    if (o.isMesh) alle.push(o);
  });
  for (const o of alle) {
    o.castShadow = o.receiveShadow = false;
    o.renderOrder = 5;
    const d = new THREE.Mesh(o.geometry, tief);
    d.renderOrder = 4;
    o.parent.add(d);
  }
  return g;
}

/** Strecke um den Sockel herum und über Hindernisse; k 0…1 → Punkt */
export function strecke(a, b, hind) {
  const wa = Math.atan2(a.y, a.x),
    wb = winkelnah(Math.atan2(b.y, b.x), wa),
    ra = Math.hypot(a.x, a.y),
    rb = Math.hypot(b.x, b.y),
    P = [],
    N = 60;
  const heb = new Float32Array(N + 1);
  for (let i = 0; i <= N; i++) {
    const k = i / N, w = misch(wa, wb, k), r = misch(ra, rb, k);
    P.push(new V(Math.cos(w) * r, Math.sin(w) * r, misch(a.z, b.z, k)));
  }
  for (let i = 0; i <= N; i++) for (const h of hind) {
    const d = Math.hypot(P[i].x - h.x, P[i].y - h.y);
    if (d < h.r + 0.05) heb[i] = Math.max(heb[i], h.h + 0.05 - P[i].z);
  }
  const g = heb.map((_, i) => {
    let m = 0;
    for (let j = 0; j <= N; j++) m = Math.max(m, heb[j] * Math.exp(-(((i - j) / 11) ** 2)));
    return m;
  });
  for (let i = 1; i < N; i++) P[i].z += g[i] * Math.min(1, i / 9, (N - i) / 9);
  return P;
}
export const anStrecke = (P, k, aus) => {
  const x = klemm(k) * (P.length - 1), i = Math.min(P.length - 2, Math.floor(x));
  return aus.lerpVectors(P[i], P[i + 1], x - i);
};

export const zwilling = {
  ohneKlein: true,
  kamera: [
    { c: [1.24, -0.52, 0.60], t: [0.10, 0.01, 0.19], f: 30, b: 0.004 }, // von hier steht der Zielring neben der Kiste, nicht dahinter
    { c: [1.32, -0.22, 0.56], t: [0.10, 0.01, 0.19], f: 29.5, b: 0.004 }
  ],
  ring: -0.6,
  async bau(A, k) {
    const g = new THREE.Group();
    A.B.dinge.add(g);
    const blau = farbe('twin'), G = await geist(A, blau), F = A.F;
    g.add(G);
    const bahn = new Faden(61, { farbe: blau, breite: 3, schweif: 0.1, grundk: 0.42 }),
      ringe = [new Faden(64, { farbe: blau, breite: 2.6 }), new Faden(64, { farbe: blau, breite: 1.3 })],
      lot = new Faden(2, { farbe: blau, breite: 1.2, strich: 0.008 });
    g.add(bahn, ...ringe, lot);
    const bau = bauU(0, 0.16, farbe('akzent')),
      kiste = new THREE.Mesh(
        rund(0.075, 0.15, 0.15, 0.004),
        patch(new THREE.MeshPhysicalMaterial({ color: '#8d9396', roughness: 0.6 }), { korn: 0.5, bau })
      );
    kiste.position.set(0.27, 0.02, 0);
    kiste.rotation.z = 0.15;
    kiste.castShadow = kiste.receiveShadow = true;
    g.add(kiste);
    const hind = [{ x: 0.27, y: 0.02, r: 0.075, h: 0.15 }];
    const HOCH = 0.06, ziel = new V(0.22, 0.24, HOCH), start = new V(0.24, -0.22, HOCH), start2 = new V();
    let P = strecke(start, ziel, hind), t0 = 0, zug = null, faehrt = false, da = false, hand = null;
    const p = new V(),
      ghostQ = { q: null },
      weg = k.el.querySelector('[data-tu=verwerfen]'),
      frei = new Freigabe(A, k.el.querySelector('[data-tu=bestaetigen]'));
    const plane = () => {
      P = strecke(F.p, ziel, hind);
      bahn.setze(P);
      t0 = A.zeit;
      da = false;
    }, sperre = () => {
      frei.gesperrt = faehrt || da;
      weg.disabled = faehrt;
    };
    const setze = (q) => {
      if (faehrt) return;
      const r = Math.hypot(q.x, q.y);
      if (r < 0.17) return;
      ziel.set(q.x, q.y, 0.2);
      F.klemme(ziel);
      ziel.z = HOCH;
      for (const h of hind) {
        const dx = ziel.x - h.x, dy = ziel.y - h.y, d = Math.hypot(dx, dy) || 1e-3, m = h.r + 0.04;
        if (d < m) {
          ziel.x = h.x + dx / d * m;
          ziel.y = h.y + dy / d * m;
        }
      }
      plane();
      sperre();
    };
    const G1 = A.griffe.neu({
      kap: k,
      name: ['Ziel verschieben', 'Move the target'],
      mass: 72,
      ort: () => p.set(ziel.x, ziel.y, 0.004),
      an: () => !faehrt,
      zieh: (dx, dy, e) => {
        const q = A.griffe.aufEbene(e, 0.004, v);
        if (q) setze(q);
      },
      taste: (a, b) => {
        hand = a || b ? [a, b] : null;
      }
    });
    const s = A.schilder.neu({
      kap: k,
      text: ['Hindernis', 'Obstacle'],
      ort: () => v.set(0.27, 0.02, 0.165),
      seite: 'o',
      still: true
    });
    void s;
    void G1;
    A.schilder.neu({
      kap: k,
      text: ['<b>Digital Twin</b> fährt vor', '<b>Digital twin</b> goes first'],
      still: true,
      art: 'stark',
      rang: 3,
      seite: 'r',
      schmal: 'o',
      ort: () => p,
      da: () => (k.i === A.akt && !faehrt && !da && frei.k < 0.05 ? 1 : 0)
    });
    /** nach der Freigabe: Der echte Arm fährt die gezeigte Bahn */
    const fahre = async () => {
      if (faehrt || da) return;
      faehrt = true;
      sperre();
      A.fluss.puls();
      const Q = P.slice();
      const ok = await F.fahre([{ warte: 0.35 }, { bahn: (x, aus) => anStrecke(Q, x, aus), T: 2.6 }]);
      faehrt = false;
      da = ok;
      sperre();
      if (ok) setTimeout(() => {
        if (da) {
          const a = Math.atan2(ziel.y, ziel.x);
          ziel.set(Math.cos(-a) * 0.33, Math.sin(-a) * 0.33, HOCH);
          plane();
          sperre();
          frei.zu();
        }
      }, 1500);
    };
    return {
      gruppe: g,
      fuehrt: true,
      teile: {},
      plane,
      haelt: () => frei.k > 0 || faehrt, // Der Besucher gibt gerade frei: Die Kamera wartet
      probt: () => ({ arm: G, F }), // Idle-Kamera: Der blaue Arm fährt vor, der echte steht
      aus: () => frei.zu(true),
      an() {
        faehrt = da = false;
        frei.zu(true);
        F.fahre([{ p: start, w: 0 }]).then((ok) => {
          if (ok) {
            plane();
            sperre();
          }
        });
        P = strecke(start, ziel, hind);
        bahn.setze(P);
        sperre();
      },
      tu: {
        bestaetigen: () => frei.klick(),
        verwerfen() {
          if (faehrt) return;
          ziel.set(0.22, ziel.y > 0 ? -0.26 : 0.26, HOCH);
          plane();
          sperre();
        }
      },
      bild({ e, t, dt, aktiv }) {
        g.visible = e > 0.004;
        bau.uBau.value = e;
        if (!g.visible) return;
        if (hand && !faehrt) {
          const c = Math.cos(A.regie.pose.w + Math.PI), s = Math.sin(A.regie.pose.w + Math.PI);
          setze(
            v.set(
              ziel.x + (s * hand[0] + c * hand[1]) * dt * 0.16,
              ziel.y + (-c * hand[0] + s * hand[1]) * dt * 0.16,
              0
            )
          );
        }
        /* Solange nichts freigegeben ist, gibt es nur den blauen Arm; das Halten baut ihn von unten her in den weißen um (freigabe.js) */
        const kante = frei.bild(dt, aktiv, fahre), haelt = frei.k > 0 || faehrt || da,
          l = (t - t0) % 4.2,
          kk = haelt ? 0 : sanft(klemm((l - 0.4) / 2.6));
        anStrecke(P, kk, p);
        ghostQ.q = haelt ? F.q : ik(p, ghostQ.q || F.q, 0);
        G.stelle(ghostQ.q);
        G.stoff.uniforms.uAb.value = kante;
        G.stoff.uniforms.uK.value = nach(G.stoff.uniforms.uK.value, e * (haelt ? 1 : misch(0.15, 1, stufe(l, 0, 0.3) * (1 - stufe(l, 3.7, 4.15)))), 14, dt);
        G.visible = frei.weiss < 0.999;
        bahn.U.uK.value = e * (da ? 0.25 : 1);
        bahn.U.uKopf.value = kk * bahn.laenge;
        const puls = 1 + 0.06 * Math.sin(t * 3);
        ringe[0].setze(kreis(0.028 * puls, 0.003, 64, 0, Math.PI * 2, v.set(ziel.x, ziel.y, 0)));
        ringe[1].setze(kreis(0.040, 0.003, 64, 0, Math.PI * 2, v));
        lot.setze([new V(ziel.x, ziel.y, 0.004), new V(ziel.x, ziel.y, HOCH)]);
        for (const r of [...ringe, lot]) r.U.uK.value = e;
        void aktiv;
      }
    };
  },
};

export const uebersicht = {
  kamera: [
    { c: [1.75, -1.95, 1.62], t: [0.0, 0.0, 0.04], f: 34.5, hub: 0.05 },
    { c: [2.05, -1.55, 1.42], t: [0.0, 0.0, 0.04], f: 34.5 }
  ],
  ring: (u) => -0.6 + u * 0.35,
  kleinAb: true,
  dreh: 'rund',
  /** links: die zehn Steuerungskomponenten; „Was?“ und das Titelblatt davor (titel.js) zeigen dieselben */
  async bau(A, k, links = [...document.querySelectorAll('#uebersicht .wahl a')]) {
    await A.ladeKleinLauf;
    const F = A.F,
      p = new V(),
      heb = new Float32Array(links.length),
      W = document.documentElement;
    let an = -1, naechst = 0, reihe = 0, nun = 0, vonBuehne = false, zahl = 0;
    /* nur in der Übersicht selbst, nicht auf ihrem Titelblatt (titel.js) */
    const blickt = k.id === 'uebersicht' && new Blickt(F), kraenze = blickt ? A.B.plaetze.map((q) => {
      const f = new Faden(64, { farbe: farbe('akzent'), breite: 6 });
      f.setze(platzkreis());
      f.visible = false;
      q.add(f);
      return f;
    }) : [];
    /** Geschaffte Aufträge (Stand:A): Haken am Namen links und am Schild, Licht um den Platz (bild) */
    const hake = () => {
      zahl = A.auftrag.fertig.size;
      links.forEach((a, i) => {
        for (const x of [a, namen[i].el]) x.classList.toggle('gut', A.auftrag.fertig.has(a.hash.slice(1)));
      });
    };
    const zeige = (i, buehne = false) => {
      vonBuehne = buehne; // von dort kommt kein Ende, wenn die Maus sie verlässt (bild)
      if (i === an) return;
      an = i;
      links.forEach((a, j) => a.classList.toggle('stark', j === i));
      naechst = i < 0 ? 1.5 : Math.min(naechst, 0.3);
      if (i >= 0) dran(-1);
    };
    /** Gerät, das gerade seinen Befehl schickt: Die Mitte des Rings nennt es mit seinem Zweck (textbild.js) */
    const dran = (i) => {
      if (i >= 0) nun = i;
      links.forEach((a, j) => a.classList.toggle('an', j === i));
    };
    links.forEach((a, i) => {
      for (const [ev, x] of [['pointerenter', i], ['focus', i], ['pointerleave', -1], ['blur', -1]])
        a.addEventListener(ev, () => zeige(x));
    });
    const namen = links.map((a, i) => A.schilder.neu({
      kap: k,
      text: [a.dataset.kurz, a.dataset.kurzEn].map((n) => `<b class="nr">${i + 1}</b><span class="nam">${n}</span><svg class="haken" viewBox="0 0 24 24" aria-hidden="true"><use href="#z-haken"/></svg>`),
      ort: () => {
        A.B.plaetze[i].getWorldPosition(p);
        p.z = 0.17 + heb[i] * 0.05;
        return p;
      },
      seite: 'o',
      still: true,
      da: () => A.klein[i].k || 0,
      matt: () => (an < 0 || an === i ? 1 : 0.75)
    }));
    /** Gerät unter dem Zeiger: das nächste auf dem Bildschirm, vordere gehen vor */
    const unter = (e) => {
      let best = -1, d = 1;
      const r = Math.min(130, A.regie.Hv * 0.10);
      for (let i = 0; i < links.length; i++) {
        if (!(A.klein[i].k > 0.5)) continue;
        A.B.plaetze[i].getWorldPosition(p);
        p.z = 0.09;
        const t = p.distanceTo(A.B.K.position),
          q = A.griffe.px(p),
          x = Math.hypot(e.clientX - q.x, e.clientY - q.y) / (r * 2.4 / t);
        if (x < d) {
          d = x;
          best = i;
        }
      }
      return best;
    };
    return {
      fuehrt: true,
      teile: { blau: [0.333, -0.256, 0.8], rot: [0.292, 0.199, 1.61], gruen: [0.102, 0.284, 0] }, // zwischen den Lichtbahnen, auch wenn sich der Ring dreht
      geschehen: (aus) => A.B.plaetze[an >= 0 ? an : nun].getWorldPosition(aus).multiplyScalar(0.45).setZ(0.1), // Idle-Kamera: Seite des Geräts, das gerade seinen Befehl schickt
      ueber(e) {
        const i = unter(e);
        zeige(i, true);
        return i >= 0;
      },
      klick(e) {
        const i = unter(e);
        if (i >= 0) links[i].click();
      },
      aus() {
        zeige(-1);
        dran(-1);
        F.achse = null;
        W.classList.remove('zeigt');
        A.fluss.richte();
      },
      bild({ t, dt, e, aktiv }) {
        A.kleinWelle = e < 0.98;
        if (vonBuehne && (!W.classList.contains('zeigt') || !A.maus.da)) zeige(-1);
        if (zahl !== A.auftrag.fertig.size) hake();
        for (let i = 0; i < links.length; i++) {
          heb[i] = nach(heb[i], an === i ? 1 : 0, 9, dt);
          const g = A.klein[i].g;
          if (g) g.position.z = (g.userData.z ??= g.position.z) + heb[i] * 0.045;
          A.B.plaetze[i].userData.l.material.uniforms.uK.value = aktiv || e >= 0.01 ? 0.12 + heb[i] : 0.12;
          if (blickt) {
            kraenze[i].visible = e > 0.02 && links[i].classList.contains('gut');
            kraenze[i].U.uK.value = e;
          }
          namen[i].el.classList.toggle('stark', an === i);
        }
        if (!aktiv) return;
        /* reihum schickt jedes Gerät einen Befehl zum Arm; liegt der Zeiger auf einem, kommt er von dort */
        naechst -= dt;
        if (naechst < 0 && !A.fluss.pulse.length) {
          naechst = an >= 0 ? 0.5 : 2.6;
          const i = an >= 0 ? an : reihe++ % links.length;
          if (an < 0 && !RUHIG) dran(i);
          A.B.plaetze[i].getWorldPosition(p);
          A.fluss.richte(Math.atan2(p.y, p.x));
          A.fluss.puls();
        }
        if (blickt) return blickt.bild(A.B.plaetze[an >= 0 ? an : nun].getWorldPosition(p), an >= 0, dt);
        const w = t * 0.5;
        F.folge(v.set(Math.cos(w) * 0.30, Math.sin(w) * 0.30 * 0.8, 0.2 + 0.05 * Math.sin(t * 1.1)), 0);
      }
    };
  },
};

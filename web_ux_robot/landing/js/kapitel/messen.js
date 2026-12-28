// Kapitel „Jeder Durchlauf gemessen“: eine Messung nach der anderen, die Kamera geht dorthin, wo sie entsteht; am Schluss alle zusammen. E-STOP hält Arm und Aufzeichnung an.
import * as THREE from 'three';
import { farbe, uni } from '../buehne.js';
import { Faden } from '../faden.js';
import { ladeModell } from '../modell.js';
import { bauU } from '../teile.js';
import { RUHIG, T, klemm, nach, rad, stufe } from '../hilfe.js';
import { Ablauf } from '../ablauf.js';
import { V } from './helfer.js';
import { messwerte, zahlwort } from './messwerte.js';
import { Wahl } from './technik1.js';

const NX = 0.49, NY = 0.17, NP = 240, DAUER = 12, XA = 0.15, XL = 0.86, YV = -0.15, YD = -0.094, HOCH = 0.115,
  /* Greifen links hinten, Ablegen rechts vorn: Der Arm fährt quer durchs Bild, Bögen und Winkelskalen sind von vorn zu sehen */
  STRECKE = [[-0.10, 0.315, 0.9], [0.355, 0.10, 0.2]];
/** Messungen in der Reihenfolge der Liste (tools/landing/kapitel.py), die fünfte zeigt alle zusammen */
const MESS = ['winkel', 'tempo', 'hoehe', 'fahrten'], ALLE = 4, KAM = [
  { q: 1.35, c: [1.46, -1.30, 0.96], t: [0.32, -0.20, 0.07], f: 39, b: 0.003 }, // Winkel: Die Zeitmarken bleiben über der Überschrift
  { q: 1.25, c: [1.40, -1.18, 0.50], t: [0.38, -0.02, 0.17], f: 31, b: 0.003 },
  { q: 1.25, c: [1.22, -0.80, 0.36], t: [0.17, 0.12, 0.185], f: 32.5, b: 0.003 },
  { q: 1.25, c: [1.20, -0.86, 1.00], t: [0.17, 0.12, 0.10], f: 31, b: 0.003 },
  { q: 1.25, c: [1.42, -1.72, 0.92], t: [0.40, -0.19, 0.13], f: 34, b: 0.003 }
];
export const messen = {
  ohneKlein: true,
  ring: -0.6,
  dauer: 34,
  ruhe: 0.95, // ohne Bewegung: gleich alle Messungen zusammen
  kamera: [{ ...KAM[0], hub: 0.05 }],
  async bau(A, k) {
    // Gewicht je Messung, 0 = nicht zu sehen
    const w = { winkel: 0, skalen: 0, tempo: 0, hoehe: 0, fahrten: 0 }, th = (n) => w[n];
    const g = new THREE.Group(),
      F = A.F,
      B = new Ablauf(A, { orte: STRECKE, tempo: 0.34, pause: 0.35 });
    A.B.S.add(g);
    const D = new Float32Array(NP * 6), tx = new THREE.DataTexture(D, NP, 6, THREE.RedFormat, THREE.FloatType);
    tx.minFilter = tx.magFilter = THREE.NearestFilter;
    tx.needsUpdate = true;
    const U = {
      tD: { value: tx },
      uKopf: { value: 0 },
      uRest: { value: 0 },
      uAuf: { value: 0 },
      uRot: { value: 0 },
      uR: { value: farbe('rot') }
    },
      geo = new THREE.BufferGeometry(),
      P = [],
      I = [];
    for (let i = 0; i < NP - 2; i++) P.push(i, 0, 0, i, 1, 0);
    for (let i = 0; i < NP - 3; i++) I.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
    geo.setIndex(I);
    const band = (j) => {
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { ...U, uJ: { value: j }, uF: { value: new THREE.Color() }, uK: { value: 0.5 }, uHell: uni.uHell },
        vertexShader: `uniform sampler2D tD; uniform float uKopf,uRest,uAuf,uJ; varying float vS,vA,vH; float hol(float a){ float n=mod(uKopf-a+${NP * 4}.,${NP}.); return texture2D(tD,vec2((n+.5)/${NP}.,(uJ+.5)/6.)).r; }
        void main(){ float a=position.x; float h=mix(hol(a),hol(a+1.),1.-uRest); if(a<.5) h=hol(0.); float z=(.018+${HOCH}*h)*uAuf; vS=position.y; vA=a/${NP - 3}.; vH=z; gl_Position=projectionMatrix*modelViewMatrix*vec4(${XA}+vA*${XL},${YV}+uJ*${YD},.002+position.y*z,1.); }`,
        fragmentShader: `uniform vec3 uF,uR; uniform float uK,uHell,uRot; varying float vS,vA,vH; void main(){ float d=(1.-vS)/fwidth(vS); float l=1.-smoothstep(1.3+uK*1.1,2.3+uK*1.3,d); float weg=1.-smoothstep(.62,1.,vA); float a=(l*.95+(.10+.26*uK)*pow(max(vS,0.),1.5)+.07*(1.-vS))*weg; vec3 c=mix(uF,uR,uRot*smoothstep(.02,0.,vA)); gl_FragColor=vec4(c*mix(.75+.9*l*uK,1.,uHell),a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`
      }));
      m.frustumCulled = false;
      m.renderOrder = 7 + j;
      g.add(m);
      return m;
    }, M = Array.from({ length: 6 }, (_, j) => band(j));
    const zeitF = [], grau = farbe('text'), aka = farbe('akzent'), boden = Array.from({ length: 6 }, (_, j) => {
      const f = new Faden(2, { farbe: grau, breite: 1 });
      f.setze([new V(XA, YV + j * YD, 0.002), new V(XA + XL, YV + j * YD, 0.002)]);
      f.U.uK.value = 0.2;
      g.add(f);
      return f;
    }), zeit = [0, 1, 2, 3].map((i) => {
      const x = XA + XL * i * 3 / DAUER, f = new Faden(2, { farbe: grau, breite: 1, strich: 0.012 });
      f.setze([new V(x, YV + 0.11, 0.0016), new V(x, YV + 5 * YD - 0.05, 0.0016)]);
      f.U.uK.value = 0.35;
      g.add(f);
      zeitF.push(f);
      return x;
    });
    const rot = farbe('rot'), wand = new Faden(5, { farbe: rot, breite: 2.6 }), wy = [YV + 0.11, YV + 5 * YD - 0.03], sicher = new V(XA, wy[1], 0.135);
    wand.setze([
      new V(XA, wy[0], 0.002),
      new V(XA, wy[0], 0.13),
      new V(XA, wy[1], 0.13),
      new V(XA, wy[1], 0.002),
      new V(XA, wy[0], 0.002)
    ]);
    g.add(wand);
    // Not-Aus: hält Arm und Aufzeichnung an
    const nb = bauU(-0.005, 0.13, aka), N = await ladeModell(A.basis + 'geraete/notaus', { bau: nb });
    N.scale.setScalar(1.05);
    N.position.set(NX, NY, 0);
    N.rotation.z = -40 * rad;
    A.S.add(N);
    const pilz = N.teile.pilz, pz = pilz.position.z, pf = N.teile.pfeile;
    let dr = 0, halt = false, wahl = -1;
    const v = new V(), v2 = new V();
    const um = () => {
      halt = !halt;
      A.stopp(halt);
      if (!halt) B.an();
    };
    A.griffe.neu({
      kap: k,
      name: ['E-STOP drücken oder lösen', 'Press or release the E-STOP'],
      art: 'leer',
      mass: 92,
      ort: () => v.set(NX, NY, 0.075),
      klick: um,
      an: () => nb.uBau.value > 0.9
    });
    A.griffe.neu({
      kap: k,
      name: ['Roboter bewegen', 'Move the robot'],
      mass: 58,
      ort: () => v2.copy(A.arm.spitze).setZ(A.arm.spitze.z + 0.02),
      an: () => !halt && !F.teil,
      beginn: () => {
        F.abbruch();
        zieht = A.arm.spitze.z;
      },
      zieh: (dx, dy, e) => {
        A.beruehrt();
        const p = A.griffe.aufEbene(e, zieht, v);
        if (p) F.folge(p, 0);
      },
      taste: (x, y) => {
        tast = [x, y];
      }
    });
    let zieht = 0.2, tast = [0, 0];
    A.schilder.neu({
      kap: k,
      text: ['E-STOP:<br> letzte Sekunden gesichert', 'E-STOP:<br> last seconds saved'],
      still: true,
      art: 'stark',
      seite: 'o',
      ort: () => v.copy(sicher),
      da: () => (halt ? 1 : 0)
    }).el.dataset.zone = '0';
    let eng = 0;
    const q0 = new Float32Array(6).fill(0.5),
      yKopf = (j) => A.griffe.px(v.set(XA - 0.008, YV + j * YD, 0.012)).y,
      zahl = Array.from({ length: 6 }, (_, j) => {
        const s = A.schilder.neu({
          kap: k,
          text: [''],
          still: true,
          seite: 'l',
          fach: () => (j - 2.5) * eng,
          art: j % 5 ? 'weit' : '',
          ort: () => v.set(XA - 0.008, YV + j * YD, 0.012),
          da: () => stufe(k.e, 0.8, 1) * th('winkel')
        }),
          e = s.el.lastElementChild;
        e.removeAttribute('data-en');
        return { e, alt: '', s };
      });
    zeit.forEach((x, i) => {
      if (i)
        A.schilder.neu({
          kap: k,
          text: [`−${i * 3} s`, `−${i * 3} s`],
          still: true,
          seite: 'u',
          ort: () => v.set(x, YV + 5 * YD - 0.055, 0.002),
          da: () => stufe(k.e, 0.85, 1) * th('winkel')
        });
    });
    const X = messwerte(A, k, { g, geo, NP, DAUER, XA, XL, reif: () => stufe(k.e, 0.8, 1), fach: (j) => (j - 2.5) * eng, th });
    // eigene Zeitmarken am Fuß der Tempo-Wand, solange die Winkelkurven fehlen
    const fuss = new V();
    for (const n of [3, 6, 9]) A.schilder.neu({
      kap: k, text: [`−${n} s`, `−${n} s`], still: true, seite: 'u',
      ort: () => fuss.set(XA + XL * n / DAUER, X.WY - 0.03, 0.002),
      da: () => stufe(k.e, 0.85, 1) * w.tempo * (1 - w.winkel)
    });
    const W = new Wahl(k, KAM.length), R = A.regie, wert = [...k.el.querySelectorAll('.mz-wert')], taste = k.el.querySelector('[data-tu=estop]'), amBand = sicher.clone();
    let takt = 0, lage = 0, frisch = true;
    /** Kamera zur Messung i, sichtbar gefahren oder sofort */
    const blick = (i, fahrt) => {
      if (i === lage) return;
      lage = i;
      R.stell(k.id, [KAM[i]]);
      if (!fahrt || RUHIG || A.pause) return;
      if (frisch && R.quer && !R.start) return R.sprung(); // direkt ins Kapitel gesprungen: gleich dort stehen
      R.start = R.abflug(k.poses[0], false);
      R.gerade(true);
    };
    const setz = (e, t) => { if (e && e.textContent !== t) e.textContent = t; };
    /** Werte in der Liste und Beschriftung der Taste, zehnmal je Sekunde */
    const liste = () => {
      let j = 0, m = -1;
      F.q.forEach((q, i) => { const d = Math.abs(q - X.winkel[(kopf + NP - 4) % NP][i]); if (d > m) { m = d; j = i; } });
      const n = X.fahrten.at(-1)?.n || 0;
      setz(wert[0], `J${j + 1} ${zahlwort(F.q[j] / rad)}°`);
      setz(wert[1], `${zahlwort(X.tempo(), 2)} m/s`);
      setz(wert[2], `${zahlwort(X.hoehe() * 100)} cm`);
      setz(wert[3], n ? T(`${n} gezählt`, `${n} counted`) : RUHIG ? T('noch keine', 'none yet') : T('erste läuft', 'first run'));
      taste.setAttribute('aria-pressed', String(halt));
      setz(taste.querySelector('span'), halt ? T('E-STOP lösen', 'Release the E-STOP') : T('E-STOP drücken', 'Press the E-STOP'));
    };
    let rest = 0, kopf = 0, spann = Array.from({ length: 6 }, () => [1e9, -1e9]);
    const nimm = () => {
      for (let j = 0; j < 6; j++) {
        const w = F.q[j], s = spann[j];
        s[0] = Math.min(s[0], w - 0.12);
        s[1] = Math.max(s[1], w + 0.12);
        const n = klemm((w - s[0]) / (s[1] - s[0]));
        q0[j] += (n - q0[j]) * 0.45;
        D[j * NP + kopf] = q0[j];
      }
      X.nimm(kopf, k.e > 0.5);
    };
    for (let j = 0; j < 6; j++) spann[j] = [F.q[j] - 0.25, F.q[j] + 0.25];
    for (let i = 0; i < NP; i++) {
      kopf = i;
      nimm();
    }
    // läuft immer mit: beim Ankommen sind die letzten Sekunden schon aufgezeichnet
    (A.immer ||= []).push((dt) => {
      if (halt || !dt || dt > 1) return;
      rest += dt * NP / DAUER;
      while (rest >= 1) {
        rest -= 1;
        kopf = (kopf + 1) % NP;
        nimm();
        neu = true;
      }
    });
    /** beim Ankommen: Verlauf ohne volle Umdrehungen, jede Kurve füllt ihr Band mit den letzten Sekunden */
    const einmessen = () => {
      const um = F.entwirre();
      for (let j = 0; j < 6; j++) {
        const s = spann[j] = [F.q[j] - 0.25, F.q[j] + 0.25];
        for (const w of X.winkel) {
          w[j] += um[j];
          s[0] = Math.min(s[0], w[j] - 0.12);
          s[1] = Math.max(s[1], w[j] + 0.12);
        }
        for (let i = 1; i <= NP; i++) {
          const n = (kopf + i) % NP, y = klemm((X.winkel[n][j] - s[0]) / (s[1] - s[0]));
          D[j * NP + n] = q0[j] = i > 1 ? q0[j] + (y - q0[j]) * 0.45 : y;
        }
      }
      neu = true;
    };
    let neu = true;
    return {
      fuehrt: true,
      gruppe: g,
      teile: { blau: STRECKE[0], rot: [0.17, 0.08, 0.5], gruen: [0.31, 0.31, 0] },
      tu: { estop: um, mess: (b) => W.nimm(+b.dataset.n) },
      an: () => {
        einmessen();
        B.an();
        halt = false;
        frisch = true;
        W.hand = null;
        W.i = -1;
      },
      aus: () => {
        halt = false;
      },
      bild({ e, dt, aktiv, u }) {
        if (e < 0.001) blick(0); // nicht mehr zu sehen: Der nächste Besuch beginnt bei den Winkeln
        else if (aktiv && W.bild(u)) {
          blick(W.i, true);
          frisch = false;
        }
        for (const n in w) w[n] = nach(w[n], W.i === ALLE || MESS[W.i] === (n === 'skalen' ? 'winkel' : n) ? 1 : 0, 5, dt || 0.016);
        if (w.winkel > 0.5) sicher.copy(amBand); else sicher.set(NX, NY, 0.125); // ohne Kurven am Tisch steht es am E-STOP
        if ((takt -= dt) < 0) {
          takt = 0.1;
          liste();
        }
        eng = A.regie.quer
          ? Math.max(0, (zahl[0].s.h || 26) + 5 - (yKopf(5) - yKopf(0)) / 5)
          : 0; /* Köpfe der Kurven liegen enger als ihre Schilder: auffächern */
        const d = dt || 0.016;
        g.visible = e > 0.01;
        nb.uBau.value = stufe(e, 0.1, 0.7);
        N.visible = e > 0.05;
        if (!g.visible) return;
        U.uAuf.value = stufe(e, 0.35, 1) * th('winkel');
        for (const m of M) m.visible = U.uAuf.value > 0.01;
        if (aktiv && !halt) {
          if (tast[0] || tast[1]) {
            A.beruehrt();
            F.folge(v.copy(F.ziel).add(v2.set(tast[0], tast[1], 0).multiplyScalar(d * 0.14)), 0);
          }
          B.schritt(d, null);
        }
        U.uKopf.value = kopf;
        U.uRest.value = rest;
        if (neu) {
          neu = false;
          tx.needsUpdate = true;
        }
        dr = nach(dr, halt ? 1 : 0, 16, d);
        pilz.position.z = pz - dr * 0.0045;
        if (pf) pf.position.z = pf.userData.ort.z - dr * 0.0045;
        U.uRot.value = dr;
        wand.visible = dr > 0.02;
        wand.U.uK.value = dr * w.winkel;
        let bew = -1, m = 0.06;
        for (let j = 0; j < 6; j++) {
          const x = Math.abs(F.q[j] - (M[j].alt ?? F.q[j])) / d;
          M[j].alt = F.q[j];
          M[j].v = nach(M[j].v || 0, x, 3, d);
          if (M[j].v > m) {
            m = M[j].v;
            bew = j;
          }
        }
        if (bew >= 0) wahl = bew;
        M.forEach((x, j) => {
          const u = x.material.uniforms;
          x.k = nach(x.k ?? 0, j === wahl && !halt ? 1 : 0, 4, d);
          u.uK.value = 0.25 + 0.75 * x.k;
          u.uF.value.copy(grau).lerp(aka, 0.25 + 0.75 * x.k);
          const w = (F.q[j] / rad).toFixed(0).replace('-', '−'), t = `J${j + 1} ${w}°`;
          if (t !== zahl[j].alt) {
            zahl[j].alt = t;
            zahl[j].e.textContent = t;
          }
        });
        for (const f of boden) { f.U.uBis.value = XL * stufe(e, 0.2, 0.8); f.U.uK.value = 0.2 * th('winkel'); }
        for (const f of zeitF) f.U.uK.value = 0.35 * th('winkel');
        X.bild(d, e, rest, dr);
      }
    };
  }
};

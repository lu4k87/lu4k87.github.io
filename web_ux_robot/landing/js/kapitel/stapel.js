// Software-Stack: ein Pult mit einer Tastenreihe je Schicht. Die Tasten tragen die Zeichen der Liste links; der Arm zeigt auf die gewählte.
import * as THREE from 'three';
import { farbe, PAL } from '../buehne.js';
import { Faden } from '../faden.js';
import { bauU, rund } from '../teile.js';
import { RUHIG, klemm, nach, rad, sanft, stufe } from '../hilfe.js';
import { tafel } from '../tafel.js';
import { V } from './helfer.js';
import { netz } from './sicher.js';

const B = 1.06, TIEF = 0.092, FUGE = 0.005, HOCH = 0.013, NEIGUNG = 36 * rad, VORN = 0.80, Z0 = 0.030; // Pult in Metern
const BLICK = -47 * rad, CX = [Math.cos(BLICK), Math.sin(BLICK)], BILD = 3072;

/** Beschriftung aller Tasten auf einem Bild: Rot = Zeichen, Grün = Name */
async function druck(reihen, handy) {
  const f = handy ? 0.5 : 1, n = reihen.length, c = document.createElement('canvas'), h = TIEF - FUGE, m = BILD * f / B;
  c.width = BILD * f;
  c.height = Math.round(n * h * m);
  // willReadFrequently: Zeichnung bleibt im Arbeitsspeicher, sonst ist sie nach einem Verlust des Grafikspeichers leer
  const x = c.getContext('2d', { willReadFrequently: true }), gross = 0.0152 * m;
  await Promise.all([document.fonts.load('600 40px "Plus Jakarta Sans"')]).catch(() => {});
  x.fillRect(0, 0, c.width, c.height);
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  x.lineCap = x.lineJoin = 'round';
  reihen.forEach((tasten, r) => tasten.forEach((t) => {
    const mx = (t.x + B / 2) * m, oben = r * h * m, s = 0.040 * m / 24;
    const z = document.getElementById('z-' + t.z)?.querySelector('path');
    x.save();
    x.translate(mx - 12 * s, oben + h * m * 0.40 - 12 * s);
    x.scale(s, s);
    if (z?.hasAttribute('fill')) {
      x.fillStyle = '#f00';
      x.fill(new Path2D(z.getAttribute('d')));
    } else if (z) {
      x.strokeStyle = '#f00';
      x.lineWidth = 1.7;
      x.stroke(new Path2D(z.getAttribute('d')));
    }
    x.restore();
    x.fillStyle = '#0f0';
    let g = gross;
    const breit = (t.b - 0.010) * m;
    x.font = `600 ${g}px "Plus Jakarta Sans"`;
    const w = x.measureText(t.name).width;
    if (w > breit) x.font = `600 ${g *= breit / w}px "Plus Jakarta Sans"`;
    x.fillText(t.name, mx, oben + h * m * 0.87);
  }));
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 16;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
/** eine Reihe Tasten als ein Netz; aNr = Nummer der Taste */
function reihe(tasten) {
  const P = [], N = [], I = [], NR = [];
  for (const t of tasten) {
    let g = rund(t.b, TIEF - FUGE, HOCH, 0.0045, 3);
    if (g.index) g = g.toNonIndexed();
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      I.push(P.length / 3);
      P.push(p.getX(i) + t.x, p.getY(i), p.getZ(i));
      N.push(n.getX(i), n.getY(i), n.getZ(i));
      NR.push(t.nr);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aNr', new THREE.Float32BufferAttribute(NR, 1));
  g.setIndex(I);
  return g;
}
/** Tasten von hinten beleuchten: Zeichen und Name leuchten, die gewählte Taste ganz */
function leuchte(m, U) {
  const alt = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s) => {
    alt(s);
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aNr; varying float vNr;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvNr=aNr;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vNr; uniform sampler2D tDruck; uniform float uReihe,uReihen,uAn,uName,uWahl,uWahlK,uLicht,uNrA; uniform vec3 uAk,uGrau;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float oben=smoothstep(.55,.95,vObN.z);
        vec2 q=vec2(vOb.x/${B.toFixed(3)}+.5,1.-(uReihe+.5-vOb.y/${(TIEF - FUGE).toFixed(4)})/uReihen);
        vec2 d=texture2D(tDruck,q).rg; float an=smoothstep(0.,1.,uLicht*4.-(vNr-uNrA)*.32);
        float w=uWahlK*(1.-step(.5,abs(vNr-uWahl)));
        vec3 c=mix(uGrau*mix(.62,1.,uAn),uAk*1.25,max(uAn*(1.-w),0.));
        c=mix(c,vec3(1.5),w);
        totalEmissiveRadiance+=oben*an*(d.x+d.y*uName)*c+uAk*(w*(.20*oben+.55*(1.-oben))+uAn*.035*oben)*an; }`);
  };
  m.customProgramCacheKey = () => key + '|taste';
}
export const stapel = {
  ohneKlein: true,
  ring: -0.6,
  dreh: 'rund',
  dauer: 12,
  nah: (c) => c.set(0.36, -0.38, 0.24),
  kamera: [
    { c: [1.36, -1.72, 1.20], t: [0.335, -0.36, 0.235], f: 33, b: 0.002, hub: 0.05 },
    { c: [1.62, -1.50, 1.12], t: [0.335, -0.36, 0.235], f: 32, b: 0.002 }
  ],
  async bau(A, k) {
    const L = tafel(k.el), ak = farbe('akzent'), P = new THREE.Group(), H = new THREE.Group(), v = new V(), q = new V();
    A.B.S.add(P);
    P.position.set(CX[0] * VORN, CX[1] * VORN, 0);
    P.rotation.z = BLICK + Math.PI / 2;
    let nr = 0;
    const R = L.reihen.map((l) => {
      const b = [...l.querySelectorAll('.marke-t')], w = (B - (b.length - 1) * FUGE) / b.length;
      return b.map((e, i) => ({
        nr: nr++,
        name: e.querySelector('.name').textContent,
        z: e.dataset.z,
        b: w,
        x: -B / 2 + w / 2 + i * (w + FUGE)
      }));
    }), n = R.length, T = R.flat(), lang = n * TIEF + 0.012;
    // Gehäuse: Keil mit geneigter Fläche
    const s = new THREE.Shape(), t = lang * Math.cos(NEIGUNG), h = lang * Math.sin(NEIGUNG), bg = bauU(0, h + 0.05, ak);
    s.moveTo(-0.008, 0);
    s.lineTo(t + 0.006, 0);
    s.lineTo(t + 0.006, Z0 + h - 0.016);
    s.lineTo(t - 0.004, Z0 + h - 0.010);
    s.lineTo(-0.008, Z0 - 0.012);
    s.closePath();
    const keil = new THREE.ExtrudeGeometry(s, {
      depth: B + 0.030,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 4
    });
    keil.translate(0, 0, -B / 2 - 0.015);
    keil.rotateX(Math.PI / 2);
    keil.rotateZ(Math.PI / 2);
    P.add(netz(keil, 'alu_dunkel', bg, { c: [0.05, 0.053, 0.057] }));
    // Fläche: x nach rechts, y die Schräge hinauf, z aus der Fläche heraus
    H.position.z = Z0;
    H.rotation.x = NEIGUNG;
    P.add(H);
    const bild = await druck(R, A.handy), hell = new THREE.Color('#e9f1f2'), M = R.map((tasten, r) => {
      const y = (n - 1 - r + 0.5) * TIEF + 0.006,
        z0 = Z0 + (y - TIEF / 2) * Math.sin(NEIGUNG),
        b = bauU(z0 - 0.01, z0 + TIEF * Math.sin(NEIGUNG) + 0.035, ak),
        m = netz(reihe(tasten), 'schale_schwarz', b, { c: [0.0095, 0.0105, 0.0120], r: 0.50, sp: 0.35, koern: 0.2 }),
        U = {
          tDruck: { value: bild },
          uReihe: { value: r },
          uReihen: { value: n },
          uAn: { value: 0 },
          uName: { value: 1 },
          uWahl: { value: -9 },
          uWahlK: { value: 0 },
          uLicht: { value: 0 },
          uNrA: { value: tasten[0].nr },
          uAk: { value: PAL.dunkel.akzent }, // Tasten bleiben auch im hellen Modus schwarz
          uGrau: { value: hell }
        };
      leuchte(m.material, U);
      m.position.y = y;
      H.add(m);
      return { m, U, b, y, k: 0 };
    });
    /** Mitte der Taste i auf der Pultfläche in Weltkoordinaten */
    const ort = (i, aus = v, hoch = HOCH) => {
      const r = R.findIndex((x) => x.some((y) => y.nr === i));
      return H.localToWorld(aus.set(T[i].x, M[r].y, M[r].m.position.z + hoch));
    };
    P.updateWorldMatrix(true, true);
    const strahl = new Faden(30, { farbe: ak, breite: 2.4, schweif: 0.06, grundk: 0.35 });
    A.B.S.add(strahl);
    // Reihen-Namen rechts am Pult, Name der gewählten Taste darüber
    L.reihen.forEach((l, r) => {
      const e = l.querySelector('.rolle');
      M[r].s = A.schilder.neu({
        kap: k,
        text: [e.dataset.de || e.innerHTML, e.dataset.en || e.innerHTML],
        still: true,
        seite: 'r',
        art: 'weit',
        ort: () => H.localToWorld(v.set(B / 2 + 0.022, M[r].y, HOCH)),
        da: () => (A.schilder.passt(M[r].s) ? stufe(k.e, 0.8, 1) * M[r].b.uBau.value * M[r].U.uName.value : 0) // sonst läge der Name auf den Tasten
      });
    });
    const p1 = new V();
    A.schilder.neu({
      kap: k,
      text: ['&nbsp;'],
      still: true,
      art: 'stark',
      seite: 'o',
      ort: () => (L.i < 0 ? p1 : H.localToWorld(p1.set(T[L.i].x, M[zeile].y + TIEF * 0.42, HOCH + 0.004))),
      da: () => (L.i >= 0 ? stufe(k.e, 0.8, 1) : 0)
    });
    const schild = A.schilder.liste.find((x) => x.kap === k && x.rang === 2).t;
    schild.removeAttribute('data-en');
    let zeile = -1, wahl = -1, da = 0, blick = 0;
    L.bei = (i) => {
      zeile = i < 0 ? -1 : R.findIndex((x) => x.some((y) => y.nr === i));
      if (i >= 0) schild.textContent = T[i].name;
      A.schmutz = true;
    };
    // jede Taste lässt sich im Bild wählen; Größe folgt der Ansicht
    for (const o of T) {
      const g = A.griffe.neu({
        kap: k,
        name: [o.name, o.name],
        art: 'leer feld',
        mass: 60,
        doppelt: true,
        an: () => da > 0.95,
        klick: () => L.nimm(o.nr),
        ort: () => {
          const r = M.find((m) => o.nr >= m.U.uNrA.value && o.nr < m.U.uNrA.value + R[m.U.uReihe.value].length);
          const f = (x, y) => A.griffe.px(H.localToWorld(q.set(x, y, HOCH)));
          const l = f(o.x - o.b / 2, r.y), e = f(o.x + o.b / 2, r.y), u = f(o.x, r.y - TIEF / 2), w = f(o.x, r.y + TIEF / 2),
            breit = Math.hypot(l.x - e.x, l.y - e.y) * 0.96;
          if (Math.abs(breit - (g.breit || 0)) > 1.5) {
            g.breit = breit;
            g.b.style.setProperty('--mass', breit.toFixed(0) + 'px');
            g.b.style.setProperty('--hoch', (Math.hypot(u.x - w.x, u.y - w.y) * 0.92).toFixed(0) + 'px');
          }
          return H.localToWorld(q.set(o.x, r.y, HOCH));
        }
      });
    }
    const ziel = new V(), heim = new V(0.24, 0.06, 0.40), a = new V(), b = new V(), kurve = Array.from({ length: 30 }, () => new V());
    return {
      fuehrt: true,
      gruppe: P,
      teile: {},
      aus() {
        L.zeige(-1);
        if (L.i >= 0) L.nimm(-1);
      },
      bild({ u, e, dt, t: zeit, aktiv }) {
        const d = dt || 0.016;
        P.visible = e > 0.01;
        strahl.visible = false;
        if (!P.visible) return;
        da = e;
        bg.uBau.value = stufe(e, 0.05, 0.55);
        // Vorführung: die Schichten leuchten von unten nach oben auf, danach ruht das Pult
        const x = klemm((u - 0.06) / 0.86) * n, lauf = L.i < 0 && u > 0.06 && u < 0.92 && !RUHIG,
          r = lauf ? n - 1 - Math.min(n - 1, Math.floor(x)) : zeile;
        if (aktiv) L.zeige(r);
        const o = L.i >= 0 ? L.i : lauf ? R[r][Math.min(R[r].length - 1, Math.floor((x % 1) * R[r].length))].nr : -1;
        if (o >= 0) wahl = o;
        blick = nach(blick, o >= 0 ? 1 : 0, 7, d);
        // Bildpunkte je Meter: kleine Namen ausblenden, sie stehen in der Liste
        const px = Math.abs(A.griffe.px(H.localToWorld(a.set(-B / 2, 0, 0))).x - A.griffe.px(H.localToWorld(b.set(B / 2, 0, 0))).x) / B;
        M.forEach((m, j) => {
          const z = stufe(e, 0.20 + (n - 1 - j) * 0.07, 0.55 + (n - 1 - j) * 0.07);
          m.k = nach(m.k, r === j ? 1 : 0, 6, d);
          m.b.uBau.value = z;
          m.m.visible = z > 0.003;
          m.m.position.z = 0.002 + (1 - sanft(z)) * 0.05 + m.k * 0.010;
          m.U.uAn.value = m.k;
          m.U.uName.value = klemm((px - 760) / 160);
          m.U.uLicht.value = stufe(e, 0.62 + (n - 1 - j) * 0.04, 1);
          m.U.uWahl.value = wahl;
          m.U.uWahlK.value = blick;
          m.s.el.classList.toggle('stark', r === j);
        });
        if (!aktiv) return;
        if (blick > 0.02 && wahl >= 0) {
          ort(wahl, b);
          const quer = klemm(T[wahl].x, -0.17, 0.17);
          ziel.set(CX[0] * 0.26 - CX[1] * quer, CX[1] * 0.26 + CX[0] * quer, 0.43);
        } else ziel.copy(heim).setZ(0.38 + 0.015 * Math.sin(zeit * 0.8));
        A.F.folge(ziel, 0);
        if (blick > 0.02 && wahl >= 0) {
          a.copy(A.arm.spitze);
          a.z -= 0.004;
          kurve.forEach((c, i) => {
            const w = i / 29;
            c.lerpVectors(a, b, w);
            c.z += Math.sin(w * Math.PI) * 0.05;
          });
          strahl.setze(kurve);
          strahl.visible = true;
          strahl.U.uK.value = blick * e;
          strahl.U.uKopf.value = ((zeit * 1.1) % 1.2) * strahl.laenge;
        }
      }
    };
  },
};

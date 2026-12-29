// Software-Stack: ein Pult mit einer Tastenreihe je Gruppe. Ein Baustein ist gewählt, Bögen zeigen, womit er direkt arbeitet; von dort geht es zum nächsten.
// Die 44 Bausteine und ihre Nachbarn stehen im HTML (tools/landing/stack.py).
import * as THREE from 'three';
import { farbe, PAL } from '../buehne.js';
import { Faden } from '../faden.js';
import { bauU, rund } from '../teile.js';
import { RUHIG, T as TX, klemm, nach, rad, sanft, sprachlich, stufe } from '../hilfe.js';
import { V } from './helfer.js';
import { netz } from './sicher.js';

const B = 1.06, TIEF = 0.092, FUGE = 0.005, HOCH = 0.013, NEIGUNG = 36 * rad, VORN = 0.80, Z0 = 0.030; // Pult in Metern
const BLICK = -47 * rad, CX = [Math.cos(BLICK), Math.sin(BLICK)], RX = [-Math.sin(BLICK), Math.cos(BLICK)], BILD = 3072;

/** Beschriftung aller Tasten auf einem Bild: Rot = Zeichen, Grün = Name */
async function druck(reihen, handy) {
  const f = handy ? 0.5 : 1, n = reihen.length, c = document.createElement('canvas'), h = TIEF - FUGE, m = BILD * f / B;
  c.width = BILD * f;
  c.height = Math.round(n * h * m);
  // willReadFrequently: Zeichnung bleibt im Arbeitsspeicher, sonst ist sie nach einem Verlust des Grafikspeichers leer
  const x = c.getContext('2d', { willReadFrequently: true }), gross = 0.0190 * m;
  await Promise.all([document.fonts.load('400 40px "Hanken Grotesk"')]).catch(() => {});
  x.fillRect(0, 0, c.width, c.height);
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  x.lineCap = x.lineJoin = 'round';
  reihen.forEach((tasten, r) => tasten.forEach((t) => {
    const mx = (t.x + B / 2) * m, oben = r * h * m, s = 0.037 * m / 24;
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
    x.font = `400 ${g}px "Hanken Grotesk"`;
    const w = x.measureText(t.name).width;
    if (w > breit) x.font = `400 ${g *= breit / w}px "Hanken Grotesk"`;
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
/** Tasten von hinten beleuchten: Zeichen und Name leuchten, die gewählte Taste ganz; Zustand je Taste in tStand */
function leuchte(m, U) {
  const alt = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s) => {
    alt(s);
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aNr; uniform sampler2D tStand; uniform float uZahl; varying vec4 vStand;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStand=texture2D(tStand,vec2((aNr+.5)/uZahl,.5)); transformed.z+=vStand.b;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vStand; uniform sampler2D tDruck; uniform float uReihe,uReihen,uName,uLicht; uniform vec3 uAk,uGrau;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float oben=smoothstep(.55,.95,vObN.z),g=vStand.r,w=vStand.g;
        vec2 q=vec2(vOb.x/${B.toFixed(3)}+.5,1.-(uReihe+.5-vOb.y/${(TIEF - FUGE).toFixed(4)})/uReihen);
        vec2 d=texture2D(tDruck,q).rg; vec3 c=mix(mix(uGrau*.80,uAk*1.3,g),vec3(1.5),w);
        totalEmissiveRadiance+=uLicht*vStand.a*(oben*(d.x+d.y*uName)*c+uAk*(oben*(.05*g+.20*w)+(1.-oben)*(.30*g+.45*w))); }`);
  };
  m.customProgramCacheKey = () => key + '|taste2';
}
/** → { P, T Tasten, soll[i] = { g Leuchten, w Wahl, h Hub in m, x Helligkeit }, ort(i), bild(d, e) } */
async function pult(A, k, klick) {
  const ak = farbe('akzent'), P = new THREE.Group(), H = new THREE.Group(), v = new V(), q = new V();
  A.B.S.add(P);
  P.position.set(CX[0] * VORN, CX[1] * VORN, 0);
  P.rotation.z = BLICK + Math.PI / 2;
  let nr = 0;
  const R = [...k.el.querySelectorAll('.stapel > li')].map((l, r) => {
    const b = [...l.querySelectorAll('.marke-t')], w = (B - (b.length - 1) * FUGE) / b.length;
    return b.map((e, i) => ({ nr: nr++, r, e, name: e.querySelector('.name').textContent, z: e.dataset.z, b: w, x: -B / 2 + w / 2 + i * (w + FUGE) }));
  }), T = R.flat(), n = R.length, lang = n * TIEF + 0.012,
    rollen = [...k.el.querySelectorAll('.rolle')].map((e) => [e.dataset.de || e.innerHTML, e.dataset.en || e.innerHTML]);
  const s = new THREE.Shape(), t = lang * Math.cos(NEIGUNG), h = lang * Math.sin(NEIGUNG), bg = bauU(0, h + 0.05, ak);
  s.moveTo(-0.008, 0); s.lineTo(t + 0.006, 0); s.lineTo(t + 0.006, Z0 + h - 0.016); s.lineTo(t - 0.004, Z0 + h - 0.010); s.lineTo(-0.008, Z0 - 0.012);
  s.closePath();
  const keil = new THREE.ExtrudeGeometry(s, { depth: B + 0.030, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 4 });
  keil.translate(0, 0, -B / 2 - 0.015);
  keil.rotateX(Math.PI / 2);
  keil.rotateZ(Math.PI / 2);
  P.add(netz(keil, 'alu_dunkel', bg, { c: [0.05, 0.053, 0.057] }));
  H.position.z = Z0;
  H.rotation.x = NEIGUNG;
  P.add(H);
  const bild = await druck(R, A.handy), Z = new Float32Array(T.length * 4), tS = new THREE.DataTexture(Z, T.length, 1, THREE.RGBAFormat, THREE.FloatType),
    U0 = { tDruck: { value: bild }, uReihen: { value: n }, uName: { value: 1 }, uAk: { value: PAL.dunkel.akzent }, uGrau: { value: new THREE.Color('#e9f1f2') } };
  tS.minFilter = tS.magFilter = THREE.NearestFilter;
  const soll = T.map(() => ({ g: 0, w: 0, h: 0, x: 1 })), M = R.map((tasten, r) => {
    const y = (n - 1 - r + 0.5) * TIEF + 0.006, z0 = Z0 + (y - TIEF / 2) * Math.sin(NEIGUNG), b = bauU(z0 - 0.01, z0 + TIEF * Math.sin(NEIGUNG) + 0.09, ak),
      m = netz(reihe(tasten), 'schale_schwarz', b, { c: [0.0095, 0.0105, 0.0120], r: 0.50, sp: 0.35, koern: 0.2 }), U = { ...U0, tStand: { value: tS }, uZahl: { value: T.length }, uReihe: { value: r }, uLicht: { value: 0 } };
    leuchte(m.material, U);
    m.position.y = y;
    H.add(m);
    return { m, U, b, y };
  });
  P.visible = false;
  P.updateWorldMatrix(true, true);
  T.forEach((x) => { x.y = M[x.r].y; });
  const O = {
    P, T, soll, rollen,
    /** Mitte der Taste i auf ihrer Oberseite */
    ort: (i, aus = v, hoch = 0) => H.localToWorld(aus.set(T[i].x, T[i].y, HOCH + 0.002 + Z[i * 4 + 2] + hoch)),
    bild(d, e) {
      P.visible = e > 0.01;
      if (!P.visible) return;
      bg.uBau.value = stufe(e, 0.05, 0.55);
      soll.forEach((x, i) => {
        const j = i * 4;
        Z[j] = nach(Z[j], x.g, 7, d); Z[j + 1] = nach(Z[j + 1], x.w, 9, d); Z[j + 2] = nach(Z[j + 2], x.h, 9, d); Z[j + 3] = nach(Z[j + 3], x.x, 5, d);
      });
      tS.needsUpdate = true;
      M.forEach((m, j) => {
        const z = stufe(e, 0.20 + (n - 1 - j) * 0.07, 0.55 + (n - 1 - j) * 0.07);
        m.b.uBau.value = z;
        m.m.visible = z > 0.003;
        m.m.position.z = 0.002 + (1 - sanft(z)) * 0.05;
        m.U.uLicht.value = stufe(e, 0.62 + (n - 1 - j) * 0.04, 1);
      });
    }
  };
  // Namen der Gruppen rechts am Pult
  rollen.forEach((text, r) => {
    const s = A.schilder.neu({
      kap: k, text, still: true, seite: 'r', art: 'weit',
      ort: () => H.localToWorld(v.set(B / 2 + 0.022, M[r].y, HOCH)),
      da: () => (A.schilder.passt(s) ? stufe(k.e, 0.8, 1) * M[r].b.uBau.value : 0) // sonst läge der Name auf den Tasten
    });
  });
  // jede Taste lässt sich im Bild wählen; Größe folgt der Ansicht
  for (const o of T) {
    const g = A.griffe.neu({
      kap: k, name: [o.name, o.name], art: 'leer feld', mass: 60, doppelt: true, an: () => k.e > 0.95, klick: () => klick(o.nr),
      ort: () => {
        const f = (x, y) => A.griffe.px(H.localToWorld(q.set(x, y, HOCH))), l = f(o.x - o.b / 2, o.y), e = f(o.x + o.b / 2, o.y), u = f(o.x, o.y - TIEF / 2), w = f(o.x, o.y + TIEF / 2), breit = Math.hypot(l.x - e.x, l.y - e.y) * 0.96;
        if (Math.abs(breit - (g.breit || 0)) > 1.5) {
          g.breit = breit;
          g.b.style.setProperty('--mass', breit.toFixed(0) + 'px');
          g.b.style.setProperty('--hoch', (Math.hypot(u.x - w.x, u.y - w.y) * 0.92).toFixed(0) + 'px');
        }
        return H.localToWorld(q.set(o.x, o.y, HOCH));
      }
    });
  }
  return O;
}
const KAMERA = [{ c: [1.37, -1.68, 1.16], t: [0.315, -0.355, 0.235], f: 30.5, b: 0.002, hub: 0.04 }, { c: [1.53, -1.54, 1.10], t: [0.315, -0.355, 0.235], f: 30, b: 0.002 }];
/** Bogen von a nach b mit n Punkten, hoch = Scheitel über der Geraden */
const bogen = (a, b, n, hoch) => Array.from({ length: n }, (_, i) => { const s = i / (n - 1), p = new V().lerpVectors(a, b, s); p.z += Math.sin(Math.PI * s) * hoch; return p; });
export const stapel = {
  ohneKlein: true, quer: 1.24, ring: -0.6, dreh: 'rund', dauer: 60,
  kamera: KAMERA,
  async bau(A, k) {
    const O = await pult(A, k, (n) => geh(n)), F = A.F, feld = k.el.querySelector('.sb-feld'), chips = k.el.querySelector('.sb-nachbarn'), pfad = k.el.querySelector('.sb-pfad'), zaehl = k.el.querySelector('.sb-zahl'),
      N = O.T.map(() => []), arme = Array.from({ length: 16 }, () => new Faden(20, { farbe: PAL.dunkel.akzent, breite: 2.4, schweif: 0.05, grundk: 0.6, ordnung: 12 })), spur = new Faden(160, { farbe: new THREE.Color('#e9f1f2'), breite: 2.6, strich: 0.012, ordnung: 11 });
    for (const p of feld.dataset.nachbarn.split(' ')) { const [a, b] = p.split('-').map(Number); N[a].push(b); N[b].push(a); }
    for (const l of N) l.sort((a, b) => a - b);
    for (const f of [...arme, spur]) { f.visible = false; A.B.S.add(f); }
    const kopf = new V(), s = A.schilder.neu({ kap: k, text: ['&nbsp;'], still: true, art: 'stark', seite: 'o', ort: () => O.ort(i, kopf, 0.055), da: () => stufe(k.e, 0.8, 1) });
    s.t.removeAttribute('data-en');
    const FOLGE = [0, 34, 33, 31, 37, 10, 16, 18, 22, 26, 25];
    let i = 0, weg = [0], gesehen = new Set([0]), warte = 3.2, hand = false, da = 0, lauf = 0;
    const text = (e, wort) => e.querySelector('.name').dataset[wort] || e.querySelector('.name').innerHTML, chip = (n) => {
      const e = O.T[n].e;
      return `<li><button type="button" class="taste" data-tu="stein" data-n="${n}" title="">${e.querySelector('.z').outerHTML}<span data-en="${text(e, 'en').replace(/"/g, '&quot;')}">${text(e, 'de')}</span></button></li>`;
    };
    const zeige = () => {
      const t = O.T[i], e = t.e, ver = e.querySelector('.ver'), R = O.rollen[t.r];
      feld.querySelector('.sb-zeichen').innerHTML = e.querySelector('.z').outerHTML;
      const setz = (q, de, en) => { const x = feld.querySelector(q); x.innerHTML = de; x.dataset.en = en; delete x.dataset.de; sprachlich(x); };
      setz('.sb-name', text(e, 'de'), text(e, 'en'));
      setz('.sb-gruppe', `${R[0]}${ver ? ' · ' + (ver.dataset.de || ver.innerHTML) : ''}`, `${R[1]}${ver ? ' · ' + (ver.dataset.en || ver.innerHTML) : ''}`);
      setz('.sb-satz', `${text(e, 'de')} ${e.dataset.wofuer}`, `${text(e, 'en')} ${e.dataset.wofuerEn}`);
      // höchstens neun Tasten, zweispaltig acht: ROS 2 und Python kennen fast alle, die übrigen leuchten am Pult. So bleibt der Text immer gleich hoch
      const platz = getComputedStyle(chips).gridTemplateColumns.split(' ').length === 2 ? 8 : 9, mehr = N[i].length > platz ? N[i].length - platz + 1 : 0;
      chips.innerHTML = N[i].slice(0, mehr ? platz - 1 : platz).map(chip).join('') + (mehr ? `<li class="sb-mehr" data-en="and ${mehr} more">und ${mehr} weitere</li>` : '');
      for (const x of chips.querySelectorAll('[data-en]')) sprachlich(x);
      pfad.innerHTML = weg.slice(-6).map((n, j, L) => `<li><button type="button" data-tu="stein" data-n="${n}" ${j === L.length - 1 ? 'aria-current="true"' : ''}><span>${text(O.T[n].e, 'de')}</span></button></li>`).join('');
      while (pfad.clientWidth && pfad.scrollWidth > pfad.clientWidth + 1 && pfad.children.length > 1) pfad.firstChild.remove(); // eine Zeile: Der Anfang des Wegs entfällt zuerst
      zaehl.textContent = TX(`${gesehen.size} von ${O.T.length} Bausteinen gesehen`, `${gesehen.size} of ${O.T.length} building blocks seen`);
      s.t.textContent = t.name;
      const mitte = O.ort(i, new V(), 0.012);
      arme.forEach((f, j) => { const n = N[i][j]; f.da = n != null; if (f.da) { const z = O.ort(n, new V(), 0.012); f.setze(bogen(mitte, z, 20, 0.03 + 0.18 * mitte.distanceTo(z))); } });
      const P = [];
      weg.slice(-8).forEach((n, j, L) => { if (j) bogen(O.ort(L[j - 1], new V(), 0.012), O.ort(n, new V(), 0.012), 20, 0.02).forEach((p, m) => { if (m || j === 1) P.push(p); }); });
      spur.da = P.length > 1;
      if (spur.da) spur.setze(P);
      da = 0;
      A.schmutz = true;
    };
    const geh = (n, selbst) => {
      if (n === i) return;
      hand = !selbst;
      i = n;
      weg.push(n);
      gesehen.add(n);
      warte = selbst ? 3.4 : 12;
      zeige();
    };
    const ziel = new V(), mitte = new V(...KAMERA[1].t);
    return {
      fuehrt: true, gruppe: O.P, teile: {},
      tu: { stein: (b) => geh(+b.dataset.n) },
      haelt: () => hand && !A.selbst(12),
      geschehen: (aus) => O.ort(i, aus).lerp(mitte, 0.75), // Idle-Kamera: geht ein Stück mit der gewählten Taste; mehr schöbe die Tafel unter den Text
      an() { warte = 3.4; zeige(); },
      aus() { for (const f of [...arme, spur]) f.visible = false; },
      bild({ e, dt, aktiv, t }) {
        const d = dt || 0.016;
        O.soll.forEach((x, n) => { const nb = N[i].includes(n); x.w = n === i ? 1 : 0; x.g = n === i || nb ? 1 : gesehen.has(n) ? 0.35 : 0; x.h = n === i ? 0.030 : nb ? 0.008 : 0; x.x = n === i || nb ? 1 : gesehen.has(n) ? 0.7 : 0.42; });
        O.bild(d, e);
        da = Math.min(1, da + d * 1.7);
        arme.forEach((f) => { f.visible = f.da && e > 0.9; f.U.uBis.value = f.laenge * sanft(da); f.U.uK.value = 0.9; f.U.uKopf.value = RUHIG ? -1 : ((t * 0.55) % 1.3) * f.laenge; });
        spur.visible = !!spur.da && e > 0.9;
        spur.U.uK.value = 0.55;
        if (!aktiv) return;
        O.ort(i, ziel);
        const quer = klemm(O.T[i].x, -0.20, 0.20);
        F.folge(ziel.set(CX[0] * 0.25 + RX[0] * quer, CX[1] * 0.25 + RX[1] * quer, 0.43), 0);
        if (RUHIG || A.pause) return;
        warte -= d;
        if (warte < 0 && A.selbst(6)) {
          // Vorführung: vom Browser bis zum Arm, danach von vorn; steht der Besucher woanders, geht es zum nächsten Nachbarn auf diesem Weg
          lauf = (FOLGE.indexOf(i) + 1) % FOLGE.length;
          if (!lauf) { weg = []; }
          geh(FOLGE[lauf], true);
        }
      }
    };
  }
};

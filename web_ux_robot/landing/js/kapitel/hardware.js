// Hardware-Stack: zwölf Geräte an einem Rechner. Kabel liegen auf dem Tisch, Funk steht als Bogen darüber; das Licht läuft vom gewählten Gerät über den Rechner bis in den Arm.
// Wege und Anschlüsse stehen im HTML (tools/landing/stack.py).
import * as THREE from 'three';
import { farbe } from '../buehne.js';
import { Faden, kreis } from '../faden.js';
import { ladeModell } from '../modell.js';
import { Schirm } from '../schirm.js';
import { bauU, walze } from '../teile.js';
import { RUHIG, T, klemm, misch, nach, rad, sanft, stufe } from '../hilfe.js';
import { V, lage } from './helfer.js';
import { netz } from './sicher.js';

/** n Datei · X quer, Y nach vorn · r, h Sockel · m Maßstab · z Höhe des Ursprungs · d Neigung/Drehung in Grad */
const GERAETE = {
  2: { n: 'zedm', x: -0.36, y: 0.52, r: 0.092, h: 0.05, m: 1.15, d: [0, 0, 14] },
  3: {
    n: 'picam',
    x: -0.14,
    y: 0.64,
    r: 0.076,
    h: 0.035,
    m: 2.1,
    d: [-20, 0, 6],
    zwei: 0.036,
    ohne: /kabel|flach|band/
  },
  4: { n: 'pi', x: 0.08, y: 0.60, r: 0.086, h: 0.035, m: 1.25, d: [28, 0, -14] },
  7: { n: 'leap', x: 0.31, y: 0.60, r: 0.074, h: 0.035, m: 1.35, d: [22, 0, -10] },
  6: { n: 'tobii', x: 0.52, y: 0.46, r: 0.105, h: 0.05, m: 1.0, d: [0, 0, -18] },
  8: { n: 'pad', x: 0.68, y: 0.22, r: 0.105, h: 0.09, m: 1.0, d: [38, 0, -24] },
  10: { n: 'mikro', x: -0.56, y: 0.26, r: 0.075, h: 0.07, m: 0.8, d: [0, 0, 24] },
  5: { n: 'quest', x: -0.62, y: -0.10, r: 0.13, h: 0.15, m: 1.05, d: [0, 0, 26] },
  9: { n: 'panel', bild: 'touch', x: 0.60, y: -0.20, r: 0.15, h: 0.13, m: 1.05, d: [-18, 0, -20] },
  11: { n: 'pc', x: -0.30, y: -0.50, r: 0.24, h: 0.05, m: 0.95, d: [0, 0, 22] },
};
/** Modelle, die es auch in leichter Fassung gibt: hier stehen sie so klein im Bild, dass sie genügt */
const KLEIN = new Set(['zedm', 'leap', 'tobii', 'pad', 'mikro', 'quest', 'panel']);
const ROLLE = [
  ['xArm Lite 6 · sechs Gelenke', 'xArm Lite 6 · six joints'],
  ['Vakuumgreifer · hält und löst Teile', 'Vacuum gripper · holds and releases parts'],
  ['ZED Mini · Farbbild und Tiefe', 'ZED Mini · colour image and depth'],
  ['2 × Pi Camera V2 · Zusatzbilder', '2 × Pi Camera V2 · extra views'],
  ['Raspberry Pi · Host der Pi-Kameras', 'Raspberry Pi · host of the Pi cameras'],
  ['Meta Quest 3 · VR und AR', 'Meta Quest 3 · VR and AR'],
  ['Tobii Pro Glasses 3 · Blickrichtung', 'Tobii Pro Glasses 3 · gaze direction'],
  ['Leap Motion 2 · Handgesten', 'Leap Motion 2 · hand gestures'],
  ['Xbox Wireless Controller · Sticks und Tasten', 'Xbox Wireless Controller · sticks and buttons'],
  ['Touch-Display · UX\u00a0|\u2060\u00a0Compact Interface', 'Touch display · UX\u00a0|\u2060\u00a0Compact Interface'],
  ['Mikrofon · Sprachbefehle', 'Microphone · voice commands'],
  ['Dell Precision 3660 · ROS 2, KI, Oberflächen', 'Dell Precision 3660 · ROS 2, AI, interfaces']
];
const PC = 11, ARM = 0, SAUGER = 1, name = (i) => ROLLE[i].map((q) => q.split(' · ')[0]);
/** Die zehn Geräte auf ihren Sockeln → { L Geräte, x[i] Gerät mit Nummer i, bild(d, e) }; je Gerät sollK = 1: leuchtet */
async function geraete(A) {
  const G = new THREE.Group(), a = farbe('akzent'), grau = farbe('text'), box = new THREE.Box3(), bx = new THREE.Box3(), L = [], M = {};
  A.S.add(G);
  G.visible = false;
  const huelle = (n) => {
    box.makeEmpty();
    n.traverse((q) => { if (q.isMesh && q.visible && !q.userData.ohneBau) box.union(bx.setFromObject(q, true)); });
    return box;
  };
  await Promise.all(Object.entries(GERAETE).map(async ([i, o], j) => {
    const g = new THREE.Group(), b = bauU(0, 0.4, a), [x, y] = lage(o.x, o.y), t = new THREE.Group(), n = new THREE.Group();
    g.position.set(x, y, 0);
    G.add(g);
    g.add(netz(walze(o.r, o.h, 0.003, 96), 'grau', b), t);
    t.add(n);
    t.position.z = o.h;
    const m = await ladeModell(A.basis + 'geraete/' + o.n + (KLEIN.has(o.n) ? '_k' : ''), { bau: b });
    m.scale.setScalar(o.m);
    n.add(m);
    if (o.ohne) for (const q in m.teile) if (o.ohne.test(q)) m.teile[q].visible = false;
    if (o.zwei) {
      const m2 = m.clone();
      m.position.x = -o.zwei;
      m2.position.x = o.zwei;
      n.add(m2);
    }
    let sch = null;
    if (o.bild) {
      sch = await Schirm.lade(A, { mass: [0.217, 0.136], px: [1280, 800], bilder: { a: o.bild } });
      sch.m.position.set(0, -0.0022, 0);
      m.add(sch.m);
    }
    n.rotation.set(o.d[0] * rad, 0, 0);
    t.rotation.z = (43 + o.d[2]) * rad;
    g.updateWorldMatrix(true, true);
    huelle(n);
    n.position.z -= box.min.z - o.h - 0.001;
    g.updateWorldMatrix(true, true);
    huelle(n);
    const oben = box.max.z;
    b.uVon.value = -0.005;
    b.uBis.value = oben + 0.01;
    const f = new THREE.Color(), ri = new Faden(80, { farbe: f, breite: 2.4 });
    ri.setze(kreis(o.r - 0.006, o.h + 0.0008, 80));
    g.add(ri);
    const l = { i: +i, j, g, t, b, ri, f, sch, oben, o, x, y, k: 0, sollK: 0 };
    L.push(l);
    M[i] = l;
  }));
  return {
    L, x: M,
    bild(d, e) {
      G.visible = e > 0.01;
      if (!G.visible) return;
      for (const l of L) {
        const z = stufe(e, 0.08 + l.j * 0.028, 0.66 + l.j * 0.028);
        l.b.uBau.value = z;
        l.g.visible = z > 0.003;
        l.sch?.bild(d, stufe(e, 0.75, 1));
        l.k = nach(l.k, l.sollK, 5, d);
        l.f.copy(grau).lerp(a, l.k);
        l.ri.U.uK.value = stufe(z, 0.8, 1) * (0.28 + 0.95 * l.k);
      }
    }
  };
}
/** Klick auf ein Gerät, auf den Arm oder den Sauger */
const griffe = (A, k, D, klick) => {
  const v = new V();
  for (const l of D.L) A.griffe.neu({ kap: k, name: ROLLE[l.i], art: 'leer', mass: 96, ort: () => v.set(l.x, l.y, (l.o.h + l.oben) / 2), an: () => k.e > 0.9, klick: () => klick(l.i) });
  A.griffe.neu({ kap: k, name: ROLLE[ARM], art: 'leer', mass: 110, ort: () => v.set(0, 0, 0.12), an: () => k.e > 0.9, klick: () => klick(ARM) });
  A.griffe.neu({ kap: k, name: ROLLE[SAUGER], art: 'leer', mass: 70, ort: () => v.copy(A.arm.spitze).setZ(A.arm.spitze.z + 0.03), an: () => k.e > 0.9, klick: () => klick(SAUGER) });
};
const KABEL = [2, 10, 7, 9], FUNK = [5, 6, 4, 8], DICKE = 0.0036;
/** Weg auf dem Tisch: vom Sockel nach innen, im Bündel um den Arm, hinaus zum Rechner (Koordinaten x quer, y nach vorn) */
function kabelweg(von, rs, zu, rz, spur, aus) {
  const a0 = Math.atan2(von.y, von.x), a1 = Math.atan2(zu.y, zu.x) + aus, l0 = Math.hypot(von.x, von.y) - rs, l1 = Math.hypot(zu.x, zu.y) - rz, P = [];
  let da = a1 - a0;
  while (da > Math.PI) da -= Math.PI * 2;
  while (da < -Math.PI) da += Math.PI * 2;
  const n = Math.max(4, Math.ceil(Math.abs(da) / 0.22)), punkt = (r, a) => P.push(new V(...lage(Math.cos(a) * r, Math.sin(a) * r), DICKE));
  punkt(l0 + 0.012, a0); punkt(misch(l0, spur, 0.55), a0);
  for (let i = 0; i <= n; i++) punkt(spur, a0 + Math.sign(da) * 0.16 + (da - Math.sign(da) * 0.32) * i / n);
  punkt(misch(l1, spur, 0.5), a1); punkt(l1 + 0.012, a1);
  return new THREE.CatmullRomCurve3(P, false, 'centripetal');
}
export const hardware = {
  ohneKlein: true, quer: 1.3, ring: -0.6, dauer: 60,
  kamera: [{ c: [1.36, -1.50, 1.16], t: [0.06, -0.03, 0.09], f: 37.5, b: 0.003, hub: 0.05 }, { c: [1.52, -1.32, 1.10], t: [0.06, -0.02, 0.09], f: 37, b: 0.003 }],
  async bau(A, k) {
    const D = await geraete(A), ak = farbe('akzent'), F = A.F, g = new THREE.Group(), pc = D.x[PC], v = new V(), wege = {}, tasten = [...k.el.querySelectorAll('[data-tu=geraet]')], ketten = [...k.el.querySelectorAll('.ha-kette')], saetze = [...k.el.querySelectorAll('[data-fuer]')], b = bauU(-0.01, 0.02, ak);
    A.B.S.add(g);
    g.visible = false;
    const faden = (n, o = {}) => { const f = new Faden(n, { farbe: ak, breite: 5, schweif: 0.10, grundk: 0.8, ordnung: 12, ...o }); g.add(f); return f; };
    const kabel = (kurve, i) => {
      const P = kurve.getSpacedPoints(119).map((p) => p.clone().setZ(DICKE * 2 + 0.0012)), f = faden(120);
      g.add(netz(new THREE.TubeGeometry(kurve, 160, DICKE, 10), 'schale_schwarz', b, { r: 0.55 }));
      f.setze(P);
      wege[i] = f;
    };
    KABEL.forEach((i, j) => { const l = D.x[i]; kabel(kabelweg({ x: l.o.x, y: l.o.y }, l.o.r, { x: pc.o.x, y: pc.o.y }, pc.o.r, 0.225 + (j % 2 ? 0.013 : 0) + (j > 1 ? 0.013 : 0), [-0.16, -0.08, 0.10, 0.18][j]), i); });
    // Rechner → Arm: Netzwerkkabel, danach läuft das Licht am Arm hinauf
    const an = Math.atan2(pc.o.y, pc.o.x), l0 = Math.hypot(pc.o.x, pc.o.y) - pc.o.r;
    kabel(new THREE.CatmullRomCurve3([l0 + 0.012, l0 - 0.05, 0.19, 0.12, 0.075].map((r, j) => new V(...lage(Math.cos(an + [0, 0.02, 0.05, 0.03, 0][j]) * r, Math.sin(an + [0, 0.02, 0.05, 0.03, 0][j]) * r), DICKE))), 'arm');
    // Funk: gepunkteter Bogen von Gerät zu Rechner, am Gerät laufen Ringe
    const funk = (i, zu, hoch, o = {}) => { const l = D.x[i], z = D.x[zu], a = new V(l.x, l.y, l.oben + 0.02), e = new V(z.x, z.y, z.oben + 0.02), f = faden(60, { strich: o.strich ?? 0.02, breite: 3 }); f.setze(Array.from({ length: 60 }, (_, j) => { const s = j / 59, p = new V().lerpVectors(a, e, s); p.z += Math.sin(Math.PI * s) * hoch; return p; })); wege[o.id || i] = f; };
    FUNK.forEach((i, j) => funk(i, PC, 0.20 + 0.04 * j));
    funk(3, 4, 0.03, { id: 3, strich: 0 });
    const wellen = [0, 1, 2].map(() => faden(64, { breite: 2.2, grundk: 1 })), KR = kreis(1, 0, 64), arm = faden(9, { breite: 4, tief: false }), armP = Array.from({ length: 9 }, () => new V()), ringArm = faden(96), ringS = faden(64);
    ringArm.setze(kreis(0.115, 0.003, 96));
    const schild = [0, 1, 2].map((s) => {
      const x = A.schilder.neu({ kap: k, text: ['&nbsp;'], still: true, art: s ? '' : 'stark', seite: s ? 'r' : 'o', ort: () => x.wo, da: () => (x.soll ? stufe(k.e, 0.8, 1) : 0) });
      x.wo = new V(); x.t.removeAttribute('data-en');
      return x;
    });
    let i = 2, t = 0, hand = false, S = [], seite = 0, faehrt = false, zeigt = -1;
    const ziele = [[0.24, 0.18, 0.26], [0.10, 0.27, 0.30]].map((p) => new V(...p));
    const waehle = (n) => {
      i = n; t = 0; faehrt = false; zeigt = -1;
      // Abschnitte: [Faden, von Gerät, zu Gerät]
      S = JSON.parse(ketten.find((x) => +x.dataset.n === n).dataset.weg);
      tasten.forEach((x) => x.setAttribute('aria-pressed', String(+x.dataset.n === n)));
      ketten.forEach((x) => { x.hidden = +x.dataset.n !== n; });
      for (const x of saetze) x.hidden = +x.dataset.fuer !== n;
      A.schmutz = true;
    };
    griffe(A, k, D, (n) => { hand = true; waehle(n); });
    const FOLGE = [2, 5, 10, 8, 7, 6, 9, 3];
    return {
      fuehrt: true, gruppe: g, teile: {},
      tu: { geraet: (x) => { hand = true; waehle(+x.dataset.n); } },
      haelt: () => hand && !A.selbst(12),
      geschehen: (aus) => { const l = D.x[i]; return l && aus.set(l.x * 0.45, l.y * 0.45, 0.1); }, // Idle-Kamera: zwischen dem gewählten Gerät und dem Arm
      an() { F.tempo = 0.4; waehle(i); if (RUHIG || A.pause) t = 9; },
      aus() { g.visible = false; D.bild(9, 0); },
      bild({ e, dt, aktiv, t: zeit }) {
        const d = dt || 0.016, TAKT = 1.15;
        g.visible = e > 0.01;
        b.uBau.value = stufe(e, 0.55, 0.9);
        if (aktiv && e > 0.9) t += d;
        const lauf = Math.max(0, t - 0.5) / TAKT, st = Math.min(S.length, Math.floor(lauf)), rest = klemm(lauf - st), nr = [i, ...S.map((x) => x[1])];
        const da = new Set(nr.slice(0, st + 1));
        for (const l of D.L) { l.sollK = da.has(l.i) ? 1 : 0; }
        D.bild(d, e);
        if (!g.visible) return;
        for (const w in wege) wege[w].visible = false;
        arm.visible = false;
        S.forEach(([weg], j) => {
          const f = weg === 'sauger' ? arm : wege[weg];
          if (weg === 'sauger') {
            // am Arm entlang: Sockel, Gelenke, Spitze
            armP[0].set(0, 0, 0.02);
            for (let m = 0; m < 6; m++) armP[m + 1].setFromMatrixPosition(A.arm.M[m]);
            armP[7].copy(A.arm.spitze).setZ(A.arm.spitze.z + 0.03);
            armP[8].copy(A.arm.spitze);
            arm.setze(armP);
          }
          f.visible = j <= st && e > 0.9;
          const l = f.laenge, x = j < st ? l : l * sanft(rest);
          f.U.uBis.value = x;
          f.U.uK.value = 1;
          f.U.uKopf.value = j < st ? (RUHIG ? -1 : ((zeit * 0.7 - j * 0.35) % 1.3 + 1.3) % 1.3 * l) : x;
        });
        const funkt = FUNK.includes(i) || i === 3, q = D.x[i === 3 ? 4 : i];
        wellen.forEach((w, j) => {
          w.visible = funkt && e > 0.9 && (i !== 3 || st > 0);
          if (!w.visible) return;
          const s = RUHIG ? (j + 1) / 3.5 : (zeit * 0.45 + j / 3) % 1;
          w.setze(KR.map((p) => new V(q.x + p.x * (0.03 + s * 0.11), q.y + p.y * (0.03 + s * 0.11), q.oben + 0.02)));
          w.U.uK.value = (1 - s) * 0.9;
        });
        ringArm.visible = da.has(ARM) && e > 0.9;
        ringS.visible = da.has(SAUGER) && e > 0.9;
        if (ringS.visible) { const s = A.arm.spitze; ringS.setze(kreis(0.034, 0, 64, 0, Math.PI * 2, v.set(s.x, s.y, s.z + 0.012))); }
        if (zeigt !== st) {
          zeigt = st;
          [...ketten.find((x) => !x.hidden).children].forEach((x, j) => x.classList.toggle('da', j <= st));
          const l = D.x[i];
          const texte = T(0, 1), kette = ketten.find((x) => !x.hidden);
          schild[0].t.textContent = name(i)[texte];
          schild[0].soll = true;
          if (l) schild[0].wo.set(l.x, l.y, l.oben + 0.05); else schild[0].wo.set(...lage(0, 0.14), 0.03);
          S.slice(0, 2).forEach(([weg], j) => {
            const x = schild[j + 1], f = weg === 'sauger' ? arm : wege[weg], P = f.geometry.attributes.position, m = Math.floor(f.n * (f.n === 120 ? (weg === 'arm' ? 0.35 : 0.24) : 0.5)) * 2;
            x.t.textContent = kette.children[j].querySelector('.ha-art').textContent;
            x.seite = weg === 'arm' ? 'u' : 'r';
            if (weg === 'arm') x.wo.set(...lage(0.02, 0.113), 0.004); else x.wo.set(P.getX(m), P.getY(m), P.getZ(m) + 0.004);
          });
        }
        schild[1].soll = st >= 0 && S.length > 0 && S[0][0] !== 'sauger'; schild[2].soll = st >= 1 && S.length > 1 && S[1][0] !== 'sauger';
        if (!aktiv) return;
        const fertig = st >= S.length;
        if (fertig && !faehrt && nr.includes(ARM) && !RUHIG) {
          faehrt = true;
          seite = 1 - seite;
          F.fahre([{ p: ziele[seite].clone(), w: 0, tempo: 0.35 }]);
        } else if (!F.plan) F.folge(v.copy(ziele[seite]).add(new V(0, 0, 0.006 * Math.sin(zeit))), 0);
        if (!RUHIG && !A.pause && t > 0.5 + S.length * TAKT + 2.6 && (!hand || A.selbst(12))) { hand = false; waehle(FOLGE[(FOLGE.indexOf(i) + 1) % FOLGE.length]); }
      }
    };
  }
};

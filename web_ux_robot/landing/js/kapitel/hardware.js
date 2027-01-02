// Hardware-Stack (User 2026-12-31, Hard:B): Alle Geräte liegen im rechten Winkel in einer Einlage auf dem Tisch, jedes in seiner flachen Aussparung mit Namen. Kabel liegen auf der Einlage, Funk steht als Bogen darüber;
// das Licht läuft vom gewählten Gerät über Router und Rechner bis in den Arm. Wege und Anschlüsse stehen im HTML (tools/landing/stack.py).
import * as THREE from 'three';
import { farbe } from '../buehne.js';
import { Faden, kreis } from '../faden.js';
import { ladeModell } from '../modell.js';
import { Schirm } from '../schirm.js';
import { bauU, rund, walze } from '../teile.js';
import { RUHIG, T, beiSprache, klemm, misch, nach, rad, sanft, stufe } from '../hilfe.js';
import { V, lage } from './helfer.js';
import { aufdruck, flaeche, schrift } from './aufdruck.js';
import { netz } from './sicher.js';

/** Einlage (m): Breite, Tiefe, Oberkante, Boden der Aussparung. Die Geräte sind nur wenig versenkt (User 2026-12-31) */
const EINLAGE = { b: 1.46, t: 1.22, oben: 0.015, boden: 0.005, ecke: 0.05, arm: 0.118, luft: 0.011 };
/** n Datei · x quer, y nach vorn · r Abstand von der Mitte, an dem das Kabel beginnt · m Maßstab · d Neigung um X, Y in Grad · nx Name um so viel nach rechts, wo Kabel liegen */
const GERAETE = {
  2: { n: 'zedm', x: -0.56, y: 0.45, r: 0.060, m: 1.6, d: [0, 0] },
  3: { n: 'picam', x: -0.285, y: 0.45, r: 0.06, m: 3.1, d: [-90, 0], zwei: 0.05, ohne: /kabel|flach|band/ },
  4: { n: 'pi', x: -0.02, y: 0.45, r: 0.07, m: 1.75, d: [0, 0] },
  7: { n: 'leap', x: 0.235, y: 0.46, r: 0.048, m: 1.75, d: [0, 0] },
  6: { n: 'tobii', x: 0.53, y: 0.47, r: 0.09, m: 1.1, d: [0, 0] },
  8: { n: 'pad', x: 0.57, y: 0.12, r: 0.10, m: 1.25, d: [12, 0] },
  12: { n: 'ml2', x: 0.315, y: 0.13, r: 0.10, m: 1.05, d: [0, 0] },
  10: { n: 'mikro', x: -0.35, y: 0.14, r: 0.070, m: 1, d: [0, 0], nx: -0.025 },
  5: { n: 'quest', x: -0.55, y: 0.14, r: 0.12, m: 1.2, d: [0, 0] },
  9: { n: 'panel', bild: 'touch', x: 0.56, y: -0.27, r: 0.12, m: 1.2, d: [-24, 0] },
  13: { x: 0.28, y: -0.45, r: 0.10, m: 0.9, d: [0, 0], nx: 0.04 }, // Router: eigenes schlichtes Modell ohne Marke (User 2026-12-31)
  11: { n: 'pc', x: -0.44, y: -0.29, r: 0.20, m: 0.9, d: [0, 90], nx: -0.02 },
};
/** Modelle, die es auch in leichter Fassung gibt: hier stehen sie so klein im Bild, dass sie genügt */
const KLEIN = new Set(['zedm', 'leap', 'tobii', 'pad', 'mikro', 'quest', 'panel', 'ml2']);
const ROLLE = [
  ['xArm Lite 6 · sechs Gelenke', 'xArm Lite 6 · six joints'],
  ['Vakuumgreifer · hält und löst Teile', 'Vacuum gripper · holds and releases parts'],
  ['ZED Mini · Farbbild und Tiefe', 'ZED Mini · colour image and depth'],
  ['2 × Pi Camera V2 · Zusatzbilder', '2 × Pi Camera V2 · extra views'],
  ['Raspberry Pi · Host der Pi-Kameras', 'Raspberry Pi · host of the Pi cameras'],
  ['Meta Quest 3 · VR und AR', 'Meta Quest 3 · VR and AR'],
  ['Tobii Pro Glasses 3 · Blickrichtung', 'Tobii Pro Glasses 3 · gaze direction'],
  ['Leap Motion 2 · Handgesten', 'Leap Motion 2 · hand gestures'],
  ['Xbox Elite Series 2 · Stick, Trigger, Tasten', 'Xbox Elite Series 2 · stick, triggers, buttons'],
  ['Touch-Display · UX\u00a0|\u2060\u00a0Compact Interface', 'Touch display · UX\u00a0|\u2060\u00a0Compact Interface'],
  ['Mikrofon · Sprachbefehle', 'Microphone · voice commands'],
  ['Dell Precision 3660 · ROS 2, KI, Oberflächen', 'Dell Precision 3660 · ROS 2, AI, interfaces'],
  ['Magic Leap 2 · Mixed Reality', 'Magic Leap 2 · mixed reality'],
  ['WLAN-Router · Funk zum Rechner', 'Wi-Fi router · radio link to the computer']
];
const PC = 11, ARM = 0, SAUGER = 1, name = (i) => ROLLE[i].map((q) => q.split(' · ')[0]);
/** kurze Namen für den Aufdruck, wo der volle zu lang ist */
const KURZ = { 6: 'Tobii Glasses 3', 8: 'Xbox Controller', 11: 'Dell Precision' };
const ecken = (s, cx, cy, w, h, r) => {
  const x = cx - w / 2, y = cy - h / 2;
  s.moveTo(x + r, y);
  for (const [a, b, q] of [[x + w - r, y + r, -1], [x + w - r, y + h - r, 0], [x + r, y + h - r, 1], [x + r, y + r, 2]]) s.absarc(a, b, r, q * Math.PI / 2, (q + 1) * Math.PI / 2, false);
  s.closePath();
  return s;
};
/** Router: flaches Gehäuse, drei Antennen, vier Lämpchen */
function router(bau) {
  const g = new THREE.Group(), b = 0.21, t = 0.13;
  g.add(netz(rund(b, t, 0.030, 0.010, 5), 'weiss', bau, { r: 0.45 }));
  for (const x of [-0.38, 0, 0.38]) {
    const fuss = netz(walze(0.0075, 0.016, 0.002, 24), 'schale_schwarz', bau), a = netz(walze(0.0052, 0.135, 0.0025, 24), 'schale_schwarz', bau);
    fuss.position.set(x * b, t * 0.42, 0.026);
    a.position.set(x * b, t * 0.42, 0.038);
    a.rotation.y = x * 0.35;
    g.add(fuss, a);
  }
  for (let i = 0; i < 4; i++) {
    const l = netz(walze(0.0022, 0.0012, 0.0004, 16), 'led', bau);
    l.position.set((i - 1.5) * 0.014, -t * 0.30, 0.0298);
    g.add(l);
  }
  return g;
}
/** Einlage und Geräte → { L Geräte, x[i] Gerät mit Nummer i, bild(d, e) }; je Gerät sollK = 1: Aussparung leuchtet */
async function geraete(A) {
  const G = new THREE.Group(), E = new THREE.Group(), a = farbe('akzent'), box = new THREE.Box3(), bx = new THREE.Box3(), L = [], M = {}, { b: BR, t: TI, oben: OB, boden: BO, luft } = EINLAGE;
  A.S.add(G);
  G.visible = false;
  await schrift();
  const huelle = (n) => {
    box.makeEmpty();
    n.traverse((q) => { if (q.isMesh && q.visible && !q.userData.ohneBau) box.union(bx.setFromObject(q, true)); });
    return box;
  };
  await Promise.all(Object.entries(GERAETE).map(async ([i, o], j) => {
    const g = new THREE.Group(), b = bauU(0, 0.4, a), [x, y] = lage(o.x, o.y), n = new THREE.Group();
    g.position.set(x, y, 0);
    G.add(g);
    g.add(n);
    const m = o.n ? await ladeModell(A.basis + 'geraete/' + o.n + (KLEIN.has(o.n) ? '_k' : ''), { bau: b }) : router(b);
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
    n.rotation.set(o.d[0] * rad, o.d[1] * rad, 0);
    g.updateWorldMatrix(true, true);
    huelle(n); // noch ungedreht: So passt die Aussparung genau zum Gerät
    n.position.z = BO + 0.001 - box.min.z;
    const l = { i: +i, j, g, b, sch, o, x, y, k: 0, sollK: 0, oben: box.max.z + n.position.z, w: box.max.x - box.min.x + 2 * luft, h: box.max.y - box.min.y + 2 * luft, cx: o.x + (box.min.x + box.max.x) / 2 - x, cy: -o.y + (box.min.y + box.max.y) / 2 - y };
    g.rotation.z = 43 * rad;
    b.uVon.value = -0.005;
    b.uBis.value = l.oben + 0.01;
    L.push(l);
    M[i] = l;
  }));
  // Einlage: oben hell mit Aussparungen, darunter eine grüne Schicht, die in jeder Aussparung zu sehen ist
  const deck = ecken(new THREE.Shape(), 0, 0, BR, TI, EINLAGE.ecke), grund = ecken(new THREE.Shape(), 0, 0, BR + 0.02, TI + 0.02, EINLAGE.ecke + 0.01), be = bauU(-0.01, OB + 0.01, a);
  for (const s of [deck, grund]) s.holes.push(new THREE.Path().absarc(0, 0, EINLAGE.arm, 0, Math.PI * 2, true));
  for (const l of L) {
    const r = Math.min(0.016, l.w / 3, l.h / 3), rand = new Faden(5, { farbe: a, breite: 3 });
    deck.holes.push(ecken(new THREE.Path(), l.cx, l.cy, l.w, l.h, r));
    l.licht = flaeche(new THREE.ShapeGeometry(ecken(new THREE.Shape(), l.cx, l.cy, l.w, l.h, r)), 1, { color: a });
    l.licht.position.z = BO + 0.0006;
    rand.setze([[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([p, q]) => new V(l.cx + p * (l.w / 2 + 0.003), l.cy + q * (l.h / 2 + 0.003), OB + 0.0008)));
    l.rand = rand;
    l.name = flaeche(new THREE.PlaneGeometry(0.228, 0.038), 4);
    l.name.position.set(l.cx + (l.o.nx || 0), l.cy - l.h / 2 - 0.026, OB + 0.0008);
    E.add(l.licht, rand, l.name);
  }
  const platte = (s, h, c, z = 0) => {
    const g = new THREE.ExtrudeGeometry(s, { depth: h - 0.002, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelOffset: -0.001, bevelSegments: 2, curveSegments: 20 }), m = netz(g, 'schaum', be, { c, sp: 0.2 });
    m.position.z = z + 0.001;
    E.add(m);
  };
  platte(grund, BO, [0.012, 0.17, 0.145]);
  platte(deck, OB - BO, [0.36, 0.375, 0.385], BO);
  E.rotation.z = 43 * rad;
  G.add(E);
  beiSprache(() => {
    for (const l of L) {
      const m = l.name.material, alt = m.map;
      m.map = aufdruck({ text: KURZ[l.i] || name(l.i)[T(0, 1)], px: A.handy ? 64 : 128, breit: 6 });
      if (!alt) m.needsUpdate = true;
      alt?.dispose();
    }
  });
  const schwarz = new THREE.Color('#101b1b'), tief = new THREE.Color('#04564a');
  return {
    L, x: M,
    bild(d, e) {
      G.visible = e > 0.01;
      if (!G.visible) return;
      be.uBau.value = stufe(e, 0, 0.45);
      for (const l of L) {
        const z = stufe(e, 0.12 + l.j * 0.026, 0.66 + l.j * 0.026), da = stufe(e, 0.6, 1);
        l.b.uBau.value = z;
        l.g.visible = z > 0.003;
        l.sch?.bild(d, stufe(e, 0.75, 1));
        l.k = nach(l.k, l.sollK, 5, d);
        l.licht.material.opacity = l.k * 0.8 * da;
        l.rand.U.uK.value = l.k * da;
        l.name.material.opacity = da;
        l.name.material.color.copy(schwarz).lerp(tief, l.k);
      }
    }
  };
}
/** Klick auf ein Gerät, auf den Arm oder den Sauger */
const griffe = (A, k, D, klick) => {
  const v = new V();
  for (const l of D.L) A.griffe.neu({ kap: k, name: ROLLE[l.i], art: 'leer', mass: 96, ort: () => v.set(l.x, l.y, l.oben / 2), an: () => k.e > 0.9, klick: () => klick(l.i) });
  A.griffe.neu({ kap: k, name: ROLLE[ARM], art: 'leer', mass: 110, ort: () => v.set(0, 0, 0.12), an: () => k.e > 0.9, klick: () => klick(ARM) });
  A.griffe.neu({ kap: k, name: ROLLE[SAUGER], art: 'leer', mass: 70, ort: () => v.copy(A.arm.spitze).setZ(A.arm.spitze.z + 0.03), an: () => k.e > 0.9, klick: () => klick(SAUGER) });
};
const KABEL = [2, 10, 7, 9, 13], FUNK = { 5: 13, 4: 13, 12: 13, 6: 11, 8: 11 }, DICKE = 0.0036, AUF = EINLAGE.oben + DICKE; // Funk: Quest, Magic Leap und Raspberry Pi über den Router, die Tobii-Brille hat ihr eigenes WLAN (docs/operate_setup_guide.html)
/** Weg auf der Einlage: vom Gerät nach innen, im Bündel um den Arm, hinaus zum Rechner (Koordinaten x quer, y nach vorn) */
function kabelweg(von, rs, zu, rz, spur, aus) {
  const a0 = Math.atan2(von.y, von.x), a1 = Math.atan2(zu.y, zu.x) + aus, l0 = Math.hypot(von.x, von.y) - rs, l1 = Math.hypot(zu.x, zu.y) - rz, P = [];
  let da = a1 - a0;
  while (da > Math.PI) da -= Math.PI * 2;
  while (da < -Math.PI) da += Math.PI * 2;
  const weich = Math.sign(da) * Math.min(0.34, Math.abs(da) / 3), n = Math.max(4, Math.ceil(Math.abs(da) / 0.22)), punkt = (r, a) => P.push(new V(...lage(Math.cos(a) * r, Math.sin(a) * r), AUF));
  punkt(l0 + 0.012, a0); punkt(misch(l0, spur, 0.55), a0);
  for (let i = 0; i <= n; i++) punkt(spur, a0 + weich + (da - weich - Math.sign(da) * 0.16) * i / n);
  punkt(misch(l1, spur, 0.5), a1); punkt(l1 + 0.012, a1);
  return new THREE.CatmullRomCurve3(P, false, 'centripetal');
}
export const hardware = {
  ohneKlein: true, quer: 1.3, ring: -0.6, dauer: 60,
  kamera: [{ c: [1.02, -1.14, 1.74], t: [0.04, -0.04, 0.02], f: 37.5, b: 0.001, hub: 0.04 }, { c: [1.13, -1.03, 1.70], t: [0.04, -0.04, 0.02], f: 37, b: 0.001 }],
  async bau(A, k) {
    const D = await geraete(A), ak = farbe('akzent'), F = A.F, g = new THREE.Group(), pc = D.x[PC], v = new V(), wege = {}, tasten = [...k.el.querySelectorAll('[data-tu=geraet]')], ketten = [...k.el.querySelectorAll('.ha-kette')], saetze = [...k.el.querySelectorAll('[data-fuer]')], b = bauU(-0.01, 0.02, ak);
    A.B.S.add(g);
    g.visible = false;
    const faden = (n, o = {}) => { const f = new Faden(n, { farbe: ak, breite: 5, schweif: 0.10, grundk: 0.8, ordnung: 12, ...o }); g.add(f); return f; };
    const kabel = (kurve, i) => {
      const P = kurve.getSpacedPoints(119).map((p) => p.clone().setZ(AUF + DICKE + 0.0012)), f = faden(120);
      g.add(netz(new THREE.TubeGeometry(kurve, 160, DICKE, 10), 'schale_schwarz', b, { r: 0.55 }));
      f.setze(P);
      wege[i] = f;
    };
    KABEL.forEach((i, j) => { const l = D.x[i]; kabel(kabelweg({ x: l.o.x, y: l.o.y }, l.o.r, { x: pc.o.x, y: pc.o.y }, pc.o.r, 0.225 + (j % 2 ? 0.013 : 0) + (j > 1 ? 0.013 : 0), [-0.16, -0.08, 0.10, 0.18, 0.26][j]), i); });
    // Rechner → Arm: Netzwerkkabel, danach läuft das Licht am Arm hinauf
    const an = Math.atan2(pc.o.y, pc.o.x), l0 = Math.hypot(pc.o.x, pc.o.y) - pc.o.r;
    kabel(new THREE.CatmullRomCurve3([l0 + 0.012, l0 - 0.05, 0.19, 0.12, 0.075].map((r, j) => new V(...lage(Math.cos(an + [0, 0.02, 0.05, 0.03, 0][j]) * r, Math.sin(an + [0, 0.02, 0.05, 0.03, 0][j]) * r), AUF))), 'arm');
    // Funk: gepunkteter Bogen von Gerät zu Rechner, am Gerät laufen Ringe
    const funk = (i, zu, hoch, o = {}) => { const l = D.x[i], z = D.x[zu], a = new V(l.x, l.y, l.oben + 0.02), e = new V(z.x, z.y, z.oben + 0.02), f = faden(60, { strich: o.strich ?? 0.02, breite: 3 }); f.setze(Array.from({ length: 60 }, (_, j) => { const s = j / 59, p = new V().lerpVectors(a, e, s); p.z += Math.sin(Math.PI * s) * hoch; return p; })); wege[o.id || i] = f; };
    Object.entries(FUNK).forEach(([i, zu], j) => funk(+i, zu, 0.12 + 0.03 * j));
    funk(3, 4, 0.03, { id: 3, strich: 0 });
    const wellen = [0, 1, 2].map(() => faden(64, { breite: 2.2, grundk: 1 })), KR = kreis(1, 0, 64), arm = faden(9, { breite: 4, tief: false }), armP = Array.from({ length: 9 }, () => new V()), ringArm = faden(96), ringS = faden(64);
    ringArm.setze(kreis(0.115, 0.003, 96));
    const schild = [0, 1, 2, 3].map((s) => {
      const x = A.schilder.neu({ kap: k, text: ['&nbsp;'], still: true, art: s ? '' : 'stark', seite: s ? 'r' : 'o', ort: () => x.wo, da: () => (x.soll ? stufe(k.e, 0.8, 1) : 0) });
      x.wo = new V(); x.t.removeAttribute('data-en');
      return x;
    });
    let i = 2, t = 0, hand = false, S = [], seite = 0, faehrt = false, zeigt = -1;
    const ziele = [[0.12, 0.22, 0.30], [-0.10, 0.23, 0.27]].map(([x, y, z]) => new V(...lage(x, y), z)); // nach vorn: So bleiben die Geräte hinter dem Arm frei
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
    const FOLGE = [2, 5, 10, 8, 12, 7, 6, 9, 3];
    return {
      fuehrt: true, gruppe: g, teile: {}, einlage: D,
      tu: { geraet: (x) => { hand = true; waehle(+x.dataset.n); } },
      haelt: () => hand && !A.selbst(12),
      geschehen: (aus) => { const l = D.x[i]; return l && aus.set(l.x * 0.16, l.y * 0.16, 0.05); }, // Idle-Kamera: nur ein Stück zum gewählten Gerät, sonst läge der Koffer unter dem Text
      an() { F.tempo = 0.4; waehle(i); if (RUHIG || A.pause) t = 9; },
      aus() { g.visible = false; D.bild(9, 0); },
      bild({ e, dt, aktiv, t: zeit }) {
        const d = dt || 0.016, TAKT = 1;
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
        const funkt = i in FUNK || i === 3, q = D.x[i === 3 ? 4 : i];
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
          if (l) schild[0].wo.set(...lage(l.cx, -l.cy - l.h / 2), l.oben + 0.01) /* Hinterkante: So verdeckt das Schild auch flache Geräte nicht */; else schild[0].wo.set(...lage(0, 0.14), 0.03);
          S.slice(0, 3).forEach(([weg], j) => {
            const x = schild[j + 1], f = weg === 'sauger' ? arm : wege[weg], P = f.geometry.attributes.position, m = Math.floor(f.n * (f.n === 120 ? (weg === 'arm' ? 0.35 : 0.24) : 0.5)) * 2;
            x.t.textContent = kette.children[j].querySelector('.ha-art').textContent;
            x.seite = weg === 'arm' ? 'u' : 'r';
            if (weg === 'arm') x.wo.set(...lage(0.02, 0.125), AUF); else x.wo.set(P.getX(m), P.getY(m), P.getZ(m) + 0.004);
          });
        }
        schild.slice(1).forEach((x, j) => { x.soll = st >= j && S.length > j && S[j][0] !== 'sauger'; });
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

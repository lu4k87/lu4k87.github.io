// Docker: fünf einzelne Installationen wandern in einen Container, danach fährt der Digital Twin daraus hervor (User 2026-12-29, Vergl:C)
import * as THREE from 'three';
import { farbe } from '../buehne.js';
import { Faden } from '../faden.js';
import { RUHIG, T, beiSprache, klemm, nach, rad, sanft, stufe } from '../hilfe.js';
import { bauU, rund, walze } from '../teile.js';
import { geist } from './grund.js';
import { V } from './helfer.js';
import { druckbild } from './platte3d.js';
import { netz } from './sicher.js';

const S2 = Math.SQRT1_2, BLECH = { c: [0.030, 0.120, 0.420], r: 0.46, sp: 0.6 }, RAHMEN = { c: [0.018, 0.070, 0.260], r: 0.42 };
/** Ort auf dem Tisch: d zur Kamera hin, q nach rechts, in m */
const vorn = (d, q, z = 0) => new V(S2 * (d + q), S2 * (q - d), z);
const TEILE = [['ubuntu', 'Ubuntu'], ['ros', 'ROS 2'], ['bahn', 'MoveIt 2'], ['python', 'Python'], ['bausteine', 'ROS-Pakete', 'ROS packages']]; // Zeichen, Name, englischer Name (sonst Eigenname)

function wellblech(b, h, welle, tief) {
  const n = Math.max(2, Math.round(b / welle)), w = b / n, s = new THREE.Shape(), O = [], d = tief * 0.35;
  for (let i = 0; i < n; i++) {
    const x = -b / 2 + i * w;
    O.push([x, 0], [x + w * 0.30, 0], [x + w * 0.42, tief], [x + w * 0.88, tief]);
  }
  O.push([b / 2, 0]);
  O.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y));
  for (const [x, y] of [...O].reverse()) s.lineTo(x, y - d);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
}
/** Seecontainer mit Deckel, Aufdruck vorn (−y); auf(k) klappt den Deckel nach hinten, licht(k) = Helligkeit des Aufdrucks */
function container(l, t, h) {
  const g = new THREE.Group(), u = bauU(-9, 9, farbe('twin')), dick = h * 0.072, x = l / 2 - dick / 2, y = t / 2 - dick / 2;
  u.uBau.value = 1.2;
  const teil = (geo, o, px, py, pz, w = 0) => { const m = netz(geo, 'schale_schwarz', u, o); m.position.set(px, py, pz); m.rotation.z = w; g.add(m); return m; }, r = (a, b, c) => rund(a, b, c, Math.min(a, b, c) * 0.18, 2);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) teil(r(dick, dick, h), RAHMEN, sx * x, sy * y, 0);
  for (const z of [0, h - dick]) {
    for (const sy of [-1, 1]) teil(r(l, dick, dick), RAHMEN, 0, sy * y, z);
    for (const sx of [-1, 1]) teil(r(dick, t, dick), RAHMEN, sx * x, 0, z);
  }
  const wand = (b) => wellblech(b - dick * 2, h - dick * 2, h * 0.2, dick * 0.55);
  teil(wand(l), BLECH, 0, y, dick);
  teil(wand(l), BLECH, 0, -y, dick, Math.PI);
  teil(wand(t), BLECH, -x, 0, dick, Math.PI / 2);
  teil(wand(t), BLECH, x, 0, dick, -Math.PI / 2);
  const deckel = new THREE.Group(), blech = netz(rund(l - 0.004, t - 0.004, h * 0.035, 0.002), 'schale_schwarz', u, BLECH);
  blech.position.y = -t / 2;
  deckel.position.set(0, t / 2, h);
  deckel.add(blech);
  const b = Math.min(l * 0.78, h * 2.0), d = new THREE.Mesh(new THREE.PlaneGeometry(b, b * 0.32).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: druckbild(b, b * 0.32, { z: 'docker', name: 'UX Robot', grund: 'rgba(0,0,0,0)', farbe: '#fff', quer: true, px: 1024 }), transparent: true, depthWrite: false, toneMapped: false }));
  d.position.set(0, -t / 2 - dick * 0.45, h / 2);
  d.renderOrder = 3;
  d.userData.ohneBau = true;
  g.add(deckel, d);
  return { g, auf: (k) => { deckel.rotation.x = -sanft(klemm(k)) * 262 * rad; }, licht: (k) => d.material.color.setScalar(k) };
}
/** Baustein: heller Block mit Zeichen und Name auf der Vorderseite */
function baustein([z, de, en = de], b = 0.150, h = 0.128, t = 0.115) {
  const g = new THREE.Group(), u = bauU(-9, 9, farbe('akzent')), k = netz(rund(b, t, h, 0.009, 4), 'alu', u, { c: [0.62, 0.65, 0.67], r: 0.5 }),
    m = new THREE.Mesh(new THREE.PlaneGeometry(b * 0.88, h * 0.86).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ toneMapped: false })),
    drucke = () => { m.material.map?.dispose(); m.material.map = druckbild(b * 0.88, h * 0.86, { z, name: T(de, en), grund: '#11191d', farbe: '#2ee6c8', schrift: '#fff', px: 512, luft: 0.08 }); };
  if (en === de) drucke(); else beiSprache(drucke);
  u.uBau.value = 1.2;
  m.position.set(0, -t / 2 - 0.0008, h / 2);
  m.userData.ohneBau = true;
  g.add(k, m);
  return { g, h, b, licht: (x) => m.material.color.setScalar(x) };
}
const gruppe = (A, ort) => {
  const g = new THREE.Group();
  g.position.copy(ort);
  g.rotation.z = Math.PI / 4;
  A.B.S.add(g);
  return g;
};
const schild = (A, k, text, ort, seite, da = () => 1, art) => A.schilder.neu({ kap: k, text, still: true, seite, art, ort, da: () => stufe(k.e, 0.85, 1) * da() });

async function packen(A, k) {
  const G = await geist(A, farbe('twin')), ORT = vorn(0.02, 0.36), cw = gruppe(A, ORT), C = container(0.62, 0.40, 0.235), buehne = netz(walze(0.115, 0.016, 0.003, 72), 'alu_dunkel', null), alle = new THREE.Group();
  cw.add(C.g, buehne);
  A.B.S.add(G, alle);
  // Startplätze: zwei Reihen links; am leeren Platz bleibt der Umriss
  const PL = [[-0.17, -0.62], [-0.17, -0.40], [-0.17, -0.18], [0.26, -0.55], [0.26, -0.31]], B5 = TEILE.map((t, i) => {
    const b = baustein(t, 0.176, 0.150, 0.125), o = vorn(...PL[i], 0.002), g = gruppe(A, o), r = new Faden(5, { farbe: farbe('text'), breite: 2, strich: 0.018, grundk: 0.6 }), x = 0.09, y = 0.064;
    r.setze([[-x, -y], [x, -y], [x, y], [-x, y], [-x, -y]].map(([a, c]) => new V(a, c, 0.001).applyAxisAngle(new V(0, 0, 1), Math.PI / 4).add(o)));
    alle.add(r);
    g.add(b.g);
    return { ...b, w: g, o, r, k: 0 };
  });
  const taste = k.el.querySelector('[data-tu="packe"]'), zeilen = [...k.el.querySelectorAll('.dk-fuenf li')], stand = k.el.querySelector('.dk-stand'), fort = k.el.querySelector('.fort');
  let uhr = 0, drin = false, hand = false, zeit = 9, auf = 0, hoch = 0, n = -1;
  schild(A, k, ['Ein Container für alles', 'One container for everything'], () => ORT.clone().add(vorn(0.25, 0)), 'u', () => (drin && hoch > 0.8 ? 1 : 0), 'stark');
  schild(A, k, ['Fünf einzelne Installationen', 'Five separate installations'], () => vorn(0.36, -0.43, 0), 'u', () => (drin ? 0 : 1), 'stark');
  const setz = (an) => { drin = an; zeit = 0; };
  const p = new V();
  return {
    G, W: [cw, alle, ...B5.map((b) => b.w)], los: () => { uhr = 0; hand = false; setz(false); },
    tu: { packe: () => { hand = true; setz(!drin); } },
    bild(d, e, an) {
      if (an) { uhr += d; zeit += d; }
      if (!hand && !drin && (uhr > 2.2 || RUHIG)) setz(true);
      let alleDrin = 0;
      B5.forEach((b, i) => {
        const t0 = drin ? 0.7 + i * 0.55 : 0.9 + (4 - i) * 0.35, soll = RUHIG || zeit > t0 ? (drin ? 1 : 0) : b.k > 0.5 ? 1 : 0;
        b.k += klemm(soll - b.k, -d / 0.95, d / 0.95);
        if (RUHIG) b.k = soll;
        const x = sanft(klemm(b.k));
        p.lerpVectors(b.o, ORT, x);
        p.z = 0.002 + Math.sin(Math.PI * x) * 0.36 + x * 0.03;
        b.w.position.copy(p);
        b.w.scale.setScalar(1 - 0.35 * x);
        b.w.visible = e > 0.35 && b.k < 0.985; // bild() läuft auch in fremden Kapiteln
        b.r.U.uK.value = stufe(b.k, 0.05, 0.4) * stufe(e, 0.8, 1);
        if (b.k > 0.97) alleDrin++;
        zeilen[i].classList.toggle('drin', b.k > 0.6);
      });
      if (alleDrin !== n || stand.dataset.l !== document.documentElement.lang) {
        n = alleDrin;
        fort.style.setProperty('--n', n);
        stand.dataset.l = document.documentElement.lang;
        stand.textContent = T(`${n} von 5 im Container`, `${n} of 5 in the container`);
      }
      taste.querySelector('span').textContent = drin ? T('Wieder auspacken', 'Unpack again') : T('In den Container packen', 'Pack into the container');
      auf = nach(auf, drin || alleDrin ? 1 : 0, RUHIG ? 60 : 2.6, d);
      C.auf(auf * 1.03);
      hoch = nach(hoch, drin && alleDrin === 5 ? 1 : 0, RUHIG ? 60 : 1.7, d);
      buehne.position.z = 0.004 + sanft(hoch) * 0.180;
      G.position.copy(ORT).setZ(buehne.position.z + 0.016);
      G.stoff.uniforms.uK.value = stufe(hoch, 0.15, 0.9) * stufe(e, 0.5, 1);
      return hoch > 0.95;
    }
  };
}

const K = { c: [1.42, -1.50, 1.05], t: [0.03, -0.03, 0.20], f: 34 };
const RUNDE = [vorn(0.27, -0.12, 0.17), vorn(0.24, 0.13, 0.27), vorn(0.30, 0.04, 0.15), vorn(0.22, -0.17, 0.30)];
export const docker = {
  ohneKlein: true,
  quer: 1.5,
  schmal: 1.32,
  ring: -0.6,
  dauer: 30,
  kamera: [{ ...K, b: 0.002, hub: 0.03 }, { ...K, c: [K.c[0] + 0.05, K.c[1] + 0.05, K.c[2] - 0.03], b: 0.002 }],
  async bau(A, k) {
    await document.fonts.load('500 40px "Geist"').catch(() => {});
    const X = await packen(A, k);
    let nr = 0;
    X.G.stoff.uniforms.uK.value = 0;
    return {
      fuehrt: true,
      teile: {},
      gruppen: X.W,
      tu: X.tu,
      an: () => X.los(),
      aus: () => { A.armWeg = false; },
      bild({ e, dt, aktiv }) {
        if (aktiv && e > 0.3) A.armWeg = true; // hier fährt nur der simulierte Arm aus dem Container
        for (const w of X.W) w.visible = e > 0.35;
        const laeuft = X.bild(dt || 0, e, aktiv && e > 0.9);
        X.G.visible = e > 0.35 && X.G.stoff.uniforms.uK.value > 0.01;
        X.G.stelle(A.F.q);
        if (aktiv && laeuft && !A.F.plan && !A.pause) A.F.fahre([{ p: RUNDE[nr++ % RUNDE.length], w: 0, tempo: 0.2 }, { warte: 0.7 }]);
      }
    };
  }
};

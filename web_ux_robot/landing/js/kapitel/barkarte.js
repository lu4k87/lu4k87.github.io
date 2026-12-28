// Bar: Rezepte, Farben und das Tablet auf dem Tresen. Rezepte und Flaschen wie src/control/vla_bridge/vla_bridge/cocktail.py, Farben wie cocktail_tablet/web/glass.js
import * as THREE from 'three';
import { Schirm } from '../schirm.js';
import { rund, walze } from '../teile.js';
import { machStoff } from '../stoffe.js';
import { klemm, istEn, nochmal } from '../hilfe.js';
export const REZEPT = [
  ['negroni', 'Negroni', [[1, 2], [8, 2], [10, 2]]],
  ['black_russian', 'Black Russian', [[2, 4], [13, 2]]],
  ['manhattan', 'Manhattan', [[6, 4], [10, 2]]],
  ['pina_colada', 'Piña Colada', [[3, 4], [4, 6], [5, 2]]],
  ['san_francisco', 'San Francisco', [[7, 4], [4, 4], [11, 2], [14, 2]]],
  ['sex_on_the_beach', 'Sex on the Beach', [[2, 4], [15, 2], [9, 4], [7, 2]]]
].map(([id, name, zutaten]) => ({ id, name, zutaten }));
/** je Flasche: Farbe, Art (0 klar · 1 durchscheinend · 2 trüb · 3 deckend), Stärke */
const OPT = [['#ffffff', 0], ['#ffffff', 0], ['#ffffff', 0], ['#f2cf55', 2], ['#f6f0e2', 3], ['#c06a24', 1], ['#f59a1c', 2], ['#cf1d1f', 1], ['#a5122c', 1], ['#7a2418', 1], ['#eee3a0', 2], ['#ffffff', 0], ['#3a1206', 1, 2.2], ['#b50f2a', 1], ['#f0a35a', 1], ['#1c7ad4', 1]],
  ABS = [0, 1, 0.45, 0.25], SCAT = [0, 0.02, 0.75, 1.7], LAMP = [1, 0.95, 0.86];
export const fluessig = (n) => (OPT[n - 1][1] ? OPT[n - 1][0] : '#dfeaec');
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
/** Mischfarbe eines Drinks (sRGB) und seine Trübung 0…1: gleiche Rechnung wie das Glas im Tablet */
export function mischung(zutaten) {
  const cl = zutaten.reduce((a, [, c]) => a + c, 0) || 1, A = [0, 0, 0], sc = [0, 0, 0];
  let S = 0;
  for (const [n, c] of zutaten) {
    const [h, art, k = 1] = OPT[n - 1], w = c / cl;
    rgb(h).forEach((v, j) => {
      A[j] += w * k * ABS[art] * -Math.log(Math.max(v, 0.03)) * 1.7;
      sc[j] += w * SCAT[art] * v;
    });
    S += w * SCAT[art];
  }
  const t = 1 - Math.exp(-2.4 * S), F = A.map((a, j) => {
    const durch = Math.exp(-a) * LAMP[j], streu = S ? sc[j] / S * Math.exp(-A[j] * 0.25) * 0.85 : 1;
    return klemm(durch + (streu - durch) * t);
  });
  return { farbe: new THREE.Color().setRGB(...F, THREE.SRGBColorSpace), trueb: t, cl };
}
/** Tasten der echten Oberfläche (1280 × 800): sechs Getränke, Mixen, Abbrechen */
export const TASTEN = { getraenk: (i) => [66 + i * 165.4, 95, 155, 99], mixen: [934, 532, 281, 120], halt: [934, 632, 281, 80] };
/** Höhe der Bildmitte über dem Tresen (m) */
const HOCH = 0.262;
/** Tablet mit der echten Oberfläche: zwei Leinwände, dazwischen blendet der Schirm */
export class Tablet {
  constructor(A) {
    this.A = A;
    this.g = new THREE.Group();
    this.s = new Schirm(A, { mass: [0.236, 0.1475], px: [1280, 800], bilder: {} });
    this.c = [0, 1].map((i) => {
      const c = document.createElement('canvas');
      c.width = 1280;
      c.height = 800;
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 16;
      this.s.bilder['ab'[i]] = t;
      return { x: c.getContext('2d', { willReadFrequently: true }), t };
    });
    this.s.setze('a', true);
    this.n = 0;
    const netz = (g, stoff, o) => {
      g.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count).fill(255), 1, true));
      const m = new THREE.Mesh(g, machStoff(stoff, o));
      m.castShadow = m.receiveShadow = true;
      return m;
    }, korpus = netz(rund(0.252, 0.0075, 0.164, 0.0036), 'alu_dunkel'), glas = netz(rund(0.2495, 0.002, 0.1615, 0.0009), 'mattschwarz', { r: 0.12, cc: 1, ccr: 0.04 });
    korpus.position.set(0, 0.0048, -0.082);
    glas.position.set(0, 0.0004, -0.08075);
    this.s.m.position.set(0, -0.0009, 0);
    this.kopf = new THREE.Group();
    this.kopf.add(korpus, glas, this.s.m);
    this.kopf.position.z = HOCH;
    this.kopf.rotation.x = -14 * Math.PI / 180;
    // Ständer auf dem Tresen: runder Fuß, Rohr, Gelenk hinter dem Gehäuse
    const fuss = netz(walze(0.058, 0.008, 0.002, 64), 'mattschwarz'), rohr = netz(walze(0.0085, HOCH - 0.004, 0.001, 32), 'messing'), kugel = netz(rund(0.05, 0.02, 0.05, 0.006), 'mattschwarz');
    fuss.position.set(0, 0.022, 0);
    rohr.position.set(0, 0.022, 0.006);
    kugel.position.set(0, 0.014, HOCH - 0.025);
    this.g.add(this.kopf, fuss, rohr, kugel);
  }
  async zeig(name) {
    if (this.soll === name) return;
    this.soll = name;
    const b = await nochmal(() => bild(this.A, name)).catch(() => null);
    if (!b || this.soll !== name) return;
    const n = 1 - this.n, c = this.c[n];
    c.x.drawImage(b, 0, 0, 1280, 800);
    c.t.needsUpdate = true;
    this.n = n;
    this.s.setze('ab'[n]);
    this.A.schmutz = true;
  }
  /** Nachbarbilder vorab holen, damit ein Druck sofort umschaltet */
  vorab(namen) { for (const n of namen) bild(this.A, n).catch(() => null); }
}
const DA = new Map();
const bild = (A, name) => {
  const u = `${A.basis}ui/bar/bar_${name}_${istEn() ? 'en' : 'de'}.webp`;
  if (!DA.has(u)) DA.set(u, new Promise((gut, schlecht) => {
    const i = new Image();
    i.onload = () => i.decode().then(() => gut(i), () => gut(i));
    i.onerror = () => { DA.delete(u); schlecht(new Error(u)); };
    i.src = u;
  }));
  return DA.get(u);
};

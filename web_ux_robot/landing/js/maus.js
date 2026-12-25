// Maus (Funkmaus, 115 × 62 × 38 mm): Wanne mit Kern, drei Schalen (linke Taste, rechte Taste, Rücken), Mausrad, zwei Gleitfüße. Jedes Teil ist ein geschlossenes Netz
import * as THREE from 'three';
import { machStoff, bauTiefe } from './stoffe.js';
const A = 0.031, B = 0.0575, ECKE = 2.5, RAND = 0.0006, RUND = 0.0006, DICK = 0.0014, KERN = 0.0022, FUSS = 0.0008;
/** Rad: Mitte (y, z), Halbmesser, Breite */
const RAD = { y: 0.0285, z: 0.0232, r: 0.0115, b: 0.0066 };
const glocke = (x, b) => Math.exp(-((x / b) ** 2));
/** Unterkante der Schalen und Scheitelhöhe über der Länge (y nach vorn) */
const saum = (y) => 0.0135 - 0.028 * y, scheitel = (y) => 0.0378 - 4.6 * (y + 0.011) ** 2;
/** Punkt der Außenhaut: (u, v) aus dem Einheitskreis; tief = Abstand nach unten, ein = Einzug zur Mitte in m */
function haut(u, v, tief = 0, ein = 0) {
  const r = Math.min(1, Math.hypot(u, v)), w = Math.atan2(v, u), k = 1 / (Math.abs(Math.cos(w)) ** ECKE + Math.abs(Math.sin(w)) ** ECKE) ** (1 / ECKE),
    y = B * k * v, x = A * k * u * (1 - 0.055 * glocke(y - 0.006, 0.024)), e = ein ? 1 - ein * r / Math.max(1e-6, Math.hypot(x, y)) : 1;
  return [x * e, y * e, saum(y) + (scheitel(y) - saum(y)) * (1 - r ** 2.5) ** 0.47 - tief];
}
/** Quadrat → Kreis: Linien s = fest laufen längs, t = fest quer über die Maus */
const kreis = (s, t) => [s * Math.sqrt(1 - t * t / 2), t * Math.sqrt(1 - s * s / 2)];
/** Netz aus Punktreihen; Kanten und Pole teilen ihre Ecken, die Normalen entstehen aus den Flächen */
function netz(p, ao, I) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3));
  g.setAttribute('ao', new THREE.Float32BufferAttribute(ao, 1));
  g.setIndex(I);
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
/** Ringe gleicher Punktzahl von unten nach oben, dazu ein Pol unten und oben: überall geschlossen */
function huelle(ringe, unten, oben) {
  const n = ringe[0].p.length, p = [unten], ao = [0.3], I = [], i0 = (r, k) => 1 + r * n + k % n;
  for (const r of ringe) for (const q of r.p) {
    p.push(q);
    ao.push(r.ao);
  }
  p.push(oben);
  ao.push(0.2);
  const letzter = ringe.length - 1;
  for (let k = 0; k < n; k++) {
    I.push(0, i0(0, k + 1), i0(0, k), i0(letzter, k), i0(letzter, k + 1), p.length - 1);
    for (let r = 0; r < letzter; r++) I.push(i0(r, k), i0(r, k + 1), i0(r + 1, k), i0(r, k + 1), i0(r + 1, k + 1), i0(r + 1, k));
  }
  return netz(p, ao, I);
}
/** Wanne: Boden, Außenwand bis knapp unter die Schalen, dann der Kern, auf dem sie sitzen */
function wanne(n) {
  const kranz = (f) => Array.from({ length: n }, (_, k) => f(Math.cos(k / n * Math.PI * 2), Math.sin(k / n * Math.PI * 2))),
    wand = (ein, z, ao) => ({ ao, p: kranz((u, v) => {
      const [x, y, h] = haut(u, v, 0, ein);
      return [x, y, z(h)];
    }) }),
    kern = (r) => ({ ao: 0.2, p: kranz((u, v) => haut(u * r, v * r, KERN, 0.0022)) }), fuge = DICK + 0.0006;
  return huelle([
    wand(0.0050, () => FUSS, 0.3),
    wand(0.0032, () => FUSS + 0.0002, 0.35),
    wand(0.0016, () => FUSS + 0.0011, 0.5),
    wand(0.0006, () => FUSS + 0.0030, 0.7),
    wand(0.0001, () => FUSS + 0.0056, 0.9),
    wand(0, (h) => (FUSS + 0.0056 + h - fuge) / 2, 1),
    wand(0, (h) => h - fuge - 0.0005, 1),
    wand(0.0001, (h) => h - fuge - 0.0002, 0.9),
    wand(0.0005, (h) => h - fuge, 0.5),
    ...[1, 0.985, 0.95, 0.88, 0.76, 0.6, 0.4, 0.2].map(kern)
  ], [0, 0, FUSS], haut(0, 0, KERN));
}
/** Schale zwischen den Linien s und t (−1…1; fest oder von t abhängig): Oberseite, runde Kanten, Rand, Unterseite */
function schale(s0, s1, t0, t1, n, m) {
  const eng = [0, 0.05, 0.2, 0.5, 1], bogen = (a) => Math.sin(a * Math.PI / 2),
    /* feine Linien an jeder Fuge, dazwischen gleichmäßig; am Umriss (±1) dicht, weil die Haut dort senkrecht steht */
    linien = (a, b, k, lang) => {
      const f = RUND / lang, x = [], an = a > -1, bis = b < 1, i0 = Math.asin(an ? a + f : a), i1 = Math.asin(bis ? b - f : b);
      if (an) x.push(...eng.slice(0, -1).map((e) => a + e * f));
      for (let i = 0; i <= k; i++) x.push(bogen((i0 + (i1 - i0) * i / k) / (Math.PI / 2)));
      if (bis) x.push(...eng.slice(0, -1).reverse().map((e) => b - e * f));
      return x;
    };
  const T = linien(t0, t1, m, B), oben = [], unten = [], w = T.map((t) => linien(s0(t), s1(t), n, A)), ns = w[0].length, nt = T.length, p = [], ao = [], I = [];
  const ab = (a, x, l) => (Math.abs(a) < 1 ? klemm01(Math.abs(x - a) * l / RUND) : 1);
  T.forEach((t, j) => w[j].forEach((s) => {
    const e = 1 - Math.min(ab(s0(t), s, A), ab(s1(t), s, A), ab(t0, t, B), ab(t1, t, B)),
      [u, v] = kreis(s, t), q = haut(u, v, RUND * (1 - Math.sqrt(1 - e * e)));
    oben.push(q);
    ao.push(1 - 0.55 * e);
    unten.push([q, haut(u, v, DICK, 0.0003)]);
  }));
  p.push(...oben);
  const N = ns * nt, i = (j, k) => j * ns + k;
  for (const [, q] of unten) {
    p.push(q);
    ao.push(0.25);
  }
  for (let j = 0; j < nt - 1; j++)
    for (let k = 0; k < ns - 1; k++) {
      const a = i(j, k), b = i(j, k + 1), c = i(j + 1, k), d = i(j + 1, k + 1);
      /* an zwei Ecken liegen a, b und c (oder b, c und d) alle auf der Fuge: dort läuft die Diagonale nach innen, sonst bliebe ein flaches Dreieck in der Rundung */
      if (j + k === 0 || (j === nt - 2 && k === ns - 2)) I.push(a, b, d, a, d, c, a + N, d + N, b + N, a + N, c + N, d + N);
      else I.push(a, b, c, b, d, c, a + N, c + N, b + N, b + N, c + N, d + N);
    }
  /* Rand: einmal außen herum, mit einer Zwischenreihe für die untere Kante */
  const um = [];
  for (let k = 0; k < ns - 1; k++) um.push(i(0, k));
  for (let j = 0; j < nt - 1; j++) um.push(i(j, ns - 1));
  for (let k = ns - 1; k > 0; k--) um.push(i(nt - 1, k));
  for (let j = nt - 1; j > 0; j--) um.push(i(j, 0));
  const o = p.length;
  for (const a of um) {
    const [x, y, z] = p[a], tief = p[a + N][2];
    p.push([x, y, Math.min(z - 0.0002, tief + 0.0004)]);
    ao.push(0.45);
  }
  um.forEach((a, k) => {
    const b = um[(k + 1) % um.length], c = o + k, d = o + (k + 1) % um.length;
    I.push(a, c, b, b, c, d, c, a + N, d, d, a + N, b + N);
  });
  return netz(p, ao, I);
}
const klemm01 = (x) => Math.max(0, Math.min(1, x));
/** Mausrad um die Querachse: Lauffläche mit Rillen, Flanken mit runder Kante */
function rad(n, rillen) {
  const { r, b } = RAD, profil = [[-0.5, 0.72, 0], [-0.5, 0.9, 0], [-0.46, 0.965, 0.3], [-0.36, 1, 1], [0.36, 1, 1], [0.46, 0.965, 0.3], [0.5, 0.9, 0], [0.5, 0.72, 0]],
    ringe = profil.map(([x, k, tiefe]) => ({ ao: 0.9, p: Array.from({ length: n }, (_, i) => {
      const w = i / n * Math.PI * 2, q = r * k * (1 - tiefe * 0.035 * (0.5 + 0.5 * Math.cos(w * rillen)) ** 3);
      return [x * b, Math.cos(w) * q, Math.sin(w) * q];
    }) }));
  return huelle(ringe, [-0.5 * b, 0, 0], [0.5 * b, 0, 0]);
}
/** Gleitfuß: flaches Langloch, z = 0 liegt auf dem Tisch, die Oberseite steckt in der Wanne */
function fuss(n) {
  const kranz = (ein, z) => ({ ao: 0.5, p: Array.from({ length: n }, (_, i) => {
    const w = (i + 0.5) / n * Math.PI * 2, c = Math.cos(w);
    return [Math.sign(c) * 0.0095 + c * (0.0036 - ein), Math.sin(w) * (0.0036 - ein), z];
  }) });
  return huelle([kranz(0.0003, 0), kranz(0, 0.0003), kranz(0, FUSS + 0.0004)], [0, 0, 0], [0, 0, FUSS + 0.0004]);
}
/** → Gruppe mit .links (linke Taste, .druck(k) senkt und beleuchtet sie) und .rad; z = 0 auf dem Tisch, vorn = +y */
export function baueMaus(bau, klein) {
  const g = new THREE.Group(), kante = RAND / A, radfrei = RAD.b / 2 / A + 0.03,
    /* die Fuge zwischen den Tasten weitet sich um das Mausrad */
    fuge = (t) => {
      const l = (Math.abs(t * B - RAD.y) - 0.0088) / 0.0052;
      return kante + (radfrei - kante) * (l <= 0 ? 1 : l >= 1 ? 0 : 0.5 + 0.5 * Math.cos(l * Math.PI));
    },
    naht = 0.06, nx = klein ? 9 : 18, ny = klein ? 26 : 84, fest = (x) => () => x,
    stoff = (n, o) => machStoff(n, { bau, ...o }), schwarz = { c: [0.030, 0.032, 0.035], r: 0.5 };
  const mach = (n, geo, m) => {
    const x = new THREE.Mesh(geo, m);
    x.name = n;
    x.castShadow = x.receiveShadow = true;
    if (bau) x.customDepthMaterial = bauTiefe(bau);
    g.add(x);
    return x;
  };
  const hell = stoff('dunkelgrau', { ...schwarz, e: [0.18, 0.90, 0.78] });
  hell.emissiveIntensity = 0;
  mach('wanne', wanne(klein ? 72 : 200), stoff('alu_dunkel'));
  g.links = mach('links', schale(fest(-1), (t) => -fuge(t), naht, 1, nx, ny), hell);
  mach('rechts', schale(fuge, fest(1), naht, 1, nx, ny), stoff('dunkelgrau', schwarz));
  mach('ruecken', schale(fest(-1), fest(1), -1, naht - 2 * RAND / B, nx * 2, klein ? 14 : 36), stoff('dunkelgrau', schwarz));
  g.rad = mach('rad', rad(klein ? 72 : 216, klein ? 18 : 36), stoff('stickgummi', { c: [0.055, 0.058, 0.062] }));
  g.rad.position.set(0, RAD.y, RAD.z);
  for (const s of [1, -1]) mach('fuss', fuss(klein ? 24 : 48), stoff('glanzschwarz')).position.y = s * 0.041;
  g.druck = (k) => {
    g.links.position.z = -0.0004 * k;
    hell.emissiveIntensity = 0.45 * k;
  };
  g.mass = [2 * A, 2 * B, scheitel(-0.011)];
  return g;
}

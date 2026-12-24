// Tastatur (75 %, deutsches Layout) aus Tastenkappen: Reihen → Netze, Beschriftung als leuchtende Aufdrucke
import * as THREE from 'three';
import { machStoff } from './stoffe.js';
import { rund } from './teile.js';
const R = 0.01905, V = THREE.Vector3;
const REIHEN = [
  [
    ['Esc', 1, 'esc'],
    ['F1'],
    ['F2'],
    ['F3'],
    ['F4'],
    ['F5'],
    ['F6'],
    ['F7'],
    ['F8'],
    ['F9'],
    ['F10'],
    ['F11'],
    ['F12'],
    ['Druck'],
    ['Entf', 1, 'entf'],
    ['Pos1']
  ],
  [['^'], ['1'], ['2'], ['3'], ['4'], ['5'], ['6'], ['7'], ['8'], ['9'], ['0'], ['ß'], ['´'], ['⌫', 2], ['Bild ↑']],
  [
    ['⇥', 1.5],
    ['Q'],
    ['W'],
    ['E'],
    ['R', 1, 'r'],
    ['T', 1, 't'],
    ['Z'],
    ['U'],
    ['I'],
    ['O'],
    ['P'],
    ['Ü'],
    ['+', 1.25],
    ['Enter', 1.25, 'enter', 2],
    ['Bild ↓']
  ],
  [
    ['⇪', 1.75],
    ['A'],
    ['S'],
    ['D'],
    ['F'],
    ['G', 1, 'g'],
    ['H'],
    ['J'],
    ['K'],
    ['L'],
    ['Ö'],
    ['Ä'],
    ['#'],
    [null, 1.25],
    ['Ende']
  ],
  [
    ['⇧', 1.25],
    ['<'],
    ['Y'],
    ['X'],
    ['C'],
    ['V'],
    ['B'],
    ['N'],
    ['M'],
    [','],
    ['.'],
    ['-'],
    ['⇧', 1.75],
    ['↑'],
    ['Fn']
  ],
  [
    ['Strg', 1.25],
    ['❖', 1.25],
    ['Alt', 1.25],
    ['', 6.25, 'leer'],
    ['AltGr', 1],
    ['▤', 1],
    ['Strg', 1],
    ['←'],
    ['↓'],
    ['→']
  ],
];
/** Tastenkappe: abgeschrägter Kegelstumpf mit runden Kanten und flacher Mulde */
function kappe(b, t, h = 0.0088) {
  const n = 7, ring = (x, y, r) => {
    const P = [];
    for (const [cx, cy, w] of [[1, -1, -Math.PI / 2], [1, 1, 0], [-1, 1, Math.PI / 2], [-1, -1, Math.PI]])
      for (let i = 0; i < n; i++) {
        const a = w + i / (n - 1) * Math.PI / 2;
        P.push([cx * (x - r) + Math.cos(a) * r, cy * (y - r) + Math.sin(a) * r]);
      }
    return P;
  };
  const L = [
    [0, 0.0007, 0.0016],
    [0.0062, 0.00165, 0.0024],
    [0.0079, 0.0021, 0.0026],
    [0.0085, 0.0026, 0.0024],
    [0.0086, 0.0033, 0.0020],
    [0.0080, 0.0068, 0.0006]
  ],
    p = [],
    ao = [],
    I = [],
    m = n * 4;
  L.forEach(([z, e, r], i) => {
    for (const [x, y] of ring(b / 2 - e, t / 2 - e, r)) {
      p.push(x, y, z * h / 0.0088);
      ao.push(i ? (i > 1 ? 1 : 0.82) : 0.28);
    }
    if (i) for (let k = 0; k < m; k++) {
      const a = (i - 1) * m + k, c = (i - 1) * m + (k + 1) % m;
      I.push(a, c, a + m, c, c + m, a + m);
    }
  });
  p.push(0, 0, 0.00785 * h / 0.0088);
  ao.push(1);
  const z = p.length / 3 - 1, a = (L.length - 1) * m;
  for (let k = 0; k < m; k++) I.push(a + k, a + (k + 1) % m, z);
  return { p, ao, I };
}
const netz = (T) => {
  const p = [], ao = [], I = [];
  for (const { k, x, y } of T) {
    const o = p.length / 3;
    for (let i = 0; i < k.p.length; i += 3) p.push(k.p[i] + x, k.p[i + 1] + y, k.p[i + 2]);
    ao.push(...k.ao);
    for (const i of k.I) I.push(i + o);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('ao', new THREE.Float32BufferAttribute(ao, 1));
  g.setIndex(I);
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
};
/** → Gruppe mit .taste{name: {m, x, y, b, z0}} und .leuchte(name, k); z = 0 auf dem Tisch, Vorderkante bei −y */
export function baueTastatur(bau, klein) {
  const g = new THREE.Group(), fest = [], einzeln = {}, schrift = [], B = 16 * R, T = 6.2 * R;
  let y = T / 2 - R / 2;
  REIHEN.forEach((r, z) => {
    let x = -B / 2;
    for (const [t, b = 1, name, hoch = 1] of r) {
      const w = b * R, cx = x + w / 2, cy = y - (hoch - 1) * R / 2;
      x += w;
      if (t === null) continue;
      const q = { k: kappe(w, hoch * R), x: cx, y: cy };
      if (name && !klein) einzeln[name] = { ...q, t, b: w, h: hoch * R };
      else fest.push(q);
      if (t) schrift.push({ t, x: cx, y: cy, b: w, name: klein ? null : name });
    }
    y -= z ? R : R * 1.2;
  });
  const kap = machStoff('dunkelgrau', { bau, c: [0.030, 0.032, 0.035], r: 0.58 }),
    geh = machStoff('alu_dunkel', { bau }),
    ao1 = (o) => {
      o.setAttribute('ao', new THREE.Float32BufferAttribute(new Float32Array(o.attributes.position.count).fill(1), 1));
      return o;
    };
  const bod = new THREE.Mesh(ao1(rund(B + 0.012, T + 0.012, 0.0165, 0.007, 5)), geh),
    wanne = new THREE.Mesh(ao1(rund(B + 0.003, T + 0.003, 0.0015, 0.003, 3)), machStoff('mattschwarz', { bau }));
  wanne.position.z = 0.0158;
  const tas = new THREE.Group();
  tas.position.z = 0.0145;
  g.add(bod, wanne, tas);
  g.rotation.order = 'ZYX';
  const alles = new THREE.Mesh(netz(fest), kap);
  tas.add(alles);
  g.taste = {};
  for (const n in einzeln) {
    const e = einzeln[n], m = new THREE.Mesh(netz([{ k: e.k, x: 0, y: 0 }]), kap);
    m.position.set(e.x, e.y, 0);
    tas.add(m);
    g.taste[n] = { m, x: e.x, y: e.y, b: e.b, k: 0, soll: 0 };
  }
  for (const m of [bod, wanne, alles, ...Object.values(g.taste).map((t) => t.m)]) m.castShadow = m.receiveShadow = true;
  // Aufdrucke: ein Bild, je Taste ein Feld
  const c = document.createElement('canvas'), Z = 96, S = 16;
  c.width = Z * S;
  c.height = Z * Math.ceil(schrift.length / S);
  const x2 = c.getContext('2d', { willReadFrequently: true });
  x2.fillStyle = '#fff';
  x2.textAlign = 'center';
  x2.textBaseline = 'middle';
  const mach = (liste) => {
    const p = [], uv = [], I = [];
    for (const s of liste) {
      const i = schrift.indexOf(s),
        u = (i % S) * Z,
        v = Math.floor(i / S) * Z,
        a = 0.0066,
        o = p.length / 3,
        sx = s.b > R * 1.2 && s.name !== 'enter' ? s.x - s.b / 2 + 0.0095 : s.x,
        sy = s.y;
      const px = s.name && !klein ? 0 : sx, py = s.name && !klein ? 0 : sy;
      p.push(px - a, py - a, 0.00925, px + a, py - a, 0.00925, px + a, py + a, 0.00925, px - a, py + a, 0.00925);
      const f = (q, w) => uv.push(q / c.width, 1 - w / c.height);
      f(u, v + Z);
      f(u + Z, v + Z);
      f(u + Z, v);
      f(u, v);
      I.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    q.setIndex(I);
    q.computeVertexNormals();
    return q;
  };
  schrift.forEach((s, i) => {
    const gr = s.t.length > 3 ? 27 : s.t.length > 1 ? 34 : 50;
    x2.font = `600 ${gr}px "Plus Jakarta Sans", "DejaVu Sans", sans-serif`;
    x2.fillText(s.t, (i % S) * Z + Z / 2, Math.floor(i / S) * Z + Z / 2 + 2);
  });
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.anisotropy = 8;
  const druck = (f) => {
    const m = new THREE.MeshBasicMaterial({
      map: tx,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2
    });
    m.color.set(f);
    return m;
  };
  const alt = new THREE.Mesh(mach(schrift.filter((s) => !s.name)), druck('#cfe9e4'));
  alt.userData.ohneBau = true;
  alt.renderOrder = 1;
  tas.add(alt);
  g.schrift = [alt.material];
  for (const s of schrift.filter((x) => x.name)) {
    const m = new THREE.Mesh(mach([s]), druck('#7ff5e2'));
    m.userData.ohneBau = true;
    m.renderOrder = 1;
    g.taste[s.name].m.add(m);
    g.taste[s.name].s = m.material;
    g.schrift.push(m.material);
  }
  g.mass = [B, T];
  g.oben = 0.0145 + 0.0079;
  return g;
}
void V;

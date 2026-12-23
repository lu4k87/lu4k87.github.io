// Gemeinsame Helfer: Mathe, Zufall, Geometrie-Sammler, Einflug-Shader, gezeichnete Texturen.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const ramp = (a, b, x) => clamp((x - a) / (b - a));
export const smooth = x => x * x * (3 - 2 * x);
export const step = (a, b, x) => smooth(ramp(a, b, x));
export const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// Uhren, die mehrere Materialien teilen
export const U = {
  build: { value: 1 },    // Baustand 0 … 1
  garden: { value: 1 },   // Rasen, Hecken, Stauden 0 … 1
  time: { value: 0 },     // Sekunden (Wind, Wasser)
};

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export const mat4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));

/** Sammelt viele kleine Körper je Material und gibt sie als wenige Meshes aus. */
export class Batch {
  constructor() { this.parts = new Map(); }
  add(mat, geo, m) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (m) g.applyMatrix4(m);
    (this.parts.get(mat) || this.parts.set(mat, []).get(mat)).push(g);
    return this;
  }
  box(mat, w, h, d, x, y, z, rx, ry, rz) { return this.add(mat, new THREE.BoxGeometry(w, h, d), mat4(x, y, z, rx, ry, rz)); }
  cyl(mat, r0, r1, h, x, y, z, seg = 12, rx, ry, rz) { return this.add(mat, new THREE.CylinderGeometry(r0, r1, h, seg), mat4(x, y, z, rx, ry, rz)); }
  build(parent, { cast = true, receive = true } = {}) {
    const out = [];
    for (const [mat, list] of this.parts) {
      const m = new THREE.Mesh(mergeGeometries(list), mat);
      m.castShadow = cast && !mat.userData.noCast; m.receiveShadow = receive;
      parent.add(m); out.push(m);
    }
    return out;
  }
}

/* Einflug: jede Instanz hat Start, Dauer, Abbau-Zeit (aT), Versatz (aOff) und Drehung (aRot).
   Der Baustand uB steuert alles in der Grafikkarte → vor und zurück scrollbar, ohne CPU-Last. */
const FLY = /* glsl */`
  uniform float uB; attribute vec3 aT; attribute vec3 aOff; attribute vec3 aRot;
  float flyK() { float k = clamp((uB - aT.x) / aT.y, 0., 1.); k = 1. - pow(1. - k, 3.); float o = clamp((uB - aT.z) / .04, 0., 1.); return k * (1. - o * o); }
  mat3 flyR(float k) { vec3 a = aRot * (1. - k); vec3 s = sin(a), c = cos(a);
    return mat3(c.y*c.z, c.y*s.z, -s.y, s.x*s.y*c.z - c.x*s.z, s.x*s.y*s.z + c.x*c.z, s.x*c.y, c.x*s.y*c.z + s.x*s.z, c.x*s.y*s.z - s.x*c.z, c.x*c.y); }
`;
const patchFly = sh => {
  sh.uniforms.uB = U.build;
  sh.vertexShader = FLY + sh.vertexShader
    .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = flyR(flyK()) * objectNormal;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n { float k = flyK(); transformed = flyR(k) * transformed * smoothstep(0., .3, k) + aOff * (1. - k); }');
};
export const flying = mat => { const m = mat.clone(); m.onBeforeCompile = patchFly; m.customProgramCacheKey = () => 'fly'; return m; };
const flyDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
flyDepth.onBeforeCompile = patchFly; flyDepth.customProgramCacheKey = () => 'flyDepth';

/** Liste von Teilen → InstancedMesh mit Einflug. Teil: {m, c?, t, d, out?, off:[x,y,z] (Welt), rot?} */
export function flyMesh(geo, mat, parts, parent) {
  const n = parts.length, mesh = new THREE.InstancedMesh(geo.clone(), flying(mat), n);
  const T = new Float32Array(n * 3), O = new Float32Array(n * 3), R = new Float32Array(n * 3), v = new THREE.Vector3(), M = new THREE.Matrix3();
  parts.forEach((p, i) => {
    mesh.setMatrixAt(i, p.m);
    if (p.c) mesh.setColorAt(i, p.c);
    T.set([p.t, p.d || .03, p.out ?? 9], i * 3);
    v.fromArray(p.off || [0, 1.6, 0]).applyMatrix3(M.setFromMatrix4(_m.copy(p.m).invert()));
    O.set([v.x, v.y, v.z], i * 3); R.set(p.rot || [0, 0, 0], i * 3);
  });
  mesh.geometry.setAttribute('aT', new THREE.InstancedBufferAttribute(T, 3));
  mesh.geometry.setAttribute('aOff', new THREE.InstancedBufferAttribute(O, 3));
  mesh.geometry.setAttribute('aRot', new THREE.InstancedBufferAttribute(R, 3));
  mesh.customDepthMaterial = flyDepth; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  if (parent) parent.add(mesh);
  return mesh;
}

// ---------- gezeichnete Texturen ----------
const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export function texture(c, { srgb = true, rx = 1, ry = 1, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** Höhenbild (Graustufen-Array 0…1) → Normal-Map */
export function normalMap(H, w, h, k) {
  const c = canvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const l = H[y * w + (x + w - 1) % w], r = H[y * w + (x + 1) % w], u = H[((y + h - 1) % h) * w + x], b = H[((y + 1) % h) * w + x];
    const nx = (l - r) * k, ny = (b - u) * k, q = 1 / Math.hypot(nx, ny, 1), i = (y * w + x) * 4;
    d[i] = (nx * q * .5 + .5) * 255; d[i + 1] = (ny * q * .5 + .5) * 255; d[i + 2] = (q * .5 + .5) * 255; d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return c;
}

/* Klinker im Läuferverband: Kachel 2 × 2 m = 8 Steine × 24 Schichten. Dieselbe Farbtabelle nutzen die fliegenden Steine. */
const BR = rng(7);
const BRICKS = ['#774436', '#80493a', '#8a523f', '#69392f', '#955a44', '#7b463c', '#57332d', '#845043', '#6f4034'].map(h => new THREE.Color(h));
export const BRICK_TABLE = Array.from({ length: 24 }, () => Array.from({ length: 8 }, () => BRICKS[BR() * BRICKS.length | 0].clone().multiplyScalar(.86 + BR() * .26)));
export function brickTextures(size) {
  const c = canvas(size), g = c.getContext('2d'), H = new Float32Array(size * size), px = size / 2, r = rng(3);
  g.fillStyle = '#a79b8c'; g.fillRect(0, 0, size, size);
  const bw = size / 8, bh = size / 24, j = Math.max(1, .0055 * px);
  for (let row = 0; row < 24; row++) for (let i = 0; i < 9; i++) {
    const x = (i - (row % 2 ? .5 : 0)) * bw, y = size - (row + 1) * bh;           // Schicht 0 unten
    g.fillStyle = '#' + BRICK_TABLE[row][(i + 8) % 8].getHexString();
    g.fillRect(x + j, y + j, bw - 2 * j, bh - 2 * j);
    const x0 = Math.round(x + j), x1 = Math.round(x + bw - j), y0 = Math.round(y + j), y1 = Math.round(y + bh - j), tilt = (r() - .5) * .16;
    for (let yy = Math.max(0, y0); yy < Math.min(size, y1); yy++) for (let xx = Math.max(0, x0); xx < Math.min(size, x1); xx++) H[yy * size + xx] = .82 + tilt * (yy - y0) / bh;
  }
  const im = g.getImageData(0, 0, size, size), d = im.data;                       // Korn: feine Flecken + Brennspuren
  for (let i = 0; i < size * size; i++) { const k = .9 + r() * .2; d[i * 4] *= k; d[i * 4 + 1] *= k; d[i * 4 + 2] *= k; H[i] += r() * .1; }
  g.putImageData(im, 0, 0);
  return { map: texture(c, { rx: .5, ry: .5 }), normalMap: texture(normalMap(H, size, size, 2.2), { srgb: false, rx: .5, ry: .5 }) };
}

/** Eichendielen: Kachel 2 × 2 m */
export function oakTextures(size) {
  const c = canvas(size), g = c.getContext('2d'), r = rng(11), H = new Float32Array(size * size).fill(.8), n = 12, pw = size / n;
  for (let i = 0; i < n; i++) {
    let y = -r() * size * .6;
    while (y < size) {
      const len = size * (.45 + r() * .4), l = 47 + r() * 11;
      g.fillStyle = `hsl(${30 + r() * 5} ${38 + r() * 8}% ${l}%)`; g.fillRect(i * pw, y, pw, len);
      g.globalAlpha = .16;
      for (let k = 0; k < 26; k++) { g.fillStyle = `hsl(28 40% ${l - 16 + r() * 22}%)`; const w = 1 + r() * 2; g.fillRect(i * pw + r() * (pw - w), y, w, len); }
      g.globalAlpha = 1; g.fillStyle = 'rgba(45,26,12,.75)'; g.fillRect(i * pw, y, pw, 1.5);
      y += len;
    }
    g.fillStyle = 'rgba(45,26,12,.7)'; g.fillRect(i * pw, 0, 1.5, size);
    for (let y2 = 0; y2 < size; y2++) H[y2 * size + Math.round(i * pw)] = .3;
  }
  return { map: texture(c, { rx: .5, ry: .5 }), normalMap: texture(normalMap(H, size, size, 1.2), { srgb: false, rx: .5, ry: .5 }) };
}
export { canvas };

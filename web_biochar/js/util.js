// Kleine Helfer ohne Abhängigkeiten: Zufall mit Seed, Rauschen, Interpolation.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gauss(rand, mean = 0, sd = 1) {
  const u = Math.max(rand(), 1e-9);
  const v = rand();
  return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

// PCG-Hash (uint32) – identisch zur GLSL-Variante in levels/meso.js, damit Hotspots die Shader-Geometrie treffen.
export function pcg3d(x, y, z) {
  x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
  y = (Math.imul(y, 1664525) + 1013904223) >>> 0;
  z = (Math.imul(z, 1664525) + 1013904223) >>> 0;
  x = (x + Math.imul(y, z)) >>> 0;
  y = (y + Math.imul(z, x)) >>> 0;
  z = (z + Math.imul(x, y)) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  y = (y ^ (y >>> 16)) >>> 0;
  z = (z ^ (z >>> 16)) >>> 0;
  x = (x + Math.imul(y, z)) >>> 0;
  y = (y + Math.imul(z, x)) >>> 0;
  z = (z + Math.imul(x, y)) >>> 0;
  return [x, y, z];
}

export function hash33(cx, cy, cz) {
  const h = pcg3d((cx | 0) + 4096, (cy | 0) + 4096, (cz | 0) + 4096);
  return [h[0] / 4294967296, h[1] / 4294967296, h[2] / 4294967296];
}

// Gitterwerte von vnoise3 als n³-Würfel (x zuerst, wiederholt sich alle n Schritte; Gitterpunkt −1 steht auf n − 1)
export function noiseLattice(n) {
  const out = new Float32Array(n * n * n), at = (k) => (k < n / 2 ? k : k - n);
  for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) out[o++] = hash33(at(x), at(y), at(z))[0];
  return out;
}

// Wertrauschen 3D auf Gitterpunkten von hash33 (0..1)
export function vnoise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
  const h = (a, b, c) => hash33(ix + a, iy + b, iz + c)[0];
  const x00 = lerp(h(0, 0, 0), h(1, 0, 0), ux), x10 = lerp(h(0, 1, 0), h(1, 1, 0), ux);
  const x01 = lerp(h(0, 0, 1), h(1, 0, 1), ux), x11 = lerp(h(0, 1, 1), h(1, 1, 1), ux);
  return lerp(lerp(x00, x10, uy), lerp(x01, x11, uy), uz);
}

// Nachbau von hash13/vnoise aus sem.js (Float-Hash), genügt zum Platzieren von Hotspots auf Shader-Mustern
const fract = (x) => x - Math.floor(x);
export function hash13f(x, y, z) {
  let px = fract(x * 0.1031), py = fract(y * 0.1031), pz = fract(z * 0.1031);
  const d = px * (pz + 31.32) + py * (py + 31.32) + pz * (px + 31.32);
  px += d; py += d; pz += d;
  return fract((px + py) * pz);
}
export function vnoisef(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
  const h = (a, b, c) => hash13f(ix + a, iy + b, iz + c);
  return lerp(lerp(lerp(h(0, 0, 0), h(1, 0, 0), ux), lerp(h(0, 1, 0), h(1, 1, 0), ux), uy),
    lerp(lerp(h(0, 0, 1), h(1, 0, 1), ux), lerp(h(0, 1, 1), h(1, 1, 1), ux), uy), uz);
}

export function fbm3(x, y, z, octaves = 4) {
  let sum = 0, amp = 0.5, f = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * vnoise3(x * f, y * f, z * f);
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return sum / norm;
}

// Kontaktschatten einer liegenden Röhre (Radius r): verdeckter Himmelsanteil am Boden im Abstand d von der Achse,
// r²/(r²+d²) = 0,5 an der Flanke, bei SHADE_REACH · r auf 0 gezogen; s0/s1 = Strecke bis zu den beiden Enden
// (negativ = dahinter), dort halb so dunkel und weich auslaufend; lean (−1 … 1) = wie weit +d vom Hauptlicht abgewandt
// liegt: Schattenseite kräftiger, Lichtseite schwächer
export const SHADE_REACH = 4;
export const tubeShade = (d, r, s0, s1, lean = 0) => {
  const q2 = r * r + d * d, edge = 1 / (1 + SHADE_REACH * SHADE_REACH);
  const side = Math.max(0, (r * r / q2 - edge) / (1 - edge));
  const ends = Math.max(0, 0.5 * (s0 / Math.sqrt(s0 * s0 + q2) + s1 / Math.sqrt(s1 * s1 + q2)));
  return Math.min(1, side * ends * (1 + 0.8 * lean * d / Math.sqrt(q2)));
};

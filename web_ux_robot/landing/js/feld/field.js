// ── Szene "Demining": Gelaendedaten ─────────────────────────────────────────
//
// field.bin (gzip) + field.json kommen aus tools/demining/gen_field.py; der Knoten rover_sim
// (Paket demining_rover) liest dieselben Dateien - Bild und Simulation haben also
// dieselbe Oberflaeche. Koordinaten ueberall ROS ENU in Metern (x Osten, y Norden,
// z oben); die ganze Szene rechnet deshalb mit z nach oben.

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Kleiner fester Zufall (mulberry32): gleiche Szene bei jedem Start und auf jedem Geraet
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash2 = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// Wertrauschen 0..1 (Streuung, Huegel am Horizont)
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
}
export function fbm(x, y, oct = 4) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise2(x, y); n += a; x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; a *= 0.5; }
  return s / n;
}

async function gunzip(res) {
  if (!res.ok) throw new Error(`field.bin: HTTP ${res.status}`);
  return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export async function loadField(base) {
  const [meta, buf] = await Promise.all([
    fetch(`${base}/field.json`).then((r) => { if (!r.ok) throw new Error(`field.json: HTTP ${r.status}`); return r.json(); }),
    fetch(`${base}/field.bin`).then(gunzip),
  ]);
  return new Field(meta, buf);
}

export class Field {
  constructor(meta, buf) {
    const { n, soil_n: m, soils, z_min: lo, z_max: hi } = meta;
    if (buf.byteLength !== n * n * 2 + soils.length * m * m) throw new Error('field.bin does not match field.json');
    Object.assign(this, { meta, n, m, size: meta.size, half: meta.size / 2, cell: meta.size / (n - 1), water: meta.water });
    const raw = new Uint16Array(buf, 0, n * n);
    this.z = new Float32Array(n * n);
    for (let i = 0; i < raw.length; i++) this.z[i] = lo + (raw[i] / 65535) * (hi - lo);
    this.soils = soils.map((_, k) => new Uint8Array(buf, n * n * 2 + k * m * m, m * m));
    this.soilNames = soils;
  }

  // Hoehe (bilinear, am Rand geklemmt) - gleiche Rechnung wie terrain.py
  height(x, y) {
    const { n, z } = this;
    const u = clamp((x + this.half) / this.cell, 0, n - 1.0001), v = clamp((y + this.half) / this.cell, 0, n - 1.0001);
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, o = j * n + i;
    return lerp(lerp(z[o], z[o + 1], fu), lerp(z[o + n], z[o + n + 1], fu), fv);
  }

  normal(x, y, d = 0.2, out = [0, 0, 1]) {
    const gx = (this.height(x + d, y) - this.height(x - d, y)) / (2 * d);
    const gy = (this.height(x, y + d) - this.height(x, y - d)) / (2 * d);
    const l = 1 / Math.hypot(gx, gy, 1);
    out[0] = -gx * l; out[1] = -gy * l; out[2] = l;
    return out;
  }

  // Anteil einer Bodenart 0..1
  soil(name, x, y) {
    const a = this.soils[this.soilNames.indexOf(name)], { m } = this;
    const u = clamp((x + this.half) / this.size, 0, 1) * (m - 1), v = clamp((y + this.half) / this.size, 0, 1) * (m - 1);
    return a[Math.round(v) * m + Math.round(u)] / 255;
  }

  inside(x, y, margin = 0) { return Math.abs(x) < this.half - margin && Math.abs(y) < this.half - margin; }
}

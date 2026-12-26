// ── Szene "Demining": Boden, Huegel am Horizont, Reifenspuren ───────────────
//
// Kerngelaende 80 x 80 m aus der Hoehenkarte (in Kacheln, damit nur Sichtbares
// gezeichnet wird), darum ein Ring aus Huegeln bis 700 m. Sechs Bodenarten werden im
// Shader nach Steinhoehe gemischt (Kies ragt aus dem Sand), gegen sichtbare
// Wiederholung zwei gedrehte Muster je Art. Nahe am Wasser wird der Boden dunkel und
// glaenzend. Beleuchtung, Schatten und Umgebungslicht bleiben die von three.js.
import * as THREE from 'three';
import { clamp, fbm, lerp, noise2, smooth } from './field.js';
import { OVERLAY_GLSL } from './overlay_glsl.js';

const LAYERS = 6;
const TRACK = { x: -26, y: -22, w: 52, h: 44, px: 2048 };   // Bereich der Reifenspuren (m)

async function layered(url, renderer, srgb) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const bmp = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const s = bmp.width, c = new OffscreenCanvas(s, s), g = c.getContext('2d', { willReadFrequently: true });
  const data = new Uint8Array(s * s * 4 * LAYERS);
  for (let i = 0; i < LAYERS; i++) {
    g.drawImage(bmp, 0, -i * s);
    data.set(g.getImageData(0, 0, s, s).data, i * s * s * 4);
  }
  bmp.close();
  const t = new THREE.DataArrayTexture(data, s, s, LAYERS);
  t.format = THREE.RGBAFormat;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  t.needsUpdate = true;
  t.onUpdate = () => { t.image.data = null; t.onUpdate = null; };   // nach dem Hochladen braucht der Browser die 25 MB nicht mehr
  return t;
}

// Kachelbares Rauschen, vier Kanaele - billiger als Rauschen im Shader
function noiseTexture() {
  const s = 256, d = new Uint8Array(s * s * 4), P = [8, 16, 32, 64];
  const h = (x, y, k) => { let v = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(k, 1442695041); v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
  for (let c = 0; c < 4; c++) for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
    let v = 0, a = 0.5, sum = 0;
    for (let o = 0; o < 4; o++) {
      const p = P[0] << o, x = (i / s) * p, y = (j / s) * p, xi = Math.floor(x), yi = Math.floor(y);
      const u = smooth(0, 1, x - xi), w = smooth(0, 1, y - yi), x1 = (xi + 1) % p, y1 = (yi + 1) % p, k = c * 8 + o;
      v += a * lerp(lerp(h(xi, yi, k), h(x1, yi, k), u), lerp(h(xi, y1, k), h(x1, y1, k), u), w);
      sum += a; a *= 0.55;
    }
    d[(j * s + i) * 4 + c] = clamp(((v / sum) - 0.5) * 1.7 + 0.5, 0, 1) * 255;
  }
  const t = new THREE.DataTexture(d, s, s);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

const SOIL_GLSL = /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray tCol, tNrm, tRgh;
uniform sampler2D tNoise, tTrack; uniform vec4 uTrack; uniform float uWater, uMoist, uDetail;
varying vec3 vWp, vWn;
${'#'}ifdef SOIL_ATTR
varying vec3 vSa, vSb;
${'#'}else
uniform sampler2D tW0, tW1; uniform vec2 uFieldSize;
${'#'}endif
const float TILE[6] = float[6](2.5, 2.3, 2.7, 2.4, 2.2, 1.9);
const float ANG[6] = float[6](0.35, 1.2, 2.1, 0.8, 2.7, 1.7);
void soilTap(int i, vec2 p, vec2 dx, vec2 dy, float ang, float inv, vec2 off, out vec3 c, out vec3 n, out vec2 r) {
  float s = sin(ang), k = cos(ang); mat2 R = mat2(k, -s, s, k) * inv;
  vec3 uv = vec3(R * p + off, float(i)); vec2 gx = R * dx, gy = R * dy;
  c = textureGrad(tCol, uv, gx, gy).rgb;
  n = textureGrad(tNrm, uv, gx, gy).rgb; r = textureGrad(tRgh, uv, gx, gy).rg;
  vec2 q = n.xy * 2.0 - 1.0; n.xy = vec2(k * q.x + s * q.y, -s * q.x + k * q.y);      // zurueckdrehen in Weltachsen
}
`;
const SOIL_MAIN = /* glsl */`
  vec2 wp = vWp.xy; vec2 dX = dFdx(wp), dY = dFdy(wp);
  vec4 nA = texture2D(tNoise, wp * 0.041), nB = texture2D(tNoise, wp * 0.23), nC = texture2D(tNoise, wp * 0.0083 + 0.37);
  float sw[6];
  ${'#'}ifdef SOIL_ATTR
    sw[0] = vSa.x; sw[1] = vSa.y; sw[2] = vSa.z; sw[3] = vSb.x; sw[4] = vSb.y; sw[5] = vSb.z;
  ${'#'}else
    vec2 wuv = ((wp + (nB.xy - 0.5) * 0.9) / uFieldSize.x + 0.5) * uFieldSize.y + 0.5 * (1.0 - uFieldSize.y);
    vec4 w0 = texture2D(tW0, wuv); vec2 w1 = texture2D(tW1, wuv).rg;
    sw[0] = w0.r; sw[1] = w0.g; sw[2] = w0.b; sw[3] = w0.a; sw[4] = w1.r; sw[5] = w1.g;
  ${'#'}endif
  float farT = smoothstep(60.0, 160.0, length(vWp - cameraPosition));
  vec3 sCol = vec3(0.0); vec3 sNrm = vec3(0.0); vec2 sRgh = vec2(0.0); float sSum = 0.0;
  for (int i = 0; i < 6; i++) {
    float w = sw[i]; if (w < 0.012) continue;
    float m = mix(smoothstep(0.40, 0.60, i < 3 ? nA[i] : nA[i - 3] * 0.5 + nB[i - 3] * 0.5), 0.5, farT);
    float inv = 1.0 / TILE[i]; vec3 c = vec3(0.0), n = vec3(0.0); vec2 r = vec2(0.0);
    if (m < 0.985) { vec3 a, b; vec2 e; soilTap(i, wp, dX, dY, ANG[i], inv, vec2(0.0), a, b, e); c += a * (1.0 - m); n += b * (1.0 - m); r += e * (1.0 - m); }
    if (m > 0.015) { vec3 a, b; vec2 e; soilTap(i, wp, dX, dY, ANG[i] + 2.2, inv * 0.81, vec2(0.37, 0.71), a, b, e); c += a * m; n += b * m; r += e * m; }
    float k = w * w * exp(n.z * 5.0);                      // Steine/Krumen ragen zuerst heraus
    sCol += c * k; sNrm += n * k; sRgh += r * k; sSum += k;
  }
  sCol /= sSum; sNrm /= sSum; sRgh /= sSum;
  float far = smoothstep(18.0, 90.0, length(vWp - cameraPosition));
  sCol *= mix(0.80, 1.20, mix(nA.a, nC.b, far)) * mix(0.88, 1.12, nC.r) * mix(vec3(1.05, 0.99, 0.92), vec3(0.94, 1.00, 1.03), nC.g);
  // Reifenspuren: verdichtet (glatter, dunkler) + Profil als Relief
  vec2 tuv = (wp - uTrack.xy) * uTrack.zw; vec2 tN = vec2(0.0); float press = 0.0;
  if (all(greaterThan(tuv, vec2(0.002))) && all(lessThan(tuv, vec2(0.998)))) {
    vec2 t = texture2D(tTrack, tuv).rg; vec2 e = vec2(0.011) * uTrack.zw; press = t.r;
    if (press > 0.01) tN = vec2(texture2D(tTrack, tuv + vec2(e.x, 0.0)).g - t.g, texture2D(tTrack, tuv + vec2(0.0, e.y)).g - t.g) * press * 2.4;
  }
  // Feuchte: Ufer immer, der Rest nach Regler
  float zr = vWp.z - uWater + (sNrm.z - 0.5) * 0.05 + (nB.a - 0.5) * 0.10;
  float wet = 1.0 - smoothstep(0.015, 0.15 + 0.30 * uMoist, zr);
  wet = max(wet, clamp(uMoist * 1.25 - 0.35 - 0.9 * (nA.g - 0.25) - max(zr, 0.0) * 0.10, 0.0, 1.0));
  wet = max(wet, press * 0.18 * (1.0 - far));
  float film = smoothstep(0.62, 0.98, wet) * smoothstep(0.62, 0.30, sNrm.z) * (1.0 - far);
  sCol = mix(sCol, sCol * vec3(0.40, 0.38, 0.37), wet * 0.92);
  sCol *= 1.0 - 0.20 * press;
  sRgh.x = mix(mix(max(sRgh.x, 0.62), 0.34, wet * 0.85), 0.055, film);
  float sAo = mix(sRgh.y, 1.0, film) * mix(0.80, 1.0, smoothstep(0.1, 0.55, sNrm.z));
  diffuseColor.rgb = sCol;
`;

function patch(material, uniforms, { attr = false } = {}) {
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWp, vWn;\n${attr ? 'attribute vec3 aSa, aSb; varying vec3 vSa, vSb;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvWp = position; vWn = normal;\n${attr ? 'vSa = aSa; vSb = aSb;' : ''}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${attr ? '#define SOIL_ATTR\n' : ''}${SOIL_GLSL}\n${attr ? '' : OVERLAY_GLSL}`)
      .replace('#include <map_fragment>', SOIL_MAIN)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = sRgh.x;')
      .replace('#include <normal_fragment_maps>', /* glsl */`
        vec3 gN = normalize(vWn); vec3 gT = normalize(vec3(gN.z, 0.0, -gN.x)), gB = cross(gN, gT);
        vec2 dN = (sNrm.xy * uDetail * (1.0 - film) + tN * vec2(-1.0)) * mix(1.0, 0.55, far);
        normal = normalize((viewMatrix * vec4(normalize(gN + gT * dN.x + gB * dN.y), 0.0)).xyz);`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= sAo; reflectedLight.indirectSpecular *= sAo * mix(0.55, 1.0, film); reflectedLight.directDiffuse *= mix(1.0, sAo, 0.45);')
      .replace('#include <opaque_fragment>', attr ? '#include <opaque_fragment>' : /* glsl */`
        vec4 ov = fieldOverlay(wp);
        outgoingLight = mix(outgoingLight, ov.rgb * uGlow, ov.a);
        #include <opaque_fragment>`);
  };
  return material;
}

export class Terrain {
  constructor({ renderer, field, overlay, base }) {
    Object.assign(this, { renderer, field, overlay, base });
    this.group = new THREE.Group();
    this.group.name = 'demining-terrain';
    this.uniforms = {
      tCol: { value: null }, tNrm: { value: null }, tRgh: { value: null }, tNoise: { value: noiseTexture() },
      tW0: { value: null }, tW1: { value: null }, uFieldSize: { value: new THREE.Vector2(field.size, (field.m - 1) / field.m) },
      uWater: { value: field.water }, uMoist: { value: 0.25 }, uDetail: { value: 1.0 },
      tTrack: { value: null }, uTrack: { value: new THREE.Vector4(TRACK.x, TRACK.y, 1 / TRACK.w, 1 / TRACK.h) },
      ...overlay,
    };
  }

  async load({ step = 1 } = {}) {
    const [col, nrm, rgh] = await Promise.all([
      layered(`${this.base}/soil_color.webp`, this.renderer, true),
      layered(`${this.base}/soil_normal.avif`, this.renderer, false),
      layered(`${this.base}/soil_rough.webp`, this.renderer, false),
    ]);
    const u = this.uniforms;
    u.tCol.value = col; u.tNrm.value = nrm; u.tRgh.value = rgh;
    this.weights();
    this.buildTrack();
    this.material = patch(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), u);
    this.farMaterial = patch(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), u, { attr: true });
    this.buildCore(step);
    this.buildHills();
    return this;
  }

  weights() {
    const { field } = this, m = field.m, idx = (n) => field.soils[field.soilNames.indexOf(n)];
    const A = ['earth', 'gravel', 'sand', 'grass'].map(idx), B = ['mud', 'cracked'].map(idx);
    const a = new Uint8Array(m * m * 4), b = new Uint8Array(m * m * 4);
    for (let i = 0; i < m * m; i++) {
      for (let k = 0; k < 4; k++) a[i * 4 + k] = A[k][i];
      b[i * 4] = B[0][i]; b[i * 4 + 1] = B[1][i]; b[i * 4 + 3] = 255;
    }
    const tex = (d) => { const t = new THREE.DataTexture(d, m, m); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    this.uniforms.tW0.value = tex(a);
    this.uniforms.tW1.value = tex(b);
  }

  buildCore(step) {
    const { field } = this, { n, cell, half } = field, tiles = 8, q = (n - 1) / tiles;
    const nx = new Float32Array(n * n), ny = new Float32Array(n * n);
    const z = field.z, at = (i, j) => z[clamp(j, 0, n - 1) * n + clamp(i, 0, n - 1)];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      nx[j * n + i] = -(at(i + 1, j) - at(i - 1, j)) / (2 * cell);
      ny[j * n + i] = -(at(i, j + 1) - at(i, j - 1)) / (2 * cell);
    }
    const s = q / step + 1, index = [];
    for (let j = 0; j < s - 1; j++) for (let i = 0; i < s - 1; i++) {
      const a = j * s + i, b = a + 1, c = a + s, d = c + 1;
      if ((i + j) & 1) index.push(a, b, c, b, d, c); else index.push(a, b, d, a, d, c);
    }
    this.core = [];
    for (let tj = 0; tj < tiles; tj++) for (let ti = 0; ti < tiles; ti++) {
      const pos = new Float32Array(s * s * 3), nor = new Float32Array(s * s * 3);
      for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
        const I = ti * q + i * step, J = tj * q + j * step, o = J * n + I, k = (j * s + i) * 3, l = 1 / Math.hypot(nx[o], ny[o], 1);
        pos[k] = I * cell - half; pos[k + 1] = J * cell - half; pos[k + 2] = z[o];
        nor[k] = nx[o] * l; nor[k + 1] = ny[o] * l; nor[k + 2] = l;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setIndex(index);
      const mesh = new THREE.Mesh(g, this.material);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      mesh.name = 'ground';
      this.core.push(mesh);
      this.group.add(mesh);
    }
  }

  // Huegelring: innerster Ring liegt exakt auf der Kante des Kerngelaendes
  buildHills() {
    const { field } = this, H = field.half, per = 170, seg = per * 4, rings = 72;
    const pos = [], sa = [], sb = [], index = [];
    const edge = (k) => { const s = Math.floor(k / per) % 4, t = ((k % per) / per) * 2 - 1; return s === 0 ? [H, t * H] : s === 1 ? [-t * H, H] : s === 2 ? [-H, -t * H] : [t * H, -H]; };
    for (let r = 0; r <= rings; r++) {
      const f = (r / rings) ** 2.6, R = 1 + f * 16.5;
      for (let k = 0; k < seg; k++) {
        const [ex, ey] = edge(k), ang = Math.atan2(ey, ex), rr = Math.hypot(ex, ey);
        const mix = smooth(0, 0.5, f * 4), rad = lerp(rr * R, H * R * 1.15, mix * 0.9);
        const x = r === 0 ? ex : Math.cos(ang) * rad, y = r === 0 ? ey : Math.sin(ang) * rad;
        const d = Math.hypot(x, y) - H, open = smooth(-0.1, 0.95, (-x - 0.7 * y) / Math.hypot(x, y) / 1.22);
        const far = smooth(20, 420, d);
        const roll = (fbm(x * 0.021 + 3.1, y * 0.021 - 1.7, 4) - 0.47) * 9 * smooth(0, 60, d);
        const ridge = Math.abs(fbm(x * 0.0052 + 11.3, y * 0.0052 + 4.9, 5) - 0.5) * 2;
        const crag = Math.abs(fbm(x * 0.019 + 2.7, y * 0.019 - 6.1, 4) - 0.5) * 2;
        const hills = far * (1 - 0.72 * open) * (9 + 50 * (1 - ridge) ** 2.4 * fbm(x * 0.0021 + 5, y * 0.0021 + 9, 3) * 1.6 + 9 * (1 - crag) ** 2);
        const z = r === 0 ? field.height(x, y) : lerp(field.height(clamp(x, -H, H), clamp(y, -H, H)), roll + hills + 0.6, smooth(0, 26, d));
        pos.push(x, y, z - (r === 0 ? 0 : 0));
        const g = smooth(0.42, 0.66, fbm(x * 0.045, y * 0.045, 4)), rock = smooth(0.52, 0.74, fbm(x * 0.03 + 40, y * 0.03, 4) + 0.2 * far), sand = smooth(0.5, 0.75, fbm(x * 0.02 - 20, y * 0.02 + 8, 3));
        const w = r === 0 ? ['earth', 'gravel', 'sand', 'grass', 'mud', 'cracked'].map((n) => field.soil(n, x, y)) : [Math.max(0.15, 1 - g - rock * 0.6 - sand * 0.6), rock * 0.6, sand * 0.6 * (1 - g), g, 0, 0];
        const tot = w.reduce((a, b) => a + b, 0);
        sa.push(w[0] / tot, w[1] / tot, w[2] / tot); sb.push(w[3] / tot, w[4] / tot, w[5] / tot);
      }
    }
    for (let r = 0; r < rings; r++) for (let k = 0; k < seg; k++) {
      const a = r * seg + k, b = r * seg + ((k + 1) % seg), c = a + seg, d = b + seg;
      index.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aSa', new THREE.Float32BufferAttribute(sa, 3));
    g.setAttribute('aSb', new THREE.Float32BufferAttribute(sb, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    this.hills = new THREE.Mesh(g, this.farMaterial);
    this.hills.receiveShadow = false;
    this.hills.name = 'hills';
    this.group.add(this.hills);
  }

  // ── Reifenspuren: Profil-Stempel in eine Textur (R = Verdichtung, G = Relief) ──
  buildTrack() {
    this.trackRT = new THREE.WebGLRenderTarget(TRACK.px, Math.round((TRACK.px * TRACK.h) / TRACK.w), {
      format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false,
    });
    this.uniforms.tTrack.value = this.trackRT.texture;
    this.trackScene = new THREE.Scene();
    this.trackCam = new THREE.OrthographicCamera(TRACK.x, TRACK.x + TRACK.w, TRACK.y + TRACK.h, TRACK.y, -1, 1);
    const g = new THREE.PlaneGeometry(1, 1);
    this.stampMat = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {}, vertexShader: 'varying vec2 vP; varying float vS; void main() { vP = position.xy * 2.0; vS = instanceMatrix[3].z; vec4 w = instanceMatrix * vec4(position, 1.0); w.z = 0.0; gl_Position = projectionMatrix * w; }',
      fragmentShader: /* glsl */`varying vec2 vP; varying float vS;
        void main() {
          float side = 1.0 - smoothstep(0.78, 1.0, abs(vP.y)), end = 1.0 - smoothstep(0.35, 1.0, abs(vP.x));
          float lug = fract(vS * 7.4 + abs(vP.y) * 0.62 + (vP.y > 0.0 ? 0.5 : 0.0));                       // Traktorprofil: schraege Stollen
          float rel = 0.40 + 0.42 * smoothstep(0.30, 0.42, lug) * (1.0 - smoothstep(0.74, 0.88, lug));
          gl_FragColor = vec4(0.95, mix(0.62, rel, side), 0.0, side * end * 0.85);
        }`,
    });
    this.stamps = new THREE.InstancedMesh(g, this.stampMat, 64);
    this.stamps.frustumCulled = false;
    this.stamps.count = 0;
    this.trackScene.add(this.stamps);
    this.clearTracks();
  }

  clearTracks() {
    const { renderer } = this, old = renderer.getRenderTarget(), c = new THREE.Color(), a = renderer.getClearAlpha();
    renderer.getClearColor(c);
    renderer.setRenderTarget(this.trackRT);
    renderer.setClearColor(new THREE.Color().setRGB(0, 0.62, 0), 1);
    renderer.clear();
    renderer.setRenderTarget(old);
    renderer.setClearColor(c, a);
    this.marks = [];
  }

  // Stempel vormerken: x, y, Fahrtrichtung, gefahrener Weg (Profil laeuft weiter), Laenge, Breite
  stamp(x, y, yaw, s, len = 0.14, wid = 0.25) { if (this.marks.length < 256) this.marks.push([x, y, yaw, s, len, wid]); }

  flushTracks() {
    if (!this.marks?.length) return false;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), k = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
    const part = this.marks.splice(0, 64);
    part.forEach(([x, y, yaw, s, len, wid], i) => { m.compose(p.set(x, y, 0), q.setFromAxisAngle(Z, yaw), k.set(len, wid, 1)); m.elements[14] = s % 64; this.stamps.setMatrixAt(i, m); });
    this.stamps.count = part.length;
    this.stamps.instanceMatrix.needsUpdate = true;
    const { renderer } = this, old = renderer.getRenderTarget(), auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.trackRT);
    renderer.render(this.trackScene, this.trackCam);
    renderer.setRenderTarget(old);
    renderer.autoClear = auto;
    return true;
  }

  dispose() {
    this.group.traverse((o) => o.geometry?.dispose());
    for (const k of ['tCol', 'tNrm', 'tRgh', 'tNoise', 'tW0', 'tW1']) this.uniforms[k].value?.dispose();
    this.trackRT?.dispose();
    this.stamps?.dispose();
    this.material?.dispose();
    this.farMaterial?.dispose();
  }
}

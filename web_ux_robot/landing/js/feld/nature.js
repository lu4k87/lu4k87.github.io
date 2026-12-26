// ── Szene "Demining": Felsen, Ruinen, Schutt, Straeucher, Gras ──────────────
//
// Lage der Felsen, Ruinen und Pflanzen steht in field.json (dieselbe Liste nimmt der
// Rover als Hindernisse), Gras und Kiesel streut der Browser mit festem Zufall nach
// den Bodenanteilen. Alles Gleiche ist EIN Instanz-Netz. Steine und Mauern bekommen
// am Fuss Erde und Feuchte vom Boden (groundBlend), damit nichts aufgesetzt wirkt.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clamp, fbm, rng, smooth } from './field.js';
import { SHRUBS, shrubGeometry } from './shrubs.js';

export function gltf(url) {
  const l = new GLTFLoader();
  l.setMeshoptDecoder(MeshoptDecoder);
  return l.loadAsync(url);
}

// Gepackte Netze (Ganzzahlen + Knotenmatrix) zurueck in Meter: Shader rechnen mit Bauteil-Koordinaten
export function unpack(root) {
  const done = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (!done.has(o.geometry)) {
      const g = o.geometry, src = g.attributes.position, a = new Float32Array(src.count * 3);
      for (let i = 0; i < src.count; i++) { a[i * 3] = src.getX(i); a[i * 3 + 1] = src.getY(i); a[i * 3 + 2] = src.getZ(i); }
      g.setAttribute('position', new THREE.BufferAttribute(a, 3).applyMatrix4(o.matrix));
      g.computeBoundingBox(); g.computeBoundingSphere();
      done.set(g, true);
    }
    o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1); o.updateMatrix();
  });
}

const GROUND_GLSL = /* glsl */`
uniform sampler2D tHeight, tNoise; uniform vec2 uFieldSize; uniform float uWater, uMoist; uniform vec4 uDirt; varying vec3 vWp;
float grain(vec3 p, vec3 w, float s) { return dot(w, vec3(texture2D(tNoise, p.yz * s).a, texture2D(tNoise, p.xz * s + 0.31).b, texture2D(tNoise, p.xy * s + 0.67).a)); }
float groundAt(vec2 p) { return texture2D(tHeight, (p / uFieldSize.x + 0.5) * uFieldSize.y + 0.5 * (1.0 - uFieldSize.y)).r; }`;

// Erde am Fuss, Feuchte am Wasser; dirt = [r, g, b, Hoehe in m]
export function groundBlend(material, uniforms, { dirt = [0.20, 0.135, 0.085, 0.34], moss = 0, grade = [1, 1, 1], grain = 0 } = {}) {
  const own = { uDirt: { value: new THREE.Vector4(...dirt) }, uMoss: { value: moss }, uGrade: { value: new THREE.Vector3(...grade) }, uGrain: { value: grain } };
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, own);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp, vWg;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wq = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wq = instanceMatrix * wq;
        #endif
        vWp = (modelMatrix * wq).xyz;
        vWg = (vec4(transformedNormal, 0.0) * viewMatrix).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${GROUND_GLSL}\nuniform float uMoss, uGrain; uniform vec3 uGrade; varying vec3 vWg;`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        float gN = texture2D(tNoise, vWp.xy * 0.31 + vWp.z * 0.17).r, gM = texture2D(tNoise, vWp.xy * 1.3 + vWp.z * 0.9).g;
        float gH = vWp.z - groundAt(vWp.xy);
        float gD = (1.0 - smoothstep(0.0, uDirt.w, gH + (gN - 0.5) * uDirt.w * 1.4)) * 0.72;
        float gK = 0.5;
        if (uGrain > 0.0) {                                  // Korn, Risse, Flechten
          vec3 wn = abs(normalize(vWg)); wn = wn * wn * wn; wn /= wn.x + wn.y + wn.z;
          float g1 = grain(vWp, wn, 0.62), g2 = grain(vWp, wn, 2.3), g3 = grain(vWp, wn, 7.1);
          gK = g1 * 0.45 + g2 * 0.33 + g3 * 0.22;
          float crack = 1.0 - smoothstep(0.0, 0.055, abs(g1 - 0.5)) ;
          diffuseColor.rgb *= mix(1.0, (0.62 + 0.76 * gK) * (1.0 - 0.34 * crack * smoothstep(0.45, 0.6, g2)), uGrain);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.40, 0.33), smoothstep(0.66, 0.74, g2) * smoothstep(0.5, 0.62, g1) * 0.55 * uGrain);
          gK -= 0.16 * crack;
        }
        diffuseColor.rgb *= uGrade * mix(0.86, 1.12, gN);
        diffuseColor.rgb = mix(diffuseColor.rgb, uDirt.rgb * (0.65 + 0.7 * gM), gD);
        float gW = max(1.0 - smoothstep(0.02, 0.16, vWp.z - uWater + (gN - 0.5) * 0.08), clamp(uMoist - 0.45, 0.0, 1.0) * 0.8);
        diffuseColor.rgb *= mix(1.0, 0.46, gW);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(max(roughnessFactor, 0.5), 0.30, gW * 0.8);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (uGrain > 0.0) {
          vec3 sX = dFdx(vViewPosition), sY = dFdy(vViewPosition), r1 = cross(sY, normal), r2 = cross(normal, sX);
          float dt = dot(sX, r1); vec2 dh = vec2(dFdx(gK), dFdy(gK)) * 0.075 * uGrain;
          vec3 gr = sign(dt) * (dh.x * r1 + dh.y * r2); normal = normalize(max(abs(dt), 1e-9) * normal + gr);
        }
        if (uMoss > 0.0) { float up = (transpose(viewMatrix) * vec4(normal, 0.0)).z; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.115, 0.125, 0.045) * (0.5 + gM), smoothstep(0.45, 0.85, up + (gN - 0.5) * 0.7) * uMoss); }`);
  };
  return material;
}

const Z = new THREE.Vector3(0, 0, 1);

export class Nature {
  constructor({ field, base, uniforms, renderer, tier }) {
    Object.assign(this, { field, base, uniforms, renderer, tier });
    this.group = new THREE.Group();
    this.group.name = 'demining-nature';
    this.grass = new THREE.Group();
    this.grass.name = 'grass';
    this.wind = { value: 0.55 };
  }

  async load() {
    const [rocks, plants, ruins] = await Promise.all(['rocks', 'plants', 'ruins'].map((n) => gltf(`${this.base}/${n}.glb`)));
    this.buildRuins(ruins.scene);
    this.buildRocks(rocks.scene);
    this.buildPlants(plants.scene);
    this.buildPebbles();
    this.buildGrass();
    return this;
  }

  parts(root) {
    root.updateMatrixWorld(true);
    const out = new Map();
    root.traverse((o) => {
      if (!o.isMesh) return;
      let top = o;
      while (top.parent && top.parent !== root) top = top.parent;
      if (!out.has(top.name)) out.set(top.name, []);
      out.get(top.name).push({ geometry: o.geometry, material: o.material, matrix: o.matrixWorld.clone() });
      o.geometry.computeBoundingBox();
    });
    return out;
  }

  buildRuins(root) {
    const done = new Set();
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      if (done.has(o.material)) return;
      done.add(o.material);
      const wood = o.material.name === 'wood';
      o.material.vertexColors = true;
      if (o.material.normalScale) o.material.normalScale.setScalar(1.25);
      groundBlend(o.material, this.uniforms, wood ? { grade: [0.62, 0.56, 0.50], dirt: [0.16, 0.11, 0.07, 0.2] } : { dirt: [0.19, 0.13, 0.082, 0.75], moss: 0.30, grade: o.material.name === 'tower' ? [0.80, 0.76, 0.70] : [1.06, 1.0, 0.94] });
    });
    for (const g of root.children) {                 // jede Ruine steht auf dem Gelaende
      const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3());
      g.position.z += this.field.height(c.x, c.y);
    }
    this.group.add(root);
    this.ruins = root;
  }

  // Instanzen je Teil: place(i, m) schreibt die Weltmatrix, tint(i, c) die Farbe
  instances(parts, n, place, { tint = null, cast = true, material = null, name = '' } = {}) {
    const m = new THREE.Matrix4(), c = new THREE.Color(), list = [];
    for (const p of parts) {
      const mesh = new THREE.InstancedMesh(p.geometry, material || p.material, n);
      for (let i = 0; i < n; i++) {
        place(i, m);
        mesh.setMatrixAt(i, m.multiply(p.matrix));
        if (tint) { tint(i, c); mesh.setColorAt(i, c); }
      }
      mesh.castShadow = cast; mesh.receiveShadow = true;
      mesh.name = name;
      mesh.computeBoundingSphere();
      this.group.add(mesh);
      list.push(mesh);
    }
    return list;
  }

  buildRocks(root) {
    const { field } = this, parts = this.parts(root), seen = new Set(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
    for (const list of parts.values()) for (const { material } of list) {
      if (seen.has(material)) continue;
      seen.add(material);
      material.roughness = 0.88;
      groundBlend(material, this.uniforms, { dirt: [0.21, 0.145, 0.092, 0.20], moss: 0.12, grade: [1.0, 0.93, 0.84], grain: 1 });
    }
    const by = new Map();
    for (const r of field.meta.rocks || []) { if (!by.has(r[0])) by.set(r[0], []); by.get(r[0]).push(r); }
    const tilt = rng(3);
    for (const [kind, list] of by) {
      if (!parts.has(kind)) continue;
      this.instances(parts.get(kind), list.length, (i, m) => {
        const [, x, y, rot, sc, sink] = list[i], small = kind[0] === 's';
        q.setFromEuler(e.set((tilt() - 0.5) * (small ? 1.2 : 0.22), (tilt() - 0.5) * (small ? 1.2 : 0.22), rot, 'ZYX'));
        m.compose(p.set(x, y, field.height(x, y) - sink), q, s.setScalar(sc));
      }, { tint: (i, c) => { const v = 0.82 + tilt() * 0.36; c.setRGB(v * 1.02, v, v * 0.96); }, name: 'rock' });
    }
    // Schutt der Ruinen: kleine Felsformen im Ton des Mauerwerks
    const shapes = ['small_1', 'small_2', 'peb_1', 'peb_2', 'peb_3', 'peb_4'].map((k) => ({ parts: parts.get(k), len: parts.get(k)[0].geometry.boundingBox.clone().applyMatrix4(parts.get(k)[0].matrix).getSize(new THREE.Vector3()).length() / 1.5 }));
    shapes.forEach((shape, k) => {
      const list = (field.meta.rubble || []).filter((r) => r[6] === k);
      this.instances(shape.parts, list.length, (i, m) => {
        const [x, y, dz, rot, t, size] = list[i];
        q.setFromEuler(e.set(t, t * 0.6, rot, 'ZYX'));
        const f = size / shape.len;
        m.compose(p.set(x, y, field.height(x, y) + dz - size * 0.22), q, s.set(f * 1.1, f * 0.95, f * 1.05));
      }, { tint: (i, c) => { const v = 0.62 + tilt() * 0.42; c.setRGB(v, v * 0.93, v * 0.84); }, name: 'rubble' });
    });
  }

  buildPlants(root) {
    const { field } = this, parts = this.parts(root), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), r = rng(9), seen = new Set();
    for (const list of parts.values()) for (const { material: m } of list) {
      if (seen.has(m)) continue;
      seen.add(m);
      m.roughness = 0.9;
      groundBlend(m, this.uniforms, { dirt: [0.2, 0.14, 0.09, 0.12], moss: 0.15, grade: [0.80, 0.74, 0.68] });
    }
    const leafy = this.sway(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.82 }));
    for (const [k, o] of Object.entries(SHRUBS)) parts.set(k, [{ geometry: shrubGeometry(o), material: leafy, matrix: new THREE.Matrix4() }]);
    const by = new Map();
    for (const a of field.meta.plants || []) { if (!by.has(a[0])) by.set(a[0], []); by.get(a[0]).push(a); }
    for (const [kind, list] of by) {
      if (!parts.has(kind)) continue;
      this.instances(parts.get(kind), list.length, (i, m) => {
        const [, x, y, rot, sc] = list[i], [nx, ny, nz] = field.normal(x, y, 0.4), flat = /trunk|branch|stump/.test(kind);
        q.setFromAxisAngle(Z, rot);
        if (flat) q.premultiply(new THREE.Quaternion().setFromUnitVectors(Z, new THREE.Vector3(nx, ny, nz)));
        m.compose(p.set(x, y, field.height(x, y) - (kind[0] === 't' ? 0.10 : 0.02)), q, s.setScalar(sc));
      }, { tint: (i, c) => { const v = 0.8 + r() * 0.4; c.setRGB(v * 1.05, v, v * 0.86); }, name: 'plant' });
    }
  }

  // Wind fuer Straeucher (Spitzen mehr als Fuss) + durchscheinende Blaetter
  sway(material) {
    const u = { uTime: this.uniforms.uTime, uWind: this.wind, uSunDirW: this.uniforms.uSunDirW, uSunColW: this.uniforms.uSunColW };
    material.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uWind; varying vec3 vWp;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec3 iw = instanceMatrix[3].xyz; float hh = max((instanceMatrix * vec4(transformed, 0.0)).z, 0.0);
          float sw = sin(uTime * 1.7 + iw.x * 0.5 + iw.y * 0.3) + 0.5 * sin(uTime * 4.1 + iw.x * 2.0 + transformed.x * 30.0);
          transformed += (inverse(mat3(instanceMatrix)) * vec3(0.8, 0.5, 0.0)) * sw * hh * 0.030 * uWind;`)
        .replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform vec3 uSunDirW, uSunColW;')
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <opaque_fragment>', `
          float back = pow(max(dot(-normalize(cameraPosition - vWp), uSunDirW), 0.0), 4.0);
          outgoingLight += diffuseColor.rgb * uSunColW * back * 0.22 * clamp(dot(reflectedLight.directDiffuse, vec3(1.0)) * 4.0, 0.0, 1.0);
          #include <opaque_fragment>`);
    };
    return material;
  }

  buildPebbles() {
    const { field } = this, r = rng(21), g = new THREE.IcosahedronGeometry(1, 1), a = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i);
      const k = 0.78 + 0.44 * fbm(v.x * 1.7 + 9, v.y * 1.7 + v.z * 2.1 + 5, 2);
      a.setXYZ(i, v.x * k, v.y * k * 0.8, v.z * k * 0.55);
    }
    g.computeVertexNormals();
    const n = Math.round(5200 * (0.35 + 0.65 * this.tier.grass)), pos = [];
    for (let t = 0; t < n * 30 && pos.length < n; t++) {
      const x = (r() - 0.5) * 60, y = (r() - 0.5) * 52;
      if (r() > 0.10 + 0.95 * field.soil('gravel', x, y) + 0.16 * field.soil('earth', x, y) + 0.1 * field.soil('sand', x, y)) continue;
      pos.push([x, y, 0.010 + 0.045 * r() ** 3.2]);
    }
    const mat = groundBlend(new THREE.MeshStandardMaterial({ roughness: 0.9 }), this.uniforms, { dirt: [0.21, 0.145, 0.092, 0.03] });
    const q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
    [this.pebbles] = this.instances([{ geometry: g, material: mat, matrix: new THREE.Matrix4() }], pos.length, (i, m) => {
      const [x, y, sz] = pos[i];
      m.compose(p.set(x, y, field.height(x, y) + sz * 0.12), q.setFromEuler(e.set((r() - 0.5) * 0.8, (r() - 0.5) * 0.8, r() * 6.28)), s.set(sz * (0.8 + r() * 0.7), sz, sz));
    }, { tint: (i, c) => { const b = 0.20 + 0.30 * r(), w = r(); c.setRGB(b * (1.02 + 0.16 * w), b * (0.94 + 0.02 * w), b * (0.86 - 0.18 * w)); }, cast: false, name: 'pebbles' });
  }

  // ── Gras: Bueschel aus einzelnen Halmen, in 8-m-Zellen ────────────────────
  buildGrass() {
    const { field } = this, CELL = 8, cells = field.size / CELL, r = rng(77);
    const tuft = (blades, spread, tall, segs = 3, thick = 1) => {
      const pos = [], tip = [], nor = [], idx = [];
      for (let b = 0; b < blades; b++) {
        const a = r() * 6.283, rad = Math.sqrt(r()) * spread, bx = Math.cos(a) * rad, by = Math.sin(a) * rad;
        const yaw = r() * 6.283, h = tall * (0.45 + 0.75 * r()), w = (0.0034 + 0.0032 * r()) * thick, lean = (0.18 + 0.75 * r()) * h, dx = Math.cos(yaw), dy = Math.sin(yaw), o = pos.length / 3;
        const ox = Math.cos(a) * 0.5 + dx * 0.5, oy = Math.sin(a) * 0.5 + dy * 0.5;
        for (let k = 0; k <= segs; k++) {
          const t = k / segs, ww = w * (1 - t * 0.92), f = lean * t * t, z = h * (t - 0.28 * t * t * (lean / h));
          const cx = bx + ox * f, cy = by + oy * f;
          const nx = ox * 0.55, ny = oy * 0.55;
          if (k < segs) { pos.push(cx - dy * ww, cy + dx * ww, z, cx + dy * ww, cy - dx * ww, z); tip.push(t, t); nor.push(nx, ny, 0.83, nx, ny, 0.83); } else { pos.push(cx, cy, z); tip.push(1); nor.push(nx, ny, 0.83); }
        }
        for (let k = 0; k < segs - 1; k++) { const e = o + k * 2; idx.push(e, e + 1, e + 2, e + 1, e + 3, e + 2); }
        idx.push(o + segs * 2 - 2, o + segs * 2 - 1, o + segs * 2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1));
      g.setIndex(idx);
      return g;
    };
    const geos = [tuft(34, 0.13, 0.30), tuft(26, 0.09, 0.42), tuft(30, 0.17, 0.17)];
    const thin = [tuft(11, 0.14, 0.30, 2, 2.6), tuft(9, 0.10, 0.42, 2, 2.6), tuft(10, 0.18, 0.17, 2, 2.6)];
    const mat = this.grassMaterial = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0, side: THREE.DoubleSide });
    const u = { ...this.uniforms, uWind: this.wind };
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
          attribute float aTip; varying float vTip; varying vec3 vWp; varying vec2 vRoot;
          uniform float uTime, uWind; uniform sampler2D tNoise, tTrack; uniform vec4 uTrack;`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal;')
        .replace('#include <begin_vertex>', `vec3 transformed = position; vTip = aTip;
          vec3 root = instanceMatrix[3].xyz; vRoot = root.xy;
          float hh = aTip * aTip;
          vec2 gust = texture2D(tNoise, root.xy * 0.018 - vec2(uTime * 0.035, uTime * 0.016)).rg - 0.35;
          float fl = sin(uTime * 3.1 + root.x * 3.0 + root.y * 2.0 + position.x * 25.0) * 0.12;
          float press = 0.0; vec2 tuv = (root.xy + position.xy - uTrack.xy) * uTrack.zw;
          if (all(greaterThan(tuv, vec2(0.0))) && all(lessThan(tuv, vec2(1.0)))) press = textureLod(tTrack, tuv, 1.5).r;
          mat3 gInv = inverse(mat3(instanceMatrix));
          transformed += gInv * vec3((gust * 1.5 + fl) * uWind * hh * 0.20, 0.0);
          transformed.z *= 1.0 - 0.86 * press;`)
        .replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTip; varying vec3 vWp; varying vec2 vRoot; uniform vec3 uSunDirW, uSunColW; uniform sampler2D tNoise; uniform float uMoist;')
        .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
          float n1 = texture2D(tNoise, vRoot * 0.043).b, n2 = texture2D(tNoise, vRoot * 0.9).r;
          diffuseColor.rgb *= mix(0.34, 1.18, smoothstep(0.0, 0.85, vTip)) * mix(0.78, 1.2, n2) * mix(0.85, 1.12, n1) * mix(1.0, 0.8, uMoist);`)
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <opaque_fragment>', /* glsl */`
          vec3 vw = normalize(cameraPosition - vWp); float back = pow(max(dot(-vw, uSunDirW), 0.0), 5.0);
          outgoingLight += diffuseColor.rgb * uSunColW * back * vTip * 0.32 * clamp(dot(reflectedLight.directDiffuse, vec3(1.0)) * 4.0, 0.0, 1.0);
          #include <opaque_fragment>`);
    };
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), N = new THREE.Vector3();
    const boxes = field.meta.boxes || [], discs = field.meta.discs || [];
    this.cells = [];
    const per = Math.round(620 * this.tier.grass);
    for (let cj = 0; cj < cells; cj++) for (let ci = 0; ci < cells; ci++) {
      const x0 = ci * CELL - field.half, y0 = cj * CELL - field.half, lists = [[], [], []];
      for (let t = 0; t < per * 3 && lists[0].length + lists[1].length + lists[2].length < per; t++) {
        const x = x0 + r() * CELL, y = y0 + r() * CELL, g = field.soil('grass', x, y), z = field.height(x, y), above = z - field.water;
        if (above < 0.015) continue;
        const patch = fbm(x * 0.42 + 7, y * 0.42 - 3, 3), shore = smooth(0.5, 0.06, above);
        const dens = clamp(g * 1.15 * smooth(0.30, 0.60, patch + 0.12) + 0.030 + 0.40 * shore * smooth(0.42, 0.58, patch), 0, 1);
        if (r() > dens) continue;
        if (boxes.some(([bx, by, lx, ly, rot]) => { const dx = x - bx, dy = y - by, k = Math.cos(rot), n = Math.sin(rot); return Math.abs(dx * k + dy * n) < lx / 2 - 0.1 && Math.abs(-dx * n + dy * k) < ly / 2 - 0.1 && r() > 0.25; })) continue;
        if (discs.some(([dx, dy, dr]) => (x - dx) ** 2 + (y - dy) ** 2 < (dr * 0.8) ** 2)) continue;
        const dry = clamp(0.80 - 0.75 * shore - 0.35 * smooth(0.5, 0.75, fbm(x * 0.11, y * 0.11 + 30, 3)) + (r() - 0.5) * 0.5, 0, 1);
        lists[g < 0.25 ? 2 : r() < 0.34 ? 1 : r() < 0.55 ? 0 : 2].push([x, y, z, dry, r(), r()]);
      }
      lists.forEach((list, k) => {
        if (!list.length) return;
        const mesh = new THREE.InstancedMesh(geos[k], mat, list.length);
        list.forEach(([x, y, z, dry, a, b], i) => {
          field.normal(x, y, 0.3, N.arr || (N.arr = [0, 0, 1]));
          N.set(N.arr[0], N.arr[1], N.arr[2]);
          q.setFromUnitVectors(Z, N).multiply(q2.setFromAxisAngle(Z, a * 6.283));
          const sc = 0.62 + 0.75 * b;
          m.compose(p.set(x, y, z - 0.012), q, s.set(sc, sc, sc * (0.75 + 0.5 * a)));
          mesh.setMatrixAt(i, m);
          // trocken = Stroh, feucht = Oliv
          c.setRGB(0.155 + 0.36 * dry, 0.150 + 0.235 * dry, 0.042 + 0.088 * dry);
          mesh.setColorAt(i, c);
        });
        mesh.receiveShadow = true;
        mesh.computeBoundingSphere();
        mesh.userData.full = list.length;
        mesh.userData.lod = [geos[k], thin[k]];
        this.grass.add(mesh);
        this.cells.push(mesh);
      });
    }
    this.grassCount = this.cells.reduce((a, b) => a + b.userData.full, 0);
    this.group.add(this.grass);
  }

  // Bildqualitaet: weniger Gras = nur ein Teil jeder Zelle, mehr = neu wachsen lassen
  setTier(tier) {
    const more = tier.grass > this.tier.grass;
    this.density = more ? 1 : Math.min(1, tier.grass / this.tier.grass);
    if (!more) return;
    this.tier = tier;
    for (const m of this.cells) { this.grass.remove(m); m.dispose(); }
    for (const g of new Set(this.cells.flatMap((m) => m.userData.lod))) g.dispose();
    this.grassMaterial.dispose();
    this.buildGrass();
  }

  // Fernes Gras ausduennen (Reihenfolge in jeder Zelle ist zufaellig)
  update(camera) {
    const c = camera.position;
    for (const m of this.cells) {
      const d = Math.max(0, m.boundingSphere.center.distanceTo(c) - m.boundingSphere.radius * 0.6);
      const near = d < (m.geometry === m.userData.lod[0] ? 9.5 : 8.5);      // Umschalten mit Totband
      if ((m.geometry === m.userData.lod[0]) !== near) m.geometry = m.userData.lod[near ? 0 : 1];
      m.count = Math.max(1, Math.round(m.userData.full * (this.density ?? 1) * (1 - 0.55 * smooth(14, 46, d))));
    }
  }

  dispose() {
    this.group.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [].concat(o.material || [])) { for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap']) m[k]?.dispose(); m.dispose(); } });
  }
}

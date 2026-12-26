// ── Szene "Demining": Trainingsziele, Stoerkoerper, Markierungen ────────────
//
// Abstrakte Uebungskoerper ohne Technik im Inneren: nur Form, Groesse und Metallanteil,
// damit die Sensoren etwas zu unterscheiden haben. Vergraben sind sie erst sichtbar,
// wenn der Rover sie geortet hat (Roentgenblick) oder die Uebungsleitung sie zeigt.
import * as THREE from 'three';
import { fbm, rng } from './field.js';

const V2 = (a) => a.map(([x, y]) => new THREE.Vector2(x, y));
// Profile (Radius, Hoehe) - z = 0 ist die Oberkante
const PROFILE = {
  at: V2([[0, -0.095], [0.135, -0.095], [0.150, -0.080], [0.152, -0.030], [0.140, -0.012], [0.098, -0.010], [0.094, 0.0], [0, 0.0]]),
  ap: V2([[0, -0.042], [0.038, -0.042], [0.044, -0.034], [0.044, -0.014], [0.036, -0.007], [0.020, -0.006], [0.018, 0.0], [0, 0.0]]),
  apm: V2([[0, -0.090], [0.040, -0.090], [0.048, -0.082], [0.048, -0.022], [0.040, -0.012], [0.012, -0.010], [0.010, 0.0], [0, 0.0]]),
  can: V2([[0, -0.110], [0.034, -0.110], [0.036, -0.106], [0.036, -0.004], [0.034, 0.0], [0, 0.0]]),
};
export const TYPES = {
  at: { color: [0.105, 0.115, 0.058], metal: 0.55, ring: [0.30, 0.30, 0.28] },
  ap: { color: [0.120, 0.090, 0.045], metal: 0.0, ring: [0.06, 0.06, 0.05] },
  apm: { color: [0.090, 0.098, 0.060], metal: 0.45, ring: [0.35, 0.33, 0.28] },
  uxo: { color: [0.150, 0.075, 0.035], metal: 0.6, ring: [0.4, 0.36, 0.3] },
  can: { color: [0.26, 0.13, 0.055], metal: 0.55 },
  scrap: { color: [0.20, 0.10, 0.050], metal: 0.6 },
  nail: { color: [0.17, 0.095, 0.055], metal: 0.7 },
  case: { color: [0.42, 0.29, 0.09], metal: 0.85 },
  stone: { color: [0.22, 0.19, 0.155], metal: 0 },
};

function shape(kind) {
  if (PROFILE[kind]) { const g = new THREE.LatheGeometry(PROFILE[kind], 40); g.rotateX(Math.PI / 2); g.computeVertexNormals(); return g; }
  if (kind === 'uxo') { const g = new THREE.LatheGeometry(V2([[0, -0.20], [0.012, -0.20], [0.017, -0.13], [0.030, -0.10], [0.0405, -0.03], [0.0405, 0.04], [0.031, 0.11], [0.013, 0.155], [0.010, 0.185], [0, 0.19]]), 32); g.rotateZ(Math.PI / 2 - 0.22); return g; }
  if (kind === 'nail') { const g = new THREE.CylinderGeometry(0.0035, 0.0025, 0.10, 8); g.rotateZ(Math.PI / 2 - 0.1); return g; }
  if (kind === 'case') { const g = new THREE.CylinderGeometry(0.0045, 0.0060, 0.045, 14); g.rotateZ(Math.PI / 2 - 0.15); return g; }
  const g = new THREE.IcosahedronGeometry(kind === 'stone' ? 0.085 : 0.055, 2), a = g.attributes.position, r = rng(kind === 'stone' ? 3 : 8), v = new THREE.Vector3(), o = [r() * 9, r() * 9];
  for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); const k = 0.62 + 0.8 * fbm(v.x * 22 + o[0], v.y * 22 + v.z * 19 + o[1], 3); a.setXYZ(i, v.x * k * 1.2, v.y * k, v.z * k * (kind === 'stone' ? 0.8 : 0.22)); }
  g.computeVertexNormals();
  return g;
}

// Leuchtende Silhouette durch den Boden hindurch
const GHOST = () => new THREE.ShaderMaterial({
  transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uCol: { value: new THREE.Vector3(1, 0.3, 0.1) }, uTime: { value: 0 }, uA: { value: 1 } },
  vertexShader: 'varying vec3 vN, vV; varying float vZ; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); vZ = w.z; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: 'uniform vec3 uCol; uniform float uTime, uA; varying vec3 vN, vV; varying float vZ; void main() { float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.6); float s = 0.75 + 0.25 * sin(vZ * 420.0 - uTime * 5.0); gl_FragColor = vec4(uCol * (0.16 + 1.25 * f) * s * uA, 1.0); }',
});

export class Targets {
  constructor({ field, uniforms }) {
    Object.assign(this, { field, uniforms });
    this.group = new THREE.Group();
    this.group.name = 'targets';
    this.shapes = new Map(); this.mats = new Map();
    this.items = new Map();                 // id → { mesh, ghost, info }
    this.time = 0;
    this.flags = new Map();
    this.scorch = [];
    this.buildFlag();
  }

  geometry(k) { if (!this.shapes.has(k)) this.shapes.set(k, shape(k)); return this.shapes.get(k); }

  material(k) {
    if (!this.mats.has(k)) { const t = TYPES[k] || TYPES.scrap; this.mats.set(k, new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...t.color), metalness: t.metal * 0.5, roughness: 0.62 })); }
    return this.mats.get(k);
  }

  // Liste aus /demining_rover/truth: {id, kind, x, y, depth, tilt, yaw, state}
  setTruth(list, show) {
    const keep = new Set();
    for (const it of list || []) {
      keep.add(it.id);
      let e = this.items.get(it.id);
      if (!e || e.info.kind !== it.kind) {
        if (e) this.drop(it.id);
        const g = this.geometry(it.kind);
        e = { mesh: new THREE.Mesh(g, this.material(it.kind)), ghost: new THREE.Mesh(g, GHOST()) };
        e.mesh.castShadow = e.mesh.receiveShadow = true;
        e.ghost.renderOrder = 30;
        this.group.add(e.mesh, e.ghost);
        this.items.set(it.id, e);
      }
      e.info = it;
      const z = this.field.height(it.x, it.y) - it.depth;
      for (const m of [e.mesh, e.ghost]) { m.position.set(it.x, it.y, z); m.rotation.set(it.tilt || 0, (it.tilt || 0) * 0.6, it.yaw || 0); }
      const gone = it.state === 'neutralised' || it.state === 'removed';
      e.mesh.visible = !gone && it.depth < 0.012;                        // nur was wirklich herausschaut
      e.ghost.visible = !gone && !!show;
      e.ghost.material.uniforms.uCol.value.set(...(it.mine ? [1.0, 0.22, 0.10] : [0.55, 0.62, 0.70]));
    }
    for (const id of [...this.items.keys()]) if (!keep.has(id)) this.drop(id);
  }

  drop(id) { const e = this.items.get(id); if (!e) return; this.group.remove(e.mesh, e.ghost); e.ghost.material.dispose(); this.items.delete(id); }

  // Vom Rover bestimmtes Ziel als Silhouette (Form nach Klasse, Tiefe nach Messung)
  setFound(list) {
    const keep = new Set();
    for (const d of list) {
      if (!d.shape) continue;
      const id = `found:${d.id}`;
      keep.add(id);
      let e = this.flags.get(id);
      if (!e) { e = new THREE.Mesh(this.geometry(d.shape), GHOST()); e.renderOrder = 31; this.group.add(e); this.flags.set(id, e); }
      e.geometry = this.geometry(d.shape);
      e.position.set(d.x, d.y, this.field.height(d.x, d.y) - Math.max(0.01, d.depth || 0.05));
      e.material.uniforms.uCol.value.set(...(d.done ? [0.10, 0.9, 0.3] : [1.0, 0.34, 0.10]));
      e.visible = !d.done;
    }
    for (const [id, e] of this.flags) if (id.startsWith('found:') && !keep.has(id)) { this.group.remove(e); e.material.dispose(); this.flags.delete(id); }
  }

  buildFlag() {                              // Markierungsfahne: roter Wimpel = gefaehrlich, gruen = geraeumt
    const pole = new THREE.CylinderGeometry(0.005, 0.006, 0.62, 10); pole.rotateX(Math.PI / 2); pole.translate(0, 0, 0.31);
    this.poleGeo = pole;
    this.poleMat = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.7, 0.7, 0.66), roughness: 0.4, metalness: 0.2 });
    const c = new THREE.PlaneGeometry(0.22, 0.15, 8, 3); c.rotateX(Math.PI / 2); c.translate(0.112, 0, 0.535);
    this.clothGeo = c;
    this.clothMat = {};
    for (const [k, col] of [['red', [0.62, 0.02, 0.012]], ['green', [0.02, 0.32, 0.075]]]) {
      const m = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...col), roughness: 0.75, side: THREE.DoubleSide });
      m.onBeforeCompile = (sh) => { sh.uniforms.uTime = this.uniforms.uTime; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat fk = position.x / 0.22; transformed.y += sin(uTime * 7.0 + position.x * 26.0 + modelMatrix[3].x * 3.0) * 0.022 * fk; transformed.z -= 0.03 * fk * fk;'); };
      this.clothMat[k] = m;
    }
  }

  flag(color) {                              // eine Fahne, Fuss im Ursprung
    const e = new THREE.Group(), p = new THREE.Mesh(this.poleGeo, this.poleMat), c = new THREE.Mesh(this.clothGeo, this.clothMat[color] || this.clothMat.red);
    p.castShadow = c.castShadow = true;
    e.add(p, c);
    e.userData.cloth = c;
    return e;
  }

  rolled() {                                 // gerollte Fahne im Koecher
    const e = new THREE.Group(), p = new THREE.Mesh(this.poleGeo, this.poleMat);
    this.rollGeo ||= new THREE.CylinderGeometry(0.013, 0.011, 0.15, 12).rotateX(Math.PI / 2).translate(0, 0, 0.535);
    const c = new THREE.Mesh(this.rollGeo, this.clothMat.red);
    p.castShadow = c.castShadow = true;
    e.add(p, c);
    return e;
  }

  setFlags(list) {                           // [{id, x, y, color}]
    const keep = new Set();
    for (const f of list) {
      const id = `flag:${f.id}`;
      keep.add(id);
      let e = this.flags.get(id);
      if (!e) {
        e = this.flag(f.color);
        e.rotation.z = 0.5;
        this.group.add(e); this.flags.set(id, e);
      }
      e.userData.cloth.material = this.clothMat[f.color] || this.clothMat.red;
      e.position.set(f.x, f.y, this.field.height(f.x, f.y) - 0.04);
    }
    for (const [id, e] of this.flags) if (id.startsWith('flag:') && !keep.has(id)) { this.group.remove(e); this.flags.delete(id); }
  }

  update(dt) { this.time += dt; for (const e of this.items.values()) if (e.ghost.visible) e.ghost.material.uniforms.uTime.value = this.time; for (const [k, e] of this.flags) if (k.startsWith('found:')) e.material.uniforms.uTime.value = this.time; }

  dispose() {
    for (const g of this.shapes.values()) g.dispose();
    for (const m of this.mats.values()) m.dispose();
    for (const m of Object.values(this.clothMat)) m.dispose();
    for (const e of this.items.values()) e.ghost.material.dispose();
    this.poleGeo.dispose(); this.clothGeo.dispose(); this.rollGeo?.dispose(); this.poleMat.dispose();
  }
}

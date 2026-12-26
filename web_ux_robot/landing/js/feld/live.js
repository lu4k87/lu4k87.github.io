// ── Szene "Demining": Zustand aus ROS → Bild ────────────────────────────────
//
// Nimmt die JSON-Topics /demining_rover/{state,map,detections,plan,truth} entgegen und
// stellt daraus Rover, Messbild, Funde, Weg, Kapseln und Ausbrand. Kennt kein roslib:
// js/demining.js ruft nur die Methoden auf (Aufzeichnungen und Tests ebenso).
import * as THREE from 'three';
import { clamp, fbm } from './field.js';
import { MAX_DET, RING } from './overlay_glsl.js';

const ARRAY = { x: 1.047, half: [0.055, 0.90] };
export const SAFE_R = 6.0;                                     // m: Sicherheitsabstand beim Ausbrand (mission.py SAFE)
const RADIUS = { suspect: 0.36, mine: 0.42, marked: 0.42, clutter: 0.24, rejected: 0.24, cleared: 0.36 };
const KIND = { suspect: RING.suspect, mine: RING.mine, marked: RING.mine, clutter: RING.clutter, rejected: RING.clutter, cleared: RING.cleared };
const ON_THE_WAY = new Set(['transit', 'survey', 'retreat', 'return', 'goto', 'home']);
const DANGER = new Set(['retreat', 'armed', 'burn']);
const LED = (s) => (s.block ? 'stop' : ['await', 'armed', 'guard'].includes(s.phase) || s.paused ? 'warn' : s.phase === 'done' ? 'ok' : s.busy || s.mode === 'manual' ? 'work' : 'idle');

const MAX_CELLS = 4e6;                                             // Messbild: 80 x 80 m mit 10 cm sind 0,64 Mio.

// Messbild auspacken, nie mehr als angekuendigt (eine kleine Nachricht kann riesig werden)
async function inflate(b64, size) {
  const raw = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), out = new Uint8Array(size);
  const parts = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  let n = 0;
  for (let p = await parts.read(); !p.done; p = await parts.read()) {
    if (n + p.value.length > size) { parts.cancel().catch(() => {}); n = -1; break; }
    out.set(p.value, n);
    n += p.value.length;
  }
  if (n !== size) throw new Error('scan map does not match its size');
  return out;
}

export class Live {
  constructor(scene) {
    this.s = scene;
    this.state = null; this.det = []; this.world = null; this.items = [];
    this.reveal = false; this.xray = true;
    this.group = new THREE.Group();
    this.group.name = 'live';
    this.pods = new Map(); this.spots = new Map();
    this.foot = 0; this.probe = 0; this.safe = 0; this.area = 0;
    this.glow = new THREE.PointLight(0xffffff, 0, 9, 1.8);         // Feuerschein; Staerke 0 = aus
    this.glow.color.setRGB(1, 0.42, 0.12);
    this.group.add(this.glow);
    this.buildPath();
    scene.scene.add(this.group);
    scene.hidden.push(this.path);
  }

  // ── Topics ────────────────────────────────────────────────────────────────
  setState(d, now = performance.now() / 1000) {
    this.state = d;
    const f = d.mode === 'manual' ? 1 : d.sim?.factor || 1, [x, y, yaw] = d.pose;
    this.s.rover.push({
      x, y, yaw, v: d.v * f, w: d.w * f, arm: d.q, grip: d.grip, probe: d.probe, fold: d.fold, head: d.head, lights: d.lights ? 1 : 0, pods: d.pods, carry: d.carry,
      beacon: (d.busy && !d.paused && d.phase !== 'await') || d.phase === 'armed' ? 1 : 0, led: LED(d),
    }, now);
    if (d.sim && d.sim.moisture !== this.moist) { this.moist = d.sim.moisture; this.s.setMoisture(d.sim.moisture); }
    if (d.sim?.light && d.sim.light !== this.s.light) this.s.setLight(d.sim.light).catch((e) => console.error('[demining] light', e));
    const a = d.area, u = this.s.overlay;
    if (a && !this.preview) u.uArea.value.set(a.x + a.w / 2, a.y + a.h / 2, a.w / 2, a.h / 2);
    this.rings();
  }

  async setMap(m) {
    if (!(Number.isInteger(m.w) && Number.isInteger(m.h) && m.w > 0 && m.h > 0 && m.w * m.h <= MAX_CELLS)) throw new Error('scan map has no usable size');
    const bytes = await inflate(m.data, m.w * m.h);
    const u = this.s.overlay;
    if (!this.scan || this.scan.w !== m.w || this.scan.h !== m.h) {
      this.scan?.tex.dispose();
      const data = new Uint8Array(m.w * m.h * 2), tex = new THREE.DataTexture(data, m.w, m.h, THREE.RGFormat);
      tex.minFilter = tex.magFilter = THREE.LinearFilter;
      this.scan = { w: m.w, h: m.h, data, tex, goal: data.slice(), busy: 0 };
      u.tScan.value = tex;
      u.uScan.value.set(m.x0, m.y0, 1 / (m.w * m.cell), 1 / (m.h * m.cell));
    }
    const { goal } = this.scan;
    for (let i = 0; i < bytes.length; i++) { const v = bytes[i]; goal[2 * i] = v ? v - 1 : 0; goal[2 * i + 1] = v ? 255 : 0; }
    this.scan.busy = 1;
    return bytes;                                              // fuer den Lageplan (js/demining.js)
  }

  setDetections(d) { this.det = d.items || []; this.rings(); this.showFound(); }

  setPlan(d) { this.lanes = d.lanes || []; this.setPath(d.path || []); this.s.overlay.uLane.value = 0; }

  setTruth(d) {
    this.world = d;
    this.items = d.items || [];
    this.s.targets.setTruth(this.items, this.reveal);
    this.s.targets.setFlags((d.flags || []).map((f, i) => ({ id: i, ...f })));
    const keep = new Set();
    for (const p of d.placed || []) {
      const id = `${p.x},${p.y}`;
      keep.add(id);
      if (!this.pods.has(id)) {
        const m = this.s.rover.podMesh.clone(true);
        m.position.set(p.x, p.y, this.s.field.height(p.x, p.y) - 0.01);
        this.group.add(m);
        this.pods.set(id, { mesh: m, info: p, since: 0 });
      }
      const e = this.pods.get(id);
      e.info = p;
      if (p.state !== 'ready' && !this.spots.has(id)) this.addScorch(id, p.x, p.y);
    }
    for (const [id, e] of this.pods) if (!keep.has(id)) { this.group.remove(e.mesh); this.pods.delete(id); }
    for (const [id, m] of this.spots) if (!keep.has(id)) { this.group.remove(m); m.geometry.dispose(); this.spots.delete(id); }
  }

  setReveal(on) { this.reveal = on; this.s.targets.setTruth(this.items, on); }

  setXray(on) { this.xray = on; this.showFound(); }

  showFound() { this.s.targets.setFound(this.xray ? this.det.filter((d) => d.state === 'mine' || d.state === 'marked').map((d) => ({ id: d.id, x: d.x, y: d.y, depth: d.depth, shape: d.kind })) : []); }

  rings() {
    const u = this.s.overlay, list = this.det.slice(-MAX_DET), s = this.state;
    list.forEach((d, i) => u.uDet.value[i].set(d.x, d.y, RADIUS[d.state] || 0.3, KIND[d.state] || 0));
    u.uDetN.value = list.length;
    const sel = s?.active || s?.selected;
    u.uSel.value = sel ? list.findIndex((d) => d.id === sel) : -1;
  }

  // ── Weg: Band mit laufenden Winkeln auf dem Boden ─────────────────────────
  buildPath() {
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      uniforms: { uTime: this.s.overlay.uTime, uCol: { value: new THREE.Vector3(0.85, 0.97, 1.0) }, uA: { value: 0 } },
      vertexShader: 'attribute vec2 st; varying vec2 vS; void main() { vS = st; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uTime, uA; uniform vec3 uCol; varying vec2 vS;
        void main() { float e = fwidth(vS.x) * 1.6 + 0.02, p = fract(vS.x * 1.7 - uTime * 1.1 + abs(vS.y) * 0.42);
          float a = smoothstep(0.0, e, p) * (1.0 - smoothstep(0.46, 0.46 + e, p)) * (1.0 - smoothstep(0.80, 1.0, abs(vS.y)));
          gl_FragColor = vec4(uCol, a * uA * 0.75); }`,
    });
    this.path = new THREE.Mesh(new THREE.BufferGeometry(), m);
    this.path.frustumCulled = false;
    this.path.renderOrder = 5;
    this.path.visible = false;
    this.group.add(this.path);
  }

  setPath(pts) {
    this.path.geometry.dispose();
    const g = this.path.geometry = new THREE.BufferGeometry(), P = [], S = [], I = [];
    this.route = pts;
    if (pts.length < 2) { this.path.visible = false; return; }
    const { field } = this.s, line = [];
    for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 0.16)); for (let k = 0; k < n; k++) line.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]); }
    line.push(pts[pts.length - 1]);
    let s = 0;
    for (let i = 0; i < line.length; i++) {
      const a = line[Math.max(0, i - 2)], b = line[Math.min(line.length - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, [x, y] = line[i];
      if (i) s += Math.hypot(x - line[i - 1][0], y - line[i - 1][1]);
      for (const k of [-1, 0, 1]) { const X = x + nx * k * 0.075, Y = y + ny * k * 0.075; P.push(X, Y, Math.max(field.height(X, Y), field.water) + 0.022); S.push(s, k); }
      if (i) { const o = (i - 1) * 3; I.push(o, o + 3, o + 1, o + 1, o + 3, o + 4, o + 1, o + 4, o + 2, o + 2, o + 4, o + 5); }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('st', new THREE.Float32BufferAttribute(S, 2));
    g.setIndex(I);
    this.path.visible = true;
  }

  // Brandfleck: kleines Stueck Gelaende, dunkel ueberzeichnet
  addScorch(id, x, y) {
    const n = 14, r = 0.62, g = new THREE.PlaneGeometry(2 * r, 2 * r, n, n), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const X = x + p.getX(i), Y = y + p.getY(i); p.setXYZ(i, X, Y, this.s.field.height(X, Y) + 0.012); }
    if (!this.scorchMat) {
      const c = document.createElement('canvas'), k = c.width = c.height = 128, q = c.getContext('2d', { willReadFrequently: true }), im = q.createImageData(k, k);
      for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const u = (i / k) * 2 - 1, v = (j / k) * 2 - 1, d = Math.hypot(u, v) + (fbm(i * 0.09, j * 0.09, 3) - 0.5) * 0.75, a = clamp(1 - (d - 0.12) / 0.62, 0, 1); im.data.set([20, 14, 10, 235 * a * a * (3 - 2 * a)], (j * k + i) * 4); }
      q.putImageData(im, 0, 0);
      this.scorchMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    }
    const m = new THREE.Mesh(g, this.scorchMat);
    m.receiveShadow = true;
    m.userData.age = 0;
    this.group.add(m);
    this.spots.set(id, m);
  }

  // ── je Bild ───────────────────────────────────────────────────────────────
  update(dt) {
    const { s, state: d } = this, u = s.overlay, r = s.rover.state, k = (v, on, rate = 5) => v + ((on ? 1 : 0) - v) * (1 - Math.exp(-dt * rate));
    if (this.scan?.busy > 0) {                                  // neue Messwerte weich einblenden
      this.scan.busy -= dt * 2.2;
      const { data, goal, tex } = this.scan, a = this.scan.busy <= 0 ? 1 : 1 - Math.exp(-dt * 8);
      for (let i = 0; i < data.length; i++) { const e = goal[i] - data[i]; if (e) data[i] += a === 1 ? e : Math.sign(e) * Math.ceil(Math.abs(e) * a); }
      tex.needsUpdate = true;
    }
    if (!d) return;
    this.foot = k(this.foot, r.fold < 0.06 && (d.phase === 'survey' || d.mode === 'manual'), 7);
    const c = Math.cos(r.yaw), n = Math.sin(r.yaw);
    u.uFoot.value.set(r.x + ARRAY.x * c, r.y + ARRAY.x * n, r.yaw, this.foot > 0.01 ? this.foot : 0);
    u.uFootHalf.value.set(...ARRAY.half, 0);
    this.probe = k(this.probe, r.probe > 0.93 && (d.phase === 'inspect' || d.phase === 'recheck'), 7);
    if (this.probe > 0.01) { const p = s.rover.world('probe', (this.tmp ||= new THREE.Vector3())); u.uProbe.value.set(p.x, p.y, 0.11, this.probe); } else u.uProbe.value.w = 0;
    this.safe = k(this.safe, DANGER.has(d.phase), 3);
    const act = d.active && this.det.find((e) => e.id === d.active);
    if (act) this.danger = act;
    if (this.danger) u.uSafe.value.set(this.danger.x, this.danger.y, SAFE_R, this.safe > 0.01 ? this.safe : 0);
    s.rig.watch((d.phase === 'armed' || d.phase === 'burn') && this.danger ? this.danger : null);
    this.area = k(this.area, true, 3);
    u.uAreaOn.value = this.area;
    this.way = k(this.way || 0, ON_THE_WAY.has(d.phase) && !d.block, 5);
    this.path.material.uniforms.uA.value = this.way;
    // Kapseln und Ausbrand
    let fire = 0;
    for (const e of this.pods.values()) {
      const { x, y, state, burn } = e.info, z = s.field.height(x, y);
      if (state === 'burning') { const q = Math.min(1, burn * 8) * (1 - Math.max(0, burn - 0.82) / 0.18 * 0.8); s.fx.burn(x, y, z, q, dt); fire = Math.max(fire, q); this.glow.position.set(x, y, z + 0.45); } else if (state === 'spent') { e.since += dt; if (e.since < 9 && Math.random() < dt * 5 * (1 - e.since / 9)) s.fx.smoke(x, y, z + 0.1, 0.16); }
      e.mesh.visible = state === 'ready' || (state === 'burning' && burn < 0.75);
    }
    this.glow.intensity = fire * (15 + 6 * Math.sin(s.time * 31) + 5 * Math.sin(s.time * 47));
  }

  dispose() { this.path.geometry.dispose(); this.path.material.dispose(); this.scan?.tex.dispose(); this.scorchMat?.map.dispose(); this.scorchMat?.dispose(); for (const m of this.spots.values()) m.geometry.dispose(); this.s.scene.remove(this.group); }
}

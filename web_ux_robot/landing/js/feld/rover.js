// ── Szene "Demining": Rover (Clearpath Warthog W200 + UFACTORY xArm 6) ──────
//
// Lage kommt als x, y, Fahrtrichtung; Hoehe, Neigung und Wippen rechnet der Browser
// aus demselben Gelaende wie der ROS-Knoten rover_sim - so sitzt jedes Rad auf dem
// Boden, auch zwischen zwei Nachrichten. Gelenke und Drehpunkte wie im URDF.
import * as THREE from 'three';
import { clamp, lerp, smooth } from './field.js';
import { gltf, unpack } from './nature.js';

export const GEO = { wx: 0.457, wy: 0.568, r: 0.30, base: 0.288, foldAngle: 1.47, arrayX: 1.047, arrayHalf: [0.13, 0.90], arrayZ: -0.212, probeOut: 0.30 };
export const LOOKS = {
  polar: { paint: [0.60, 0.585, 0.54], accent: [0.86, 0.20, 0.018] },
  graphite: { paint: [0.072, 0.078, 0.086], accent: [0.90, 0.22, 0.016] },
  signal: { paint: [0.86, 0.52, 0.020], accent: [0.030, 0.032, 0.035] },
};
const DUST = [0.315, 0.222, 0.145];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Staub und Schlamm sitzen auf dem Lack fest (Koordinaten des Bauteils, nicht der Welt)
function weather(m, uniforms, { low = 0.34, high = -0.20, amount = 1, wheel = false, clean = false }) {
  const u = { tNoise: uniforms.tNoise, uDustAmt: uniforms.uDustAmt, uMud: uniforms.uMud };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp, vLn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLp = position; vLn = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp, vLn; uniform sampler2D tNoise; uniform float uDustAmt, uMud;')
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        vec3 lw = abs(vLn); lw *= lw; lw /= lw.x + lw.y + lw.z;
        vec4 dA = texture2D(tNoise, vLp.yz * 1.1) * lw.x + texture2D(tNoise, vLp.xz * 1.1) * lw.y + texture2D(tNoise, vLp.xy * 1.1) * lw.z;
        vec4 dB = texture2D(tNoise, vLp.yz * 5.3) * lw.x + texture2D(tNoise, vLp.xz * 5.3) * lw.y + texture2D(tNoise, vLp.xy * 5.3) * lw.z;
        ${wheel ? `float rr = length(vLp.xz); float dirt = (1.0 - smoothstep(0.268, 0.305, rr)) * smoothstep(0.10, 0.20, rr) * 0.75 + smoothstep(0.25, 0.75, dA.r) * 0.35;`
    : `float lowZ = ${clean ? '0.0' : `1.0 - smoothstep(${high.toFixed(3)}, ${low.toFixed(3)}, vLp.z + (dA.g - 0.5) * 0.22)`};
        float dirt = lowZ * 0.95 + max(vLn.z, 0.0) * 0.32 * dA.r + 0.10 * dA.b;`}
        dirt = clamp(dirt * smoothstep(0.10, 0.62, dB.r + dirt * 0.45) * uDustAmt * ${amount.toFixed(2)}, 0.0, 0.92);
        float mud = clamp(${wheel ? '1.0' : 'lowZ'} * smoothstep(0.35, 0.7, dB.g) * uMud, 0.0, 0.9);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${DUST.join(',')}) * (0.75 + 0.5 * dB.b), dirt);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.058, 0.038), mud);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, 0.95, dirt), 0.42, mud);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - max(dirt, mud);');
  };
}

export class Rover {
  constructor({ field, base, uniforms, terrain, water, fx, look = 'polar' }) {
    Object.assign(this, { field, base, terrain, water, fx, look });
    this.uniforms = { tNoise: uniforms.tNoise, uDustAmt: { value: 0.62 }, uMud: { value: 0.12 } };
    this.group = new THREE.Group();
    this.group.name = 'rover-root';
    const s = field.meta.start;
    this.state = { x: s.x, y: s.y, yaw: s.yaw, v: 0, w: 0, arm: [0, -1.25, -0.35, 0, 1.6, 0], grip: 0.85, probe: 0, fold: 1, head: 0, lights: 0, pods: 63, carry: '', beacon: 0, led: 'idle' };
    this.pose = { z: 0, pitch: 0, roll: 0, ready: false };
    this.wheel = { fl: 0, fr: 0, rl: 0, rr: 0 };
    this.travel = 0;
    this.buffer = [];
  }

  async load() {
    const { scene } = await gltf(`${this.base}/rover.glb`), n = this.nodes = {};
    unpack(scene);
    scene.traverse((o) => { n[o.name] = o; });
    const mats = this.materials = {};
    scene.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      mats[o.material.name] = o.material;
    });
    for (const [k, m] of Object.entries(mats)) {
      m.vertexColors = true;
      m.side = THREE.FrontSide;
      m.envMapIntensity = 1;
      if (/glass|lens|led|beacon|tail/.test(k)) { m.userData.glow = m.emissive.clone(); m.emissiveIntensity = 0; continue; }
      if (k === 'rubber') weather(m, this.uniforms, { wheel: true });
      else if (k === 'rim') weather(m, this.uniforms, { clean: true, amount: 1.6 });
      else if (/arm/.test(k)) weather(m, this.uniforms, { clean: true, amount: 0.22 });
      else if (/pod|red|coil|stripe/.test(k)) continue;
      else weather(m, this.uniforms, { amount: k === 'gfrp' ? 0.6 : k === 'paint' ? 1 : 0.72 });
    }
    this.setLook(this.look);
    this.podMesh = n.pod;
    n.pod.parent.remove(n.pod);
    n.pod.position.set(0, 0, 0);
    this.magazine = Array.from({ length: 6 }, (_, i) => { const p = n.pod.clone(true); n[`pod_${i + 1}`].add(p); return p; });
    this.carried = n.pod.clone(true);                       // Kapsel im Greifer
    this.carried.visible = false;
    this.carried.rotation.x = Math.PI;                      // haengt kopfueber im Flansch-System (z zeigt nach unten)
    this.carried.position.set(0, 0, 0.172 + 0.33);
    this.flag = new THREE.Group();
    this.flag.rotation.x = Math.PI;
    this.flag.position.set(0, 0, 0.172 + 0.33);
    this.flag.visible = false;
    n.link6.add(this.carried, this.flag);
    // Scheinwerfer: ein Spot fuer beide Lampen (jede weitere Lichtquelle kostet in jedem Shader)
    this.spot = new THREE.SpotLight(0xffffff, 0, 34, 0.62, 0.75, 1.3);
    this.spot.position.set(0.72, 0, 0.44);
    this.spot.target.position.set(6, 0, -0.9);
    this.spot.color.setRGB(1, 0.95, 0.86);
    n.chassis.add(this.spot, this.spot.target);
    this.group.add(n.rover);
    this.spread();
    this.apply(0);
    return this;
  }

  setLook(name) {
    this.look = LOOKS[name] ? name : 'polar';
    const l = LOOKS[this.look];
    this.materials.paint?.color.setRGB(1, 1, 1);
    for (const k of ['paint', 'accent']) this.materials[k]?.color.setRGB(...l[k]);
  }

  // Fahnen: eine im Greifer, Vorrat im Koecher am Heck (base_link, wie FLAG_SLOT in simcore.py)
  setFlag(flag, rolled) {
    this.flag.add(flag);
    for (const [i, x, y] of [[0, 0, 0], [1, 0.022, 0.016], [2, -0.020, 0.018], [3, 0.018, -0.020], [4, -0.022, -0.014]]) {
      const f = rolled();
      f.position.set(-0.07 + x, 0.245 + y, 0.327);
      f.rotation.set(y * 1.6, -x * 1.6, 2.6 + i * 0.35);
      this.nodes.chassis.add(f);
    }
  }

  // Zustand vom ROS-Knoten; t = Sendezeit in s. Wiedergabe laeuft etwas hinterher und glaettet.
  push(s, t) {
    const b = this.buffer;
    if (b.length && t <= b[b.length - 1].t) b.length = 0;
    b.push({ t, s });
    if (b.length > 12) b.shift();
    if (this.clock === undefined || Math.abs(t - this.clock) > 0.6) this.clock = t - 0.12;
  }

  sample(dt) {
    const b = this.buffer;
    if (!b.length) return;
    const last = b[b.length - 1].t, lag = last - this.clock;
    this.clock += dt * clamp(1 + (lag - 0.12) * 1.5, 0.5, 2.5);
    this.clock = Math.min(this.clock, last);
    let i = b.length - 1;
    while (i > 0 && b[i].t > this.clock) i--;
    const p = b[i], q = b[Math.min(i + 1, b.length - 1)], k = q.t > p.t ? clamp((this.clock - p.t) / (q.t - p.t), 0, 1) : 0, a = p.s, c = q.s, s = this.state, { x, y } = s;
    if (Math.hypot(c.x - a.x, c.y - a.y) > 1.5) { Object.assign(s, c); this.pose.ready = false; return; }   // Sprung (Reset)
    s.x = lerp(a.x, c.x, k); s.y = lerp(a.y, c.y, k); s.yaw = a.yaw + wrap(c.yaw - a.yaw) * k;
    if (Math.hypot(s.x - x, s.y - y) > 1.5) this.pose.ready = false;            // erster Zustand weit vom Startplatz: Hoehe sofort, sonst sinkt er vom Huegel herab
    for (const f of ['v', 'w', 'grip', 'probe', 'fold', 'lights']) s[f] = lerp(a[f] ?? 0, c[f] ?? 0, k);
    s.head = (a.head || 0) + wrap((c.head || 0) - (a.head || 0)) * k;
    s.arm = a.arm.map((v, j) => lerp(v, c.arm[j], k));
    for (const f of ['pods', 'beacon', 'led', 'carry']) s[f] = c[f];
  }

  spread() {                                                 // Hoehe unter jedem Rad (Reifen ueberbrueckt Kleines)
    const { field } = this, { x, y, yaw } = this.state, c = Math.cos(yaw), n = Math.sin(yaw), h = {};
    for (const [k, wx, wy] of [['fl', GEO.wx, GEO.wy], ['fr', GEO.wx, -GEO.wy], ['rl', -GEO.wx, GEO.wy], ['rr', -GEO.wx, -GEO.wy]]) {
      let m = -9;
      for (const a of [-0.13, 0, 0.13]) for (const b of [-0.07, 0.07]) {
        const X = x + (wx + a) * c - (wy + b) * n, Y = y + (wx + a) * n + (wy + b) * c;
        m = Math.max(m, field.height(X, Y) - (a * a) / (2 * GEO.r) * 2.0);
      }
      h[k] = m - 0.008;
    }
    this.h = h;
  }

  update(dt) {
    this.sample(dt);
    this.spread();
    this.apply(dt);
  }

  apply(dt) {
    const { state: s, nodes: n, h, pose, wheel } = this, W = GEO.wy * 2, L = GEO.wx * 2;
    const pl = Math.atan2(h.rl - h.fl, L), pr = Math.atan2(h.rr - h.fr, L);
    const roll = Math.atan2((h.fl + h.rl - h.fr - h.rr) / 2, W), pitch = (pl + pr) / 2, z = (h.fl + h.fr + h.rl + h.rr) / 4 + GEO.base;
    const k = pose.ready ? 1 - Math.exp(-dt * 16) : 1;
    pose.z = lerp(pose.z, z, k); pose.roll = lerp(pose.roll, roll, k); pose.pitch = lerp(pose.pitch, pitch, k); pose.pl = lerp(pose.pl ?? pl, pl, k); pose.pr = lerp(pose.pr ?? pr, pr, k); pose.ready = true;
    this.group.position.set(s.x, s.y, pose.z);
    this.group.rotation.set(pose.roll, pose.pitch, s.yaw, 'ZYX');
    n.rocker_l.rotation.y = pose.pl - pose.pitch;
    n.rocker_r.rotation.y = pose.pr - pose.pitch;
    const vl = s.v - s.w * GEO.wy, vr = s.v + s.w * GEO.wy;
    wheel.fl += (vl * dt) / GEO.r; wheel.rl += (vl * dt) / GEO.r; wheel.fr += (vr * dt) / GEO.r; wheel.rr += (vr * dt) / GEO.r;
    for (const q of ['fl', 'fr', 'rl', 'rr']) n[`wheel_${q}`].rotation.y = wheel[q] % (Math.PI * 2);
    this.group.updateMatrixWorld(true);
    // Sensorfluegel: folgt dem Boden, geklappt senkrecht
    const e = smooth(0, 1, s.fold), v = new THREE.Vector3();
    let up = -9;
    for (const y of [-0.76, -0.38, 0, 0.38, 0.76]) { v.set(GEO.arrayX, y, 0).applyMatrix4(this.group.matrixWorld); const g = this.field.height(v.x, v.y); v.z = g; this.group.worldToLocal(v); up = Math.max(up, v.z); }
    const want = lerp(up + 0.070 - GEO.arrayZ, 0.10, e);
    this.lift = lerp(this.lift ?? 0, clamp(want, -0.14, 0.24), 1 - Math.exp(-dt * 9) || 1);
    n.array.rotation.y = -Math.asin(clamp(this.lift / 0.40, -0.7, 0.7));
    n.wing_l.rotation.x = -e * GEO.foldAngle; n.wing_r.rotation.x = e * GEO.foldAngle;
    // Arm, Greifer, Sonde, Kopf
    s.arm.forEach((a, i) => { n[`link${i + 1}`].rotation.z = a; });
    const g = clamp(s.grip, 0, 0.85);
    n.left_outer_knuckle.rotation.x = g; n.left_finger.rotation.x = -g; n.left_inner_knuckle.rotation.x = g;
    n.right_outer_knuckle.rotation.x = -g; n.right_finger.rotation.x = g; n.right_inner_knuckle.rotation.x = -g;
    n.probe.position.z = s.probe * GEO.probeOut;
    n.head.rotation.z = s.head || 0;
    this.magazine.forEach((p, i) => { p.visible = !!((s.pods >> i) & 1); });
    this.carried.visible = s.carry === 'pod';
    this.flag.visible = s.carry === 'flag';
    this.marks(dt, vl, vr);
    this.signals(dt);
  }

  marks(dt, vl, vr) {                                        // Reifenspuren, Staub, Ringe im Wasser
    if (!dt) return;
    const { state: s, field } = this, c = Math.cos(s.yaw), n = Math.sin(s.yaw), move = Math.abs(vl) + Math.abs(vr), dist = (Math.abs(vl) + Math.abs(vr)) * 0.5 * dt;
    this.travel += dist;
    this.since = (this.since || 0) + dist;
    const step = this.since > 0.07;
    if (step) this.since = 0;
    if (move < 0.02) return;
    const level = this.water ? this.water.uniforms.uLevel.value : -9;
    let wet = 0;
    for (const [wx, wy, v] of [[GEO.wx, GEO.wy, vl], [GEO.wx, -GEO.wy, vr], [-GEO.wx, GEO.wy, vl], [-GEO.wx, -GEO.wy, vr]]) {
      const x = s.x + wx * c - wy * n, y = s.y + wx * n + wy * c, in_ = field.height(x, y) < level - 0.01;
      if (step) {
        this.terrain?.stamp(x, y, s.yaw, this.travel, 0.16, 0.25);
        if (in_) this.water?.ripple(x, y, clamp(Math.abs(v) * 1.1, 0.25, 1));
      }
      if (in_) { wet += 0.25; if (Math.random() < Math.abs(v) * dt * 30) this.fx?.splash(x - c * 0.25, y - n * 0.25, level, -c * v, -n * v); } else if (wx < 0 || Math.abs(s.w) > 0.3) {
        const dry = clamp((field.height(x, y) - level) / 0.25, 0, 1) * (1 - field.soil('grass', x, y) * 0.6);
        if (Math.random() < Math.abs(v) * dt * 16 * dry) this.fx?.dust(x - c * 0.22, y - n * 0.22, field.height(x, y), -c * v * 0.35, -n * v * 0.35, Math.abs(v));
      }
    }
    this.uniforms.uMud.value = clamp(this.uniforms.uMud.value + dt * (wet * 0.5 - 0.012), 0.08, 0.75);
  }

  signals(dt) {                                              // Lampen, Statuslicht, Rundumlicht
    const { state: s, materials: m } = this, t = (this.clockLed = (this.clockLed || 0) + dt);
    const on = clamp(s.lights || 0, 0, 1), braking = Math.abs(s.v) < 0.03;
    if (m.lens) m.lens.emissiveIntensity = 0.10 + on * 7;
    if (m.tail) m.tail.emissiveIntensity = (braking ? 1.7 : 0.35) + on * 0.6;
    const LED = { idle: [0.15, 0.75, 0.95], work: [0.10, 0.90, 0.95], warn: [1.0, 0.42, 0.03], stop: [1.0, 0.05, 0.02], ok: [0.10, 1.0, 0.28] }[s.led] || [0.15, 0.75, 0.95];
    if (m.led) { m.led.emissive.setRGB(...LED); m.led.emissiveIntensity = s.led === 'idle' ? 1.4 : 2.2 + 1.2 * Math.sin(t * (s.led === 'stop' ? 12 : 5)); }
    if (m.beacon) m.beacon.emissiveIntensity = s.beacon ? 1 + 9 * Math.max(0, Math.sin(t * 7)) ** 8 : 0.25;
    this.spot.intensity = on * 46;
  }

  // Weltpunkt eines Bauteils (Kamera, Anzeigen)
  world(name, v = new THREE.Vector3(), local = [0, 0, 0]) { return v.set(...local).applyMatrix4(this.nodes[name].matrixWorld); }

  dispose() { this.group.traverse((o) => { o.geometry?.dispose(); }); for (const m of Object.values(this.materials || {})) m.dispose(); }
}

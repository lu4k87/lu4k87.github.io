// ── Szene "Demining": Staub, Spritzer, Rauch, Funken ────────────────────────
//
// Ein einziges Instanz-Netz aus Bildschirm-Quadraten; Form und Licht macht der
// Shader. Zahlen je Teilchen liegen in Float-Feldern, nichts wird je Bild neu angelegt.
import * as THREE from 'three';
import { fbm } from './field.js';

const N = 720;
const KIND = { dust: 0, smoke: 1, spark: 2, drop: 3, flame: 4 };

export class Fx {
  constructor({ uniforms, wind }) {
    this.wind = wind;
    this.free = 0;
    this.p = Array.from({ length: N }, () => ({ life: 0 }));
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage);     // x y z Groesse
    this.b = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage);     // Alpha, Art, Drehung, Hitze
    g.setAttribute('aPos', this.a); g.setAttribute('aDat', this.b);
    g.instanceCount = 0;
    this.uniforms = { tSmoke: { value: this.texture() }, uSunDirW: uniforms.uSunDirW, uSunColW: uniforms.uSunColW, uAmb: { value: new THREE.Vector3(0.5, 0.5, 0.5) }, uDustCol: { value: new THREE.Vector3(0.62, 0.46, 0.31) } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */`attribute vec4 aPos, aDat; varying vec2 vUv; varying vec4 vD; varying vec3 vC;
        void main() { vUv = position.xy; vD = aDat; vC = aPos.xyz;
          vec4 v = viewMatrix * vec4(aPos.xyz, 1.0); float s = sin(aDat.z), c = cos(aDat.z);
          v.xy += mat2(c, s, -s, c) * position.xy * aPos.w; v.z += aPos.w * 0.35; gl_Position = projectionMatrix * v; }`,
      fragmentShader: /* glsl */`uniform sampler2D tSmoke; uniform vec3 uSunDirW, uSunColW, uAmb, uDustCol; varying vec2 vUv; varying vec4 vD; varying vec3 vC;
        void main() {
          float r = length(vUv); if (r > 1.0) discard; int k = int(vD.y + 0.5); vec3 c; float a;
          if (k == 2) { a = pow(1.0 - r, 2.2); gl_FragColor = vec4(mix(vec3(1.0, 0.25, 0.03), vec3(1.0, 0.86, 0.5), vD.w) * 9.0 * a * vD.x, a * vD.x * 0.2); return; }
          if (k == 3) { a = (1.0 - smoothstep(0.55, 1.0, r)) * vD.x; gl_FragColor = vec4((uAmb * 0.55 + uSunColW * 0.05) * a, a); return; }
          float n = texture2D(tSmoke, vUv * 0.5 + 0.5).r; a = n * (1.0 - smoothstep(0.35, 1.0, r)) * vD.x;
          vec3 V = normalize(cameraPosition - vC); vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), U = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec3 N = normalize(R * vUv.x + U * vUv.y + V * sqrt(max(1.0 - r * r, 0.0)) * 0.8);
          float l = clamp(dot(N, uSunDirW) * 0.5 + 0.5, 0.0, 1.0), back = pow(max(dot(-V, uSunDirW), 0.0), 3.0);
          if (k == 4) { vec3 f = mix(vec3(1.0, 0.16, 0.01), vec3(1.0, 0.80, 0.42), vD.w * n); gl_FragColor = vec4(f * 7.5 * a, a * 0.45); return; }
          c = (k == 0 ? uDustCol : mix(vec3(0.30), vec3(0.72), vD.w)) * (uAmb + uSunColW * (l * l * 0.24 + back * 0.20));
          gl_FragColor = vec4(c * a, a);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    this.mesh.name = 'fx';
    this.order = [];
  }

  texture() {
    const s = 128, d = new Uint8Array(s * s * 4);
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      const v = Math.max(0, Math.min(1, (fbm(i * 0.045 + 3, j * 0.045 + 8, 5) - 0.26) * 2.1)), o = (j * s + i) * 4;
      d[o] = d[o + 1] = d[o + 2] = v * 255; d[o + 3] = 255;
    }
    const t = new THREE.DataTexture(d, s, s);
    t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    return t;
  }

  add(kind, x, y, z, vx, vy, vz, life, r0, r1, alpha, heat = 0) {
    const q = this.p[this.free];
    this.free = (this.free + 1) % N;
    Object.assign(q, { kind: KIND[kind], x, y, z, vx, vy, vz, age: 0, life, r0, r1, alpha, heat, rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * 0.7 });
  }

  dust(x, y, z, vx, vy, k) {
    const r = Math.random;
    this.add('dust', x + (r() - 0.5) * 0.2, y + (r() - 0.5) * 0.2, z + 0.05, vx + (r() - 0.5) * 0.3, vy + (r() - 0.5) * 0.3, 0.12 + r() * 0.22, 1.6 + r() * 1.8, 0.09, 0.45 + 0.5 * r(), 0.06 + 0.09 * Math.min(1, k));
  }

  splash(x, y, z, vx, vy) { const r = Math.random; this.add('drop', x, y, z + 0.02, vx * 0.6 + (r() - 0.5) * 0.7, vy * 0.6 + (r() - 0.5) * 0.7, 0.8 + r() * 0.9, 0.55, 0.010 + r() * 0.010, 0.006, 0.7); }

  // Ausbrand: Stichflamme, Funken, heller Rauch; k = Staerke 0..1
  burn(x, y, z, k, dt) {
    const r = Math.random;
    if (r() < dt * 60 * k) this.add('flame', x + (r() - 0.5) * 0.05, y + (r() - 0.5) * 0.05, z + 0.04, (r() - 0.5) * 0.4, (r() - 0.5) * 0.4, 1.3 + r() * 1.3, 0.22 + r() * 0.22, 0.09, 0.05 + 0.14 * r(), 0.85, 0.6 + 0.4 * r());
    if (r() < dt * 70 * k) { const a = r() * 6.28, u = 0.5 + r() * 1.9; this.add('spark', x, y, z + 0.06, Math.cos(a) * u, Math.sin(a) * u, 1.6 + r() * 2.8, 0.5 + r() * 0.7, 0.014, 0.004, 1, r()); }
    if (r() < dt * 15 * (0.25 + k)) this.smoke(x, y, z + 0.25, 0.55 * Math.max(0.35, k));
  }

  smoke(x, y, z, a = 0.4) { const r = Math.random; this.add('smoke', x + (r() - 0.5) * 0.1, y + (r() - 0.5) * 0.1, z, (r() - 0.5) * 0.15, (r() - 0.5) * 0.15, 0.7 + r() * 0.5, 3.6 + r() * 3, 0.10, 0.9 + r() * 0.9, a, 0.35 + 0.5 * r()); }

  update(dt, camera) {
    const w = this.wind.value, ws = [0.62 * w, 0.30 * w], list = this.order;
    list.length = 0;
    for (const q of this.p) {
      if (!(q.life > 0)) continue;
      q.age += dt;
      if (q.age >= q.life) { q.life = 0; continue; }
      const heavy = q.kind === 2 || q.kind === 3, drag = Math.exp(-dt * (heavy ? 0.6 : 1.7));
      if (heavy) q.vz -= 9.8 * dt * (q.kind === 2 ? 0.55 : 1); else { q.vx += (ws[0] - q.vx) * dt * 0.8; q.vy += (ws[1] - q.vy) * dt * 0.8; if (q.kind === 1) q.vz += (0.55 - q.vz) * dt * 0.6; }
      q.vx *= heavy ? drag : 1; q.vy *= heavy ? drag : 1; if (!heavy && q.kind !== 1) q.vz *= drag;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.rot += q.spin * dt;
      q.d = (q.x - camera.position.x) ** 2 + (q.y - camera.position.y) ** 2 + (q.z - camera.position.z) ** 2;
      list.push(q);
    }
    list.sort((m, n) => n.d - m.d);
    list.forEach((q, i) => {
      const t = q.age / q.life, soft = q.kind < 2, fade = soft ? Math.min(1, t * 7) * (1 - t) ** 1.4 : 1 - t * t;
      this.a.setXYZW(i, q.x, q.y, q.z, q.r0 + (q.r1 - q.r0) * (soft ? Math.sqrt(t) : t));
      this.b.setXYZW(i, q.alpha * fade, q.kind, q.rot, q.heat);
    });
    this.a.needsUpdate = this.b.needsUpdate = true;
    this.mesh.geometry.instanceCount = list.length;
    this.mesh.visible = list.length > 0;
  }

  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.uniforms.tSmoke.value.dispose(); }
}

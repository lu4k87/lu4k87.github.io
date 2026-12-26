// ── Szene "Demining": Nachbearbeitung ───────────────────────────────────────
//
// HDR-Bild mit Kantenglaettung → Umgebungsverdeckung (GTAO, halbe Aufloesung) →
// Dunst nach Entfernung und Hoehe → Ueberstrahlung → Belichtung + AgX-Kurve.
// Der Dunst nimmt seine Farbe vom Himmel in derselben Richtung, so verschmelzen die
// fernen Huegel mit dem Horizont. Schreibt fertige sRGB-Werte auf den Bildschirm.
import * as THREE from 'three';
import { SKY_KNEE } from './sky.js';

const QUAD = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const LEVELS = 5;

const AO = /* glsl */`
uniform highp sampler2D tDepth; uniform mat4 uProj, uInvProj; uniform vec2 uPx; uniform float uRadius; varying vec2 vUv;
vec3 vp(vec2 uv) { float d = textureLod(tDepth, uv, 0.0).r; vec4 p = uInvProj * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
void main() {
  float d0 = textureLod(tDepth, vUv, 0.0).r; vec3 p = vp(vUv);
  if (d0 >= 1.0 || -p.z > 70.0) { gl_FragColor = vec4(1.0, 0.0, 0.0, 1.0); return; }
  vec3 l = vp(vUv - vec2(uPx.x, 0.0)), r = vp(vUv + vec2(uPx.x, 0.0)), b = vp(vUv - vec2(0.0, uPx.y)), t = vp(vUv + vec2(0.0, uPx.y));
  vec3 dx = abs(r.z - p.z) < abs(p.z - l.z) ? r - p : p - l, dy = abs(t.z - p.z) < abs(p.z - b.z) ? t - p : p - b;
  vec3 n = normalize(cross(dx, dy)), v = normalize(-p);
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), ig2 = fract(ign * 7.13 + 0.37);
  float sr = min(uRadius * uProj[1][1] * 0.5 / -p.z, 0.22), vis = 0.0;
  for (int i = 0; i < 3; i++) {
    float phi = 1.04719755 * (float(i) + ign); vec2 om = vec2(cos(phi), sin(phi));
    vec3 dir = vec3(om, 0.0), od = dir - dot(dir, v) * v, ax = normalize(cross(dir, v)), pn = n - ax * dot(n, ax);
    float ln = length(pn), cn = clamp(dot(pn, v) / max(ln, 1e-4), -1.0, 1.0), an = sign(dot(od, pn)) * acos(cn), sn = sin(an);
    for (int s = 0; s < 2; s++) {
      float sd = s == 0 ? -1.0 : 1.0, low = cos(an + sd * 1.5707963), ch = low;
      for (int k = 0; k < 5; k++) {
        float q = (float(k) + ig2) / 5.0; q = q * q + 0.012;
        vec2 uv = vUv + sd * om * vec2(uPx.x / uPx.y, 1.0) * q * sr; vec3 e = vp(uv) - p; float le = length(e);
        ch = max(ch, mix(low, dot(e / max(le, 1e-4), v), clamp(1.6 - le / uRadius * 1.6, 0.0, 1.0)));
      }
      float h = an + clamp(sd * acos(clamp(ch, -1.0, 1.0)) - an, -1.5707963, 1.5707963);
      vis += ln * (cn + 2.0 * h * sn - cos(2.0 * h - an)) * 0.25;
    }
  }
  gl_FragColor = vec4(clamp(vis / 3.0, 0.0, 1.0), clamp(-p.z / 70.0, 0.0, 1.0), 0.0, 1.0);
}`;

const BLUR = /* glsl */`
uniform sampler2D tAo; uniform vec2 uDir; varying vec2 vUv;
void main() {
  vec2 c = texture2D(tAo, vUv).rg; float s = c.r, w = 1.0;
  for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 t = texture2D(tAo, vUv + uDir * float(i)).rg; float k = exp(-abs(t.g - c.g) * 700.0 / (0.6 + c.g * 30.0)) * (1.0 - abs(float(i)) * 0.18); s += t.r * k; w += k; }
  gl_FragColor = vec4(s / w, c.g, 0.0, 1.0);
}`;

const COMP = /* glsl */`
uniform sampler2D tMain, tAo, tSky; uniform highp sampler2D tDepth; uniform mat4 uInvProj, uInvView; uniform float uAo, uDensity, uFall, uScatter, uOff, uRows, uGain, uFogMix;
uniform vec3 uFog, uSunDir, uSunCol; varying vec2 vUv;
${SKY_KNEE}
vec3 skyLow(vec3 d) { float u = fract(uOff - atan(d.y, d.x) / 6.28318530718); float v = acos(clamp(max(d.z, 0.0) * 0.6 + 0.045, 0.0, 1.0)) / 3.14159265359; vec3 c = textureLod(tSky, vec2(u, 1.0 - min(v / uRows, 0.985)), 5.5).rgb; return knee(c * c * 8.0 * uGain); }
void main() {
  vec3 c = texture2D(tMain, vUv).rgb; float d = texture2D(tDepth, vUv).r;
  if (d < 1.0) {
    vec4 q = uInvProj * vec4(vec3(vUv, d) * 2.0 - 1.0, 1.0); vec3 p = q.xyz / q.w; float dist = length(p);
    vec3 dir = normalize(mat3(uInvView) * p); float z0 = uInvView[3][2];
    float ao = mix(1.0, texture2D(tAo, vUv).r, uAo * (1.0 - smoothstep(35.0, 68.0, dist)));
    float lum = dot(c, vec3(0.33)); vec3 al = clamp(c * 0.9 + 0.12, 0.0, 0.85);
    c *= max(vec3(ao), ((ao * (2.0404 * al - 0.3324) - (4.7951 * al - 0.6417)) * ao + (2.7552 * al + 0.6903)) * ao) * mix(1.0, 0.92, step(4.0, lum) * 0.0);
    float k = uFall * dir.z * dist, f = uDensity * exp(-uFall * max(z0, 0.0)) * dist * (abs(k) > 1e-4 ? (1.0 - exp(-k)) / k : 1.0);
    float T = exp(-f); float s = max(dot(dir, uSunDir), 0.0);
    vec3 fog = mix(skyLow(dir), uFog, uFogMix) + uSunCol * (pow(s, 6.0) * 0.16 + pow(s, 40.0) * 0.35) * uScatter;
    c = c * T + fog * (1.0 - T);
  }
  gl_FragColor = vec4(min(c, vec3(60.0)), 1.0);
}`;

const DOWN = /* glsl */`
uniform sampler2D tIn; uniform vec2 uPx; uniform float uFirst; varying vec2 vUv;
vec3 s(float x, float y) { vec3 c = texture2D(tIn, vUv + vec2(x, y) * uPx).rgb; return uFirst > 0.5 ? c / (1.0 + max(c.r, max(c.g, c.b))) : c; }
void main() {
  vec3 c = (s(-1.0, 1.0) + s(1.0, 1.0) + s(-1.0, -1.0) + s(1.0, -1.0)) * 0.125 + s(0.0, 0.0) * 0.125 + (s(-2.0, 2.0) + s(2.0, 2.0) + s(-2.0, -2.0) + s(2.0, -2.0)) * 0.03125 + (s(-2.0, 0.0) + s(2.0, 0.0) + s(0.0, 2.0) + s(0.0, -2.0)) * 0.0625;
  if (uFirst > 0.5) { c = c / max(1.0 - max(c.r, max(c.g, c.b)), 0.02); float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.9, 3.2, l) * 0.9 + 0.06; }
  gl_FragColor = vec4(c, 1.0);
}`;
const UP = /* glsl */`
uniform sampler2D tIn; uniform vec2 uPx; uniform float uGain; varying vec2 vUv;
void main() {
  vec3 c = texture2D(tIn, vUv).rgb * 4.0;
  c += (texture2D(tIn, vUv + vec2(-1, 0) * uPx).rgb + texture2D(tIn, vUv + vec2(1, 0) * uPx).rgb + texture2D(tIn, vUv + vec2(0, -1) * uPx).rgb + texture2D(tIn, vUv + vec2(0, 1) * uPx).rgb) * 2.0;
  c += texture2D(tIn, vUv + vec2(-1, -1) * uPx).rgb + texture2D(tIn, vUv + vec2(1, -1) * uPx).rgb + texture2D(tIn, vUv + vec2(-1, 1) * uPx).rgb + texture2D(tIn, vUv + vec2(1, 1) * uPx).rgb;
  gl_FragColor = vec4(c / 16.0 * uGain, 1.0);
}`;

const FINAL = /* glsl */`
uniform sampler2D tIn, tBloom; uniform vec2 uPx; uniform float uExposure, uBloom, uSat, uContrast, uSharp, uVig, uTime; uniform vec3 uLift, uGainC; varying vec2 vUv;
const mat3 IN = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
const mat3 OUT = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
vec3 curve(vec3 x) { vec3 a = x * x, b = a * a; return 15.5 * b * a - 40.14 * b * x + 31.96 * b - 6.868 * a * x + 0.4298 * a + 0.1191 * x - 0.00232; }
vec3 agx(vec3 c) {
  c = IN * max(c, vec3(1e-10)); c = clamp((log2(c) + 12.47393) / 16.5, 0.0, 1.0); c = curve(c);
  c = pow(max(c, 0.0), vec3(uContrast)) * uGainC + uLift; float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = l + (c - l) * uSat;
  return OUT * c;                                                                            // schon sRGB-kodiert (Anzeigewerte)
}
void main() {
  vec3 c = texture2D(tIn, vUv).rgb;
  vec3 n = (texture2D(tIn, vUv + vec2(uPx.x, 0.0)).rgb + texture2D(tIn, vUv - vec2(uPx.x, 0.0)).rgb + texture2D(tIn, vUv + vec2(0.0, uPx.y)).rgb + texture2D(tIn, vUv - vec2(0.0, uPx.y)).rgb) * 0.25;
  c = max(c + clamp(c - n, -0.35 * c - 0.02, 0.35 * c + 0.02) * uSharp, 0.0);
  c += texture2D(tBloom, vUv).rgb * uBloom;
  vec2 q = vUv - 0.5; c *= uExposure * (1.0 - uVig * smoothstep(0.16, 0.62, dot(q, q) * 1.5));
  c = agx(c);
  float g = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  gl_FragColor = vec4(clamp(c + g * 0.012, 0.0, 1.0), 1.0);
}`;

export class Post {
  constructor(renderer) {
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    const mat = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
    const V2 = () => ({ value: new THREE.Vector2() }), T = () => ({ value: null }), M = () => ({ value: new THREE.Matrix4() }), V3 = (a = 0, b = 0, c = 0) => ({ value: new THREE.Vector3(a, b, c) }), F = (v) => ({ value: v });
    this.ao = mat(AO, { tDepth: T(), uProj: M(), uInvProj: M(), uPx: V2(), uRadius: F(0.9) });
    this.blur = mat(BLUR, { tAo: T(), uDir: V2() });
    this.comp = mat(COMP, { tMain: T(), tAo: T(), tSky: T(), tDepth: T(), uInvProj: M(), uInvView: M(), uAo: F(0.9), uDensity: F(0.004), uFall: F(0.09), uScatter: F(0), uOff: F(0), uRows: F(0.5), uGain: F(1), uFogMix: F(0.35), uFog: V3(), uSunDir: V3(), uSunCol: V3() });
    this.down = mat(DOWN, { tIn: T(), uPx: V2(), uFirst: F(0) });
    this.up = mat(UP, { tIn: T(), uPx: V2(), uGain: F(1) }, { blending: THREE.AdditiveBlending, transparent: true });
    this.final = mat(FINAL, { tIn: T(), tBloom: T(), uPx: V2(), uExposure: F(1), uBloom: F(0.05), uSat: F(1.12), uContrast: F(1.32), uSharp: F(0.35), uVig: F(0.42), uTime: F(0), uLift: V3(0, 0, 0), uGainC: V3(1, 1, 1) });
    this.white = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1);
    this.white.needsUpdate = true;
    this.useAo = true;
  }

  setSize(w, h, samples) {
    if (this.w === w && this.h === h && this.samples === samples) return;
    this.disposeTargets();
    Object.assign(this, { w, h, samples });
    const half = (a, b, type = THREE.HalfFloatType) => new THREE.WebGLRenderTarget(a, b, { type, depthBuffer: false });
    const depth = new THREE.DepthTexture(w, h, THREE.FloatType);
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, depthTexture: depth });
    this.color = half(w, h);
    const aw = Math.ceil(w / 2), ah = Math.ceil(h / 2);
    this.ao1 = half(aw, ah); this.ao2 = half(aw, ah);
    this.mips = [];
    for (let i = 0, a = aw, b = ah; i < LEVELS; i++) { this.mips.push(half(Math.max(2, a), Math.max(2, b))); a = Math.ceil(a / 2); b = Math.ceil(b / 2); }
  }

  pass(material, target, clear = false) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    if (clear) this.renderer.clear();
    this.renderer.render(this.scene, this.cam);
  }

  render(camera, sky, time) {
    const { renderer, main } = this, auto = renderer.autoClear, shadow = renderer.shadowMap.autoUpdate;
    renderer.autoClear = false;
    renderer.shadowMap.autoUpdate = false;
    if (this.useAo) {
      const a = this.ao.uniforms;
      a.tDepth.value = main.depthTexture; a.uProj.value.copy(camera.projectionMatrix); a.uInvProj.value.copy(camera.projectionMatrixInverse); a.uPx.value.set(1 / this.ao1.width, 1 / this.ao1.height);
      this.pass(this.ao, this.ao1);
      const b = this.blur.uniforms;
      b.tAo.value = this.ao1.texture; b.uDir.value.set(1 / this.ao1.width, 0); this.pass(this.blur, this.ao2);
      b.tAo.value = this.ao2.texture; b.uDir.value.set(0, 1 / this.ao1.height); this.pass(this.blur, this.ao1);
    }
    const c = this.comp.uniforms, l = sky.look, u = sky.uniforms;
    c.tMain.value = main.texture; c.tDepth.value = main.depthTexture; c.tAo.value = this.useAo ? this.ao1.texture : this.white;
    c.uInvProj.value.copy(camera.projectionMatrixInverse); c.uInvView.value.copy(camera.matrixWorld);
    c.uDensity.value = l.fogDensity; c.uScatter.value = l.scatter; c.uFog.value.fromArray(l.fog); c.uSunDir.value.copy(sky.dir); c.uSunCol.value.fromArray(l.sun);
    c.tSky.value = u.tSky.value; c.uOff.value = u.uOff.value; c.uRows.value = u.uRows.value; c.uGain.value = u.uGain.value;
    this.pass(this.comp, this.color);
    const d = this.down.uniforms, up = this.up.uniforms;
    let src = this.color;
    this.mips.forEach((m, i) => { d.tIn.value = src.texture; d.uPx.value.set(1 / src.width, 1 / src.height); d.uFirst.value = i ? 0 : 1; this.pass(this.down, m); src = m; });
    for (let i = LEVELS - 1; i > 0; i--) { const m = this.mips[i]; up.tIn.value = m.texture; up.uPx.value.set(1 / m.width, 1 / m.height); up.uGain.value = 0.85; this.pass(this.up, this.mips[i - 1]); }
    const f = this.final.uniforms;
    f.tIn.value = this.color.texture; f.tBloom.value = this.mips[0].texture; f.uPx.value.set(1 / this.w, 1 / this.h); f.uExposure.value = l.exposure; f.uTime.value = time;
    this.pass(this.final, null);
    renderer.autoClear = auto;
    renderer.shadowMap.autoUpdate = shadow;
  }

  disposeTargets() {
    if (!this.main) return;
    this.main.depthTexture.dispose();
    for (const t of [this.main, this.color, this.ao1, this.ao2, ...this.mips]) t.dispose();
    this.main = null;
  }

  dispose() {
    this.disposeTargets();
    for (const m of [this.ao, this.blur, this.comp, this.down, this.up, this.final]) m.dispose();
    this.quad.geometry.dispose();
    this.white.dispose();
  }
}

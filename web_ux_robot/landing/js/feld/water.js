// ── Szene "Demining": Pfuetzen ──────────────────────────────────────────────
//
// Alle Pfuetzen liegen im selben Wasserspiegel (field.json "water"), deshalb reicht
// eine Ebene mit einer echten Spiegelung. Sichtbar ist sie nur, wo der Boden darunter
// liegt; am Ufer laeuft sie flach aus. Der Feuchte-Regler hebt den Spiegel etwas an.
import * as THREE from 'three';
import { OVERLAY_GLSL } from './overlay_glsl.js';

const RIPPLES = 8;

const VERT = /* glsl */`
uniform mat4 uRefl; varying vec3 vWp; varying vec4 vR;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWp = w.xyz; vR = uRefl * w; gl_Position = projectionMatrix * viewMatrix * w; }`;

const FRAG = /* glsl */`
uniform sampler2D tReflect, tNoise, tHeight, tSky; uniform vec2 uFieldSize; uniform float uLevel, uPlanar, uWind, uOff, uRows, uGainSky;
uniform vec3 uSunDir, uSunCol, uAmbient; uniform vec4 uRip[${RIPPLES}];
varying vec3 vWp; varying vec4 vR;
${OVERLAY_GLSL}
vec3 skyAt(vec3 d) { float u = fract(uOff - atan(d.y, d.x) / 6.28318530718); float v = acos(clamp(d.z, 0.0, 1.0)) / 3.14159265359; vec3 c = textureLod(tSky, vec2(u, 1.0 - min(v / uRows, 0.99)), 2.0).rgb; return c * c * 8.0 * uGainSky; }
void main() {
  vec2 p = vWp.xy;
  float g = texture2D(tHeight, (p / uFieldSize.x + 0.5) * uFieldSize.y + 0.5 * (1.0 - uFieldSize.y)).r;
  float depth = uLevel - g + (texture2D(tNoise, p * 0.7).r - 0.5) * 0.012;
  if (depth < 0.0) discard;
  float t = uTime;
  vec2 n = (texture2D(tNoise, p * 0.55 + vec2(t * 0.020, t * 0.012)).rg - 0.5) + (texture2D(tNoise, p * 1.7 - vec2(t * 0.031, -t * 0.017)).ba - 0.5) * 0.6;
  n *= 0.030 * uWind * smoothstep(0.0, 0.10, depth);
  for (int i = 0; i < ${RIPPLES}; i++) {
    vec4 r = uRip[i]; if (r.w <= 0.0) continue;
    vec2 d = p - r.xy; float l = length(d) + 1e-4, a = r.z;                                  // z = Alter (s)
    float w = sin((l - a * 0.55) * 34.0) * exp(-3.2 * abs(l - a * 0.55)) * exp(-a * 1.1) * r.w;
    n += d / l * w * 0.10;
  }
  vec3 N = normalize(vec3(n, 1.0)), V = normalize(cameraPosition - vWp);
  float F = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 R = reflect(-V, N); R.z = abs(R.z);
  vec3 refl = skyAt(R);
  if (uPlanar > 0.0) { vec2 uv = vR.xy / vR.w + n * 0.55; refl = mix(refl, texture2D(tReflect, uv).rgb, uPlanar); }
  float s = max(dot(normalize(uSunDir + V), N), 0.0);
  vec3 spec = uSunCol * (pow(s, 1800.0) * 26.0 + pow(s, 260.0) * 0.5) * F * 6.0;
  float body = 1.0 - exp(-depth * 17.0);                                                     // truebes Wasser
  vec3 murk = vec3(0.105, 0.078, 0.050) * uAmbient;
  float edge = smoothstep(0.0, 0.010, depth);
  float a = clamp(F + (1.0 - F) * body * 0.86, 0.0, 1.0) * edge;
  vec3 c = (refl * F + spec + murk * (1.0 - F) * body * 0.86) * edge;
  vec4 ov = fieldOverlay(p);
  c = mix(c, ov.rgb * uGlow * a, ov.a * 0.75);
  a = max(a, ov.a * 0.75);
  gl_FragColor = vec4(c, a);
}`;

export class Water {
  constructor({ renderer, field, sky, noise, overlay }) {
    Object.assign(this, { renderer, field, sky });
    const { n, z, size } = field, h = new Uint16Array(n * n);
    for (let i = 0; i < z.length; i++) h[i] = THREE.DataUtils.toHalfFloat(z[i]);
    const tH = new THREE.DataTexture(h, n, n, THREE.RedFormat, THREE.HalfFloatType);
    tH.minFilter = tH.magFilter = THREE.LinearFilter; tH.needsUpdate = true;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 });
    this.uniforms = {
      ...overlay, tReflect: { value: this.rt.texture }, tNoise: { value: noise }, tHeight: { value: tH }, uRefl: { value: new THREE.Matrix4() },
      uFieldSize: { value: new THREE.Vector2(size, (n - 1) / n) }, uLevel: { value: field.water }, uPlanar: { value: 1 }, uWind: { value: 1 },
      uSunDir: sky.uniforms.uSunDir, uSunCol: { value: new THREE.Vector3() }, uAmbient: { value: new THREE.Vector3(1, 1, 1) },
      tSky: sky.uniforms.tSky, uOff: sky.uniforms.uOff, uRows: sky.uniforms.uRows, uGainSky: sky.uniforms.uGain,
      uRip: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4()) },
    };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, transparent: true, premultipliedAlpha: true, depthWrite: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    }));
    this.mesh.position.z = field.water;
    this.mesh.renderOrder = 5;
    this.mesh.name = 'puddles';
    this.cam = new THREE.PerspectiveCamera();
    this.spheres = field.meta.puddles.map(([x, y, r, st]) => new THREE.Sphere(new THREE.Vector3(x, y, field.water), r * st * 1.6));
    this.frustum = new THREE.Frustum();
    this.next = 0;
  }

  setLevel(z) { this.mesh.position.z = z; this.uniforms.uLevel.value = z; }

  setSize(w, h) { this.rt.setSize(Math.max(4, Math.round(w)), Math.max(4, Math.round(h))); }

  ripple(x, y, k = 1) {
    if (this.field.height(x, y) > this.uniforms.uLevel.value) return;
    this.uniforms.uRip.value[this.next].set(x, y, 0, k);
    this.next = (this.next + 1) % RIPPLES;
  }

  update(dt) { for (const r of this.uniforms.uRip.value) { if (r.w <= 0) continue; r.z += dt; if (r.z > 4) r.w = 0; } }

  // Spiegelbild rendern; hide = was darin nicht vorkommt (Gras, Anzeigen)
  reflect(scene, camera, hide) {
    const m = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(m);
    this.seen = this.spheres.some((s) => this.frustum.intersectsSphere(s));
    if (!this.seen || this.uniforms.uPlanar.value <= 0) return;
    const { cam } = this, w = this.mesh.position.z, pos = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    if (pos.z < w + 0.02) return;
    const f = new THREE.Vector3(0, 0, -1).transformDirection(camera.matrixWorld), up = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
    f.z *= -1; up.z *= -1;
    cam.position.set(pos.x, pos.y, 2 * w - pos.z);
    cam.up.copy(up);
    cam.lookAt(f.add(cam.position));
    cam.projectionMatrix.copy(camera.projectionMatrix);
    cam.updateMatrixWorld();
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    this.uniforms.uRefl.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    // schraege Nahebene: nichts unter dem Wasser im Spiegelbild
    const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, w - 0.03)).applyMatrix4(cam.matrixWorldInverse);
    const c = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = cam.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    c.multiplyScalar(2 / c.dot(q));
    e[2] = c.x; e[6] = c.y; e[10] = c.z + 1 - 0.003; e[14] = c.w;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const { renderer } = this, shown = hide.filter((o) => o && o.visible), auto = renderer.shadowMap.autoUpdate, old = renderer.getRenderTarget();
    shown.forEach((o) => { o.visible = false; });
    this.mesh.visible = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.rt);
    renderer.clear();
    renderer.render(scene, cam);
    renderer.setRenderTarget(old);
    renderer.shadowMap.autoUpdate = auto;
    this.mesh.visible = true;
    shown.forEach((o) => { o.visible = true; });
  }

  dispose() { this.rt.dispose(); this.uniforms.tHeight.value.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

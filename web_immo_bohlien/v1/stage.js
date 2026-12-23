// Bühne: Renderer, Himmel, Sonne, Umgebungslicht, Nachbearbeitung, Qualitätsstufen.
import * as THREE from 'three';
import { EffectComposer } from '../vendor/addons/EffectComposer.js';
import { N8AOPass } from '../vendor/addons/N8AO.js';
import { UnrealBloomPass } from '../vendor/addons/UnrealBloomPass.js';
import { OutputPass } from '../vendor/addons/OutputPass.js';
import { U, clamp, lerp, ramp, smooth, step } from './util.js';

const C = h => new THREE.Color(h);
// Tageszeit 0 (7 Uhr) … 1 (22:30 Uhr): Zenit, Horizont, Sonne, Stärke Sonne, Stärke Umgebung
const SKY = [
  [0, '#5f92c4', '#f2dcc0', '#ffd9a6', 3.0, .95], [.16, '#4a87c4', '#d5e4ec', '#fff0d8', 3.9, 1], [.42, '#437fbe', '#cfe0ea', '#fff4e4', 4.0, 1],
  [.62, '#5585b8', '#eed9bc', '#ffe2c0', 3.5, .92], [.74, '#5277a8', '#efbf90', '#ffc79a', 3.0, .84], [.83, '#33507f', '#d9a184', '#ffae84', 1.1, .8], [.9, '#16264a', '#5b6389', '#93a8dc', .9, .78], [1, '#101d3c', '#2c4170', '#a9bdea', 1.5, .95],
].map(([t, z, h, s, i, e]) => ({ t, z: C(z), h: C(h), s: C(s), i, e }));
const mix = { z: C(0), h: C(0), s: C(0), i: 0, e: 0 };
const skyAt = t => { let i = 0; while (i < SKY.length - 2 && t > SKY[i + 1].t) i++; const a = SKY[i], b = SKY[i + 1], k = ramp(a.t, b.t, t); for (const c of ['z', 'h', 's']) mix[c].copy(a[c]).lerp(b[c], k); mix.i = lerp(a.i, b.i, k); mix.e = lerp(a.e, b.e, k); return mix; };

export function createStage(host, q) {
  const renderer = new THREE.WebGLRenderer({ antialias: !q.high, powerPreference: 'high-performance', stencil: false });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .82;
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .12, 900);
  scene.fog = new THREE.Fog(0xffffff, 60, 340);

  // Himmel: Verlauf, Sonnenhof, Wolken, Sterne; feines Rauschen gegen Farbstufen
  const su = { uZ: { value: C(0) }, uH: { value: C(0) }, uS: { value: C(0) }, uDir: { value: new THREE.Vector3() }, uN: { value: 0 }, uT: U.time, uGlow: { value: 1 } };
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: su,
    vertexShader: 'varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */`
      varying vec3 d; uniform vec3 uZ, uH, uS, uDir; uniform float uN, uT, uGlow;
      float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * ns(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
      void main() {
        vec3 v = normalize(d); float y = max(v.y, 0.);
        vec3 c = mix(uH, uZ, 1. - exp(-y * 4.2));
        float m = max(dot(v, uDir), 0.);
        c += uS * (pow(m, 900.) * 6. + pow(m, 40.) * .22 + pow(m, 6.) * .12) * uGlow;
        vec2 p = v.xz / (v.y + .12) * .9 + vec2(uT * .004, 0.);
        float cl = smoothstep(.42, .8, fbm(p * vec2(.8, 1.5) + 3.)) * smoothstep(.02, .22, v.y);
        vec3 cc = mix(mix(uH, vec3(1.08), .6), uS, .22 + .3 * pow(m, 3.)) * mix(1., .16, uN);
        c = mix(c, cc, cl * .78);
        vec2 sg = v.xz / (v.y + .4) * 190.; float st = step(.9965, h2(floor(sg))) * smoothstep(.5, .1, length(fract(sg) - .5));
        c += st * uN * (1. - cl) * smoothstep(.06, .4, v.y) * .8;
        c = v.y < 0. ? mix(uH, uH * .45, min(1., -v.y * 5.)) : c;
        c += (h2(gl_FragCoord.xy) - .5) / 160.;
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), skyMat); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);

  // Umgebungslicht aus demselben Himmel (Bodenhälfte grünlich)
  const pm = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene(), eu = { uZ: su.uZ, uH: su.uH, uS: su.uS, uDir: su.uDir, uG: { value: C('#6d7350') } };
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: eu,
    vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 d; uniform vec3 uZ, uH, uS, uDir, uG; void main() { vec3 v = normalize(d); vec3 c = mix(uH, uZ, 1. - exp(-max(v.y, 0.) * 3.)); c += uS * pow(max(dot(v, uDir), 0.), 24.) * .8; vec3 g = uG * (.12 + .75 * dot(uH, vec3(.33))); gl_FragColor = vec4(mix(g, c, smoothstep(-.06, .06, v.y)), 1.); }' })));
  let env = null, envT = -9, envAt = 0;
  // Innenraum: eigenes, warmes Umgebungslicht (unabhängig vom Himmel)
  const roomScene = new THREE.Scene(); { const box = (c, k, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: C(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); roomScene.add(m); }; box('#c9b8a0', .5, 10, 5, 10, 0, 0, 0); box('#a88e70', .5, 9.9, .1, 9.9, 0, -2.4, 0); box('#fff0dc', .85, 9.9, .1, 9.9, 0, 2.4, 0); box('#ffd9a0', 7, 1.5, .1, 1.5, -2, 2.2, -2); box('#ffe6c4', 4, .1, 1.6, 2.2, 4.8, .3, 1); }
  const roomEnv = pm.fromScene(roomScene, .04).texture;

  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true;
  sun.shadow.mapSize.set(q.shadow, q.shadow); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 22, bottom: -20, near: 10, far: 150 });
  sun.shadow.bias = -.0003; sun.shadow.normalBias = .035; sun.shadow.radius = q.high ? 3.2 : 2;
  scene.add(sun, sun.target);

  const dir = new THREE.Vector3(), day = { night: 0, glow: 0, env: 1 };
  const setTime = (t, now, force) => {
    const s = skyAt(t); su.uZ.value.copy(s.z); su.uH.value.copy(s.h); su.uS.value.copy(s.s);
    const moon = t > .885, a = moon ? -.75 : lerp(-1.15, 1.02, ramp(0, .885, t)), el = moon ? .62 : Math.max(.045, Math.sin(ramp(-.1, .9, t) * Math.PI) * .82 + .02);
    dir.set(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)).normalize(); su.uDir.value.copy(dir);
    su.uGlow.value = moon ? .12 : 1;
    sun.color.copy(s.s); sun.intensity = s.i * (t < .885 ? 1 - step(.85, .885, t) : step(.885, .93, t)); sun.position.copy(dir).multiplyScalar(70).add(sun.target.position);
    day.night = step(.78, .95, t); day.glow = step(.66, .84, t); day.env = s.e; su.uN.value = day.night;
    scene.fog.color.copy(s.h).lerp(s.z, .12);
    scene.environmentIntensity = s.e * 1.0;
    if (force || (Math.abs(t - envT) > .012 && now - envAt > 90)) { const old = env; env = pm.fromScene(envScene, 0, .1, 30); scene.environment = env.texture; old && old.dispose(); envT = t; envAt = now; }
    return day;
  };

  let composer = null, ao, bloom, out, pr = 1, w = 1, h = 1;
  if (q.high) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }));
    ao = new N8AOPass(scene, camera, 4, 4); ao.autoDetectTransparency = false; ao.beautyRenderTarget.samples = 4;
    Object.assign(ao.configuration, { aoRadius: 1.6, distanceFalloff: .6, intensity: 2.6, gammaCorrection: false, halfRes: true, aoSamples: 16, denoiseSamples: 8, denoiseRadius: 10 }); ao.configuration.color = C('#1a130c');
    bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .22, .7, 1.0); out = new OutputPass();
    composer.addPass(ao); composer.addPass(bloom); composer.addPass(out);
  }
  const resize = () => {
    w = host.clientWidth; h = host.clientHeight;
    const maxPx = q.high ? 5.2e6 : 2.2e6; pr = Math.min(devicePixelRatio, q.dpr, Math.sqrt(maxPx / (w * h))) * q.scale;
    renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
    if (composer) { composer.setPixelRatio(pr); composer.setSize(w, h); }
    camera.aspect = w / h;
  };
  const render = () => { if (composer && q.high) composer.render(); else renderer.render(scene, camera); };
  const lower = () => {                                      // zu langsam → schrittweise einfacher
    if (q.scale > .72) q.scale -= .14; else if (q.high) { q.high = false; composer.dispose(); composer = null; q.scale = .86; } else if (q.scale > .55) q.scale -= .1; else return false;
    resize(); return true;
  };
  return { renderer, scene, camera, sun, setTime, day, roomEnv, resize, render, lower, get bloom() { return bloom; }, size: () => [w, h] };
}

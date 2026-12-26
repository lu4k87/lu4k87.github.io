// ── Szene "Demining": Himmel, Sonne, Umgebungslicht ─────────────────────────
//
// Je Lichtstimmung ein Himmelsbild (obere Haelfte, Wurzel-kodiert, HDR bis x8) und
// ein kleines RGBE-Panorama fuer das Umgebungslicht (sky.json aus tools/demining/pack_sky.py,
// Bilder: Poly Haven, CC0). Die Sonne ist im Panorama gekappt und kommt als
// Richtungslicht mit Schatten dazu. Farben sind lineare Werte: der Twin schaltet
// THREE.ColorManagement ab, hier darf also nichts darauf bauen.
import * as THREE from 'three';

// Himmel nahe der Sonne weich begrenzen, sonst brennt er weiss aus; auch der Dunst nimmt diese Farbe (post.js)
export const SKY_KNEE = /* glsl */`vec3 knee(vec3 c) { return c / (1.0 + 0.30 * max(max(c.r, max(c.g, c.b)) - 0.6, 0.0)); }`;

// az = Himmelsrichtung der Sonne in der Szene (0 = Osten, gegen den Uhrzeigersinn)
export const LIGHTS = {
  evening: { az: 2.70, sun: [1.0, 0.68, 0.40], power: 12.5, el: 0.29, env: 0.56, sky: 0.52, exposure: 0.70, fog: [0.80, 0.60, 0.43], fogDensity: 0.0006, scatter: 1.0, dust: [0.88, 0.68, 0.48] },
  day: { az: 2.35, sun: [1.0, 0.93, 0.82], power: 6.6, el: 0.78, env: 0.72, sky: 0.80, exposure: 0.68, fog: [0.62, 0.70, 0.80], fogDensity: 0.0006, scatter: 0.35, dust: [0.86, 0.76, 0.62] },
  overcast: { az: 2.4, sun: [0.92, 0.95, 1.0], power: 0.75, el: 0.62, env: 1.12, sky: 0.86, exposure: 1.02, fog: [0.62, 0.65, 0.68], fogDensity: 0.0022, scatter: 0.15, dust: [0.66, 0.62, 0.56] },
  night: { az: 2.3, sun: [0.52, 0.66, 1.0], power: 0.55, el: 0.62, env: 0.075, sky: 0.075, exposure: 1.55, fog: [0.030, 0.042, 0.068], fogDensity: 0.0030, scatter: 0.12, dust: [0.30, 0.32, 0.38] },
};

const DOME_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position = p.xyww;
}`;
const DOME_FRAG = /* glsl */`
uniform sampler2D tSky; uniform float uOff, uRows, uGain, uSunSize; uniform vec3 uSunDir, uSunCol, uHaze; uniform float uHazeAmt;
varying vec3 vDir;
${SKY_KNEE}
void main() {
  vec3 d = normalize(vDir);
  float u = fract(uOff - atan(d.y, d.x) / 6.28318530718);
  float v = acos(clamp(d.z, -1.0, 1.0)) / 3.14159265359;            // 0 = Zenit
  vec2 uv = vec2(u, 1.0 - clamp(v / uRows, 0.0, 0.998));
  vec3 c = textureLod(tSky, uv, 0.0).rgb; c = knee(c * c * 8.0 * uGain) / uGain;     // Wurzel-Kodierung aufloesen
  float s = dot(d, uSunDir);
  c += uSunCol * (smoothstep(uSunSize, uSunSize + 0.00006, s) * 26.0 + pow(max(s, 0.0), 420.0) * 0.55 + pow(max(s, 0.0), 24.0) * 0.10);
  float h = 1.0 - smoothstep(-0.02, 0.26, d.z);
  c = mix(c, uHaze, h * h * uHazeAmt);
  gl_FragColor = vec4(c * uGain, 1.0);
}`;

const image = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`${url} not loaded`)); i.src = url; });

function pixels(img) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  return g.getImageData(0, 0, c.width, c.height);
}

export class Sky {
  constructor({ renderer, scene, base }) {
    Object.assign(this, { renderer, scene, base });
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.cache = new Map();
    this.uniforms = {
      tSky: { value: null }, uOff: { value: 0 }, uRows: { value: 0.5 }, uGain: { value: 1 }, uSunSize: { value: 0.99996 },
      uSunDir: { value: new THREE.Vector3(0, 0, 1) }, uSunCol: { value: new THREE.Vector3(1, 1, 1) },
      uHaze: { value: new THREE.Vector3(1, 1, 1) }, uHazeAmt: { value: 0.5 },
    };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({
      vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, uniforms: this.uniforms, side: THREE.BackSide, depthWrite: false, depthTest: true, toneMapped: false,
    }));
    this.dome.frustumCulled = false;
    this.dome.renderOrder = 100;                 // nach allem Deckenden: nur freie Pixel
    this.dome.material.depthFunc = THREE.LessEqualDepth;
    scene.add(this.dome);
    this.sun = new THREE.DirectionalLight(0xffffff, 1);
    this.sun.castShadow = true;
    scene.add(this.sun, this.sun.target);
    this.dir = new THREE.Vector3(0, 0, 1);
    this.look = LIGHTS.evening;
  }

  async load(name) {
    if (!this.meta) this.meta = await fetch(`${this.base}/sky.json`).then((r) => r.json());
    if (!this.cache.has(name)) {
      const [sky, env] = await Promise.all([image(`${this.base}/sky_${name}.webp`), image(`${this.base}/env_${name}.png`)]);
      const tex = new THREE.Texture(sky);
      tex.wrapS = THREE.RepeatWrapping;
      tex.minFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;
      this.cache.set(name, { tex, env: pixels(env), info: this.meta[name] });
    }
    return this.cache.get(name);
  }

  // Lichtstimmung setzen; moisture 0..1 macht das Licht etwas dunstiger
  async set(name) {
    const look = LIGHTS[name] || LIGHTS.evening;
    const key = LIGHTS[name] ? name : 'evening';
    const { tex, env, info } = await this.load(key);
    this.name = key;
    this.look = look;
    const off = (look.az + info.sun_az) / (2 * Math.PI);
    const el = look.el ?? info.sun_el;
    this.dir.set(Math.cos(look.az) * Math.cos(el), Math.sin(look.az) * Math.cos(el), Math.sin(el));
    const u = this.uniforms;
    u.tSky.value = tex; u.uOff.value = off; u.uRows.value = info.rows / info.full; u.uGain.value = look.sky;
    u.uSunDir.value.copy(this.dir);
    u.uSunCol.value.fromArray(look.sun).multiplyScalar(key === 'overcast' ? 0 : key === 'night' ? 0.6 : 1);
    u.uSunSize.value = key === 'night' ? 0.99994 : 0.99996;
    u.uHaze.value.fromArray(look.fog).multiplyScalar(1 / look.sky);
    u.uHazeAmt.value = key === 'overcast' ? 0.75 : 0.42;
    this.sun.color.setRGB(...look.sun);
    this.sun.intensity = look.power;
    this.setEnvironment(env, off, look);
    return look;
  }

  // Panorama schon in die z-oben-Szene gedreht; untere Haelfte = vom Boden zurueckgeworfenes Licht
  setEnvironment(img, off, look) {
    const w = 256, h = 128, data = new Float32Array(w * h * 4), src = img.data, sw = img.width, sh = img.height / 2;
    const at = (d) => {
      const u = off - Math.atan2(d[1], d[0]) / (2 * Math.PI);
      const x = Math.floor((u - Math.floor(u)) * sw) % sw, y = Math.min(sh - 1, Math.floor((Math.acos(Math.max(-1, Math.min(1, d[2]))) / Math.PI) * sh));
      const o = (y * sw + x) * 4, e = 2 ** (src[o + sw * sh * 4] - 128) / 255;
      return [src[o] * e, src[o + 1] * e, src[o + 2] * e];
    };
    let r = 0, g = 0, b = 0, n = 0;                 // mittleres Himmelslicht
    for (let j = 0; j < sh / 2; j += 2) for (let i = 0; i < sw; i += 4) {
      const o = (j * sw + i) * 4, e = 2 ** (src[o + sw * sh * 4] - 128) / 255, k = Math.sin(((j + 0.5) / sh) * Math.PI) * Math.cos(((j + 0.5) / sh) * Math.PI);
      r += src[o] * e * k; g += src[o + 1] * e * k; b += src[o + 2] * e * k; n += k;
    }
    const sunUp = Math.max(0, this.dir.z) * look.power / Math.PI / Math.max(look.env, 0.05);
    const soil = [0.235, 0.165, 0.105];              // Albedo des Bodens (linear)
    const ground = [r / n, g / n, b / n].map((v, k) => soil[k] * (v + sunUp * look.sun[k]));
    const d = [0, 0, 0];
    for (let j = 0; j < h; j++) {
      const la = ((j + 0.5) / h - 0.5) * Math.PI;   // three: v = asin(y)/PI + 0.5
      for (let i = 0; i < w; i++) {
        const lo = ((i + 0.5) / w - 0.5) * 2 * Math.PI, c = Math.cos(la);
        d[0] = Math.cos(lo) * c; d[1] = Math.sin(la); d[2] = Math.sin(lo) * c;
        const s = d[2] > 0 ? at(d) : ground, o = (j * w + i) * 4;
        const f = d[2] > 0 ? 1 : 0.75;
        data[o] = s[0] * f; data[o + 1] = s[1] * f; data[o + 2] = s[2] * f; data[o + 3] = 1;
      }
    }
    const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    const old = this.envRT;
    this.envRT = this.pmrem.fromEquirectangular(tex);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = look.env;
    tex.dispose();
    if (old) old.dispose();
  }

  // Schattenkamera folgt dem Blickziel, auf ganze Texel gerastet (kein Flimmern)
  followShadow(target, radius) {
    const { sun } = this, cam = sun.shadow.camera;
    if (cam.right !== radius) {
      cam.left = cam.bottom = -radius; cam.right = cam.top = radius;
      cam.near = 1; cam.far = 190;
      cam.updateProjectionMatrix();
    }
    const texel = (2 * radius) / sun.shadow.mapSize.x;
    const up = Math.abs(this.dir.z) > 0.99 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
    const sx = new THREE.Vector3().crossVectors(up, this.dir).normalize(), sy = new THREE.Vector3().crossVectors(this.dir, sx);
    const a = Math.round(target.dot(sx) / texel) * texel, b = Math.round(target.dot(sy) / texel) * texel, c = target.dot(this.dir);
    sun.target.position.copy(sx).multiplyScalar(a).addScaledVector(sy, b).addScaledVector(this.dir, c);
    sun.position.copy(sun.target.position).addScaledVector(this.dir, 95);
    sun.up.copy(up);
    cam.up.copy(up);
    sun.target.updateMatrixWorld();
  }

  dispose() {
    this.envRT?.dispose();
    this.pmrem.dispose();
    for (const { tex } of this.cache.values()) tex.dispose();
    this.dome.geometry.dispose();
    this.dome.material.dispose();
    this.sun.shadow.map?.dispose();
  }
}

// Weiße Korona der Sonne wie bei einer totalen Finsternis, als Bildtafel hinter der Sonne (Stationen Sonne im Weißlicht und
// Sonnensystem). Helligkeit nach Baumbach (1937): I/I☉ = 10⁻⁶ (0,0532 r⁻²·⁵ + 1,425 r⁻⁷ + 2,565 r⁻¹⁷) – innen K-Korona steil,
// außen ∝ r⁻²·⁵. Dynamik wie bei bearbeiteten Finsternisfotos (Radialfilter) mit der Potenz 0,45 gestaucht, Korona um
// Größenordnungen verstärkt (echt nur bei Totalität sichtbar). Struktur: Helmstreamer (breit am Fuß, darüber schmaler Strahl,
// drehen mit der Sonne), Strahlen an den Polen, Filamente aus Grat-Rauschen über den Positionswinkel, langsames Atmen.

import * as THREE from 'three';
import { NOISE } from './glsl.js';

const RAD = Math.PI / 180, STREAMERS = 7, EXT = 6, Y = new THREE.Vector3(0, 1, 0);

// Tafel senkrecht zur Linie Kamera → Sonnenmitte (auch wenn die Kamera neben die Mitte blickt): nur dort gilt uLimb
const VERT = /* glsl */ `
uniform float uSize;
varying vec2 vQ;
void main() {
  vQ = uv * 2.0 - 1.0;
  vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vec3 w = normalize(c.xyz);
  vec3 u = normalize(cross(w, abs(w.y) < 0.999 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0)));
  vec3 v = cross(u, w);
  c.xyz += (u * position.x + v * position.y) * uSize;
  gl_Position = projectionMatrix * c;
}
`;
// r in Einheiten des sichtbaren Sonnenrands (uLimb gleicht die Perspektive aus: nah wirkt die Kugel in der Mittelebene größer als 1)
const FRAG = /* glsl */ `
${NOISE}
uniform float uTime, uLimb, uGain;
uniform vec2 uPole;
uniform vec3 uStr[${STREAMERS}];
varying vec2 vQ;
void main() {
  float rq = length(vQ), r = rq * ${EXT}.0 / uLimb;
  if (r < 0.995 || rq > 1.0) discard;
  vec2 c = vQ / rq, pe = vec2(-uPole.y, uPole.x);
  float pa = atan(dot(c, pe), dot(c, uPole)), h = r - 1.0, lr = log(r), st = 0.0;
  vec2 cp = vec2(cos(pa), sin(pa));
  float K = 0.0532 * pow(r, -2.5) + 1.425 * pow(r, -7.0) + 2.565 * pow(r, -17.0);
  for (int i = 0; i < ${STREAMERS}; i++) {
    vec3 s = uStr[i];
    float da = abs(mod(pa - s.x + 3.14159265, 6.2831853) - 3.14159265), w = s.y * (0.28 + 1.2 * exp(-h / 0.6));
    st += s.z * exp(-da * da / (w * w));
  }
  float fil = ridged(vec3(cp * 15.0, lr * 1.3 - uTime * 0.006), 4);
  float fine = fbm(vec3(cp * 48.0, lr * 0.6 + uTime * 0.004), 2) * 0.5 + 0.5;
  float plume = pow(abs(cp.x), 6.0) * (0.3 + 1.4 * fine * fine);
  float breathe = 1.0 + 0.14 * gnoise(vec3(cp * 1.6, uTime * 0.03));
  float S = (0.1 + 1.7 * st + 0.8 * plume) * (0.15 + 1.2 * fil) * (0.75 + 0.5 * fine) * breathe;
  vec3 tint = mix(vec3(1.0, 0.86, 0.72), vec3(0.9, 0.95, 1.0), smoothstep(1.0, 1.7, r));
  gl_FragColor = vec4(tint * pow(K * S / 4.04, 0.45) * (1.0 - smoothstep(0.6, 1.0, rq)) * uGain, 1.0);
}
`;

// Helmstreamer: Richtung (y = Pol), Winkelbreite [rad], Stärke. Um das Maximum (2024–26) in allen Breiten.
// fade = [nah, fern] in Sonnenradien: dazwischen blendet die Korona auf (nah zählt die helle Scheibe, und die Station Sonne zeigt
// im UV-Licht keine weiße Korona – so passen beide Bilder in der Überblendung zusammen)
export function createCorona(rand, gain = 1, fade = null) {
  const streamers = Array.from({ length: STREAMERS }, () => {
    const lat = (rand() - 0.5) * 2 * 60 * RAD, lon = rand() * Math.PI * 2;
    return { dir: new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon)), w: 0.12 + rand() * 0.16, amp: 0.5 + rand() * 0.8 };
  });
  const U = { uTime: { value: 0 }, uSize: { value: EXT }, uLimb: { value: 1 }, uGain: { value: gain }, uPole: { value: new THREE.Vector2(0, 1) }, uStr: { value: streamers.map(() => new THREE.Vector3()) } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: U, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  mesh.frustumCulled = false; mesh.renderOrder = -5;
  const aw = new THREE.Vector3(), au = new THREE.Vector3(), av = new THREE.Vector3(), v = new THREE.Vector3();
  // je Bild: R = Sonnenradius, q = Lage der Sonne (Pol, Drehung); Pol und Streamer auf die Achsen der Tafel (au waagerecht, av senkrecht)
  mesh.userData.update = (t, cam, R, q) => {
    const d = cam.position.distanceTo(mesh.position) / R, view = cam.matrixWorldInverse;
    if (fade) U.uGain.value = gain * THREE.MathUtils.smoothstep(d, fade[0], fade[1]);
    U.uTime.value = t; U.uSize.value = R * EXT; U.uLimb.value = d > 1.02 ? 1 / Math.sqrt(1 - 1 / (d * d)) : 5;
    aw.copy(mesh.position).applyMatrix4(view).normalize();
    au.crossVectors(aw, Math.abs(aw.y) < 0.999 ? Y : v.set(0, 0, 1)).normalize(); av.crossVectors(au, aw);
    const flat = (x) => { v.copy(x).applyQuaternion(q).transformDirection(view); return [v.dot(au), v.dot(av)]; };
    const [x, y] = flat(Y), l = Math.hypot(x, y) || 1, px = x / l, py = y / l;
    U.uPole.value.set(px, py);
    streamers.forEach((s, i) => { const [a, b] = flat(s.dir); U.uStr.value[i].set(Math.atan2(b * px - a * py, a * px + b * py), s.w, s.amp * (0.3 + 0.7 * Math.hypot(a, b))); });
  };
  return mesh;
}

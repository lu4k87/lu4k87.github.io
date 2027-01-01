// Krebs-Pulsar in natürlicher Optik: leuchtendes Plasma statt Schaubild-Linien. Alles folgt einem einzigen Feldmodell, das im
// Shader als Formel steht (keine Tabellen, kein Integrieren):
// - innen Dipol um die Magnetachse, r = L·sin²θ; am Lichtzylinder R_LC gehen die offenen Linien in einen geteilten Monopol über
//   (Bogovalov 1999): der magnetische Polwinkel bleibt ab R_LC stehen, das Feld wickelt sich um die Drehachse nach (lag).
// - Trennfläche der beiden Polhälften = gewelltes Stromblatt cot θ = tan α · cos(φ − r/R_LC), dieselbe Formel wie in pulsar.js.
// - Oberfläche: Temperatur nach dem Winkel des Magnetfelds zur Kruste (Greenstein & Hartke 1983), gesehen mit Lichtablenkung
//   (Beloborodov 2002): mehr als die halbe Kugel ist sichtbar.
// Gezeichnet wird ohne Strahlverfolgung: Fäden und Bündel sind Bänder mit weichem Querschnitt, tausendfach überlagert ergeben sie
// Volumen ohne Rauschen und Raster; das Stromblatt ist eine dünne leuchtende Haut, heller, wo man streifend hindurchsieht.

import * as THREE from 'three';
import { mulberry32, gauss } from './astro.js';
import { SKY_VERTEX } from './glsl.js';
import { LENS_GLSL } from './pulsarfx.js';

// ---------- Rauschen: 64³ Zellen, kachelbar, vier unabhängige Kanäle (ein Zugriff je Oktave statt Dutzender Rechenschritte) ----------
export function noiseTexture(seed = 5) {
  const N = 64, C = 16, K = N / C, rand = mulberry32(seed), out = new Uint8Array(N * N * N * 4);
  const w = Array.from({ length: K }, (_, i) => { const t = i / K, t2 = t * t, t3 = t2 * t; return [-0.5 * t3 + t2 - 0.5 * t, 1.5 * t3 - 2.5 * t2 + 1, -1.5 * t3 + 2 * t2 + 0.5 * t, 0.5 * t3 - 0.5 * t2]; });
  for (let ch = 0; ch < 4; ch++) {
    let src = Float32Array.from({ length: C * C * C }, () => rand() * 2 - 1), dim = [C, C, C];
    for (let ax = 0; ax < 3; ax++) {   // Achse für Achse hochrechnen (Catmull-Rom, am Rand umlaufend)
      const nd = dim.slice(); nd[ax] = N;
      const dst = new Float32Array(nd[0] * nd[1] * nd[2]), st = [1, dim[0], dim[0] * dim[1]], sd = [1, nd[0], nd[0] * nd[1]];
      const a = (ax + 1) % 3, b = (ax + 2) % 3;
      for (let i = 0; i < nd[a]; i++) for (let j = 0; j < nd[b]; j++) {
        const s0 = i * st[a] + j * st[b], d0 = i * sd[a] + j * sd[b];
        for (let k = 0; k < N; k++) {
          const c = (k / K) | 0, q = w[k % K];
          dst[d0 + k * sd[ax]] = q[0] * src[s0 + ((c + C - 1) % C) * st[ax]] + q[1] * src[s0 + c * st[ax]] + q[2] * src[s0 + ((c + 1) % C) * st[ax]] + q[3] * src[s0 + ((c + 2) % C) * st[ax]];
        }
      }
      src = dst; dim = nd;
    }
    for (let i = 0; i < src.length; i++) out[i * 4 + ch] = Math.max(0, Math.min(255, Math.round(127.5 + src[i] * 112)));
  }
  const t = new THREE.Data3DTexture(out, N, N, N);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}
const NZ = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uNoise;
vec4 n4(vec3 p) { return textureLod(uNoise, p * 0.0625, 0.0) * 2.0 - 1.0; }
float fb(vec3 p) { vec4 a = n4(p), b = n4(p.yzx * 2.03 + 3.7), c = n4(p.zxy * 4.11 + 9.1); return a.x * 0.55 + b.y * 0.28 + c.z * 0.15; }
float rg(vec3 p) { float a = 1.0 - abs(n4(p).w), b = 1.0 - abs(n4(p.zxy * 2.07 + 5.3).x), c = 1.0 - abs(n4(p.yzx * 4.3 + 1.9).y); return a * a * (0.55 + b * b * (0.3 + 0.25 * c)); }
`;

// ---------- Feldmodell und Lichtablenkung (Eckpunkt-Shader) ----------
const FIELD = /* glsl */ `
uniform float uRlc, uRns, uRs, uLens, uTanA;
uniform vec2 uCs;   // cos α, sin α (Magnet- zu Drehrahmen)
// Nachlauf des Felds um die Drehachse: innen klein, ab dem Lichtzylinder r/R_LC (stetig mit stetiger Steigung)
float lag(float x) { return x < 1.0 ? x * x * (2.0 - x) : x; }
vec3 toSpin(vec3 m) {
  vec3 q = vec3(m.x * uCs.x - m.y * uCs.y, m.x * uCs.y + m.y * uCs.x, m.z);
  float a = lag(length(q) / uRlc), c = cos(a), s = sin(a);
  return vec3(q.x * c - q.z * s, q.y, q.x * s + q.z * c);
}
// Scheinbarer Ort: Licht, das am Stern vorbeiläuft, wird abgelenkt (Linsengleichung für Quellen in endlichem Abstand)
vec3 bend(vec3 W, out float dim) {
  dim = 1.0;
  if (uLens <= 0.0) return W;
  float D = length(cameraPosition);
  vec3 F = -cameraPosition / D, q = W - cameraPosition;
  float zc = dot(q, F), z = zc - D;
  if (zc < 0.08 * D) return W;
  vec3 perp = q - F * zc;
  float k = D / zc, x = max(length(perp) * k, 1e-3);
  float S = (sqrt(z * z + x * x) + z) * k;
  float b = 0.5 * (x + sqrt(x * x + 4.0 * uRs * S * uLens));
  dim = smoothstep(0.0, 0.45, x / b);   // dicht hinter dem Stern reißen Bänder auseinander: dort ausblenden
  return cameraPosition + F * zc + perp * (b / x);
}
`;

// ---------- Bänder: ein Band je Feldlinie, weicher Querschnitt, nie schmaler als etwa ein Pixel (dann entsprechend schwächer) ----------
const RIB_VERT = /* glsl */ `
${NZ}
${FIELD}
attribute vec4 aLine;   // L (km), Winkel um die Magnetachse, Zufallszahl, Gewicht
attribute vec4 aKind;   // Pol (0 = geschlossen, ±1 = offen), Breite (Anteil von r), Farbton 0 … 1, Tempo
attribute vec2 aFall;   // offen: Ende (× R_LC), Abfall-Exponent · geschlossen: –, –
uniform float uT, uPx, uMinPx, uAmp, uCam, uFlick, uReach;
varying float vX, vS, vA, vSeed, vTone, vW;
vec3 lineAt(float t, out float r) {
  float th;
  if (aKind.x == 0.0) {
    float t0 = asin(sqrt(uRns / aLine.x));
    th = mix(t0, 3.14159265 - t0, t);
    float s = sin(th);
    r = aLine.x * s * s;
  } else {
    r = uRns * exp(t * log(aFall.x * uRlc / uRns));
    float x = r / uRlc, re = r / pow(1.0 + x * x * x, 0.33333);
    th = asin(sqrt(min(re / aLine.x, 1.0)));
    if (aKind.x < 0.0) th = 3.14159265 - th;
  }
  float ph = aLine.y + (aKind.x == 0.0 ? 0.0 : aKind.x * (0.12 + 0.3 * aLine.z) * log(r / uRns));   // Strom längs der offenen Linien verdrillt sie leicht
  return toSpin(r * vec3(sin(th) * cos(ph), cos(th), sin(th) * sin(ph)));
}
void main() {
  float t = position.x, r, r2, d1, d2;
  float e = t > 0.5 ? -0.006 : 0.006;
  vec3 W = bend((modelMatrix * vec4(lineAt(t, r), 1.0)).xyz, d1);
  vec3 W2 = bend((modelMatrix * vec4(lineAt(t + e, r2), 1.0)).xyz, d2);
  vec3 A = (viewMatrix * vec4(W, 1.0)).xyz, B = (viewMatrix * vec4(W2, 1.0)).xyz;
  vec3 sd = cross((B - A) * sign(e), A);
  sd /= max(length(sd), 1e-6);
  float z = max(-A.z, 1e-3);
  float w = aKind.y * r, h = max(w, uMinPx * z / uPx);
  gl_Position = projectionMatrix * vec4(A + sd * position.y * h, 1.0);
  vX = position.y;
  vSeed = aLine.z;
  vTone = aKind.z;
  vW = h * uPx / z;
  float a = aLine.w * uAmp * (w / h) * d1;
  float lit = min(uReach * uCam / r, 1.0);
  vS = log(r / uRns);
  if (aKind.x == 0.0) {
    // Teilchen strömen an der Feldlinie entlang; Knoten wandern, dazwischen wird der Faden fast dunkel
    vS = t * (2.0 + 0.9 * log(aLine.x / uRns));
    float n = n4(vec3(vS * 1.6 - uT * aKind.w * uFlick, aLine.z * 97.0, aLine.z * 31.0)).x;
    a *= 0.1 + 1.35 * smoothstep(-0.4, 0.7, n);
    // Felder aus Nachbarfäden leuchten gemeinsam auf und ab – keine gleichmäßig gezogenen Schleifen
    float lg = log(aLine.x) * 2.4;
    float pat = n4(vec3(lg + vS * 0.5, cos(aLine.y) * 1.7 + vS * 0.35, sin(aLine.y) * 1.7) - uT * vec3(0.05, 0.03, 0.0)).z;
    a *= 0.12 + 1.5 * smoothstep(-0.4, 0.6, pat);
    a *= mix(1.25, 0.5, sin(3.14159 * t)) * pow(lit, 1.15) * smoothstep(0.35, 0.95, z / uCam);   // dichter an den Fußpunkten
  } else {
    float n = n4(vec3(vS * 2.1 - uT * aKind.w * uFlick * 2.0, aLine.z * 89.0, aLine.z * 41.0)).y;
    // Schübe: Teilchen verlassen die Polkappe in Stößen (Nachbarfäden gemeinsam), die hinauslaufen
    float burst = n4(vec3(vS * 1.5 - uT * 1.1, cos(aLine.y) * 0.9 + aKind.x * 5.0, sin(aLine.y) * 0.9)).w;
    a *= pow(uRns / r, aFall.y) * (0.3 + 1.0 * smoothstep(-0.6, 0.7, n)) * (0.45 + 1.0 * smoothstep(-0.45, 0.55, burst));
    a *= smoothstep(1.0, 0.55, t) * pow(lit, 0.75) * smoothstep(0.1, 0.6, z / uCam);
  }
  a *= smoothstep(0.03, 0.2, z / uCam);   // dicht vor der Kamera ausblenden
  vA = a;
}
`;
const RIB_FRAG = /* glsl */ `
${NZ}
uniform vec3 uC0, uC1, uC2;
uniform float uT;
varying float vX, vS, vA, vSeed, vTone, vW;
void main() {
  float g = exp(-vX * vX * 4.5) - 0.011;
  if (g <= 0.0 || vA < 1e-6) discard;
  // breite Bündel sind innen gestreift (feinere Fäden im Bündel), schmale Fäden bleiben glatt
  float wide = smoothstep(5.0, 16.0, vW);
  if (wide > 0.0) {
    float n = n4(vec3(vX * 2.6 + vSeed * 53.0, vS * 0.9 - uT * 0.25, vSeed * 29.0)).z * 0.6 + n4(vec3(vX * 7.0 + vSeed * 71.0, vS * 1.4 - uT * 0.4, vSeed * 13.0)).x * 0.4;
    g *= mix(1.0, 0.35 + 1.3 * smoothstep(-0.35, 0.6, n), wide);
  }
  vec3 c = vTone < 0.5 ? mix(uC0, uC1, vTone * 2.0) : mix(uC1, uC2, vTone * 2.0 - 1.0);
  gl_FragColor = vec4(c * g * vA, 1.0);
}
`;
const ADD = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthWrite: false, transparent: true };

function ribbons(list, seg, uniforms) {
  const g = new THREE.InstancedBufferGeometry(), pos = new Float32Array((seg + 1) * 6), idx = [];
  for (let i = 0; i <= seg; i++) {
    pos.set([i / seg, -1, 0, i / seg, 1, 0], i * 6);
    if (i < seg) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  }
  g.setIndex(idx);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const A = new Float32Array(list.length * 4), K = new Float32Array(list.length * 4), F = new Float32Array(list.length * 2);
  list.forEach((l, i) => { A.set(l.a, i * 4); K.set(l.k, i * 4); F.set(l.f || [1, 0], i * 2); });
  g.setAttribute('aLine', new THREE.InstancedBufferAttribute(A, 4));
  g.setAttribute('aKind', new THREE.InstancedBufferAttribute(K, 4));
  g.setAttribute('aFall', new THREE.InstancedBufferAttribute(F, 2));
  g.instanceCount = list.length;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: RIB_VERT, fragmentShader: RIB_FRAG, uniforms, side: THREE.DoubleSide, ...ADD }));
  m.frustumCulled = false;
  return m;
}

// Geschlossene Magnetosphäre: Fäden in Bündeln (wie Bögen in der Sonnenkorona), dazwischen dünn gestreut; je Bündel ein paar
// breite, sehr schwache Bänder als Dunst
function closedLines(n, RNS, RLC, rand) {
  const out = [], lo = Math.log(RNS * 1.12), hi = Math.log(RLC * 0.985), TAU = Math.PI * 2;
  const bundles = Math.round(n / 34);
  for (let b = 0; b < bundles; b++) {
    const c = lo + (hi - lo) * rand(), ph = rand() * TAU, sl = 0.02 + 0.1 * rand() ** 2, sp = 0.04 + 0.26 * rand() ** 2;
    const w = Math.exp(gauss(rand) * 0.7) * 0.55, tone = 0.15 + 0.55 * (c - lo) / (hi - lo) + 0.12 * gauss(rand), v = (rand() < 0.5 ? -1 : 1) * (0.25 + 0.5 * rand());
    const k = Math.round(14 + 26 * rand());
    for (let i = 0; i < k; i++) {
      const L = Math.exp(Math.min(hi, Math.max(lo, c + gauss(rand) * sl)));
      out.push({ a: [L, ph + gauss(rand) * sp, rand(), w * (0.35 + 1.1 * rand() ** 2)], k: [0, 0.0016 + 0.002 * rand(), Math.min(1, Math.max(0, tone)), v] });
    }
    for (let i = 0; i < 4; i++) out.push({ a: [Math.exp(Math.min(hi, c + gauss(rand) * sl * 0.9)), ph + gauss(rand) * sp * 0.9, rand(), w * 0.055], k: [0, 0.03 + 0.1 * rand(), Math.min(1, Math.max(0, tone + 0.1)), v * 0.6] });
  }
  for (let i = 0; i < n * 0.25; i++) {
    const c = lo + (hi - lo) * rand();
    out.push({ a: [Math.exp(c), rand() * TAU, rand(), 0.12 + 0.2 * rand()], k: [0, 0.0016, 0.3 + 0.5 * (c - lo) / (hi - lo), 0.4 * (rand() - 0.5)] });
  }
  return out;
}
// Offene Linien: aus der Polkappe hinaus. s = Abstand von der Magnetachse in Kappenradien (0 = Achse, 1 = letzte offene Linie),
// L = R_LC / s². Dicht um die Achse = Strahl, außen wenige Fäden, die in den Wind übergehen und sich nachwickeln.
function openLines(n, RLC, rand) {
  const out = [], TAU = Math.PI * 2;
  for (const pole of [1, -1]) {
    const q = pole > 0 ? 1 : 0.7;
    // Stränge: Mittelpunkte in der Polkappe, jeder Faden gehört zu einem Strang
    const strands = Array.from({ length: 54 }, () => { const s = Math.abs(gauss(rand)) * 0.25 + 0.015, p = rand() * TAU; return [s * Math.cos(p), s * Math.sin(p), 0.008 + 0.05 * rand() ** 2, Math.exp(gauss(rand) * 0.75)]; });
    for (let i = 0; i < n; i++) {   // feine Fäden im Strahl
      const c = strands[(rand() * strands.length) | 0], x = c[0] + gauss(rand) * c[2], y = c[1] + gauss(rand) * c[2];
      const s = Math.min(0.9, Math.max(0.008, Math.hypot(x, y))), w = Math.exp(-((s / 0.34) ** 2));
      out.push({ a: [RLC / s ** 2, Math.atan2(y, x), rand(), q * c[3] * (0.2 + 1.1 * rand() ** 3) * (0.2 + w)], k: [pole, 0.0012 + 0.0016 * rand(), 0.08 + 0.75 * Math.min(1, s / 0.45), 0.7 + 0.7 * rand()], f: [1.2 + 1.8 * rand(), 0.5] });
    }
    for (let i = 0; i < n * 0.16; i++) {   // Bündel
      const s = Math.abs(gauss(rand)) * 0.15 + 0.02;
      out.push({ a: [RLC / s ** 2, rand() * TAU, rand(), q * 0.055 * (0.5 + rand())], k: [pole, 0.012 + 0.022 * rand(), 0.15 + 0.6 * Math.min(1, s / 0.4), 0.6 + 0.5 * rand()], f: [1.5 + rand(), 0.55] });
    }
    for (let i = 0; i < 18; i++) {   // weicher Kern
      const s = Math.abs(gauss(rand)) * 0.07 + 0.01;
      out.push({ a: [RLC / s ** 2, (i / 18) * TAU, rand(), q * 0.022], k: [pole, 0.06 + 0.05 * rand(), 0.25 + 0.35 * rand(), 0.5], f: [1.6 + 0.6 * rand(), 0.6] });
    }
    for (let i = 0; i < n * 0.5; i++) {   // Übergang in den Wind
      const s = 0.35 + 0.63 * Math.sqrt(rand());
      out.push({ a: [RLC / s ** 2, rand() * TAU, rand(), q * (0.1 + 0.25 * rand() ** 2)], k: [pole, 0.0014 + 0.001 * rand(), 0.5 + 0.45 * rand(), 0.8 + 0.4 * rand()], f: [3 + 4 * rand(), 0.28] });
    }
  }
  return out;
}

// ---------- Stromblatt: dünne leuchtende Haut, dieselbe Fläche wie im Schaubild, aber als Plasma ----------
const VEIL_VERT = /* glsl */ `
${NZ}
${FIELD}
uniform float uOff, uRmax, uFlowR;
varying vec3 vP, vN, vV;
varying float vR, vPh;
vec3 sheet(float r, float ph) {
  float x = r / uRlc, q = ph + x, f = x - uFlowR, amp = smoothstep(1.1, 4.5, x);
  vec3 c = vec3(cos(q) * 2.4, sin(q) * 2.4, f * 1.3);
  vec4 n = n4(c * 1.5 + 3.0), m = n4(c * 3.7 + 8.0);
  float th = atan(1.0, uTanA * cos(ph - x + amp * 0.3 * n.y)) + uOff * (1.0 + 0.9 * n.z) + amp * (0.04 * n.x + 0.02 * m.x);
  return r * vec3(sin(th) * cos(ph), cos(th), sin(th) * sin(ph));
}
void main() {
  float u = position.x + 0.5, ph = (position.y + 0.5) * 6.28318531, d;
  float r = uRlc * (0.9 + (uRmax - 0.9) * pow(u, 1.35));
  vec3 P = sheet(r, ph), a = sheet(r * 1.004, ph) - P, b = sheet(r, ph + 0.01) - P;
  vec4 w = modelMatrix * vec4(P, 1.0);
  w.xyz = bend(w.xyz, d);
  vN = mat3(modelMatrix) * normalize(cross(a, b));
  vV = cameraPosition - w.xyz;
  vP = P; vR = r / uRlc; vPh = ph;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const VEIL_FRAG = /* glsl */ `
${NZ}
uniform float uI, uT, uFlowR, uRmax, uSoft, uEdge, uCam, uRlc, uSeed, uFall, uLit;
uniform vec3 uC0, uC1, uC2;
varying vec3 vP, vN, vV;
varying float vR, vPh;
void main() {
  float x = vR;
  float env = smoothstep(0.92, 1.3, x) * pow(x, -uFall) * smoothstep(uRmax, uRmax * 0.4, x) * uLit;
  if (env < 1e-4) discard;
  float dist = length(vV), c = abs(dot(normalize(vN), vV / dist));
  float path = smoothstep(0.0, uEdge, c) / (c + uSoft);   // streifend = langer Weg durch die Haut = hell; ganz am Rand läuft sie aus
  // Mitbewegte Koordinaten: das Plasma strömt radial hinaus, das Wellenmuster dreht darüber hinweg
  float q = vPh + x, f = x - uFlowR;
  vec2 cs = vec2(cos(q), sin(q));
  vec3 wv = vec3(cs * 2.4, f * 1.1 + uSeed);
  vec4 wob = n4(wv * 1.3 + 7.0);
  float big = fb(wv + wob.xyz * 0.5);
  // Fasern laufen entlang der Welle (das Feld im Wind liegt um die Drehachse), feinere Lagen quer dazu verwoben
  float arc = rg(vec3(cs * 2.1, f * 6.5 + uSeed) + wob.yzw * vec3(0.5, 0.5, 1.5));
  float arc2 = rg(vec3(cs * 4.6, f * 17.0 + uSeed) + wob.zxy * vec3(0.8, 0.8, 2.6));
  float rib = rg(vec3(cs * 13.0, f * 1.3 + uSeed) + wob.wxz * 1.9);
  float knot = smoothstep(0.3, 0.78, n4(vec3(cs * 7.0, f * 5.0 + uSeed * 2.0) + wob.xyz * 1.5).z);   // Knoten (Plasmoide)
  float arc0 = rg(vec3(cs * 1.1, f * 2.3 + uSeed * 1.7) + wob.zyx * vec3(0.3, 0.3, 0.9));   // breite Bahnen, auch aus der Ferne zu sehen
  float t = (0.05 + 1.15 * smoothstep(-0.28, 0.5, big)) * (0.22 + 1.9 * arc0 * arc0) * (0.1 + 1.15 * arc * arc + 0.85 * arc2 * arc + 0.3 * rib * rib) + knot * 0.5 * arc;
  vec3 col = mix(uC0, uC1, smoothstep(1.0, 2.3, x));
  col = mix(col, uC2, smoothstep(2.0, 5.0, x) * 0.8);
  col = mix(col, uC0, clamp(knot * 0.6 + smoothstep(3.0, 7.0, path) * 0.4, 0.0, 1.0));
  float near = smoothstep(0.22, 0.75, dist / uCam);   // dicht vor der Kamera ausblenden
  gl_FragColor = vec4(col * env * path * t * uI * near, 1.0);
}
`;

// ---------- Himmel: Krebsnebel von innen (Panorama aus tools/crab_sky.py), vom Stern gelinst ----------
const SKY_FRAG = /* glsl */ `
${LENS_GLSL}
uniform sampler2D uPano;
uniform float uI, uSat;
varying vec3 vDir;
void main() {
  vec3 d = lensSource(normalize(vDir));
  vec2 uv = vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
  vec3 c = textureLod(uPano, uv, 0.0).rgb;
  c = c * c * 1.5;   // Wurzel-Kodierung des Bilds
  gl_FragColor = vec4(max(mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, uSat), 0.0) * uI, 1.0);
}
`;
const SKY_VERT = `${SKY_VERTEX}\nvarying vec3 vDir; void main() { vDir = position; gl_Position = skyPosition(normalize(position)); }`;

// ---------- Stern: Scheibe mit scheinbarem Radius R/√(1 − u), dahinter die echte Oberfläche per Lichtablenkung ----------
const STAR_VERT = /* glsl */ `
varying vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`;
const STAR_FRAG = /* glsl */ `
${NZ}
uniform vec3 uM, uE1, uE2;     // Magnetachse und Bezug (Welt)
uniform mat3 uInv;             // Welt → Drehrahmen (Muster der Kruste dreht mit)
uniform float uRinf, uU, uT, uStar, uCapK, uRdg;
varying vec3 vW;
void main() {
  float D = length(cameraPosition);
  vec3 V = cameraPosition / D, rd = normalize(vW - cameraPosition);
  float ct = -dot(rd, V), st = sqrt(max(1.0 - ct * ct, 0.0));
  float x0 = D * st / uRinf, x = min(x0, 1.0), ca = sqrt(1.0 - x * x);
  float psi = acos(clamp(1.0 - (1.0 - ca) / (1.0 - uU), -1.0, 1.0)) - asin(min(st, 1.0));
  vec3 e = (rd + V * ct) / max(st, 1e-5);
  vec3 N = V * cos(psi) + e * sin(psi);
  // Temperatur: Wärme fließt längs des Felds viel leichter als quer dazu → Pole heiß, magnetischer Äquator kühler. Kleinräumige
  // Felder an der Oberfläche verbiegen den Äquator und machen Flecken
  vec3 L = uInv * N;
  float c = dot(N, uM), an = acos(clamp(abs(c), 0.0, 1.0)), sg = c > 0.0 ? 1.0 : 0.72;
  vec2 az = vec2(dot(N, uE1), dot(N, uE2)); az /= max(length(az), 1e-4);
  float m1 = fb(L * 2.1 + 2.0), m4 = fb(L * 9.0 + 5.0);
  // Streifen längs des Felds: in Winkeln um die Magnetachse gemessen, darum laufen sie auf die Pole zu
  vec3 me = vec3(az * 7.0, an * 2.2 + sign(c) * 4.0) + vec3(m1, m4, m1) * 1.3;
  float st1 = rg(me), st2 = rg(vec3(az * 21.0, an * 5.0 + sign(c) * 7.0) + vec3(m4, m1, m4) * 2.2), gr = rg(L * 26.0 + m1 * 2.0);
  // matter Gürtel am magnetischen Äquator: weicher Verlauf, nur leicht verbogen (keine „Küstenlinien“)
  float belt = smoothstep(0.0, 0.85, abs(c + 0.13 * m1 + 0.035 * m4)), temp = mix(0.87, 1.0, belt) * (1.0 + 0.03 * m1);
  float fine = ((st1 - 0.42) * 0.17 + (st2 - 0.42) * 0.17 + (gr - 0.42) * 0.12) * uRdg * smoothstep(0.04, 0.5, ca);   // am Rand gestaucht: dort glatt
  float hot = max(temp * (1.0 + fine), 0.0);
  float I = pow(hot, 3.0) * (0.78 + 0.22 * ca + 0.9 * pow(1.0 - ca, 4.0));   // magnetische Atmosphäre strahlt auch flach ab: heller Rand
  // Polkappen: Radius θ ≈ √(R/R_LC) ≈ 5°, aufgeheizt von zurückfallenden Teilchen; Rand unruhig
  float wob = n4(vec3(az * 1.7, uT * 0.35)).x;
  float cap = exp(-pow(an / (0.088 + 0.02 * wob), 4.0)), ring = exp(-pow((an - 0.1) / 0.03, 2.0)), warm = exp(-an / 0.2);
  vec3 col = mix(vec3(0.34, 0.58, 1.0), vec3(0.6, 0.81, 1.0), smoothstep(0.72, 1.06, hot)) * I * uStar;
  col += vec3(0.8, 0.9, 1.0) * (cap * 9.0 + ring * 1.8 + warm * 0.9) * sg * uCapK * mix(0.5, 1.0, ca);
  gl_FragColor = vec4(col, 1.0 - smoothstep(1.0 - 1.6 * fwidth(x0), 1.0, x0));   // weicher Rand, auch ohne Kantenglättung (niedrige Stufe)
}
`;

// Lichthof: Leuchten des dünnen Plasmas um den Stern, als Integral längs der Sichtlinie (Leuchtkraft ~ r^−p → ~ b^(1−p))
const QUAD_VERT = 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const HALO_FRAG = /* glsl */ `
uniform float uI, uSize;
varying vec2 vUv;
void main() {
  float r = length(vUv);
  if (r >= 1.0) discard;
  float b = max(r * uSize, 1.0);   // in Sternradien
  float g = 0.55 * exp(-(b - 1.0) / 0.35) + 0.15 * pow(b, -1.9) + 0.022 * pow(b, -0.8);
  float e = 1.0 - r; e *= e;
  gl_FragColor = vec4(mix(vec3(0.5, 0.72, 1.0), vec3(0.2, 0.38, 1.0), smoothstep(1.0, 7.0, b)) * g * e * uI, 1.0);
}
`;
// Punktbild einer Teleskop-Optik: Kern, schwache Ringe, vier feine Beugungsstreben mit Farbsaum (wie Hubble)
const PSF_FRAG = /* glsl */ `
uniform float uI, uSpike;
varying vec2 vUv;
vec3 spike(float u, float v) {
  float a = abs(u), w = 0.0016 + 0.004 * a, l = exp(-a * 15.0) * 0.6 + exp(-a * 5.0) * 0.05;
  float s = exp(-pow(v / w, 2.0)) * l;
  return s * (1.0 + 0.28 * cos(a * vec3(150.0, 128.0, 104.0)) * smoothstep(0.02, 0.12, a));
}
void main() {
  vec2 q = vUv;
  float r = length(q);
  if (r >= 1.0) discard;
  float e = smoothstep(1.0, 0.25, r);
  vec3 c = vec3(0.8, 0.9, 1.0) * (1.6 * exp(-pow(r / 0.0085, 2.0)) + 0.16 * exp(-r / 0.018) + 0.022 * exp(-r / 0.085));
  vec2 a = vec2(0.94, 0.342);   // 20° gedreht
  c += vec3(0.78, 0.88, 1.0) * (spike(dot(q, a), dot(q, vec2(-a.y, a.x))) + spike(dot(q, vec2(-a.y, a.x)), dot(q, a))) * uSpike;
  gl_FragColor = vec4(c * e * uI, 1.0);
}
`;

// Die drei natürlichen Ansichten der Station (Vorschau 01.01.2027, Look:A+B+C): real = Anteile der Teile, film = Belichtung und
// Farbe, pos = eigene Heimpose dicht am Stern
export const LOOKS = [
  { name: 'Sternwarte', real: { beam: 0.34, loops: 0.1, veil: 0.9, sky: 1.15, skySat: 1.05, star: 1.1, spike: 2.2 },
    film: { exposure: 1.0, bloom: 0.14, sat: 1.0, con: 0.2, sh: [0.95, 0.98, 1.08], hi: [1.03, 1.0, 0.96], ca: 0.005, grain: 0.014, vig: 0.36 } },
  { name: 'Plasma', real: { beam: 0.85, loops: 0.62, veil: 2.3, sky: 0.62, skySat: 1.1, star: 1.15, spike: 1 },
    film: { exposure: 1.0, bloom: 0.26, sat: 1.1, con: 0.18, sh: [0.92, 0.98, 1.12], hi: [1.04, 1.0, 0.95], ca: 0.009, grain: 0.018, vig: 0.42 } },
  { name: 'Ganz nah', real: { beam: 0.8, loops: 0.5, veil: 1.2, sky: 0.75, skySat: 1.1, star: 1.2, spike: 0.6 }, pos: [44, 25, 98],
    film: { exposure: 1.0, bloom: 0.26, sat: 1.08, con: 0.18, sh: [0.93, 0.98, 1.1], hi: [1.04, 1.0, 0.95], ca: 0.007, grain: 0.016, vig: 0.4 } },
];

export function createReal({ detail, poles, spin, scene, rlc, rns, rs, alpha, lensU, pano }) {
  const rand = mulberry32(2026), noise = noiseTexture();
  const u = rs / rns, rinf = rns / Math.sqrt(1 - u);
  const field = {
    uNoise: { value: noise }, uRlc: { value: rlc }, uRns: { value: rns }, uRs: { value: rs }, uLens: { value: 1 },
    uTanA: { value: Math.tan(alpha) }, uCs: { value: new THREE.Vector2(Math.cos(alpha), Math.sin(alpha)) },
  };
  const shared = { ...field, uT: { value: 0 }, uPx: { value: 1000 }, uMinPx: { value: 1.5 }, uCam: { value: 5000 }, uFlick: { value: 1 }, uFlowR: { value: 0 } };
  const pal = (a, b, c) => ({ uC0: { value: new THREE.Color(...a) }, uC1: { value: new THREE.Color(...b) }, uC2: { value: new THREE.Color(...c) } });
  const plasma = pal([0.82, 0.93, 1.0], [0.34, 0.6, 1.0], [0.28, 0.38, 1.0]);

  const loops = ribbons(closedLines(Math.round(3000 * detail), rns, rlc, rand), 72, { ...shared, ...plasma, uAmp: { value: 0.42 }, uReach: { value: 0.24 } });
  const beam = ribbons(openLines(Math.round(900 * detail), rlc, rand), 84, { ...shared, ...plasma, uAmp: { value: 0.62 }, uReach: { value: 0.3 } });
  loops.renderOrder = 4; beam.renderOrder = 4;
  spin.add(loops, beam);

  const veils = new THREE.Group(), vg = new THREE.PlaneGeometry(1, 1, Math.round(300 * detail), Math.round(260 * detail));
  const veilU = { ...field, ...pal([0.72, 0.88, 1.0], [0.32, 0.56, 1.0], [0.24, 0.34, 0.9]), uT: shared.uT, uCam: shared.uCam, uFlowR: shared.uFlowR, uRmax: { value: 12 }, uFall: { value: 1.7 }, uLit: { value: 1 } };
  for (const [off, i, soft, edge, seed] of [[0, 1, 0.14, 0.1, 0], [0.05, 0.42, 0.22, 0.16, 11], [-0.05, 0.42, 0.22, 0.16, 23], [0.13, 0.22, 0.34, 0.26, 37], [-0.13, 0.22, 0.34, 0.26, 51]]) {
    const m = new THREE.Mesh(vg, new THREE.ShaderMaterial({ vertexShader: VEIL_VERT, fragmentShader: VEIL_FRAG, side: THREE.DoubleSide, ...ADD,
      uniforms: { ...veilU, uOff: { value: off }, uI: { value: 0.05 * i }, uSoft: { value: soft }, uEdge: { value: edge }, uSeed: { value: seed } } }));
    m.frustumCulled = false; m.renderOrder = 3; m.userData.i = i;
    veils.add(m);
  }
  spin.add(veils);

  const inv = new THREE.Matrix3();
  const starU = { uNoise: { value: noise }, uM: poles.uM, uE1: poles.uE1, uE2: poles.uE2, uInv: { value: inv }, uRinf: { value: rinf }, uU: { value: u }, uT: shared.uT, uStar: { value: 0.75 }, uCapK: { value: 1 }, uRdg: { value: 1 } };
  const star = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 64), new THREE.ShaderMaterial({ vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, uniforms: starU, transparent: true }));
  star.scale.set(rinf, rinf, rns);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, fragmentShader: HALO_FRAG, uniforms: { uI: { value: 1 }, uSize: { value: 40 } }, ...ADD }));
  halo.scale.setScalar(rns * 40); halo.renderOrder = -1;   // vor dem Stern: sein weicher Rand mischt sich in den Lichthof
  const psf = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, fragmentShader: PSF_FRAG, uniforms: { uI: { value: 1 }, uSpike: { value: 1 } }, ...ADD, depthTest: false }));
  psf.renderOrder = 6;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, uniforms: { ...lensU, uPano: { value: pano }, uI: { value: 0.5 }, uSat: { value: 1.1 } }, side: THREE.BackSide, ...ADD }));
  sky.frustumCulled = false; sky.renderOrder = -12;
  const group = new THREE.Group();
  group.add(sky, star, halo, psf);
  scene.add(group);

  const m4 = new THREE.Matrix4();
  const look = { ...LOOKS[1].real }, k = { beam: 1, loops: 1, veil: 1, sky: 1, skySat: 1, star: 1, spike: 1 };   // Anteile der Ansicht × Regler der Station
  return {
    look, k, field,
    set visible(v) { for (const o of [group, loops, beam, veils]) o.visible = v; },
    // windKm = Weg des Winds seit Start (km), pulse = 0 … 1, wenn ein Strahl die Kamera trifft
    update(t, cam, dist, windKm, pulse, H) {
      shared.uT.value = t;
      shared.uCam.value = dist;
      shared.uPx.value = H / 2 / Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
      const S = THREE.MathUtils.smoothstep, wide = S(Math.log(dist), 5.2, 8.4);   // 180 km … 4.400 km
      const v = (key) => k[key] * look[key];
      beam.material.uniforms.uAmp.value = v('beam') * (0.13 + 1.12 * wide);
      loops.material.uniforms.uAmp.value = v('loops') * (0.7 + 0.4 * wide);
      for (const m of veils.children) m.material.uniforms.uI.value = 0.05 * m.userData.i * v('veil');
      sky.material.uniforms.uI.value = pano.image ? v('sky') : 0; sky.material.uniforms.uSat.value = v('skySat');
      starU.uStar.value = v('star'); psf.material.uniforms.uSpike.value = v('spike');
      shared.uFlowR.value = (windKm / rlc) % 4096;
      veilU.uLit.value = Math.min(1, (0.62 * dist / rlc) ** 1.6);   // nah am Stern kein Dunst vor dem Bild
      veilU.uFall.value = 1.7 - 0.55 * S(dist, 5000, 16000);   // im Überblick reicht der Wind weiter
      inv.setFromMatrix4(m4.copy(spin.matrixWorld).invert());
      for (const o of [star, halo, psf]) o.quaternion.copy(cam.quaternion);
      // Scheibe steht senkrecht zur Blicklinie zum Stern (nicht zur Bildebene): sonst wird sie am Bildrand oval
      star.lookAt(cam.position);
      psf.scale.setScalar(dist * 0.42);
      psf.material.uniforms.uI.value = k.star * S(dist, 500, 2600) * (1 + 1.6 * pulse);
      halo.material.uniforms.uI.value = k.star * (1 + 0.7 * pulse);
    },
    dispose() { noise.dispose(); },
  };
}

// Sonne aus echten Daten: Oberfläche aus Aufnahmen der NASA-Sonde SDO (304, 171, 193 Å und Weißlicht, Carrington-Umlauf 2284,
// Mai 2024), Magnetbögen aus dem gemessenen Magnetfeld (Potentialfeld-Rechnung), darüber Spikulen, Gasbogen und Sonnensturm.
// Koordinaten: mitdrehend, dir(L, B) = (−cos L cos B, sin B, sin L cos B), Y = Nordpol, Einheit 1 R☉.
//
// Gas wie im echten Bild: SDO misst nur Helligkeit, die Farbe kommt danach aus einer Farbtafel. Darum zeichnen alle Fäden erst ihre
// Helligkeit in ein eigenes Bild (r = 304 Å kühles Gas, g = 171 Å warmes Gas, b = Flare-Glut, a = Deckung) und summieren sich dort;
// COMP_FRAG färbt die Summe ein. Dünne Schleier werden so dunkelrot, dichte Knoten weißgelb – vorher trug jeder Faden seine fertige
// Farbe, und dichte Stellen sahen aus wie Stroh (User 01.01.2027: „noch realistischer“).

import * as THREE from 'three';
import { mulberry32 } from './astro.js';

const RAD = Math.PI / 180;
export const SHELL = 0.024;   // Höhe der Chromosphäre samt Spikulen [R☉] (echt ≈ 0,010–0,015, hier etwas höher, damit man sie sieht)
const NP = 48, NV = 96;       // Punkte je Feldlinie (sun_lines.bin), Stützstellen je Band
export const dirOf = (lon, lat, v = new THREE.Vector3()) => v.set(-Math.cos(lon * RAD) * Math.cos(lat * RAD), Math.sin(lat * RAD), Math.sin(lon * RAD) * Math.cos(lat * RAD));

// Rauschwürfel (kachelt), zweite Spur unabhängig
function noiseCube(n = 64) {
  const r = mulberry32(71), d = new Uint8Array(n * n * n * 2);
  for (let i = 0; i < d.length; i++) d[i] = r() * 256;
  const t = new THREE.Data3DTexture(d, n, n, n);
  t.format = THREE.RGFormat;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

const COMMON = /* glsl */ `
precision highp float;
precision highp sampler3D;
uniform sampler3D tN;
uniform float uTime, uPx;
uniform int uSkin;   // 0 = 304 Å, 1 = 171 Å, 2 = Weißlicht, 3 = 193 Å
const float PI = 3.14159265, NS = 64.0;
// weiches Rauschen; p in Zellen
vec2 n2(vec3 p) { vec3 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return textureLod(tN, (i + f + 0.5) / NS, 0.0).rg; }
float n1(vec3 p) { return n2(p).r; }
float fbm(vec3 p) { return n1(p) * 0.5 + n1(p * 2.03 + 7.1) * 0.27 + n1(p * 4.1 + 3.7) * 0.15 + n1(p * 8.3 + 1.3) * 0.08; }
float hash1(float x) { return fract(sin(x * 91.345) * 47453.5453); }
// Farben [linear, HDR]: x = Helligkeit gegen die ruhige Sonne (1)
vec3 pal304(float x) { x = max(x, 0.0); return vec3(0.60 * pow(x, 1.30), 0.112 * pow(x, 2.15), 0.014 * pow(x, 3.2)); }
vec3 pal171(float x) { x = max(x, 0.0); return vec3(0.56 * pow(x, 1.25), 0.225 * pow(x, 1.72), 0.026 * pow(x, 2.9)); }
vec3 pal193(float x) { x = max(x, 0.0); return vec3(0.52 * pow(x, 1.25), 0.300 * pow(x, 1.55), 0.118 * pow(x, 2.1)); }
float soft(float x, float a, float b) { return x < a ? x : a + b * (1.0 - exp(-(x - a) / b)); }
`;

const SURF_VERT = /* glsl */ `
out vec3 vP;
void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

// Kugel + Hülle in einem: Strahl trifft die Oberfläche (r = 1) oder läuft durch den Saum (r ≤ 1 + SHELL)
const SURF_FRAG = /* glsl */ `
${COMMON}
uniform sampler2D t304, t171, t193, tHmi, tDir;
uniform vec3 uCam, uRt, uUp;
uniform float uDetail, uGlow;   // uGlow: Belichtung; aus der Ferne länger, dann strahlt die kleine Scheibe als Lichtquelle
uniform vec4 uWave;      // xyz = Ort des Flares, w = Radius der Welle [rad], < 0 aus
uniform vec2 uWaveA;     // Stärke Welle, Stärke Verdunklung
uniform vec4 uLit[4];    // Licht der Ausbrüche auf die Oberfläche: Ort, Stärke
uniform vec4 uRib;       // Flare-Bänder: Ort, Zeit (< 0 aus)
uniform vec3 uAr, uTn;   // Ort des Ausbruchs, Richtung der Neutrallinie
in vec3 vP;
out vec4 outC;

vec2 uvOf(vec3 n) { float u = atan(n.z, -n.x) / (2.0 * PI); return vec2(u < 0.0 ? u + 1.0 : u, asin(clamp(n.y, -1.0, 1.0)) / PI + 0.5); }
vec3 eastOf(vec3 n) { return normalize(vec3(n.z, 0.0, -n.x) + vec3(1e-6, 0.0, 0.0)); }
vec2 gX, gY;
// Bildpunkt-Fußabdruck auf der Karte (rechnerisch statt dFdx: kein Saum an der Kante, keine Naht bei 0°/360°)
void grads(vec3 n, vec3 rd, float t) {
  vec3 e = eastOf(n), no = cross(n, e);
  float c = dot(rd, n); c = c < 0.0 ? min(c, -0.06) : max(c, 0.06);
  float cl = max(length(n.xz), 0.05), s = uPx * t;
  vec3 dx = s * (uRt - rd * dot(uRt, n) / c), dy = s * (uUp - rd * dot(uUp, n) / c);
  gX = vec2(dot(dx, e) / cl / (2.0 * PI), dot(dx, no) / PI);
  gY = vec2(dot(dy, e) / cl / (2.0 * PI), dot(dy, no) / PI);
}
float m304(vec2 uv) { float e = textureGrad(t304, uv, gX, gY).r; return e * e * 3.2; }
float m171(vec2 uv) { float e = textureGrad(t171, uv, gX, gY).r; return e * e * 4.0; }
float m193(vec2 uv) { float e = textureGrad(t193, uv, gX, gY).r; return e * e * 4.0; }
float mHmi(vec2 uv) { float e = textureGrad(tHmi, uv, gX, gY).r; return e * e * 1.4; }
vec3 dirAt(vec3 n, out float coh) {
  vec3 d = textureLod(tDir, uvOf(n), 0.0).rgb; vec2 c = d.rg * 2.0 - 1.0; coh = d.b;
  float a = 0.5 * atan(c.y, c.x); vec3 e = eastOf(n);
  return e * cos(a) + cross(n, e) * sin(a);
}
// Faserzeichnung unterhalb der Kartenauflösung: Rauschen entlang der gemessenen Faserrichtung gemittelt (Schritt = halbe Zelle)
const mat3 TURN = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60);
vec2 fibres(vec3 n, out float coh, out vec3 d0) {
  const float C1 = 0.0019, C2 = 0.00074, S1 = 0.00095, S2 = 0.00037, W = 0.0035;
  float c; d0 = dirAt(n, coh);
  vec3 da = dirAt(normalize(n + d0 * W), c), db = dirAt(normalize(n - d0 * W), c);
  da *= sign(dot(da, d0) + 1e-6); db *= sign(dot(db, d0) + 1e-6);
  vec3 kp = (da - db) / (4.0 * W), m = TURN * n, md = TURN * d0, mk = TURN * kp;
  vec4 a = vec4(0.0); float dr = uTime * 0.05;
  for (int i = -5; i <= 5; i++) {
    float s = float(i), w = 1.0 - abs(s) / 6.0, x = s * S1, y = s * S2;
    a.xy += vec2(n1((m + md * x + mk * x * x) / C1 + vec3(0.0, dr, 0.0)), 1.0) * w;
    a.zw += vec2(n2((m + md * y + mk * y * y) / C2 + vec3(dr * 2.0, 0.0, 0.0)).g, 1.0) * w;
  }
  return (vec2(a.x / a.y, a.z / a.w) - 0.5) * 6.5;
}
// Körnung (Granulation) im Weißlicht: Zellen ≈ 1.300 km, helle Mitten, dunkle Gassen
vec2 cells(vec3 p) {
  p += (vec3(n2(p * 0.9), n1(p * 0.9 + 9.0)) - 0.5) * 1.1;
  vec3 b = floor(p), f = p - b; float d1 = 9.0, d2 = 9.0, id = 0.0;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) for (int k = -1; k <= 1; k++) {
    vec3 g = vec3(i, j, k); vec2 h = textureLod(tN, (b + g + 0.5) / NS, 0.0).rg; float h3 = fract(h.x * 7.13 + h.y * 3.7);
    vec3 o = g + 0.5 + 0.46 * sin(uTime * 0.25 + 6.283 * vec3(h, h3)) - f;
    float d = dot(o, o); if (d < d1) { d2 = d1; d1 = d; id = h3; } else if (d < d2) d2 = d;
  }
  float e = sqrt(d2) - sqrt(d1);
  return vec2(smoothstep(-0.05, 0.42, e) * (1.12 - 0.70 * sqrt(d1)), id);
}

void main() {
  vec3 ro = uCam, rd = normalize(vP - uCam);
  float b = dot(ro, rd), c0 = dot(ro, ro), imp2 = c0 - b * b;
  bool hit = imp2 < 1.0 && b < 0.0;
  vec3 col = vec3(0.0); float T = 1.0;
  float lim = sqrt(max(1.0 - imp2, 0.0));   // = mu am Auftreffpunkt
  // ---------- Saum: weicher Schein der Chromosphäre, darüber die dünne Korona; die Härchen (Spikulen) sind eigene Fäden ----------
  if (!hit) {
    // nächster Punkt des Sehstrahls; geht er nach außen, ist es die Kamera selbst und nur der Rest der Säule leuchtet (sonst Kante im Himmel)
    float t = max(-b, 0.0), rho = b < 0.0 ? sqrt(imp2) : sqrt(c0), h = rho - 1.0, part = 0.5 - 0.5 * b / sqrt(b * b + 0.05); if (h > 0.88 || part < 0.01) discard;
    vec3 n = (ro + rd * t) / rho; grads(n, rd, max(t, 0.05)); vec2 uv = uvOf(n);
    float g = m304(uv), s = m193(uv), a = exp(-h / 0.0030) * 0.95;
    vec3 base = uSkin == 2 ? vec3(0.95, 0.20, 0.12) * 0.40 : uSkin == 1 ? pal304(0.7 + 0.45 * g) * 0.62 + pal171(0.9) * 0.35 : uSkin == 3 ? pal193(0.62 + 0.4 * s) : pal304(0.72 + 0.5 * g);
    col = base * a; T = 1.0 - a;
    if (uSkin != 2) {
      vec3 da = n - uAr; float near = exp(-dot(da, da) / 0.05), ray = n1(n * 34.0 + vec3(0.0, uTime * 0.01, 0.0)) * 0.6 + n1(n * 118.0) * 0.4;
      float k = (0.30 + 0.70 * s + 0.9 * near) * (0.75 + 0.5 * n1(n * 7.0 + 2.0));
      vec3 cor = uSkin == 1 ? vec3(0.50, 0.30, 0.09) : uSkin == 3 ? vec3(0.62, 0.40, 0.19) : vec3(0.56, 0.120, 0.016);
      col += cor * k * (0.17 * exp(-h / 0.026) + 0.060 * exp(-h / 0.13) * (0.35 + 1.5 * ray * ray)) * smoothstep(0.88, 0.2, h) * part;
    } else col += vec3(0.50, 0.44, 0.38) * 0.05 * exp(-h / 0.08) * smoothstep(0.88, 0.2, h) * part;
  }
  if (hit && T > 0.01) {
    float t = -b - lim; vec3 n = normalize(ro + rd * t);
    grads(n, rd, t);
    float mu = max(lim, 0.02), fp = uPx * t, fpm = fp / sqrt(mu), coh; vec3 d0;
    vec2 fb = vec2(0.0);
    float f1 = smoothstep(0.7, 2.0, 0.0019 / fpm) * uDetail, f2 = smoothstep(0.8, 2.2, 0.00074 / fpm) * uDetail;
    if (f1 > 0.01) fb = fibres(n, coh, d0); else { d0 = vec3(0.0); coh = 0.0; }
    // feine Verschiebung quer zur Faser: bricht die Weichzeichnung der vergrößerten Karte auf
    vec3 nq = normalize(n + cross(n, d0) * clamp(fb.x, -1.2, 1.2) * 0.00042 * f1);
    vec2 uv = uvOf(nq);
    float g = m304(uv), a = m171(uv), s = m193(uv), lift = 1.0;
    vec3 cc;
    if (uWave.w >= 0.0) {
      float w = uWave.w, an = acos(clamp(dot(n, uWave.xyz), -1.0, 1.0)) + (n1(n * 7.0) - 0.5) * 0.10 * smoothstep(0.05, 0.4, w) + (n1(n * 26.0) - 0.5) * 0.030 + (n1(n * 90.0) - 0.5) * 0.010;
      float ring = an > w ? exp(-pow((an - w) / 0.016, 2.0)) : exp((an - w) / (0.030 + 0.10 * w));
      lift = (1.0 - uWaveA.y * smoothstep(w, w * 0.45, an) * (0.45 + 0.55 * n1(n * 13.0))) * (1.0 + uWaveA.x * ring * (0.45 + 1.1 * n1(n * 44.0)));
    }
    if (uSkin == 2) {
      // Weißlicht: Flecken aus HMI, Körnung, Fackeln am Rand, Randverdunklung
      float w = mHmi(uv), pen = smoothstep(0.955, 0.84, textureLod(tHmi, uv, 1.5).r * textureLod(tHmi, uv, 1.5).r * 1.4), umb = smoothstep(0.66, 0.34, w);
      float cell = 0.0020, fg = smoothstep(0.9, 2.6, cell / fpm);
      vec2 gr = fg > 0.01 ? cells(n / cell) : vec2(0.62, 0.5);
      float big = n1(n / 0.017) - 0.5;
      // Fäden des Halbschattens laufen vom dunklen Kern nach außen: Richtung = Helligkeitsgefälle der geglätteten Karte
      float pf = 0.0;
      if (pen > 0.02 && f1 > 0.01) {
        vec3 e = eastOf(n), no = cross(n, e); float q = 0.0052, lv = 3.2;
        vec2 gd = vec2(textureLod(tHmi, uvOf(normalize(n + e * q)), lv).r - textureLod(tHmi, uvOf(normalize(n - e * q)), lv).r, textureLod(tHmi, uvOf(normalize(n + no * q)), lv).r - textureLod(tHmi, uvOf(normalize(n - no * q)), lv).r);
        vec3 dr = (e * gd.x + no * gd.y) / max(length(gd), 1e-4); float aa = 0.0, ww = 0.0;
        for (int i = -5; i <= 5; i++) { float s = float(i), q2 = 1.0 - abs(s) / 6.0; aa += (n1(TURN * (n + dr * s * 0.00055) / 0.00085) * 0.6 + n1(TURN * (n + dr * s * 0.00026) / 0.00040 + 5.0) * 0.4) * q2; ww += q2; }
        pf = (aa / ww - 0.5) * 6.0;
      }
      w *= mix(1.0 + ((gr.x - 0.60) * 0.36 + (gr.y - 0.5) * 0.16 + (n1(n / 0.0007) - 0.5) * 0.16) * fg + big * 0.10, 1.0 + pf * 0.20 * f1, pen);
      w *= 1.0 - 0.55 * umb;
      float fac = smoothstep(1.25, 2.3, g) * (1.0 - pen) * smoothstep(0.75, 0.2, mu);
      w += fac * (0.10 + 0.20 * max(fb.x, 0.0) * f1);
      float ld = 1.0 - 0.56 * (1.0 - mu) - 0.20 * (1.0 - mu) * (1.0 - mu);
      float x = pow(max(w, 0.0), 1.9) * ld * 0.96;
      cc = vec3(1.75 * x, 0.98 * pow(x, 1.45), 0.40 * pow(x, 2.3)) * 1.12 * uGlow;
    } else {
      float am = smoothstep(0.10, 0.62, coh);
      float mot = (n1(n / 0.0044 + vec3(0.0, uTime * 0.03, 0.0)) - 0.5) * 0.52 + (n1(n / 0.0017 + vec3(0.0, uTime * 0.05, 3.0)) - 0.5) * 0.46 * f1;
      float tex = fb.x * f1 * mix(0.15, 0.31, am) + fb.y * f2 * mix(0.13, 0.22, am) + mot * mix(1.0, 0.45, am);
      float k = exp(tex);
      // Randaufhellung: am Rand mehr leuchtendes Gas im Sehstrahl
      float lb = 1.0 + 0.55 * pow(1.0 - mu, 2.4);
      float x = soft(pow(g, 1.75) * 0.92 * lb * lift, 0.95, 0.72 * max(lift, 1.0)) * mix(k, k * k, 0.25) * uGlow;
      if (uSkin == 3) {
        // heiße Korona: aktive Regionen hell, koronale Löcher fast schwarz; Fasern nur schwach, das Gas ist hier durchsichtig
        float y = soft(pow(s, 1.45) * 0.74 * lb * lift, 1.1, 0.9 * max(lift, 1.0)) * mix(1.0, k, 0.55);
        cc = pal193(y) * mix(0.30, 1.0, smoothstep(0.10, 0.60, s));
      } else if (uSkin == 0) cc = pal304(x * 1.04) + pal171(soft(max(a - 1.6, 0.0), 0.4, 0.45) * k) * 0.22;
      else {
        float y = soft(pow(a, 1.7) * 0.66 * (0.85 + 0.15 * lb) * lift, 0.80, 0.62 * max(lift, 1.0)) * mix(1.0, k, 1.0), z = soft(pow(s, 1.5), 1.3, 0.8);
        cc = pal304(x * 0.78) * 0.40 + pal171(y) * 0.95 + vec3(0.30, 0.17, 0.06) * max(z - 1.0, 0.0) * 0.16;
        cc *= mix(0.38, 1.0, smoothstep(0.18, 0.85, s));   // koronale Löcher dunkel
      }
    }
    if (uRib.w >= 0.0) {
      vec3 q = n - uRib.xyz; float al = dot(q, uTn), tR = uRib.w, da = length(q);
      if (da < 0.30) {
        float wp = (n1(n * 21.0) - 0.5) * 0.060 + (n1(n * 58.0) - 0.5) * 0.026 + (n1(n * 170.0) - 0.5) * 0.010 + (n1(n * 520.0) - 0.5) * 0.0036;
        float sd = dot(q, cross(uRib.xyz, uTn)) + wp, off = 0.004 + 0.056 * pow(tR, 0.62), x = abs(sd) - off;
        float end = smoothstep(0.150, 0.085, abs(al + wp * 0.8 + 0.012 * sign(sd))) * smoothstep(0.24, 0.62, n1(n * 30.0 + vec3(0.0, tR * 2.0, 0.0)) + 0.16);
        float lead = x > 0.0 ? exp(-pow(x / 0.0016, 2.0)) : exp(x / 0.0042), tail = x > 0.0 ? 0.0 : exp(x / 0.022);
        float on = smoothstep(0.0, 0.035, tR), cool = exp(-max(tR - 0.14, 0.0) * 4.2), grain = 0.35 + 1.1 * n1(n * 640.0) * n1(n * 300.0) * 2.0;
        cc += (vec3(5.2, 4.1, 2.6) * lead * cool + (pal171(1.5) * 0.9 + pal304(1.9) * 0.5) * tail * (0.5 + 0.5 * fb.x * f1) * exp(-max(tR - 0.14, 0.0) * 2.4)) * end * on * grain;
        cc += pal304(1.5) * smoothstep(0.24, 0.04, da) * on * cool * 0.30 * g;
      }
    }
    for (int i = 0; i < 4; i++) if (uLit[i].w > 0.0) {
      vec3 dl = uLit[i].xyz - n; float l2 = dot(dl, dl);
      cc += (uSkin == 1 ? pal171(1.15) : uSkin == 3 ? pal193(1.3) : uSkin == 2 ? vec3(0.9, 0.8, 0.66) : pal304(1.35)) * uLit[i].w * 0.0016 / (l2 + 0.0016) * (0.55 + 0.45 * g);
    }
    col += T * cc; T = 0.0;
  }
  outC = vec4(col, 1.0 - T);
}
`;


// ---------- Fäden: Bänder mit fester Mindestbreite im Bild, Helligkeit sinkt dafür ----------
const RIBBON = /* glsl */ `
uniform vec3 uCam;
in float aI, aSide;
in vec4 aS, aR;
out vec4 vA;
out vec3 vB;
// Mitte p, Tangente t, echte halbe Breite w → Bildpunkt; gibt den Faktor der Helligkeit zurück
float ribbon(vec3 p, vec3 t, float w) {
  vec3 v = p - uCam; float dist = length(v), px = uPx * dist, ww = max(w, px * 1.6);
  vec3 sd = cross(t, v / dist); float l = length(sd);
  sd = l > 1e-4 ? sd / l : vec3(0.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p + sd * aSide * ww, 1.0);
  return w / ww * smoothstep(0.08, 0.34, dist);
}
vec3 vn(vec3 p) { return vec3(n2(p), n1(p + vec3(17.3, 5.1, 9.7))) - 0.5; }
`;

// ---------- Bögen aus dem gemessenen Magnetfeld; im Flare zünden sie, kühlen ab und regnen aus ----------
const LINE_VERT = /* glsl */ `
#define NV ${NV}
${COMMON}
${RIBBON}
uniform sampler2D tL;
uniform float uStr;
uniform vec4 uFl;   // Ort des Flares, Zeit 0…1 (< 0 aus)
out vec2 vF;        // Anteil im Flare, Zeit seit dem Zünden
vec3 P(int i, int row) { return texelFetch(tL, ivec2(clamp(i, 0, ${NP - 1}), row), 0).xyz; }
void main() {
  int row = int(aS.x + 0.5);
  float f = aI / float(NV - 1) * float(${NP - 1}), fi = min(floor(f), ${NP - 2}.0), z = f - fi; int i = int(fi);
  vec4 m = texelFetch(tL, ivec2(${NP}, row), 0);   // x = Helligkeit, y = Scheitelhöhe, z = Länge, w = offen
  vec3 p0 = P(i - 1, row), p1 = P(i, row), p2 = P(i + 1, row), p3 = P(i + 2, row);
  vec3 c1 = 0.5 * (p2 - p0), c2 = p0 - 2.5 * p1 + 2.0 * p2 - 0.5 * p3, c3 = 1.5 * (p1 - p2) + 0.5 * (p3 - p0);
  vec3 p = p1 + z * (c1 + z * (c2 + z * c3)), t = normalize(c1 + z * (2.0 * c2 + 3.0 * z * c3));
  float u = aI / float(NV - 1), h = length(p) - 1.0, open = m.w, ex = open > 0.5 ? u : sin(PI * u);
  // Faden im Bündel: fester Versatz quer zur Linie, fächert mit der Höhe auf, dazu leichtes Schwingen
  vec3 o = aR.xyz - t * dot(aR.xyz, t);
  p += o * (0.0015 + 0.040 * min(m.y, 0.35)) * (0.22 + 1.0 * pow(ex, 0.8));
  vec3 wob = vn(vec3(u * m.z * 9.0, aS.x * 1.7, uTime * 0.05));
  p += (wob - t * dot(wob, t)) * 0.10 * min(m.y, 0.25) * ex;
  p *= 1.0 + 0.0012 * (1.0 - ex);
  bool glow = aS.w > 0.86; float w = glow ? (0.0035 + 0.016 * min(m.y, 0.3)) * (0.5 + aS.z) : 0.00016 + 0.00030 * aS.z * aS.z;
  vF = vec2(0.0, -1.0);
  if (uFl.w >= 0.0 && open < 0.5) {
    float da = length(normalize(P(24, row)) - uFl.xyz);
    vF = vec2(smoothstep(0.235, 0.12, da) * smoothstep(0.34, 0.20, m.y), uFl.w - (0.02 + 0.66 * pow(clamp(m.y / 0.24, 0.0, 1.0), 0.75) + 0.10 * (aS.z - 0.5)));
  }
  float k = ribbon(p, t, w), bd = n1(P(0, row) * 64.0 + 3.0) * 0.65 + n1(P(0, row) * 190.0 + 8.0) * 0.35;
  k *= mix(mix(0.10, 0.30, vF.x), 1.9, smoothstep(0.40, 0.68, bd)) * (glow ? 0.085 : 1.25);
  float far = open > 0.5 ? 0.55 : 1.0 - 0.65 * smoothstep(0.12, 0.45, m.y);
  vA = vec4(aSide, u, h, k * min(m.x * aR.w, 1.5) * far * uStr);
  vB = vec3(aS.y, open > 0.5 ? -m.z : m.z, aS.w);
}
`;
const LINE_FRAG = /* glsl */ `
${COMMON}
in vec4 vA; in vec3 vB; in vec2 vF;
out vec4 outC;
void main() {
  float pr = exp(-vA.x * vA.x * 4.2) - 0.015; if (pr <= 0.0) discard;
  float u = vA.y, h = max(vA.z, 0.0), s = u * abs(vB.y);
  float e = exp(-h / 0.085) * smoothstep(0.0, 0.0022, h) * (1.0 + 1.6 * exp(-h / 0.010));
  float cl = n1(vec3(s * 26.0 - uTime * 0.16 * sign(vB.z - 0.5), vB.x * 97.0, 1.0)), fi = n1(vec3(s * 90.0 + uTime * 0.3, vB.x * 53.0, 4.0));
  e *= (0.45 + 0.85 * cl * cl + 0.25 * fi) * (0.7 + 0.6 * n1(vec3(vB.x * 41.0, uTime * 0.07, 2.0)));
  float own = 0.45 + 1.25 * fract(vB.x * 71.3) * fract(vB.z * 13.7 + 0.3), q = own * e * vA.w * pr;
  vec3 c = vec3(1.20, 1.05, 0.0) * q; float al = 0.50 * e * vA.w * pr;
  if (vF.x > 0.0 && vF.y > 0.0) {
    // Bogen zündet weißglühend, kühlt über Gold nach Rot ab, dann fällt kühles Gas beide Schenkel hinab
    float t = vF.y, on = vF.x * smoothstep(0.0, 0.02, t) * vA.w * pr, hot = exp(-t / 0.075), warm = smoothstep(0.0, 0.05, t) * exp(-t / 0.26), cool = smoothstep(0.08, 0.28, t) * exp(-t / 0.55), top = pow(sin(PI * u), 2.0);
    float leg = u < 0.5 ? u * 2.0 : (1.0 - u) * 2.0, ph = fract(uTime * 0.09 + vB.z * 7.7 + vB.x * 3.1), x = leg - (1.0 - ph * ph), dr = x > 0.0 ? exp(-x / 0.22) : exp(x / 0.03);
    float body = 0.30 + 0.9 * cl * cl + 0.35 * fi, foot = exp(-h / 0.006), g = (0.35 + 0.9 * own) * on;
    c += vec3(1.1 * cool * (0.12 * body + 1.1 * dr * (0.35 + 0.9 * fi)) + 0.5 * warm * foot, warm * body * (0.50 + 0.6 * top + 1.2 * foot) * 1.25, hot * (0.20 + 0.6 * top + 0.8 * foot) * 0.60) * g;
    al += 0.22 * (warm + cool) * g;
  }
  outC = vec4(c, min(al, 0.8));
}
`;

// ---------- Spikulen: Gashärchen, die überall aufschießen und zurückfallen; gezeichnet nur nahe am sichtbaren Rand ----------
const SPIC_VERT = /* glsl */ `
${COMMON}
${RIBBON}
void main() {
  vec3 n = aS.xyz, v = normalize(n - uCam); float mu = -dot(v, n);
  if (mu > 0.40 || mu < -0.26) { gl_Position = vec4(3.0, 3.0, 3.0, 1.0); return; }
  float big = n1(n * 46.0), mid = n1(n * 190.0 + 3.0), life = fract(uTime * (0.05 + 0.05 * aR.x) + aR.y), up = 4.0 * life * (1.0 - life);
  float H = ${SHELL} * (0.11 + 0.58 * big * big * big + 0.30 * mid * mid + 0.16 * aR.z * aR.z * aR.z) * (0.30 + 0.70 * up);
  vec3 lean = vn(n * 26.0) * 1.5 + (aR.xyz - 0.5) * 0.55; lean -= n * dot(lean, n);
  float u = aI / 6.0;
  vec3 p = normalize(n + lean * H * u * (0.8 + 0.5 * u)) * (1.0003 + H * u), t = normalize(n + lean * (0.8 + u));
  float k = min(1.0, ribbon(p, t, 0.00046 * (1.0 - 0.72 * u)) * 1.25);
  vA = vec4(aSide, u, mu, k * (0.45 + 0.9 * aR.w) * smoothstep(0.0, 0.12, up) * smoothstep(0.40, 0.20, mu));
  vB = vec3(big, mid, aS.w);
}
`;
const SPIC_FRAG = /* glsl */ `
in vec4 vA; in vec3 vB;
out vec4 outC;
void main() {
  float pr = exp(-vA.x * vA.x * 3.2) * vA.w * pow(1.0 - vA.y, 1.15) * (0.55 + 0.45 * smoothstep(0.30, -0.05, vA.z));
  outC = vec4((0.92 + 0.62 * vB.x) * pr, 0.0, 0.0, pr * 0.72);
}
`;

// ---------- Kühles Gas im Magnetfeld: Gasbogen am Rand, ausbrechendes Filament, Hülle des Auswurfs, zurückfallende Fetzen ----------
// uKind 0 Gasbogen · 1 Filament · 2 Hülle · 3 Fetzen. Nachbarfäden folgen demselben Rauschen im Raum (vn an ihrem Ort) und biegen
// sich gemeinsam zu Locken; eigener Zufall je Faden gäbe Stroh. Vorbild: SDO 304 Å, 31.08.2012 und 07.06.2011
const GAS_VERT = /* glsl */ `
#define NV 72
${COMMON}
${RIBBON}
uniform int uKind;
uniform float uK, uH, uD, uStr, uFlat, uWr;   // Zeit, Höhe, Fußabstand, Stärke, Form des Bogens, Verdrehung in sich
uniform vec3 uO, uT, uN;                      // Mitte am Boden, längs, quer
const float M = 26.0;
vec3 place(float x, float h, float n) { return normalize(uO + uT * x + uN * n) * (1.0 + h); }
vec3 axis(float s) {
  float a = PI * clamp(s, 0.0, 1.0), sn = max(sin(a), 1e-4), cs = -cos(a), b = min(uH / uD, 1.6);
  return vec3(cs * uD * (0.5 + 0.30 * sn * sn * b) + 0.10 * uH * sn * sn, uH * pow(sn, uFlat) * (1.0 - 0.16 * cs * sn), uWr * (0.15 * uH * sn * sn + 0.12 * uD * sin(2.0 * a) * (0.4 + uK)));
}
float hs(float x) { return hash1(x * 0.731 + 0.17); }
// Lage im Seil: 26 Stränge, darin Fäden; Beine schmal und verdrillt, oben weit und locker
vec3 rope(float s, out float wide) {
  s = clamp(s, 0.0, 1.0);
  vec3 A = axis(s), A0 = axis(s - 0.008), B = axis(s + 0.008), P = place(A.x, A.y, A.z), tg = normalize(place(B.x, B.y, B.z) - place(A0.x, A0.y, A0.z));
  vec3 e1 = normalize(uN - tg * dot(uN, tg)), e2 = cross(tg, e1);
  float j = floor(aS.w * M), sn = max(sin(PI * s), 1e-4), L = max(uH, 0.05);
  wide = pow(sn, uKind == 0 ? 1.1 : 2.6);
  float R = 0.0042 + (uKind == 0 ? 0.021 : 0.013 + 0.235 * uH) * wide + 0.016 * exp(-sn * sn / 0.012);
  float tw = (0.55 + 0.75 * hs(j + 3.0)) * (1.0 + 0.5 * uK), f = 6.2832 * (hs(j) + tw * (s - 0.5)), ro = 0.92 * sqrt(hs(j + 7.0));
  float sg = 0.07 + 0.52 * pow(n1(vec3(s * 3.1, j * 3.7, uK * 1.3)), 2.0), g = 6.2832 * 1.3 * (s - 0.5) * (hs(j + 11.0) - 0.3);
  vec2 q = vec2(cos(f), sin(f)) * ro * (0.75 + 0.5 * n1(vec3(s * 2.3, j * 5.1, 3.0 + uK))) + mat2(cos(g), sin(g), -sin(g), cos(g)) * aR.xy * sg;
  P += (e1 * q.x + e2 * q.y) * R;
  vec3 dr = vec3(0.0, -uTime * 0.015, uK * 1.1);
  P += vn(P * (2.1 / L) + dr) * L * 0.34 * wide + vn(P * (6.5 / L) + dr * 2.0) * L * 0.105 * wide + vn(P * (21.0 / L) + dr * 3.0) * L * 0.026 * sn;
  return P;
}
// Schleier, der vom Bogen herabhängt und in Tropfen zurückfällt
vec3 drape(float u, float s, float len) {
  float j = floor(aS.w * M); vec3 A = axis(s); float R = 0.016;
  float h = A.y * (0.98 - len * u) + aR.y * 0.006, x = A.x + aR.x * 0.010 + (n1(vec3(s * 30.0, h * 44.0, 2.0)) - 0.5) * 0.020;
  vec3 P = place(x, max(h, -0.002), A.z + aR.y * R * 0.5);
  return P + vn(P * 24.0 + vec3(0.0, uTime * 0.03, 0.0)) * 0.016 + vn(P * 90.0 + vec3(0.0, uTime * 0.09, 0.0)) * 0.0045;
}
// Hülle: gedehnte Magnetbögen, ineinander, in der Tiefe versetzt, jeder anders geneigt; Falten durch gemeinsames Rauschen
vec3 shell(float u) {
  float j = floor(aS.w * 90.0), a = PI * u, sn = max(sin(a), 1e-4), R = uH;
  float z = (2.0 * hs(j) - 1.0) * 0.9 + 0.04 * aR.x, env = sqrt(1.0 - 0.72 * z * z), sh = env * (1.0 - 0.60 * pow(hs(j + 5.0), 2.4) - 0.022 * abs(aR.y)), ro = (hs(j + 9.0) - 0.5) * 1.5;
  vec3 sd = uT * cos(ro) + uN * sin(ro), c = uO * (1.0 + R * 0.90);
  vec3 p = uO + sd * -cos(a) * R * sh * (0.15 + 0.80 * pow(sn, 0.8)) + uO * R * 1.86 * sh * pow(sn, 0.92) + (uN * z * 0.62 + uT * (hs(j + 21.0) - 0.5) * 0.75) * R * sn * sn;
  vec3 q = (p - c) / max(R, 0.02), dr = vec3(0.0, 0.0, uK * 0.9);
  return p + (vn(q * 1.5 + dr + 3.0) * 0.46 + (vn(q * 4.2 + dr * 2.0) * 0.17 + vn(q * 12.0 + dr * 3.0) * 0.045) * smoothstep(0.14, 0.42, uK)) * R * sn;
}
void main() {
  float u = aI / float(NV - 1), e = 1.0, w = 0.0004, s = u, c1, c2, S = 1.0, al = 0.0, warm = 0.0, heavy = aR.w * aR.w * aR.w * aR.w, j = floor(aS.w * M); vec3 p, a, b;
  float su = smoothstep(0.0, 0.34, u) * smoothstep(1.0, 0.66, u), wd = 0.0;
  if (uKind == 2) {
    a = shell(max(u - 0.012, 0.0)); b = shell(min(u + 0.012, 1.0)); p = shell(u); vec3 q = (p - uO * (1.0 + uH * 0.9)) / max(uH, 0.02);
    bool soft = aS.z > 0.84; w = soft ? 0.050 * uH * (0.4 + aS.y) : 0.0005 + 0.0010 * uH;
    c1 = smoothstep(0.34, 0.72, n1(q * 2.3 + vec3(0.0, -uK * 1.4, 7.0))); c2 = n1(q * 9.0 + vec3(uK * 2.0));
    float top = smoothstep(-0.95, 0.75, dot(p - uO * (1.0 + uH * 0.9), uO) / max(uH, 0.02));
    al = (soft ? 0.0042 : 0.016 * (0.25 + 5.0 * heavy)) * (0.16 + 1.0 * c1) * (0.35 + 1.0 * c2) * (0.25 + 0.75 * top) * smoothstep(0.0, 0.10, u) * smoothstep(1.0, 0.90, u); S = uSkin == 1 || uSkin == 3 ? 0.60 : 1.45; warm = 0.62;
  } else if (uKind == 3) {
    // Fetzen auf Wurfbahnen (Schwere g·T² ≈ 20,8 R☉), Gruppen zerreißen beim Fallen; Aufschlag glüht kurz auf
    float G = 20.8, q = floor(aS.w * 46.0), big = 0.35 + 1.3 * hs(q + 31.0) * hs(q + 33.0), t0 = 0.17 + 0.30 * hs(q), s0 = 0.16 + 0.68 * hs(q + 3.0), v0 = 1.3 + 3.9 * pow(hs(q + 5.0), 1.6);
    vec3 A = axis(s0); float h0 = A.y * clamp(t0 / max(uK, t0), 0.2, 1.0); vec3 o = place(A.x, h0, A.z), up = normalize(o);
    vec3 vel = up * v0 * (1.0 + 0.05 * aR.x) + (uT * (hs(q + 9.0) - 0.5) + uN * (hs(q + 13.0) - 0.5)) * 2.1 + (uT * aR.y + uN * aR.z) * 0.050 * big;
    float vr = dot(vel, up), land = (vr + sqrt(vr * vr + 2.0 * G * h0)) / G, tau = uK - t0, tl = (0.004 + 0.018 * aS.z * big) * (1.0 - u);
    float t1 = clamp(tau - tl, 0.0, land); vec3 r0 = o + (uT * aR.x + uN * aR.y + up * aR.z) * 0.016 * big, vv = vel - up * G * t1;
    p = r0 + vel * t1 - up * 0.5 * G * t1 * t1; float cu = smoothstep(0.0, 0.06, t1);
    p += (vn(p * 30.0 + q) * 0.030 + vn(p * 85.0 + q) * 0.012) * big * cu; vec3 p2 = p + vv * 0.0006; a = p; b = p2;
    w = aS.x > 0.9 ? 0.0060 * big : 0.00035 + 0.0008 * aS.y * aS.y; float hit = max(tau - land, 0.0);
    S = mix(0.95 + 2.2 * hs(q + 21.0) * n1(p * 40.0), 5.0, smoothstep(0.0, 0.004, hit)); al = (aS.x > 0.9 ? 0.075 : 0.18 + 0.60 * aS.y * aS.y) * (0.25 + 1.5 * pow(n1(p * 60.0 + q), 1.6)) * su * smoothstep(0.0, 0.03, tau) * exp(-hit / 0.016);
    if (hit > 0.0) { p = r0 + vel * land - up * 0.5 * G * land * land; p = normalize(p) * (1.0004 + 0.0045 * u); a = p * 0.999; b = p * 1.001; }
    warm = smoothstep(0.0, 0.004, hit);
  } else {
    bool hang = uKind == 0 && aS.x > 0.62, soft = aS.z > 0.93;
    if (hang) {
      float len = 0.14 + 0.80 * aS.z * aS.z * smoothstep(0.35, 0.75, n1(vec3(aS.y * 9.0, 4.0, 2.0))); s = 0.06 + 0.88 * aS.y;
      a = drape(max(u - 0.012, 0.0), s, len); b = drape(min(u + 0.012, 1.0), s, len); p = drape(u, s, len); wd = 1.0;
      e = smoothstep(0.0, 0.10, u) * pow(1.0 - u, 1.3) * smoothstep(0.30, 0.62, n1(vec3(aS.y * 15.0, 9.0, uTime * 0.01))) * 0.8;
    } else {
      float len = 0.16 + 0.84 * aS.z; s = aS.y + (u - 0.5) * len; float ds = 0.006, x;
      a = rope(s - ds, x); b = rope(s + ds, x); p = rope(s, wd); e = su * smoothstep(-0.002, 0.006, s) * smoothstep(1.002, 0.994, s);
    }
    float L = max(uH, 0.05), side = s < 0.5 ? -1.0 : 1.0, dr = uTime * (0.035 + 0.05 * uK);
    w = soft ? (uKind == 0 ? 0.0075 : 0.004 + 0.045 * uH) * (0.3 + aS.x) * (0.25 + 0.75 * wd) : 0.00030 + 0.0007 * heavy;
    c1 = smoothstep(0.30, 0.74, n1(p * (4.2 / L) + vec3(0.0, dr, 1.0)) * 0.72 + n1(vec3(s * 7.0 - side * dr * 1.4, j * 3.3, 5.0)) * 0.34);
    c2 = n1(vec3(s * 38.0 - side * uTime * 0.16, aS.x * 311.0, 2.0)) * 0.55 + n1(p * (26.0 / L)) * 0.55;
    float str = 0.10 + 2.3 * pow(hs(j + 17.0), 2.0);
    al = (soft ? 0.030 : 0.030 + 0.62 * heavy) * (0.07 + 1.05 * c1) * (0.30 + 0.95 * c2) * str * e;
    S = 0.55 + 2.1 * c1 * c2 * (0.5 + str) + (uKind == 1 ? 0.9 * (1.0 - wd) * smoothstep(0.05, 0.25, uK) : 0.0);
    warm = 0.16 * c1 * c2;
    if (uKind == 1) { float thin = pow(0.14 / (0.10 + uH), 0.62); al *= min(thin, 1.0) * mix(1.0, 0.30 + 0.70 * wd, smoothstep(0.2, 0.5, uK)); S *= mix(1.0, 0.70, smoothstep(0.30, 0.75, uK)); }
  }
  // vor der Scheibe ist das kühle Gas dunkler als die Oberfläche dahinter: dieselbe Wolke heißt dort Filament
  if (uKind != 2) {
    vec3 rd = normalize(p - uCam); float q = dot(uCam, rd), on = q < 0.0 ? smoothstep(1.030, 0.985, sqrt(max(dot(uCam, uCam) - q * q, 0.0))) : 0.0;
    S *= mix(1.0, uKind == 0 ? 0.16 : uKind == 1 ? mix(0.18, 0.60, smoothstep(0.08, 0.25, uK)) : mix(0.22, 1.0, warm), on); al = min(al * (1.0 + 0.9 * on), 0.9);
  }
  float k = ribbon(p, normalize(b - a + 1e-7), w); al *= uStr * k * (uKind == 2 ? smoothstep(0.10, 0.45, distance(p, uCam)) : 1.0);
  if (!(al > 1e-5)) { al = 0.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }
  vA = vec4(aSide, u, al, S); vB = vec3(warm, w / max(w, uPx * distance(p, uCam) * 1.6), aS.x * 97.0);
}
`;
const GAS_FRAG = /* glsl */ `
in vec4 vA; in vec3 vB;
out vec4 outC;
void main() {
  float pr = exp(-vA.x * vA.x * 4.2) - 0.015; if (pr <= 0.0) discard;
  float a = min(vA.z * pr, 0.9);
  outC = vec4(vA.w * a * (1.0 - vB.x), vA.w * a * vB.x * 1.5, 0.0, a * (1.0 - 0.6 * vB.x));
}
`;

// ---------- Farbtafel: Summe der Helligkeit → Farbe ----------
const COMP_VERT = /* glsl */ `
out vec3 vRay; flat out vec3 vMid;   // Sehstrahl und Sonnenmitte im Kamerasystem
void main() {
  vec4 p = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0); vRay = p.xyz / p.w;
  vMid = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  // Tiefe vor der Sonne: was näher an der Kamera steht (Planeten), verdeckt das Gas
  float R = length(modelViewMatrix[0].xyz), z = vMid.z + 1.9 * R; vec4 q = projectionMatrix * vec4(0.0, 0.0, min(z, -1e-9), 1.0);
  gl_Position = vec4(position.xy, clamp(q.z / max(q.w, 1e-9), -1.0, 0.9999999), 1.0);
}
`;
const COMP_FRAG = /* glsl */ `
${COMMON}
uniform sampler2D tG;
uniform vec2 uSize;
in vec3 vRay; flat in vec3 vMid;
out vec4 outC;
void main() {
  vec4 g = texture(tG, gl_FragCoord.xy / uSize);
  if (g.a + g.r + g.g + g.b < 1e-4) discard;
  if (uSkin == 2) {   // Weißlicht: Gas und Bögen sieht man nur neben der Scheibe, wie bei einer Finsternis
    vec3 rd = normalize(vRay); float b = dot(vMid, rd), off = sqrt(max(dot(vMid, vMid) - b * b, 0.0));
    g *= b > 0.0 ? smoothstep(0.994, 1.004, off) : 1.0;
  }
  float x = soft(g.r, 2.6, 1.6), y = soft(g.g * (uSkin == 1 || uSkin == 3 ? 2.4 : 1.0), 2.4, 1.8), z = soft(g.b, 2.0, 2.0);
  vec3 hot = vec3(1.50, 1.12, 0.58) * z + vec3(0.25, 0.30, 0.30) * z * z;
  vec3 c = uSkin == 2 ? vec3(0.95, 0.24, 0.15) * x * 0.42 + vec3(0.5, 0.48, 0.42) * z * 0.35
    : uSkin == 1 ? pal304(x * 0.8) * 0.50 + pal171(y * 1.25) + hot : uSkin == 3 ? pal193(x * 0.45 + y * 1.25) + hot : pal304(x) + pal171(y) * 0.46 + hot;
  outC = vec4(c, clamp(g.a, 0.0, 1.0) * (uSkin == 2 ? 0.35 : 1.0));
}
`;

const ribbonGeo = (n, seed, nv, fill) => {
  const r = mulberry32(seed), g = new THREE.InstancedBufferGeometry(), I = new Float32Array(nv * 2), S = new Float32Array(nv * 2), ix = [];
  for (let i = 0; i < nv; i++) { I[2 * i] = I[2 * i + 1] = i; S[2 * i] = -1; S[2 * i + 1] = 1; if (i) ix.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1); }
  const a = new Float32Array(n * 4), b = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) fill(i, a, b, r);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 6), 3));
  g.setAttribute('aI', new THREE.BufferAttribute(I, 1)); g.setAttribute('aSide', new THREE.BufferAttribute(S, 1));
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aR', new THREE.InstancedBufferAttribute(b, 4));
  g.setIndex(ix); g.instanceCount = n; g.userData.n = n;
  return g;
};
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r() * 0.9999)) * Math.cos(2 * Math.PI * r());
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// aktive Regionen der Karte (hellste Stellen in 171 Å) [Carrington-Länge, Breite]: dort brechen Stürme aus; die erste ist AR 13664
export const SITES = [[349, -17], [33, 32], [263, -23], [143, -18], [258, 18], [1, 13], [217, -10], [283, 25], [195, 33], [181, 17]].map((p) => dirOf(...p));
const STORM = 26;   // Dauer eines Sonnensturms [s]; in echt rund zwei Stunden

// Ablauf der Stürme einer Station: Pause, Ausbruch, danach wächst das Filament nach. k = Fortschritt (−1 Ruhe), wait = Pause bis zum nächsten [s]
export function createStorms(real, rand, wait = 9) {
  const st = {
    k: -1, rest: 1, amt: 1, rate: 1, auto: true, hold: false, wait,
    erupt(cam, k = 0) { if (real.aim(cam)) st.rest = 0; st.k = k; st.wait = (38 + rand() * 34) / st.rate; },
    setRate(v) { st.wait *= st.rate / v; st.rate = v; },
    // run = Stürme dürfen von selbst beginnen (nicht im Flug, nicht bei reduzierter Bewegung)
    update(dt, cam, run) {
      if (!st.hold) {
        if (st.k >= 0) { st.k += dt / STORM; if (st.k >= 1) { st.k = -1; st.rest = 0; } }
        else { st.rest = Math.min(1, st.rest + dt / 16); if (st.auto && run && (st.wait -= dt) <= 0) st.erupt(cam); }
      }
      real.storm(st.k, st.rest, st.amt);
    },
  };
  return st;
}

// opts: spic = false ohne Spikulen (Sonnensystem), ar = Ort der aktiven Region, pil = Richtung ihrer Neutrallinie, arch = { o, t } Mitte und Richtung des Gasbogens (alles mitdrehend)
export function createReal(ctx, opts = {}) {
  const group = new THREE.Group(), base = `${location.pathname.replace(/[^/]*$/, '')}tex/`, detail = ctx.detail ?? 1;
  const grey = (n) => { const t = ctx.tex(n, false); t.format = THREE.RedFormat; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 16; return t; };
  const sh = { tN: { value: noiseCube() }, uTime: { value: 0 }, uPx: { value: 0.001 }, uSkin: { value: 0 }, uCam: { value: new THREE.Vector3() } };
  const M = (v, f, u, o) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: v, fragmentShader: f, uniforms: { ...sh, ...u }, ...o });
  const V4 = (...a) => new THREE.Vector4(...a), V3 = (...a) => new THREE.Vector3(...a);
  const dirT = ctx.tex('sun_dir.webp', false); dirT.wrapS = THREE.RepeatWrapping; dirT.generateMipmaps = false; dirT.minFilter = THREE.LinearFilter;
  const ar = (opts.ar || dirOf(349, -17)).clone().normalize(), tan = (opts.pil || V3().crossVectors(V3(0, 1, 0), ar)).clone();
  tan.addScaledVector(ar, -tan.dot(ar)).normalize();
  const surfU = {
    t304: { value: grey('sun_304.webp') }, t171: { value: grey('sun_171.webp') }, t193: { value: grey('sun_193.webp') }, tHmi: { value: grey('sun_hmi.webp') }, tDir: { value: dirT },
    uRt: { value: V3() }, uUp: { value: V3() }, uDetail: { value: 1 }, uGlow: { value: 1 }, uWave: { value: V4(0, 1, 0, -1) }, uWaveA: { value: new THREE.Vector2() },
    uLit: { value: Array.from({ length: 4 }, () => V4()) }, uRib: { value: V4(0, 1, 0, -1) }, uAr: { value: ar }, uTn: { value: tan },
  };
  const over = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation };
  const surf = new THREE.Mesh(new THREE.SphereGeometry(1.9, 128, 64), M(SURF_VERT, SURF_FRAG, surfU, { ...over, side: THREE.BackSide }));
  // Reihenfolge: Himmel (≤ −9) → weiße Korona (−5) → Oberfläche mit Saum → Kugel (nur Tiefe) → Gas → alles Übrige (Bahnen, Komet);
  // „transparent“, damit die Kugel nach der Oberfläche kommt und nicht mit den festen Körpern zuerst
  surf.renderOrder = -4;
  const mask = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true }), ball = new THREE.SphereGeometry(0.9995, 256, 128), solid = new THREE.Mesh(ball, mask);
  solid.renderOrder = -3;
  group.add(surf, solid);
  // ---------- Gas: eigenes Bild, gezeichnet kurz bevor die Station es einfärbt ----------
  const gas = new THREE.Scene(), gg = new THREE.Group();
  gas.add(gg); gg.matrixAutoUpdate = false; gg.add(new THREE.Mesh(ball, mask)); gg.children[0].renderOrder = -1;
  const thread = (geo, v, f, u) => { const m = new THREE.Mesh(geo, M(v, f, u, { ...over, side: THREE.DoubleSide })); m.frustumCulled = false; gg.add(m); return m; };
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false });
  const comp = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), M(COMP_VERT, COMP_FRAG, { tG: { value: rt.texture }, uSize: { value: new THREE.Vector2(1, 1) } }, over));
  comp.frustumCulled = false; comp.renderOrder = -2; group.add(comp);
  let scale = 1, warm = false;   // scale: Auflösung des Gas-Bildes
  const size = new THREE.Vector2(), clear = new THREE.Color();
  comp.onBeforeRender = (renderer, scene, camera) => {
    const to = renderer.getRenderTarget(), auto = renderer.autoClear, al = renderer.getClearAlpha();
    if (to) size.set(to.width, to.height); else renderer.getDrawingBufferSize(size);
    comp.material.uniforms.uSize.value.copy(size);
    const w = Math.max(1, Math.round(size.x * scale)), h = Math.max(1, Math.round(size.y * scale));
    if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    gg.matrix.copy(group.matrixWorld); gg.matrixWorldNeedsUpdate = true;
    const px = sh.uPx.value; sh.uPx.value = px / scale;
    renderer.getClearColor(clear); renderer.setClearColor(0x000000, 0); renderer.autoClear = true;
    renderer.setRenderTarget(rt);
    // beim ersten Mal alles einmal zeichnen: sonst ruckelt der erste Sturm, weil seine Shader erst dann übersetzt werden
    const off = warm ? [] : gg.children.filter((m) => !m.visible); off.forEach((m) => { m.visible = true; });
    renderer.render(gas, camera);
    off.forEach((m) => { m.visible = false; }); warm = true;
    renderer.setRenderTarget(to); renderer.setClearColor(clear, al); renderer.autoClear = auto;
    sh.uPx.value = px;
  };

  const spic = opts.spic === false ? null : thread(ribbonGeo(210000, 31, 7, (i, a, b, r) => {
    const y = 2 * r() - 1, f = 2 * Math.PI * r(), q = Math.sqrt(1 - y * y);
    a[4 * i] = q * Math.cos(f); a[4 * i + 1] = y; a[4 * i + 2] = q * Math.sin(f); a[4 * i + 3] = r();
    for (let c = 0; c < 4; c++) b[4 * i + c] = r();
  }), SPIC_VERT, SPIC_FRAG, {});

  const lineU = { tL: { value: null }, uStr: { value: 1 }, uFl: { value: V4(0, 1, 0, -1) } };
  let lines = null;
  const ready = fetch(`${base}sun_lines.bin`).then((r) => r.arrayBuffer()).then((buf) => {
    const n = new Uint32Array(buf, 0, 2)[0], q = new Int16Array(buf, 8, n * NP * 3), m = new Float32Array(buf.slice(8 + n * NP * 6), 0, n * 4);
    const W = NP + 1, d = new Float32Array(W * n * 4);
    for (let r = 0; r < n; r++) {
      for (let i = 0; i < NP; i++) for (let c = 0; c < 3; c++) d[(r * W + i) * 4 + c] = q[(r * NP + i) * 3 + c] / 13000;
      for (let c = 0; c < 4; c++) d[(r * W + NP) * 4 + c] = m[r * 4 + c];
    }
    const t = new THREE.DataTexture(d, W, n, THREE.RGBAFormat, THREE.FloatType);
    t.needsUpdate = true; lineU.tL.value = t;
    // Linien gestreut (1543 teilerfremd zu n): auch weniger Fäden decken alle Linien
    lines = thread(ribbonGeo(n * 5, 5, NV, (i, a, b, r) => {
      a[4 * i] = (i * 1543) % n; a[4 * i + 1] = r(); a[4 * i + 2] = r(); a[4 * i + 3] = r();
      b[4 * i] = gauss(r); b[4 * i + 1] = gauss(r); b[4 * i + 2] = gauss(r); b[4 * i + 3] = Math.exp(0.95 * gauss(r) - 0.45);
    }), LINE_VERT, LINE_FRAG, lineU);
  });

  // Gasbogen, Filament, Hülle, Fetzen: gleicher Shader, eigene Lage
  const site = ar.clone(), along = tan.clone(), crossed = V3().crossVectors(site, along);   // Ort des Sturms und Richtung seines Filaments
  const gasOf = (n, seed, o) => {
    const u = { uKind: { value: 0 }, uK: { value: 0 }, uH: { value: 0.1 }, uD: { value: 0.3 }, uStr: { value: 1 }, uFlat: { value: 0.7 }, uWr: { value: 1 }, uO: { value: site }, uT: { value: along }, uN: { value: crossed } };
    for (const k in o) u[k].value = o[k];
    const m = thread(ribbonGeo(n, seed, 72, (i, a, b, r) => {
      for (let c = 0; c < 4; c++) a[4 * i + c] = r();
      b[4 * i] = gauss(r) * 0.6; b[4 * i + 1] = gauss(r) * 0.6; b[4 * i + 2] = gauss(r) * 0.6; b[4 * i + 3] = r();
    }), GAS_VERT, GAS_FRAG, u);
    return { m, u, k: 1 };
  };
  const arch = opts.arch ? gasOf(9000, 47, { uO: opts.arch.o, uT: opts.arch.t, uN: V3().crossVectors(opts.arch.o, opts.arch.t).normalize(), uH: 0.125, uD: 0.34, uFlat: 0.62 }) : null;
  const fil = gasOf(9000, 11, { uKind: 1, uD: 0.17, uH: 0.034, uFlat: 0.82 }), hull = gasOf(8000, 23, { uKind: 2 }), bits = gasOf(6900, 61, { uKind: 3, uD: 0.17 });
  hull.k = bits.k = 0;
  // Zahl der Fäden nach Abstand und Leistung: weniger Fäden, dafür jeder entsprechend heller – die Summe bleibt gleich
  let lod = 1, fine = detail, linesAmt = 1;
  const show = (x, on = true) => { x.m.visible = on && x.k > 0.001; x.u.uStr.value = x.k / lod; x.m.geometry.instanceCount = Math.ceil(x.m.geometry.userData.n * lod); };
  const on = { lines: true, arch: true, spic: true, wave: true };

  const inv = new THREE.Matrix4(), v = V3(), view = new THREE.Frustum(), ball1 = new THREE.Sphere();
  const api = {
    group, ready, ar, tan, site, surfU, lineU, sh, arch, fil, hull, bits, comp, on,
    // Ort des nächsten Sturms (mitdrehend): o = Mitte am Boden, t = Richtung des Filaments
    setSite(o, t) { site.copy(o).normalize(); along.copy(t).addScaledVector(site, -t.dot(site)).normalize(); crossed.crossVectors(site, along).normalize(); surfU.uTn.value.copy(along); },
    // Sonnensturm: k = 0…1 (≈ 2 h in Echtzeit), unter 0 = Ruhe; rest = wie weit das Filament am Ort schon nachgewachsen ist 0…1;
    // amt = Stärke. Ablauf: Filament hebt sich · Flare zündet (0,1) · Seil steigt, Hülle dehnt sich, Druckwelle · Gas fällt zurück
    storm(k, rest = 1, amt = 1) {
      const run = k >= 0, t = Math.max(k, 0), go = Math.max(0, (t - 0.10) / 0.90);
      const H = 0.034 + 0.020 * smooth(0, 0.10, t) + 1.02 * Math.pow(go, 1.55) * (0.6 + 0.4 * amt);
      fil.u.uK.value = t; fil.u.uH.value = H; fil.u.uD.value = 0.17 + 0.10 * go; fil.u.uFlat.value = 0.82 + 0.12 * go;
      fil.k = run ? THREE.MathUtils.lerp(rest, 1, smooth(0, 0.09, t)) * (1 + 0.5 * smooth(0, 0.1, t)) * (1 - smooth(0.45, 0.96, t)) : rest;
      hull.u.uK.value = t; hull.u.uH.value = 0.05 + 1.30 * Math.pow(go, 1.18) * (0.6 + 0.4 * amt); hull.k = run ? amt * smooth(0.11, 0.24, t) * (1 - smooth(0.52, 1.0, t)) : 0;
      bits.u.uK.value = t; bits.u.uH.value = H; bits.u.uD.value = fil.u.uD.value; bits.k = run && t > 0.17 ? amt * (1 - smooth(0.90, 0.99, t)) : 0;
      const f = run && t > 0.08 ? (t - 0.08) / 0.92 : -1, glow = f < 0 ? 0 : smooth(0, 0.06, f) * Math.exp(-Math.max(f - 0.1, 0) * 3.4);
      lineU.uFl.value.set(site.x, site.y, site.z, f); surfU.uRib.value.set(site.x, site.y, site.z, f);
      surfU.uLit.value[0].set(site.x, site.y, site.z, 1.3 * glow * amt);
      surfU.uWave.value.set(site.x, site.y, site.z, run && on.wave && t > 0.11 ? 0.04 + 1.15 * (t - 0.11) : -1);
      surfU.uWaveA.value.set(1.5 * amt * Math.exp(-Math.max(t - 0.11, 0) * 2.0) * (1 - smooth(0.8, 1, t)), 0.50 * smooth(0.12, 0.34, t) * (1 - smooth(0.78, 1, t)));
      return glow;
    },
    // Sturm dort, wo der Betrachter hinsieht: aktive Region nahe dem sichtbaren Rand und der Bildmitte, sonst der Randpunkt selbst.
    // Das Filament liegt quer zum Blick, so steigt das Seil als Bogen vor dem All auf; gibt zurück, ob der Ort neu ist
    aim(cam) {
      cam.updateMatrixWorld(); group.updateWorldMatrix(true, false);
      const m = group.matrixWorld, mi = m.clone().invert(), eye = V3().setFromMatrixPosition(cam.matrixWorld).applyMatrix4(mi), d = eye.length(), a = eye.clone().divideScalar(-d), p = V3();
      let best = null, bs = -0.9;
      for (const s of SITES) {
        const f = p.copy(eye).sub(s).normalize().dot(s); p.copy(s).applyMatrix4(m).project(cam);
        const q = -Math.hypot(p.x, p.y) - 1.4 * Math.abs(f - 0.1);
        if (f > -0.12 && Math.abs(p.x) < 0.9 && Math.abs(p.y) < 0.95 && q > bs) { bs = q; best = s.clone(); }
      }
      if (!best) {
        const fwd = V3(0, 0, -1).transformDirection(cam.matrixWorld).transformDirection(mi);
        fwd.addScaledVector(a, -fwd.dot(a)); if (fwd.lengthSq() < 1e-6) fwd.set(a.y, -a.x, 0);
        best = fwd.normalize().multiplyScalar(Math.sqrt(Math.max(1 - 1 / (d * d), 0))).addScaledVector(a, -1 / d).normalize();
      }
      const fresh = best.distanceTo(site) > 0.01;
      api.setSite(best, p.copy(best).sub(eye).cross(best).normalize());
      return fresh;
    },
    setLook(n) { sh.uSkin.value = n; },
    setLines(x) { linesAmt = x; },
    setDetail(d) { fine = d; },
    update(t, cam, px) {
      group.updateWorldMatrix(true, false);
      inv.copy(group.matrixWorld).invert();
      sh.uTime.value = t; sh.uPx.value = px;
      const d = sh.uCam.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inv).length(), e = cam.matrixWorld.elements;
      surfU.uRt.value.copy(v.set(e[0], e[1], e[2]).transformDirection(inv)); surfU.uUp.value.copy(v.set(e[4], e[5], e[6]).transformDirection(inv));
      const rp = 1 / (d * px);   // Sonnenradius in Bildpunkten
      surfU.uGlow.value = 1 + 0.95 * smooth(150, 14, rp);
      lod = Math.min(1, 1.9 / d) * (0.35 + 0.65 * fine);
      scale = fine > 0.6 ? 1 : 0.7;
      if (spic) spic.visible = on.spic && d < 3.6; if (spic) spic.geometry.instanceCount = Math.ceil(spic.geometry.userData.n * (0.4 + 0.6 * fine));
      if (lines) { const q = Math.max(lod, 0.3); lines.visible = on.lines; lines.geometry.instanceCount = Math.ceil(lines.geometry.userData.n * q); lineU.uStr.value = linesAmt / q; }
      if (arch) show(arch, on.arch);
      for (const x of [fil, hull, bits]) show(x);
      // Gas nur zeichnen, wenn die Sonne im Bild und größer als ein paar Bildpunkte ist
      ball1.center.setFromMatrixPosition(group.matrixWorld); ball1.radius = 2.4 * group.matrixWorld.getMaxScaleOnAxis();
      comp.visible = rp > 7 && view.setFromProjectionMatrix(inv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).intersectsSphere(ball1);
    },
    dispose() { rt.dispose(); gas.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); },
  };
  return api;
}

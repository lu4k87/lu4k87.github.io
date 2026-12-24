// REM-Look (Sekundärelektronen): Flächen schräg zum Strahl und Kanten leuchten, tiefe Hohlräume bleiben dunkel.
// Ausgabe linear (Gamma 2,2), die Zusammenführung in main.js wandelt nach sRGB.

import * as THREE from 'three';
import * as sci from './science.js';
import { clamp, smoothstep } from './util.js';

export const NOISE_GLSL = /* glsl */ `
float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), u.x),
                 mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), u.x), u.y),
             mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), u.x),
                 mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), u.x), u.y), u.z);
}
`;

export const SEM_GLSL = NOISE_GLSL + /* glsl */ `
uniform float uBSE, uZ, uCharge, uSemT;
float semShade(vec3 N, vec3 V, vec3 det, float base) {
  float c = clamp(abs(dot(N, V)), 0.0, 1.0);
  // Everhart-Thornley-Detektor: Sekundärelektronen-Ausbeute ∝ 1/cos(θ) plus Streiflicht-Kantenleuchten
  // (Elektronen-Austrittstiefe an schrägen Flanken) und gerichtete Sammlung zum Detektor
  float graze = pow(1.0 - c, 2.4);
  float nd = dot(N, det);
  float se = base * (0.94 + 0.64 * (1.0 / max(c, 0.21) - 1.0) + 0.22 * graze) + 0.16 * nd + 0.05 * max(nd, 0.0);
  // Rückstreuelektronen (uBSE = 1): Ausbeute steigt mit der mittleren Ordnungszahl (uZ je Material: Kohlenstoff dunkel,
  // Asche aus Ca/K/Mg hell), kaum Kanteneffekt, Topografie nur schwach über die Lage zum Detektor (Modell nach Goldstein
  // et al. 2018)
  float bse = base * uZ * (0.8 + 0.25 * max(nd, 0.0) + 0.15 * (1.0 - c));
  return mix(se, bse, uBSE);
}
// Aufladung schlecht leitender Proben (Goldstein et al. 2018): je 4 Bildzeilen zufällig ein heller Streifen begrenzter
// Länge in Zeilenrichtung, alle ≈ 0,7 s neu gewürfelt, dazu große hellere Flecken; Stärke uCharge aus der Leitfähigkeit
// der Kohle (semCharge), Rückstreuelektronen sind weniger empfindlich (Modell)
float semCharging() {
  if (uCharge < 0.001) return 0.0;
  float row = floor(gl_FragCoord.y / 4.0), seed = floor(uSemT * 1.4);
  float on = smoothstep(1.0 - 0.07 * uCharge, 1.0, hash13(vec3(row, seed, 3.0)));
  float x0 = hash13(vec3(row, seed, 7.0)) * 1600.0, len = 150.0 + 900.0 * hash13(vec3(row, seed, 9.0));
  float along = smoothstep(x0 - 3.0, x0 + 12.0, gl_FragCoord.x) * (1.0 - smoothstep(x0 + 0.5 * len, x0 + len, gl_FragCoord.x));
  float blotch = smoothstep(0.58, 0.85, vnoise(vec3(gl_FragCoord.xy * 0.0035, seed * 0.37)));
  return uCharge * (1.0 - 0.5 * uBSE) * (1.4 * on * along * (0.5 + 0.5 * hash13(vec3(row, seed, 5.0))) + 0.3 * blotch);
}
vec4 semOut(float g, vec3 tint) {
  g += semCharging();
  return vec4(pow(tint * clamp(g, 0.0, 1.5), vec3(2.2)), 1.0);
}
`;

// Additives Licht ohne Alpha: Glühen/Wolken heben das Bild an, decken den Hintergrund der Zusammenführung aber nicht ab
export const ADDITIVE = {
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
};

// Ein Detektor für alle REM-Materialien; er schwenkt langsam (Lichtführung), die Ebenen rufen semDetector(t) auf
const DET0 = new THREE.Vector3(-0.45, 0.75, 0.5).normalize();
export const SEM_DET = { value: DET0.clone() };
// Schwenk an/aus (Zahnrad „REM-Detektor schwenkt“, main.js): 0 = Detektor steht in der Grundlage DET0
export const SEM_SWING = { k: 1 };
// Detektor (Umschalter an der Messleiste, Ebenen 3–4): 0 = Sekundärelektronen (Topografie, Kanteneffekt),
// 1 = Rückstreuelektronen (Ordnungszahl-Kontrast); gleitet in ≈ 0,3 s (semBlend), gemeinsam für alle REM-Materialien
export const SEM_BSE = { value: 0, to: 0 };
export const SEM_T = { value: 0 };
export const SEM_DETAIL = { value: 1 };
export const semDetail = (d) => { SEM_DETAIL.value = d; };
export const semDetectorMode = (mode) => { SEM_BSE.to = mode === 'bse' ? 1 : 0; };
// REM-Bildcharakter aller REM-Ebenen (Vorschau 31.10.2026 REM:A): Werte des Standard-Materials. Materialien mit eigenen Werten
// folgen im Verhältnis zum Bezug SEM_REF (gemeinsame Faktoren uLook im Shader); Zahnrad „REM-Kanten“/„REM-Korn“ → semLook, live
const SEM_REF = { base: 0.4, edge: 0.55, edgeW: 0.6, noise: 0.8 };
export const SEM_LOOK = { base: 0.36, edge: 0.95, edgeW: 0.4, noise: 0.55 };
const SEM_K = { value: new THREE.Vector4() };
export function semLook(look = {}) {
  Object.assign(SEM_LOOK, look);
  SEM_K.value.set(SEM_LOOK.base / SEM_REF.base, SEM_LOOK.edge / SEM_REF.edge, SEM_LOOK.edgeW / SEM_REF.edgeW, SEM_LOOK.noise / SEM_REF.noise);
}
semLook();
export function semBlend(dt, instant = false) {
  const d = SEM_BSE.to - SEM_BSE.value;
  if (d === 0) return;
  SEM_BSE.value = instant || Math.abs(d) < 0.01 ? SEM_BSE.to : SEM_BSE.value + d * (1 - Math.exp(-dt / 0.25));
}
// Aufladung: Stärke 0–1 aus der Leitfähigkeit über der Pyrolysetemperatur (science.js conductivity, Gabhi et al. 2020:
// k = Lage auf der log-Skala: 400 °C 0 · 500 °C 0,38 · 550 °C 0,57 · 600 °C 0,77 · 700 °C 0,88 · 800 °C 1) – volle Streifen
// bis ≈ 500 °C, bei 550 °C noch gut die Hälfte, ab ≈ 700 °C sauber; Schalter „REM-Aufladung“ im Zahnrad (main.js → semChargeOn). Fallback bis conductivity() da ist: linear 400–800 °C.
export const SEM_CHARGE = { value: 0 };
const charge = { on: 1, T: 550 };
const chargeOf = (T) => {
  const k = sci.conductivity ? sci.conductivity(T).k : clamp((T - 400) / 400, 0, 1);
  return 1 - smoothstep(0.35, 0.88, k);
};
export function semCharge(T) { charge.T = T; SEM_CHARGE.value = charge.on * chargeOf(T); }
export function semChargeOn(on) { charge.on = on ? 1 : 0; semCharge(charge.T); }
const _yAxis = new THREE.Vector3(0, 1, 0), _xAxis = new THREE.Vector3(1, 0, 0);
export function semDetector(t, k = 1) {
  SEM_T.value = t;
  k *= SEM_SWING.k;
  SEM_DET.value.copy(DET0).applyAxisAngle(_yAxis, 0.42 * k * Math.sin(t * 0.071)).applyAxisAngle(_xAxis, 0.14 * k * Math.sin(t * 0.113 + 1.0));
}

const VERT = /* glsl */ `
${NOISE_GLSL}
#ifdef SEM_WALLS
varying vec3 vAy;          // Dickenrichtung der Wand (Welt) für die runde Bruchkante
attribute vec4 aWall;
varying vec4 vWall;
#endif
#ifdef SEM_TOP
attribute float aTop;      // eigene Oberkante (lokal): Tiefenabdunklung ab der eigenen Bruchkante statt ab der Weltebene
varying float vTopW;
#endif
#ifdef SEM_BOT
attribute vec2 aBot;       // Tiefe (lokal), unterhalb der die Zelle auf der +y- bzw. −y-Seite seitlich/hinten offen ist
varying vec2 vBotW;
#endif
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vLocal;
varying vec3 vScale;
void main() {
#ifdef USE_INSTANCING
  vec3 s = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vec3 n = mat3(instanceMatrix) * (normal / (s * s));
  vScale = s;
#else
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec3 n = normal;
  vScale = vec3(1.0);
#endif
#ifdef SEM_WALLS
  vWall = aWall;
#endif
#ifdef SEM_TOP
  vTopW = (modelMatrix * vec4(0.0, 0.0, aTop, 1.0)).z;
#endif
#ifdef SEM_BOT
  vBotW = vec2((modelMatrix * vec4(0.0, 0.0, aBot.x, 1.0)).z, (modelMatrix * vec4(0.0, 0.0, aBot.y, 1.0)).z);
#endif
#if defined(SEM_WALLS) || defined(SEM_JOINT)
  // Unebene Bruchfläche (Vorschau 24.12.2026 Zelle:B): Oberkante je Ort versetzt; Nachbarwände teilen den Ort → keine Lücken
  if (position.z > 0.0 && wp.z > -60.0) {
    float hf = vnoise(vec3(wp.xy * 0.045, 2.0)) - 0.5, hg = vnoise(vec3(wp.xy * 0.33, 6.0)) - 0.5;
    wp.z += 13.0 * hf + 7.0 * hg * abs(hg) * 2.0 - 2.0;
  }
#endif
  vNormal = normalize(mat3(modelMatrix) * n);
#ifdef SEM_WALLS
  vAy = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * vec3(0.0, 1.0, 0.0));
#endif
  vLocal = position;
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FRAG = /* glsl */ `
#ifdef SEM_WALLS
varying vec3 vAy;
#endif
#ifdef SEM_BUMP
uniform vec4 uBump;
#endif
uniform vec3 uDet;
uniform vec3 uTint;
uniform float uBase, uEdge, uEdgeW, uDepth, uUseDepth, uOpenZ, uOpenX, uNoise, uShade, uTopMix, uDetail;
uniform vec4 uLook;   // Faktoren base, edge, edgeW, noise (semLook)
#ifdef SEM_WALLS
varying vec4 vWall;
#endif
#ifdef SEM_TOP
varying float vTopW;
#endif
#ifdef SEM_BOT
varying vec2 vBotW;
#endif
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vLocal;
varying vec3 vScale;
${SEM_GLSL}
// Gegen Flackern bei der Kamerafahrt: feine Säume, Fugen und Tüpfel nie schmaler als ≈ 2 Bildpunkte zeichnen, sondern
// breiter und im selben Maß schwächer (gleiche Lichtmenge) – sonst springen sie von Pixel zu Pixel an und aus.
// px = Bildpunkt auf der Fläche; Saum voll bis a, weich auslaufend bis b (Abstand d)
float aaBand(float d, float a, float b, float px) {
  float k = max(1.0, 2.0 * px / b);
  return (1.0 - smoothstep(a * k, b * k, d)) / k;
}
// schmaler Ring um c, innen w0 und außen w1 breit
float aaRing(float x, float c, float w0, float w1, float px) {
  float k = max(1.0, 2.0 * px / min(w0, w1));
  return smoothstep(c - w0 * k, c, x) * smoothstep(c + w1 * k, c, x) / k;
}
void main() {
  float px = 0.71 * length(fwidth(vWorld));   // vor jedem discard/if: Ableitungen nur im gleichförmigen Ablauf
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorld);
  float nz = uNoise * uLook.w;
  float microVis = smoothstep(0.42, 0.95, uDetail) * (1.0 - smoothstep(0.28, 0.65, px * max(nz, 0.25)));
  // Feines 3D-Bruch-Mikrorelief auf der Normalen (nur ab Stufe Mittel, bei Distanz flimmerfrei ausgeblendet)
  if (microVis > 0.01) {
    vec3 mp = vWorld * max(nz * 1.35, 0.35);
#if !(defined(SEM_WALLS) || defined(SEM_JOINT))
    vec3 mn = vec3(vnoise(mp), vnoise(mp + 7.3), vnoise(mp + 13.7)) - 0.5;
    N = normalize(N + mn * (0.22 * microVis));
#endif
  }
#ifdef SEM_BUMP
  if (uDetail > 0.42) {
    // echtes Oberflächenrelief: Runzeln (x = Frequenz, y = Höhe) und Warzen (z = Frequenz, w = Höhe), Neigung aus dem Gefälle
    vec3 bp = vWorld * uBump.x, wq = vWorld * uBump.z;
    float eb = 0.12;
    #define BH(q) (vnoise(q) + 0.5 * vnoise((q) * 2.3 + 5.0))
    #define WH(q) smoothstep(0.42, 0.78, vnoise(q))
    float b0 = BH(bp), w0 = WH(wq);
    vec3 gr = vec3(BH(bp + vec3(eb, 0, 0)), BH(bp + vec3(0, eb, 0)), BH(bp + vec3(0, 0, eb))) - b0;
    vec3 gw = vec3(WH(wq + vec3(eb, 0, 0)), WH(wq + vec3(0, eb, 0)), WH(wq + vec3(0, 0, eb))) - w0;
    vec3 gt = (gr * uBump.y + gw * uBump.w) / eb;
    N = normalize(N - (gt - N * dot(gt, N)));
  }
#endif
#ifdef SEM_WALLS
  {
    // Runde Bruchkante statt Umrisslinie: Normale kippt zur Nachbarfläche, der Detektor zeichnet Licht- und Schattenseite.
    // Körnung nur, wo sie größer als ein Bildpunkt ist (sonst Rechenzeit in Ebene 2 ohne sichtbare Wirkung)
    bool fine = px < 0.8 && uDetail > 0.42;
    vec3 aB = abs(vLocal), dB = (0.5 - aB) * vScale;
    float bw = max(uEdgeW * 3.2 * (fine ? 0.55 + 0.9 * vnoise(vWorld * 0.4 + 3.0) : 1.0), 1.2 * px);
    if (!(aB.x >= aB.y && aB.x >= aB.z)) {
      if (aB.y >= aB.z) { float k = clamp(1.0 - dB.z / bw, 0.0, 1.0); N = normalize(mix(N, vec3(0.0, 0.0, sign(vLocal.z)), 0.8 * k * k)); }
      else { float k = clamp(1.0 - dB.y / min(bw, 0.5 * vScale.y), 0.0, 1.0); N = normalize(mix(N, vAy * sign(vLocal.y), 0.8 * k * k)); }
    }
    vec3 rq = vWorld * 0.95;
    if (fine) N = normalize(N + (vec3(vnoise(rq), vnoise(rq + 7.3), vnoise(rq + 13.7)) - 0.5) * 0.6 * (1.0 - smoothstep(0.3, 0.8, px)));
  }
#endif
#ifdef SEM_JOINT
  if (abs(vLocal.z) > 0.49) {
    vec3 rq = vWorld * 0.95;
    if (px < 0.8 && uDetail > 0.42) N = normalize(N + (vec3(vnoise(rq), vnoise(rq + 7.3), vnoise(rq + 13.7)) - 0.5) * 0.6 * (1.0 - smoothstep(0.3, 0.8, px)));
  }
#endif
  float g = semShade(N, V, uDet, uBase * uLook.x);
#ifdef SEM_WALLS
  vec3 a = abs(vLocal);
  vec3 de = (0.5 - a) * vScale;
  float ed;
  if (a.x >= a.y && a.x >= a.z) {
    ed = min(de.y, de.z);            // Stirnende einer gebrochenen Wand
  } else if (a.y >= a.z) {
    ed = de.z;                       // Breitseite: Oberkante leuchtet
    if (microVis > 0.01) {
      // Feine Längsriefung der verkohlten Zellwand-Innenfläche entlang der Faserachse
      float stria = vnoise(vec3(vLocal.x * vScale.x * 0.85, vWorld.z * 0.075, vWall.y * 19.0)) - 0.5;
      g *= 1.0 + 0.14 * microVis * stria;
    }
#ifdef SEM_PITS
    float u = vLocal.x * vScale.x;
    float v = vWorld.z;
    float halfLen = 0.5 * vScale.x;
    if (vWall.x > 0.5 && vWall.x < 1.5) {
      // Hoftüpfel an Gefäßwänden: dichtes, versetztes Muster, Porus schlitzförmig
      vec2 q = vec2(u, v) / 4.6;
      q.x += mod(floor(q.y), 2.0) * 0.5;
      vec2 cell = floor(q);
      vec2 f = (fract(q) - 0.5) * 4.6;
      float h = hash13(vec3(cell, vWall.y * 97.0));
      if (h < 0.8 && abs(u) + 2.4 < halfLen && v < uOpenZ - 3.0) {
        float ang = 0.6 + h * 0.8;
        vec2 rf = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * f;
        float minor = h > 0.6 ? 0.8 : 0.38;
        float slit = length(rf / vec2(0.95, minor));
        float fs = px / minor;                      // Bildpunkt in Schlitz-Einheiten
        // großer Porus: echtes Loch; kleiner (Schlitz < ≈ 7 px): dunkel gezeichnet statt ausgestanzt, sonst flackert er
        if (fs < 0.3 && slit < 1.0 - fs) discard;
        float r = length(f);
        g += 0.45 * aaBand(slit - 1.0, 0.0, 0.4, fs);
        g += 0.16 * smoothstep(2.15, 1.6, r);
        g -= 0.12 * aaRing(r, 2.1, 0.25, 0.3, px);
        g = mix(g, 0.05, 1.0 - smoothstep(1.0 - fs, 1.0 + fs, slit));
      }
    } else if (vWall.x < 0.5) {
      // Tüpfel der Fasertracheiden: kleiner Hof (Ø ≈ 2,4 µm) mit schrägem Schlitz (≈ 45°, Fibrillenwinkel)
      vec2 q = vec2(u, v) / vec2(6.0, 8.5);
      q.x += mod(floor(q.y), 2.0) * 0.5;
      vec2 cell = floor(q);
      vec2 f = (fract(q) - 0.5) * vec2(6.0, 8.5) - (vec2(hash13(vec3(cell, 3.1)), hash13(vec3(cell, 5.7))) - 0.5) * 1.6;
      float h = hash13(vec3(cell, vWall.y * 53.0));
      if (h < 0.42 && abs(u) + 1.6 < halfLen && v < uOpenZ - 2.0) {
        float r = length(f);
        float ang = 0.78 + (h - 0.2) * 0.5;
        vec2 rf = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * f;
        float slit = length(rf / vec2(0.72, 0.2));
        float fs = px / 0.2;
        if (fs < 0.3 && slit < 1.0 - fs) discard;
        g += 0.32 * aaBand(slit - 1.0, 0.0, 0.5, fs);
        g += 0.2 * aaBand(abs(r - 1.15), 0.0, 0.22, px);              // Hofrand
        g -= 0.06 * (1.0 - smoothstep(0.3, 1.1, r));                   // Hof fällt zum Schlitz ab
        g = mix(g, 0.05, 1.0 - smoothstep(1.0 - fs, 1.0 + fs, slit));
      }
    }
#endif
  } else {
    ed = de.y;                       // Schnittfläche oben: Längskanten leuchten
    // Mittellamelle: feine helle Fuge zwischen den beiden Zellwänden (≈ 0,3 µm), daneben leicht vertieft
    float ml = abs(vLocal.y) * vScale.y;
    g += 0.16 * aaBand(ml, 0.06, 0.2, px) - 0.05 * aaRing(ml, 0.35, 0.15, 0.25, px);
    if (microVis > 0.01) {
      // Feine konzentrische Schichtung der Sekundärwand (S1/S2) im Querschnitt
      float lam = sin(ml * 5.2 + vnoise(vWorld * 0.6) * 1.4);
      g += 0.045 * microVis * lam * smoothstep(0.18, 0.45, ml);
    }
  }
  // Organische Mikro-Ausbrüche entlang der Kanten statt geometrisch perfekter Prismenlinien
  float edgeMod = microVis > 0.01 ? (0.82 + 0.36 * vnoise(vWorld * max(nz * 0.9, 0.22) + 3.1)) : 1.0;
  // dünne Wände scheinen durch wie im Feldemissions-REM (Zelle:C): weicher Saum statt harter Umrisslinie
  g += uLook.y * (0.2 * exp(-ed / (uEdgeW * uLook.z * 5.1)) + 0.06 * edgeMod * aaBand(ed, 0.0, uEdgeW * uLook.z, px));
#endif
#ifdef SEM_JOINT
  if (abs(vLocal.z) > 0.49) {
    g += 0.116 * uLook.y;     // Zwickel etwas heller als die Wand
  }
#endif
  if (uUseDepth > 0.5) {
    float top = uOpenZ;
#ifdef SEM_TOP
    top = mix(uOpenZ, vTopW, uTopMix);   // Terrassen: tiefer liegende Fläche bleibt hell, nur Hohlräume dunkeln ab
#endif
    float d = max(min(top - vWorld.z, uOpenX - vWorld.x), 0.0);
#ifdef SEM_BOT
    float bot = max(vBotW.x, vBotW.y);   // Stirn-, Ober-, Unterseite und Ecken: offen, sobald eine Seite offen ist
#ifdef SEM_WALLS
    if (a.y > a.x && a.y > a.z) bot = vLocal.y > 0.0 ? vBotW.x : vBotW.y;   // Breitseite: nur die Zelle auf dieser Seite
#endif
    d = min(d, max(vWorld.z - bot, 0.0));   // offenes Lumen: Abdunklung wächst erst ab der Öffnung an Flanke/Rückseite
#endif
#ifdef SEM_WALLS
    if (vWall.w > 0.5) d = 0.0;          // Längsseite des Bruchstücks liegt frei
#endif
    // Hohlräume dunkeln ab, bleiben aber sichtbar (Globalbeleuchtung, User 2026-10-23)
    g = mix(g, 0.42, 0.25) * mix(0.10, 1.0, exp(-d / (uDepth * 0.8)));
  }
  g = max(g, 0.05);                            // Grundhelligkeit: keine Fläche fällt auf Schwarz, auch von der Seite gesehen
  float grainFine = vnoise(vWorld * nz);
  if (microVis > 0.01) grainFine = 0.68 * grainFine + 0.32 * vnoise(vWorld * nz * 2.7 + 4.2);
  g *= 0.85 + 0.3 * mix(0.5, grainFine, 1.0 - smoothstep(0.35, 0.7, px * nz));   // Körnung feiner als ein Bildpunkt → Mittelwert
  g *= 1.0 + uShade * (vnoise(vWorld * 0.0045 + 7.0) - 0.5);   // großräumige Helligkeit (Aufladung, Detektorlage)
  gl_FragColor = semOut(g, uTint);
}
`;

export function semMaterial(opts = {}) {
  const defines = {};
  if (opts.walls) defines.SEM_WALLS = '';
  if (opts.pits) defines.SEM_PITS = '';
  if (opts.joint) defines.SEM_JOINT = '';
  if (opts.topMix) defines.SEM_TOP = '';
  if (opts.bot) defines.SEM_BOT = '';
  if (opts.bump) defines.SEM_BUMP = '';
  return new THREE.ShaderMaterial({
    defines,
    uniforms: {
      uDet: SEM_DET,
      uBSE: SEM_BSE,
      uDetail: SEM_DETAIL,
      uZ: { value: opts.z ?? 1 },                         // relative Rückstreu-Ausbeute (mittlere Ordnungszahl): Kohle 0,9, Asche 2,2
      uCharge: opts.charge ? SEM_CHARGE : { value: 0 },   // Aufladung nur in den Ebenen, die sie anfordern (Ebene 3)
      uSemT: SEM_T,
      uTint: { value: new THREE.Color(0.93, 0.95, 0.98) },
      uLook: SEM_K,
      uBase: { value: opts.base ?? SEM_REF.base },
      uEdge: { value: opts.edge ?? SEM_REF.edge },
      uEdgeW: { value: opts.edgeW ?? SEM_REF.edgeW },
      uDepth: { value: opts.depth ?? 30 },
      uUseDepth: { value: opts.openZ !== undefined || opts.openX !== undefined ? 1 : 0 },
      uOpenZ: { value: opts.openZ ?? 1e6 },
      uOpenX: { value: opts.openX ?? 1e6 },
      uNoise: { value: opts.noise ?? SEM_REF.noise },
      uShade: { value: opts.shade ?? 0 },
      uTopMix: { value: opts.topMix ?? 0 },
      ...(opts.bump ? { uBump: { value: new THREE.Vector4(...opts.bump) } } : {}),
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
  });
}

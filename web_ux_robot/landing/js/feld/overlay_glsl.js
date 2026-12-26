// ── Szene "Demining": Messbild auf dem Boden ────────────────────────────────
//
// Suchgebiet, Bahnen, Abdeckung, Signal-Waermebild, Fundringe und Sensor-Flaechen
// zeichnet der Boden-Shader selbst: liegt immer genau auf dem Gelaende, bleibt bei
// jedem Abstand scharf und kostet keine Geometrie. Wasser benutzt dieselbe Funktion.
import * as THREE from 'three';

export const MAX_DET = 32;
// Art eines Fundrings: 0 aus, 1 Verdacht, 2 minenaehnlich, 3 Fehlalarm, 4 geraeumt, 5 Ausloesung
export const RING = { off: 0, suspect: 1, mine: 2, clutter: 3, cleared: 4, triggered: 5 };

export function overlayUniforms() {
  return {
    uTime: { value: 0 },
    uArea: { value: new THREE.Vector4(0, 0, 0, 0) }, uAreaRot: { value: new THREE.Vector2(1, 0) }, uAreaOn: { value: 0 }, uLane: { value: 1.4 },
    tScan: { value: null }, uScan: { value: new THREE.Vector4(0, 0, 1, 1) }, uHeat: { value: 1 }, uCover: { value: 1 },
    uDet: { value: Array.from({ length: MAX_DET }, () => new THREE.Vector4()) }, uDetN: { value: 0 }, uSel: { value: -1 },
    uFoot: { value: new THREE.Vector4(0, 0, 0, 0) }, uFootHalf: { value: new THREE.Vector3(0, 0, 0) },
    uProbe: { value: new THREE.Vector4(0, 0, 0.14, 0) },
    uSafe: { value: new THREE.Vector4(0, 0, 0, 0) },
    uCursor: { value: new THREE.Vector4(0, 0, 0.35, 0) },
    uGlow: { value: 1 },
  };
}

export const OVERLAY_GLSL = /* glsl */`
uniform float uTime, uAreaOn, uLane, uHeat, uCover, uGlow;
uniform vec4 uArea, uScan, uFoot, uProbe, uSafe, uCursor; uniform vec2 uAreaRot; uniform vec3 uFootHalf;
uniform vec4 uDet[${MAX_DET}]; uniform int uDetN, uSel; uniform sampler2D tScan;
vec3 heatRamp(float t) {
  vec3 a = vec3(0.02, 0.55, 0.62), b = vec3(0.98, 0.74, 0.10), c = vec3(1.0, 0.16, 0.05), d = vec3(1.0, 0.85, 0.72);
  return t < 0.4 ? mix(a, b, smoothstep(0.08, 0.4, t)) : t < 0.8 ? mix(b, c, smoothstep(0.4, 0.8, t)) : mix(c, d, smoothstep(0.8, 1.0, t));
}
float ln(float d, float w, float px) { return 1.0 - smoothstep(w - px, w + px, abs(d)); }
void over(inout vec4 acc, vec3 c, float a) { acc.rgb = mix(acc.rgb, c, a); acc.a = acc.a + a * (1.0 - acc.a); }
vec4 fieldOverlay(vec2 p) {
  vec4 acc = vec4(0.0);
  float px = max(length(vec2(dFdx(p.x), dFdy(p.x))), length(vec2(dFdx(p.y), dFdy(p.y)))) * 0.75 + 1e-4;
  // Messraster: Abdeckung + Signal
  vec2 s = (p - uScan.xy) * uScan.zw;
  if (all(greaterThan(s, vec2(0.0))) && all(lessThan(s, vec2(1.0)))) {
    vec2 m = texture2D(tScan, s).rg;
    float cov = smoothstep(0.25, 0.6, m.g) * uCover;
    float fade = 1.0 - smoothstep(0.02, 0.09, px);
    vec2 g = abs(fract(p * 2.0) - 0.5);                       // Raster 0,5 m
    float grid = (1.0 - smoothstep(0.5 - 0.012 - px * 2.0, 0.5 - px * 1.0, max(g.x, g.y)));
    over(acc, vec3(0.16, 0.80, 0.88), cov * (0.13 + 0.22 * (1.0 - grid) * fade));
    float sig = m.r * uHeat;
    float edge = smoothstep(0.08, 0.26, sig);
    over(acc, heatRamp(sig), edge * (0.40 + 0.38 * sig));
    float iso = abs(fract(sig * 8.0) - 0.5) / max(fwidth(sig * 8.0), 1e-3);
    over(acc, vec3(1.0, 0.97, 0.9), edge * (1.0 - smoothstep(0.4, 1.3, iso)) * 0.34 * fade);
  }
  // Suchgebiet: Rahmen, Ecken, Bahnen
  if (uAreaOn > 0.0) {
    vec2 q = p - uArea.xy; q = vec2(q.x * uAreaRot.x + q.y * uAreaRot.y, -q.x * uAreaRot.y + q.y * uAreaRot.x);
    vec2 e = abs(q) - uArea.zw;
    float d = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0);
    float dash = step(0.38, fract((abs(e.x) < abs(e.y) ? q.y : q.x) * 0.9 - uTime * 0.12));
    over(acc, vec3(1.0, 0.80, 0.16), ln(d, 0.028, px) * mix(0.35, 0.95, dash) * uAreaOn);
    float corner = step(-0.75, e.x) * step(-0.75, e.y);
    over(acc, vec3(1.0, 0.86, 0.30), ln(d, 0.055, px) * corner * uAreaOn);
    if (d < 0.0 && uLane > 0.0) {
      float l = abs(fract((q.y + uArea.w) / uLane) - 0.5) * uLane;             // Mitte jeder Bahn
      float dots = smoothstep(0.62, 0.56, fract(q.x * 1.4));
      over(acc, vec3(1.0, 0.95, 0.82), (1.0 - smoothstep(0.012, 0.012 + px * 1.5, l)) * dots * 0.42 * uAreaOn * (1.0 - smoothstep(0.03, 0.10, px)));
    }
  }
  // Sicherheitsabstand (Ausbrand)
  if (uSafe.w > 0.0) {
    float d = length(p - uSafe.xy) - uSafe.z;
    float a = atan(p.y - uSafe.y, p.x - uSafe.x);
    over(acc, vec3(1.0, 0.23, 0.10), ln(d, 0.045, px) * step(0.35, fract(a * 9.0 + uTime * 0.25)) * uSafe.w);
    over(acc, vec3(1.0, 0.23, 0.10), smoothstep(-1.6, 0.0, d) * step(d, 0.0) * 0.20 * uSafe.w);
  }
  // Sensor-Flaechen: Array vorn (Rechteck), Sonde am Arm (Kreis)
  if (uFoot.w > 0.0) {
    vec2 q = p - uFoot.xy; float c = cos(uFoot.z), n = sin(uFoot.z); q = vec2(q.x * c + q.y * n, -q.x * n + q.y * c);
    vec2 e = abs(q) - uFootHalf.xy; float d = max(e.x, e.y);
    float sweep = pow(1.0 - fract((q.y / uFootHalf.y * 0.5 + 0.5) - uTime * 0.9), 6.0);
    over(acc, vec3(0.30, 0.95, 1.0), step(d, 0.0) * (0.20 + 0.45 * sweep) * uFoot.w);
    over(acc, vec3(0.55, 1.0, 1.0), ln(d, 0.012, px) * 0.9 * uFoot.w);
  }
  if (uProbe.w > 0.0) {
    float d = length(p - uProbe.xy);
    float w = fract(uTime * 1.3);
    over(acc, vec3(0.35, 1.0, 0.92), (1.0 - smoothstep(uProbe.z * 0.2, uProbe.z, d)) * 0.38 * uProbe.w);
    over(acc, vec3(0.60, 1.0, 0.95), ln(d - uProbe.z, 0.010, px) * uProbe.w);
    over(acc, vec3(0.40, 1.0, 0.92), ln(d - uProbe.z * (1.0 + w * 1.8), 0.012, px) * (1.0 - w) * 0.8 * uProbe.w);
  }
  for (int i = 0; i < uDetN; i++) {
    vec4 t = uDet[i]; int k = int(t.w + 0.5); if (k == 0) continue;
    float d = length(p - t.xy); if (d > t.z * 2.6) continue;
    vec3 c = k == 1 ? vec3(1.0, 0.66, 0.08) : k == 2 ? vec3(1.0, 0.13, 0.08) : k == 3 ? vec3(0.86, 0.88, 0.90) : k == 4 ? vec3(0.22, 0.95, 0.42) : vec3(1.0, 0.35, 0.9);
    float a = atan(p.y - t.y, p.x - t.x);
    float pulse = fract(uTime * (k == 2 ? 0.9 : 0.5) + float(i) * 0.31);
    over(acc, c, (1.0 - smoothstep(0.0, t.z, d)) * (k == 3 ? 0.10 : 0.24));
    over(acc, c, ln(d - t.z, 0.022, px) * (k == 1 ? step(0.30, fract(a * 2.5465 + uTime * 0.2)) : 1.0));
    if (k == 1 || k == 2) over(acc, c, ln(d - t.z * (1.0 + pulse * 0.9), 0.014, px) * (1.0 - pulse) * 0.8);
    if (k == 2) { vec2 q = abs(p - t.xy); over(acc, c, ln(q.x - q.y, 0.020, px) * step(d, t.z * 0.42)); }
    if (k == 4) {                                                        // Haken
      vec2 q = (p - t.xy) / t.z, a1 = vec2(-0.42, 0.02), b1 = vec2(-0.12, -0.28), c1 = vec2(0.42, 0.32);
      vec2 u = b1 - a1, w = q - a1; float h1 = length(w - u * clamp(dot(w, u) / dot(u, u), 0.0, 1.0));
      u = c1 - b1; w = q - b1; float h2 = length(w - u * clamp(dot(w, u) / dot(u, u), 0.0, 1.0));
      over(acc, c, ln(min(h1, h2) * t.z, 0.030, px)); }
    if (i == uSel) over(acc, vec3(1.0), ln(d - t.z * 1.28, 0.018, px) * step(0.55, fract(a * 1.2732 - uTime * 0.35)));
  }
  if (uCursor.w > 0.0) {
    float d = length(p - uCursor.xy); vec2 q = abs(p - uCursor.xy);
    over(acc, vec3(1.0), (ln(d - uCursor.z, 0.016, px) + ln(min(q.x, q.y), 0.010, px) * step(d, uCursor.z * 0.6)) * 0.9 * uCursor.w);
  }
  return acc;
}
`;

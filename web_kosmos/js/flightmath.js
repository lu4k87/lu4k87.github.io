// Vektoren und Drehungen der Kamerafahrten (flightpath.js, worldpath.js) – ohne three.js, damit die Tests sie in Node rechnen.

// ---------- Vektoren [x, y, z], Quaternionen [x, y, z, w] ----------
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.sqrt(dot(a, a));
export const unit = (a) => mul(a, 1 / (len(a) || 1));
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export const qMul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qAxis = (n, ang) => { const s = Math.sin(ang / 2); return [n[0] * s, n[1] * s, n[2] * s, Math.cos(ang / 2)]; };
export const qRot = (q, v) => { const t = mul(cross(q, v), 2); return add(add(v, mul(t, q[3])), cross(q, t)); };
export const qDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
export const qInv = (q) => [-q[0], -q[1], -q[2], q[3]];   // Gegendrehung (Einheitsquaternion)
export const qAngle = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(qDot(a, b))));
export function qSlerp(a, b, t) {
  let c = qDot(a, b);
  const e = c < 0 ? b.map((x) => -x) : b;
  c = Math.abs(c);
  let ka = 1 - t, kb = t;
  if (c < 1 - 1e-9) { const o = Math.acos(c), s = Math.sin(o); ka = Math.sin((1 - t) * o) / s; kb = Math.sin(t * o) / s; }
  const q = [0, 1, 2, 3].map((i) => a[i] * ka + e[i] * kb), l = Math.hypot(...q);
  return q.map((x) => x / l);
}
// Lage einer Kamera, die in Richtung −v blickt (v = vom Blickpunkt zur Kamera), Bild oben nahe up (three.js: Blick = −z)
export function qLook(v, up = [0, 1, 0]) {
  const z = unit(v);
  let x = cross(up, z);
  if (len(x) < 1e-6) x = cross(Math.abs(z[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], z);
  x = unit(x);
  const y = cross(z, x), tr = x[0] + y[1] + z[2];
  let q;
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
  else if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; q = [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
  else if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; q = [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
  else { const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]; }
  return q;
}
export const back = (q) => qRot(q, [0, 0, 1]);   // vom Blickpunkt zur Kamera

// Übergang ohne Ruck: Tempo und Beschleunigung an beiden Enden null
export const smoother = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * t * (t * (6 * t - 15) + 10); };

// ---------- Freie Sicht: kleinste Drehung, mit der die Gerade vom Anker A in Richtung v am Körper vorbeiführt ----------
// Sichtbar ist der Anker, wenn v weiter als der Winkelradius des Körpers (von A aus, mit freiem Rand CLEAR × Radius) an der
// Körpermitte vorbeizeigt; liegt A dicht über der Oberfläche (ISS), genügt der halbe Himmel über dem Horizont
export const CLEAR = 1.35;
export function clearFrame(q, A, body) {
  if (!body) return q;
  const u = sub(body.c, A), rho = len(u);
  if (rho < 1e-9 * body.r) return q;
  const v = back(q), un = mul(u, 1 / rho), k = (CLEAR * body.r) / rho;
  const need = k >= 1 ? Math.PI / 2 + 0.15 : Math.asin(k), have = Math.acos(clamp(dot(v, un), -1, 1));
  if (have >= need) return q;
  let n = cross(un, v);
  if (len(n) < 1e-4) n = qRot(q, [0, 1, 0]);
  return qMul(qAxis(unit(n), need - have), q);
}

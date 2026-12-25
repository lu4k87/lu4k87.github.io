// Strichschrift für den Arm: Jeder Buchstabe besteht aus Zügen, die eine Spitze nacheinander abfährt
/** Bogen um (x, y), Radien r und q, von Winkel a bis b in Grad */
const bogen = (x, y, r, q, a, b) => {
  const n = Math.max(6, Math.ceil(Math.abs(b - a) / 9));
  return Array.from({ length: n + 1 }, (_, i) => {
    const w = (a + (b - a) * i / n) * Math.PI / 180;
    return [x + Math.cos(w) * r, y + Math.sin(w) * q];
  });
};
const M = 0.35, R = 0.31, /* kleine Buchstaben: Mitte und Radius der Rundung, Höhe 0,70 */
  rund = (x = R) => bogen(x, M, R, M, 0, 360),
  schulter = (x) => [[x, 0], [x, 0.4], ...bogen(x + 0.25, 0.43, 0.25, 0.27, 180, 0), [x + 0.5, 0]];
/** Zeichen: [Breite, Züge]; Großbuchstabe = 1 hoch, y nach oben */
const ZEICHEN = {
  M: [0.86, [[[0, 0], [0, 1], [0.43, 0.36], [0.86, 1], [0.86, 0]]]],
  K: [0.66, [[[0, 1], [0, 0]], [[0.62, 1], [0.02, 0.42]], [[0.22, 0.61], [0.66, 0]]]],
  a: [0.62, [rund(), [[0.62, 0.7], [0.62, 0]]]],
  c: [0.54, [bogen(R, M, R, M, 48, 312)]],
  d: [0.62, [rund(), [[0.62, 1], [0.62, 0]]]],
  e: [0.62, [[[0.02, M], [0.61, M], ...bogen(R, M, R, M, 6, 316)]]],
  h: [0.5, [[[0, 1], [0, 0]], schulter(0).slice(1)]],
  i: [0, [[[0, 0.7], [0, 0]], [[0, 0.95], [0, 0.952]]]],
  k: [0.48, [[[0, 1], [0, 0]], [[0.45, 0.7], [0.02, 0.29]], [[0.16, 0.42], [0.48, 0]]]],
  l: [0, [[[0, 1], [0, 0]]]],
  m: [0.84, [[[0, 0.7], [0, 0]], [[0, 0.4], ...bogen(0.21, 0.45, 0.21, 0.25, 180, 0), [0.42, 0]], [[0.42, 0.4], ...bogen(0.63, 0.45, 0.21, 0.25, 180, 0), [0.84, 0]]]],
  n: [0.5, [[[0, 0.7], [0, 0]], schulter(0).slice(1)]],
  o: [0.62, [rund()]],
  r: [0.32, [[[0, 0.7], [0, 0]], [[0, 0.4], ...bogen(0.27, 0.41, 0.27, 0.28, 180, 78)]]],
  s: [0.44, [[...bogen(0.22, 0.52, 0.2, 0.17, 35, 250), ...bogen(0.22, 0.18, 0.22, 0.18, 70, -148)]]],
  u: [0.5, [[[0, 0.7], ...bogen(0.25, 0.27, 0.25, 0.27, 180, 360), [0.5, 0.7]], [[0.5, 0.3], [0.5, 0]]]],
  w: [0.84, [[[0, 0.7], [0.21, 0], [0.42, 0.62], [0.63, 0], [0.84, 0.7]]]],
  '@': [0.98, [[...bogen(0.49, 0.36, 0.2, 0.22, 0, 360), [0.69, 0.3], ...bogen(0.83, 0.3, 0.14, 0.15, 180, 350), ...bogen(0.49, 0.38, 0.49, 0.52, 0, 300)]]],
  '.': [0, [[[0, 0.03], [0, 0.032]]]],
  '-': [0.34, [[[0, M], [0.34, M]]]],
  ' ': [0.22, []]
};
/** Zug in gleich kleine Schritte teilen, damit Spitze und Licht gleichmäßig laufen */
const teile = (Z, s) => {
  const P = [Z[0]];
  for (let i = 1; i < Z.length; i++) {
    const [a, b] = [Z[i - 1], Z[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / s));
    for (let k = 1; k <= n; k++) P.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  }
  return P;
};
/** Text als gerade Zeile, um x = 0 zentriert, von vorn (+y) zu lesen: Liste von Zügen [[x, y], …] in Metern.
 *  hoehe = Großbuchstabe · streck = so viel höher als breit gezeichnet (gleicht den schrägen Blick aus) · y = Grundlinie · luft = Abstand der Buchstaben (Anteil der Höhe) */
export const zeile = (text, { hoehe, y, luft = 0.26, streck = 1 }) => {
  const Q = [...text].map((z) => {
    if (!ZEICHEN[z]) throw new Error(`Strichschrift: „${z}“ fehlt`);
    return ZEICHEN[z];
  }), Z = [];
  let x = -Q.reduce((s, [b]) => s + b + luft, -luft) / 2;
  for (const [breit, zuege] of Q) {
    for (const zug of zuege) Z.push(teile(zug, 0.05).map(([a, b]) => [(x + a) * hoehe, y - b * hoehe * streck]));
    x += breit + luft;
  }
  return Z;
};

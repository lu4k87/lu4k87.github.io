// Wegplanung in der Halle (fake_mobile_base/config/hall.yaml): Rasterweg um Stationen und Sperrzonen herum, Fahrspuren bevorzugt
import { klemm } from '../hilfe.js';
export const HALLE = { b: 8, t: 6 },
  SPUREN = [[0.3, 2.3, 7.7, 2.3], [0.3, 3.7, 7.7, 3.7], [1.5, 3.7, 1.5, 4.18], [6.15, 2.3, 6.15, 1.89], [1.0, 2.3, 1.0, 1.49]],
  /** Mitte und Größe der festen Quader */
  QUADER = [[1.5, 5.55, 2.0, 0.6], [6.4, 5.3, 1.6, 1.0], [7.3, 1.6, 1.0, 1.6], [0.3, 1.2, 0.2, 0.6]];
const R = 0.1, NX = HALLE.b / R, NY = HALLE.t / R, NAH = 0.35, WEICH = 0.62;
export const abstand = (x, y, [cx, cy, b, t]) => Math.hypot(Math.max(Math.abs(x - cx) - b / 2, 0), Math.max(Math.abs(y - cy) - t / 2, 0));
const spur = (x, y) => Math.min(...SPUREN.map(([a, b, c, d]) => {
  const l = (c - a) ** 2 + (d - b) ** 2, q = klemm(((x - a) * (c - a) + (y - b) * (d - b)) / l);
  return Math.hypot(x - a - q * (c - a), y - b - q * (d - b));
}));
/** Kosten je Feld; unendlich = gesperrt. extra = weitere Quader (Rollentische, Sperrzonen) */
export function karte(extra = []) {
  const K = new Float32Array(NX * NY), Q = [...QUADER, ...extra];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const x = (i + 0.5) * R, y = (j + 0.5) * R, d = Math.min(x - 0.02, y - 0.02, HALLE.b - x - 0.02, HALLE.t - y - 0.02, ...Q.map((q) => abstand(x, y, q)));
    K[j * NX + i] = d < NAH ? Infinity : 1 + 5 * klemm((WEICH - d) / (WEICH - NAH)) ** 2 + 2.2 * klemm(spur(x, y) / 0.5);
  }
  return K;
}
/** Weg von a nach b als Punkte [x, y] alle rund 10 cm oder null */
export function weg(K, a, b) {
  const feld = ([x, y]) => klemm(Math.floor(y / R), 0, NY - 1) * NX + klemm(Math.floor(x / R), 0, NX - 1), s = feld(a), z = feld(b);
  const G = new Float32Array(NX * NY).fill(Infinity), von = new Int32Array(NX * NY).fill(-1), zu = new Uint8Array(NX * NY), H = [[0, s]];
  const h = (n) => Math.hypot(n % NX - z % NX, Math.floor(n / NX) - Math.floor(z / NX));
  const rein = (f, n) => {
    let i = H.push([f, n]) - 1;
    while (i) {
      const p = (i - 1) >> 1;
      if (H[p][0] <= H[i][0]) break;
      [H[p], H[i]] = [H[i], H[p]];
      i = p;
    }
  }, raus = () => {
    const o = H[0], l = H.pop();
    if (H.length) {
      H[0] = l;
      for (let i = 0; ;) {
        let k = 2 * i + 1;
        if (k >= H.length) break;
        if (k + 1 < H.length && H[k + 1][0] < H[k][0]) k++;
        if (H[k][0] >= H[i][0]) break;
        [H[k], H[i]] = [H[i], H[k]];
        i = k;
      }
    }
    return o[1];
  };
  G[s] = 0;
  while (H.length) {
    const n = raus();
    if (n === z) break;
    if (zu[n]) continue;
    zu[n] = 1;
    const x = n % NX, y = (n - x) / NX;
    for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) {
      const i = x + dx, j = y + dy, m = j * NX + i;
      if ((!dx && !dy) || i < 0 || j < 0 || i >= NX || j >= NY || zu[m]) continue;
      const k = K[m] < 1e9 ? K[m] : m === z ? 1 : Infinity, g = G[n] + k * Math.hypot(dx, dy);
      if (g < G[m]) {
        G[m] = g;
        von[m] = n;
        rein(g + h(m), m);
      }
    }
  }
  if (G[z] === Infinity) return null;
  const P = [];
  for (let n = z; n >= 0; n = von[n]) P.unshift([(n % NX + 0.5) * R, (Math.floor(n / NX) + 0.5) * R]);
  P[0] = [...a];
  P[P.length - 1] = [...b];
  /* Treppen glätten, ohne in Gesperrtes zu rutschen */
  for (let q = 0; q < 26; q++) for (let i = 1; i < P.length - 1; i++) {
    const x = P[i][0] + 0.32 * (P[i - 1][0] + P[i + 1][0] - 2 * P[i][0]), y = P[i][1] + 0.32 * (P[i - 1][1] + P[i + 1][1] - 2 * P[i][1]);
    if (K[feld([x, y])] < 4.5) P[i] = [x, y];
  }
  return P;
}

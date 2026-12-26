// Griffe der rechten Hand um die drei Teile: am Netz der Hand gemessen, jeder Finger beugt sich bis zum Kontakt, nichts steckt im Teil
/** p: Mitte der Unterseite vom Handgelenk aus (m, Blick nach −y) · daumen: Drehung je Glied (rad) · finger: Beugung je Glied, Zeigefinger bis kleiner Finger (rad) */
export const GRIFFE = {
  blau: {
    p: [0.006, -0.082, 0.0311],
    daumen: [[0, -0.15, 0.44], [0, -0.25, 0], [0, -0.25, 0]],
    finger: [[0.3, 0.62, 0.4], [0.34, 0.68, 0.42], [0.38, 0.74, 0.45], [0.42, 0.75, 0.45]]
  },
  rot: {
    p: [0.006, -0.098, 0.0316],
    daumen: [[0, -0.15, 0.44], [0, -0.25, 0], [0, -0.25, 0]],
    finger: [[0.3, 0.6, 0.4], [0.35, 0.52, 0.45], [0.4, 0.25, 0.0], [0.42, 0.7, 0.45]]
  },
  gruen: {
    p: [0.006, -0.082, 0.0277],
    daumen: [[0, -0.15, 0.4], [0, -0.23, 0], [0, -0.23, 0]],
    finger: [[0.3, 0.62, 0.4], [0.34, 0.68, 0.42], [0.38, 0.74, 0.45], [0.42, 0.75, 0.45]]
  }
};
const FINGER = ['Index', 'Middle', 'Ring', 'Pinky'], DAUMEN_AUF = [[0, -0.1, -0.45], [0, 0, 0], [0, 0, 0]], OFFEN = 0.35;
/** Finger in den Griff führen: zu 0 = offene Hand, die auf das Teil wartet, 1 = umschlossen; w blendet von der jetzigen Haltung */
export function greife(knochen, griff, zu, w) {
  const setz = (n, i, x, y, z) => {
    const r = knochen[`RightHand${n}${i + 1}`].rotation;
    r.set(r.x + (x - r.x) * w, r.y + (y - r.y) * w, r.z + (z - r.z) * w);
  };
  griff.daumen.forEach((g, i) => setz('Thumb', i, ...g.map((x, k) => DAUMEN_AUF[i][k] + (x - DAUMEN_AUF[i][k]) * zu)));
  FINGER.forEach((n, f) => griff.finger[f].forEach((x, i) => setz(n, i, 0, -x * (x > 0 ? OFFEN + (1 - OFFEN) * zu : 1), 0)));
}

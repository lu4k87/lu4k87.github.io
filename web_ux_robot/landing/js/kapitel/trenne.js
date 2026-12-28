// Teile eines gebackenen Raums abtrennen: gleiche Eckpunkte (samt Licht), eigene Dreiecksliste. So wandert z. B. die Orangenscheibe mit dem Glas
import * as THREE from 'three';
/** Geometrie mit den Dreiecken I über denselben Puffern */
export function teilNetz(m, I) {
  const g = new THREE.BufferGeometry();
  for (const [n, a] of Object.entries(m.geometry.attributes)) g.setAttribute(n, a);
  g.setIndex(new THREE.BufferAttribute(m.geometry.attributes.position.count > 65535 ? new Uint32Array(I) : new Uint16Array(I), 1));
  /* Hüllkugel nur aus den benutzten Ecken, sonst verschwindet das Teil zur falschen Zeit */
  const P = g.attributes.position, b = new THREE.Box3(), v = new THREE.Vector3();
  for (const i of I) b.expandByPoint(v.fromBufferAttribute(P, i));
  g.boundingBox = b;
  g.boundingSphere = b.getBoundingSphere(new THREE.Sphere());
  const x = new THREE.Mesh(g, m.material);
  Object.assign(x, { castShadow: m.castShadow, receiveShadow: m.receiveShadow, renderOrder: m.renderOrder });
  x.userData = m.userData;
  return x;
}
/** Alle Netze einer Gruppe nach drin(x, y, z) teilen (stark: 1 = gehört dazu, wenn eine Ecke des Dreiecks 2 meldet): liefert die abgetrennten Netze, die Gruppe behält den Rest */
export function trenne(gruppe, drin, stark = false) {
  const aus = [];
  for (const m of [...gruppe.children]) {
    if (!m.isMesh || !m.geometry.index) continue;
    const P = m.geometry.attributes.position, J = m.geometry.index.array, n = P.count, W = new Uint8Array(n), a = [], b = [];
    for (let i = 0; i < n; i++) W[i] = +drin(P.getX(i), P.getY(i), P.getZ(i));
    for (let i = 0; i < J.length; i += 3) (W[J[i]] && W[J[i + 1]] && W[J[i + 2]] && (!stark || Math.max(W[J[i]], W[J[i + 1]], W[J[i + 2]]) > 1) ? a : b).push(J[i], J[i + 1], J[i + 2]);
    if (!a.length) continue;
    aus.push(teilNetz(m, a));
    if (b.length) {
      const r = teilNetz(m, b);
      gruppe.add(r);
    }
    gruppe.remove(m);
  }
  return aus;
}
/** Fehlende Vorderwand eines Raums: Kopie der leeren Wand bei x = X, um −90° gedreht (steht dann bei y = −X, um dx verschoben) samt Kabelkanal, Sockel und gebackenem Licht.
 *  Der Lichtstreif der Vorlage bleibt weg: Jede Ecke nimmt das Licht der Höhe, die sie hat, aus der Spalte y = rein. */
export function wandDazu(gruppe, X, dx, rein) {
  const neu = [];
  for (const m of gruppe.children) {
    if (!m.isMesh || !m.geometry.index) continue;
    const A = m.geometry.attributes, P = A.position, J = m.geometry.index.array, W = new Map(), I = [], H = new Map();
    const hoch = (i) => `${Math.round(P.getZ(i) * 50)} ${Math.round(P.getX(i) * 200)} ${A.normal ? Math.round(A.normal.getX(i) * 2) : 0}`;
    for (let i = 0; i < J.length; i += 3) {
      const a = [J[i], J[i + 1], J[i + 2]];
      if (a.some((j) => P.getX(j) < X - 0.12)) continue;
      for (const j of a) {
        if (!W.has(j)) W.set(j, W.size);
        I.push(W.get(j));
        const h = H.get(hoch(j)), d = Math.abs(P.getY(j) - rein);
        if (!h || d < h[1]) H.set(hoch(j), [j, d]);
      }
    }
    if (!I.length) continue;
    const g = new THREE.BufferGeometry(), alt = [...W.keys()];
    for (const [n, a] of Object.entries(A)) {
      const q = a.itemSize, F = new a.array.constructor(alt.length * q), licht = /^w[abm]$/.test(n);
      alt.forEach((j, i) => {
        const v = licht ? H.get(hoch(j))[0] : j;
        for (let c = 0; c < q; c++) F[i * q + c] = a.array[v * q + c];
        if (n === 'position' || n === 'normal') {
          const x = F[i * q], y = F[i * q + 1];
          F[i * q] = y + (n === 'position' ? dx : 0);
          F[i * q + 1] = -x;
        }
      });
      g.setAttribute(n, new THREE.BufferAttribute(F, q, a.normalized));
    }
    g.setIndex(I);
    const x = new THREE.Mesh(g, m.material);
    x.receiveShadow = m.receiveShadow;
    x.userData = m.userData;
    neu.push(x);
  }
  if (neu.length) gruppe.add(...neu); // im kleinen Raum der Gesamtübersicht gibt es nichts zu ergänzen
  return neu;
}
